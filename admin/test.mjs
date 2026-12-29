import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { cloudinary } from "./cloudinary.mjs";
import { github, manifest, validate } from "./github.mjs";
import { adminServer } from "./server.mjs";
import seed from "../portfolio/projects.json" with { type: "json" };

test("validate content and reject invalid filenames, duplicate URLs and empty wheels", () => {
  assert.equal(validate(seed).length, seed.length);
  assert.deepEqual(validate([]), []);
  const first = seed[0];
  if (!first) return;
  assert.throws(() => validate([first, first]));
  assert.throws(() => validate([{ ...first, frames: [] }]));
  assert.throws(() =>
    validate([
      { ...first, frames: [{ ...first.frames[0], image: "../foo.webp" }] },
    ]),
  );
});

const secret = randomUUID();
const cloud = cloudinary("cloudinary://123:" + secret + "@sample");
function receipt(public_id) {
  const version = 123456789;
  const signature = createHash("sha1")
    .update("public_id=" + public_id + "&version=" + version + secret)
    .digest("hex");
  return { public_id, version, signature };
}

test("sign only supported media and verify the provider receipt", () => {
  assert.throws(() => cloud.issue("text/html"));
  const ticket = cloud.issue("video/mp4");
  assert.equal(
    ticket.endpoint,
    "https://api.cloudinary.com/v1_1/sample/video/upload",
  );
  assert.ok(!JSON.stringify(ticket).includes(secret));
  const { public_id, timestamp, signature } = ticket.fields;
  assert.equal(
    signature,
    createHash("sha256")
      .update(
        "overwrite=false&public_id=" +
          public_id +
          "&timestamp=" +
          timestamp +
          secret,
      )
      .digest("hex"),
  );
  assert.ok(cloud.verify(receipt(public_id)).endsWith(".mp4"));
  assert.throws(() => cloud.verify({ ...receipt(public_id), version: 123 }));
});

test("publish only the catalog and reject stale writes", async () => {
  const calls = [];
  const old = [
    {
      service: "digital-marketing",
      title: "Example",
      slug: "example",
      frames: [
        { title: "Sample", caption: "", alt: "Desk", image: "desk.webp" },
      ],
    },
  ];
  const store = github({
    repo: "test/gallery",
    token: "test",
    async request(url, options) {
      const path = url.split("/test/gallery/")[1];
      const body = options.body && JSON.parse(options.body);
      calls.push({ path, body });
      if (path === "commits/main")
        return Response.json({
          sha: "main1",
          commit: { tree: { sha: "base" } },
        });
      if (path === "contents/" + manifest + "?ref=main1")
        return Response.json(old);
      if (path === "git/trees") return Response.json({ sha: "tree2" });
      if (path === "git/commits") return Response.json({ sha: "main2" });
      if (path === "git/refs/heads/main") return Response.json({});
      throw Error("Unexpected path " + path);
    },
  });
  const next = structuredClone(old);
  const image = cloud.verify(
    receipt(cloud.issue("image/webp").fields.public_id),
  );
  next[0].frames[0].image = image;
  const uploads = new Set([image]);
  await assert.rejects(store.publish("outdated", next, uploads), {
    status: 409,
  });
  await assert.rejects(store.publish("main1", next, new Map()));
  assert.equal(calls.filter((c) => c.body).length, 0);
  assert.equal((await store.publish("main1", next, uploads)).revision, "main2");
  const [tree, commit, ref] = calls.slice(-3);
  assert.equal(tree.body.base_tree, "base");
  assert.deepEqual(
    tree.body.tree.map((t) => t.path),
    [manifest],
  );
  assert.deepEqual(JSON.parse(tree.body.tree[0].content), next);
  assert.deepEqual(commit.body.parents, ["main1"]);
  assert.deepEqual(ref.body, { sha: "main2", force: false });
});

test("login, origin checks, protected uploads and logout", async (t) => {
  const password = randomUUID().replaceAll("-", "").slice(0, 10);
  const store = {
    read: () => ({ revision: "main1", projects: seed }),
  };
  const email = "admin@example.com";
  assert.throws(
    () => adminServer({ store, cloud, email, password: password.slice(1) }),
    /at least 10 characters/,
  );
  const server = adminServer({ store, cloud, email, password });
  const credentials = JSON.stringify({ email, password });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const origin = "http://127.0.0.1:" + server.address().port;
  const headers = {
    origin: origin.replace("http:", "https:"),
    "x-nizam-editor": "1",
  };
  const post = (path, body, extra) =>
    fetch(origin + "/api/" + path, {
      method: "POST",
      headers: { ...headers, ...extra },
      body,
    });
  const read = () => fetch(origin + "/api/projects", { headers });
  assert.equal((await read()).status, 401);
  assert.equal(
    (await post("login", credentials, { origin: "https://example.com" }))
      .status,
    403,
  );
  assert.equal((await post("login", "wrong")).status, 401);
  for (const invalid of [
    { email, password: "incorrect" },
    { email: "other@example.com", password },
    { password },
  ]) {
    assert.equal((await post("login", JSON.stringify(invalid))).status, 401);
  }
  const result = await post("login", credentials);
  assert.equal(result.status, 200);
  const cookie = result.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  headers.cookie = cookie.split(";")[0];
  assert.equal((await read()).status, 200);
  assert.equal((await post("sign-upload", "hello")).status, 400);
  const ticket = await (await post("sign-upload", "image/webp")).json();
  const proof = receipt(ticket.fields.public_id);
  const upload = await post("verify-upload", JSON.stringify(proof));
  assert.equal((await upload.json()).name, cloud.verify(proof));
  await post("logout", "");
  assert.equal((await read()).status, 401);
});
