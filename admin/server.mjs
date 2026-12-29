import { createServer } from "node:http";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { github, files, check, Problem } from "./github.mjs";

import { cloudinary } from "./cloudinary.mjs";

async function body(req, limit) {
  const parts = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    check(size <= limit, "Upload is too large.", 413);
    parts.push(chunk);
  }
  return Buffer.concat(parts);
}

const assets = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/editor.js", ["editor.js", "text/javascript; charset=utf-8"]],
  ["/style.css", ["style.css", "text/css; charset=utf-8"]],
]);
const token = () => randomBytes(32).toString("hex");

export function adminServer({
  store,
  cloud,
  email,
  password,
  passwordHash,
  secure = true,
  demo = false,
}) {
  check(email && /^[^\s@]+@[^\s@]+$/.test(email), "Set ADMIN_EMAIL.");
  const localHash = !secure && !password && passwordHash;
  if (localHash) {
    check(
      /^[a-f0-9]{32}:[a-f0-9]{128}$/.test(localHash),
      "Invalid local password hash.",
    );
  } else {
    check(
      password?.length >= 10,
      "Set ADMIN_PASSWORD to a unique password of at least 10 characters.",
    );
  }
  const salt = localHash
    ? Buffer.from(localHash.split(":")[0], "hex")
    : randomBytes(16);
  const digest = localHash
    ? Buffer.from(localHash.split(":")[1], "hex")
    : scryptSync(password, salt, 64);
  const sessions = new Map();
  const pendingCleanup = new Set();
  let publishing = false;

  async function publish(payload, session) {
    check(
      !publishing,
      "Another publish is in progress. Try again shortly.",
      409,
    );
    publishing = true;
    try {
      // Only the server-side diff of a successful commit can authorize deletion.
      const result = await store.publish(
        payload.revision,
        payload.projects,
        session.uploads,
      );
      for (const file of result.removed ?? []) pendingCleanup.add(file);
      const identity = (file) => file.replace(/\/upload\/v\d+\//, "/upload/");
      const active = new Set([...files(result.projects)].map(identity));
      const queue = [...pendingCleanup];
      async function clean() {
        while (queue.length) {
          const file = queue.pop();
          try {
            if (!active.has(identity(file))) await cloud.destroy(file);
            pendingCleanup.delete(file);
          } catch {
            // The commit already succeeded. Retry unresolved files on the next publish.
            console.warn("Cloudinary cleanup incomplete");
          }
        }
      }
      await Promise.all(
        Array.from({ length: Math.min(queue.length, 4) }, clean),
      );
      session.uploads.clear();
      return result;
    } finally {
      publishing = false;
    }
  }
  const cookie = secure ? "__Host-nizam" : "nizam-local";
  const cookieFlags =
    "; Path=/; HttpOnly; SameSite=Strict" + (secure ? "; Secure" : "");
  const ttl = 60 * 60;
  let failures = [];

  return createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; connect-src 'self' https://api.cloudinary.com; img-src 'self' blob: https://res.cloudinary.com; media-src 'self' blob: https://res.cloudinary.com; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'",
    );
    const send = (data, code = 200) => {
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };
    try {
      const path = req.url;
      if (req.method === "GET" && path === "/health") return send({ ok: true });
      if (req.method === "GET" && assets.has(path)) {
        const [name, type] = assets.get(path);
        const content = await readFile(new URL(name, import.meta.url));
        res.writeHead(200, { "Content-Type": type });
        return res.end(content);
      }
      const post = req.method === "POST";
      if (post) {
        check(
          req.headers.origin ===
            (secure ? "https://" : "http://") + req.headers.host &&
            req.headers["x-nizam-editor"] === "1",
          "Invalid request origin.",
          403,
        );
      }
      const now = Date.now();
      for (const [key, value] of sessions)
        if (value.until <= now) sessions.delete(key);
      if (post && path === "/api/login") {
        const candidate = await body(req, 2048);
        failures = failures.filter((t) => Date.now() - t < 60000);
        check(failures.length < 8, "Too many attempts. Wait one minute.", 429);
        failures.push(Date.now());
        let credentials;
        try {
          credentials = JSON.parse(candidate.toString());
        } catch {
          throw new Problem("Incorrect email or password.", 401);
        }
        check(
          typeof credentials?.password === "string" &&
            timingSafeEqual(
              digest,
              scryptSync(credentials.password, salt, 64),
            ) &&
            typeof credentials.email === "string" &&
            credentials.email.trim().toLowerCase() === email.toLowerCase(),
          "Incorrect email or password.",
          401,
        );
        failures = [];
        const id = token();
        sessions.set(id, { until: now + ttl * 1000, uploads: new Set() });
        res.setHeader(
          "Set-Cookie",
          cookie + "=" + id + cookieFlags + "; Max-Age=" + ttl,
        );
        return send({ ok: true });
      }
      const id = req.headers.cookie
        ?.split(/; */)
        .find((v) => v.startsWith(cookie + "="))
        ?.slice(cookie.length + 1);
      const session = sessions.get(id);
      check(session, "Sign in to continue.", 401);
      if (post && path === "/api/logout") {
        sessions.delete(id);
        res.setHeader("Set-Cookie", cookie + "=" + cookieFlags + "; Max-Age=0");
        return send({ ok: true });
      }
      function remember(catalog) {
        session.revision = catalog.revision;
        session.files = files(catalog.projects);
        send({
          revision: catalog.revision,
          projects: catalog.projects,
          demo,
          cleanupPending: pendingCleanup.size,
        });
      }
      if (req.method === "GET" && path === "/api/projects")
        return remember(await store.read());
      if (req.method === "GET" && path.startsWith("/media/")) {
        const name = path.slice(7);
        check(
          !name.includes("/") && session.files?.has(name),
          "Unknown media.",
          404,
        );
        const source = await store.media(name, session.revision);
        res.setHeader(
          "Content-Type",
          name.endsWith(".mp4") ? "video/mp4" : "image/webp",
        );
        await pipeline(Readable.fromWeb(source.body), res);
        return;
      }
      check(!demo, "Demo mode cannot publish.", 403);
      if (post && path === "/api/sign-upload") {
        return send(cloud.issue((await body(req, 32)).toString()));
      }
      if (post && path === "/api/verify-upload") {
        let receipt;
        try {
          receipt = JSON.parse((await body(req, 1024)).toString());
        } catch {
          throw new Problem("Invalid upload receipt.");
        }
        const name = cloud.verify(receipt);
        session.uploads.add(name);
        return send({ name });
      }
      if (post && path === "/api/publish") {
        let payload;
        try {
          payload = JSON.parse((await body(req, 1000000)).toString());
        } catch {
          throw new Problem("Invalid or oversized catalog.");
        }
        const result = await publish(payload, session);
        return remember(result);
      }
      throw new Problem("Not found.", 404);
    } catch (error) {
      if (res.headersSent) return res.destroy();
      if (error instanceof Problem)
        return send({ error: error.message }, error.status);
      console.error("Admin request failed", error.name);
      send(
        {
          error:
            "Could not complete the request. Check the connection and try again.",
        },
        502,
      );
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const env = process.env;
  const secure = !!env.RENDER || env.NODE_ENV === "production";
  const temporary = !secure && process.argv.includes("--demo");
  const demo = temporary || (!secure && !env.GITHUB_TOKEN);
  const port = Number(env.PORT || 3001);
  const store = demo
    ? {
        async read() {
          const projects = JSON.parse(
            await readFile(
              new URL("../portfolio/projects.json", import.meta.url),
            ),
          );
          return { projects, revision: "local-preview" };
        },
        async media(name) {
          return new Response(
            await readFile(
              new URL("../public/portfolio/marketing/" + name, import.meta.url),
            ),
          );
        },
      }
    : github({ repo: env.GITHUB_REPOSITORY, token: env.GITHUB_TOKEN });
  const password = temporary ? token().slice(0, 20) : env.ADMIN_PASSWORD;
  const server = adminServer({
    store,
    email: temporary ? "demo@example.com" : env.ADMIN_EMAIL,
    password,
    passwordHash: env.ADMIN_PASSWORD_HASH,
    secure,
    demo,
    cloud: demo ? undefined : cloudinary(env.CLOUDINARY_URL),
  });
  server.listen(port, secure ? "0.0.0.0" : "127.0.0.1", () => {
    console.log(
      secure
        ? "Admin listening on " + port
        : "Admin at http://127.0.0.1:" + port,
    );
    if (demo) console.log("Local preview. Publishing disabled.");
    if (temporary) console.log("Temporary local demo password:", password);
  });
  process.on("SIGTERM", () => server.close());
}
