import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { check } from "./github.mjs";

// Only sign parameters built here. Never accept arbitrary transformations or IDs.
export function cloudinary(value, request = fetch) {
  const configError = "Set CLOUDINARY_URL in the admin service environment.";
  check(URL.canParse(value), configError);
  const url = new URL(value);
  const cloud = url.hostname;
  const key = url.username;
  const secret = decodeURIComponent(url.password);
  check(
    url.protocol === "cloudinary:" &&
      /^[a-z0-9_-]+$/.test(cloud) &&
      /^\d+$/.test(key) &&
      secret,
    configError,
  );

  function sign(fields, algorithm = "sha256") {
    const text = Object.keys(fields)
      .sort()
      .map((k) => k + "=" + fields[k])
      .join("&");
    return createHash(algorithm).update(text).update(secret).digest("hex");
  }

  return {
    async destroy(file) {
      const asset = new URL(file);
      const match =
        /^\/(image|video)\/upload\/v\d+\/(nizam\/\1-[a-f0-9-]{36})\.(webp|mp4)$/.exec(
          asset.pathname.slice(cloud.length + 1),
        );
      check(
        asset.origin === "https://res.cloudinary.com" &&
          asset.pathname.startsWith("/" + cloud + "/") &&
          match,
        "Only this account's portfolio uploads can be deleted.",
      );
      const [, kind, public_id] = match;
      const fields = {
        invalidate: "true",
        public_id,
        timestamp: String(Math.floor(Date.now() / 1000)),
      };
      const response = await request(
        "https://api.cloudinary.com/v1_1/" + cloud + "/" + kind + "/destroy",
        {
          method: "POST",
          redirect: "error",
          signal: AbortSignal.timeout(12000),
          body: new URLSearchParams({
            ...fields,
            api_key: key,
            signature: sign(fields),
          }),
        },
      );
      check(
        response.ok &&
          ["ok", "not found"].includes((await response.json()).result),
        "Cloudinary could not remove this file.",
        502,
      );
    },
    issue(type) {
      check(type === "image/webp" || type === "video/mp4", "Use WebP or MP4.");
      const kind = type === "video/mp4" ? "video" : "image";
      const fields = {
        overwrite: "false",
        public_id: "nizam/" + kind + "-" + randomUUID(),
        timestamp: String(Math.floor(Date.now() / 1000)),
      };
      return {
        endpoint:
          "https://api.cloudinary.com/v1_1/" + cloud + "/" + kind + "/upload",
        fields: { ...fields, api_key: key, signature: sign(fields) },
      };
    },
    verify(receipt) {
      const { public_id, version, signature } = receipt ?? {};
      const match = /^nizam\/(image|video)-[0-9a-f-]{36}$/.exec(public_id);
      check(
        match &&
          Number.isSafeInteger(version) &&
          version > 0 &&
          typeof signature === "string" &&
          /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(signature),
        "Cloudinary returned an invalid receipt.",
      );
      const expected = sign(
        { public_id, version },
        signature.length === 64 ? "sha256" : "sha1",
      );
      check(
        timingSafeEqual(Buffer.from(signature), Buffer.from(expected)),
        "Cloudinary upload could not be verified.",
      );
      const kind = match[1];
      const ext = kind === "image" ? ".webp" : ".mp4";
      return (
        "https://res.cloudinary.com/" +
        cloud +
        "/" +
        kind +
        "/upload/v" +
        version +
        "/" +
        public_id +
        ext
      );
    },
  };
}
