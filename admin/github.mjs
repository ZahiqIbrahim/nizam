export const manifest = "portfolio/projects.json";
export const mediaDir = "public/portfolio/marketing/";
export const services = [
  "digital-marketing",
  "software-development",
  "content-production",
  "ai-solutions",
];

export class Problem extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
export function check(condition, message, status) {
  if (!condition) throw new Problem(message, status);
}

export function files(projects) {
  return new Set(
    projects.flatMap((p) =>
      p.frames.flatMap((f) => (f.video ? [f.image, f.video] : [f.image])),
    ),
  );
}

export function validate(input) {
  check(
    Array.isArray(input) && input.length <= 100,
    "Use at most 100 projects.",
  );
  const used = new Set();
  function text(s, max, field, optional = false) {
    check(
      typeof s === "string" && (optional || s.trim()) && s.length <= max,
      `Check ${field} (up to ${max} characters).`,
    );
    return s.trim();
  }
  function file(name, extension) {
    const cdn =
      /^https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/(image|video)\/upload\/v[0-9]+\/nizam\/\1-[a-f0-9-]{36}\.(webp|mp4)$/.exec(
        name,
      );
    check(
      typeof name === "string" &&
        name.endsWith(extension) &&
        (/^[a-z0-9-]{1,80}\.(webp|mp4)$/.test(name) ||
          (cdn && cdn[1] === (extension === ".webp" ? "image" : "video"))),
      "Missing or invalid media.",
    );
    return name;
  }
  function crop(value) {
    check(value && typeof value === "object", "Invalid media crop.");
    const { x, y, zoom, fit } = value;
    check(
      Number.isFinite(x) &&
        x >= 0 &&
        x <= 100 &&
        Number.isFinite(y) &&
        y >= 0 &&
        y <= 100 &&
        Number.isFinite(zoom) &&
        zoom >= 1 &&
        zoom <= 3 &&
        typeof fit === "boolean",
      "Invalid media crop.",
    );
    return { x, y, zoom, fit };
  }
  return input.map((p) => {
    check(services.includes(p?.service), "Choose a service.");
    const slug = text(p.slug, 80, "project URL");
    const key = p.service + "/" + slug;
    check(
      /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) && !used.has(key),
      "Use unique project URLs with lowercase letters, numbers and dashes.",
    );
    used.add(key);
    check(
      Array.isArray(p.frames) && p.frames.length && p.frames.length <= 50,
      "Each project needs 1–50 photos or videos.",
    );
    return {
      service: p.service,
      slug,
      title: text(p.title, 36, "project name"),
      frames: p.frames.map((f) => ({
        title: text(f?.title, 36, "media title"),
        caption: text(f.caption, 240, "caption", true),
        image: file(f.image, ".webp"),
        alt: text(f.alt, 180, "media description"),
        ...(f.video ? { video: file(f.video, ".mp4") } : {}),
        ...(f.crop === undefined ? {} : { crop: crop(f.crop) }),
      })),
    };
  });
}

export function github({ repo, token, request = fetch }) {
  check(
    /^[\w.-]+\/[\w.-]+$/.test(repo) && token,
    "Configure GITHUB_REPOSITORY and GITHUB_TOKEN.",
  );
  async function api(path, method = "GET", body, raw = false) {
    const res = await request(
      "https://api.github.com/repos/" + repo + "/" + path,
      {
        method,
        redirect: "error",
        signal: AbortSignal.timeout(90000),
        headers: {
          Authorization: "Bearer " + token,
          "User-Agent": "nizam-admin",
          Accept: raw
            ? "application/vnd.github.raw+json"
            : "application/vnd.github+json",
          "Content-Type": "application/json",
        },
        body: body && JSON.stringify(body),
      },
    );
    if (res.status === 409 || res.status === 422) {
      throw new Problem(
        "GitHub rejected the update. Check branch rules and reload the latest version.",
        409,
      );
    }
    check(
      res.ok,
      `GitHub returned ${res.status}. Check the repository, main branch and token permissions.`,
      502,
    );
    return raw ? res : res.json();
  }
  async function read() {
    const head = await api("commits/main");
    const res = await api(
      "contents/" + manifest + "?ref=" + head.sha,
      "GET",
      undefined,
      true,
    );
    const projects = validate(await res.json());
    return { revision: head.sha, base: head.commit.tree.sha, projects };
  }
  return {
    read,
    media: (file, rev) =>
      api(
        "contents/" + mediaDir + file + "?ref=" + rev,
        "GET",
        undefined,
        true,
      ),
    async publish(revision, input, uploads) {
      const projects = validate(input);
      const content = JSON.stringify(projects, null, 2) + "\n";
      check(
        Buffer.byteLength(content) < 950000,
        "Project text exceeds the catalog size limit.",
      );
      const previous = await read();
      check(
        previous.revision === revision,
        "Main changed. Reload the published version before editing again.",
        409,
      );
      if (JSON.stringify(previous.projects) === JSON.stringify(projects))
        return { revision, projects };
      const before = files(previous.projects);
      const after = files(projects);
      const tree = [{ path: manifest, mode: "100644", type: "blob", content }];
      for (const name of after) {
        if (before.has(name)) continue;
        check(
          uploads.has(name),
          "Upload the new media again before publishing.",
        );
      }
      // Keep legacy files intact for older deployments. New uploads live on Cloudinary.
      const next = await api("git/trees", "POST", {
        base_tree: previous.base,
        tree,
      });
      const commit = await api("git/commits", "POST", {
        message: "Update portfolio projects and media",
        tree: next.sha,
        parents: [revision],
      });
      await api("git/refs/heads/main", "PATCH", {
        sha: commit.sha,
        force: false,
      });
      return {
        revision: commit.sha,
        projects,
        removed: [...before].filter(
          (name) =>
            !after.has(name) && name.startsWith("https://res.cloudinary.com/"),
        ),
      };
    },
  };
}
