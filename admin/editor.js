const $ = (id) => document.getElementById(id);
const services = {
  "digital-marketing": "Digital Marketing",
  "software-development": "Software Development",
  "content-production": "Content Production",
  "ai-solutions": "AI Solutions",
};
for (const [key, label] of Object.entries(services))
  $("service").add(new Option(label, key));

let published,
  projects,
  project,
  frame,
  dirty = false,
  replacing = false;
let uploads = new Map();
let receipts = new Map();
const urls = new Map();
function clearMedia() {
  for (const url of urls.values()) URL.revokeObjectURL(url);
  urls.clear();
}
function src(name) {
  if (name.startsWith("https://res.cloudinary.com/")) return name;
  if (!uploads.has(name)) return "/media/" + name;
  if (!urls.has(name)) urls.set(name, URL.createObjectURL(uploads.get(name)));
  return urls.get(name);
}
function status(message, error = false) {
  $("status").textContent = message;
  $("status").classList.toggle("error", error);
}
function changed() {
  dirty = true;
  status("Unsaved changes");
}
window.addEventListener("beforeunload", (event) => {
  if (dirty) {
    event.preventDefault();
    event.returnValue = true;
  }
});

async function api(path, body) {
  const response = await fetch("/api/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { "X-Nizam-Editor": "1" },
    body,
  });
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401) login();
    throw Error(data.error);
  }
  return data;
}

// Keep draft media in the editor's browser until Publish, never on Render's disk.
async function draft(action, value) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open("nizam-studio", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("drafts");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("drafts", "readwrite");
      const store = tx.objectStore("drafts");
      const key = published.demo ? "demo" : "main";
      const req =
        action === "save"
          ? store.put(value, key)
          : action === "clear"
            ? store.delete(key)
            : store.get(key);
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
function referenced() {
  const names = new Set(
    projects.flatMap((p) => p.frames.flatMap((f) => [f.image, f.video])),
  );
  return new Map([...uploads].filter(([name]) => names.has(name)));
}
async function save() {
  await draft("save", {
    projects,
    revision: published.revision,
    uploads: referenced(),
    receipts,
  });
  dirty = false;
  status("Draft saved in this browser.");
}
async function run(fn) {
  if ($("studio").inert) return;
  $("studio").inert = true;
  try {
    await fn();
  } catch (error) {
    status(error.message, true);
    if (!$("login").hidden) $("login-error").textContent = error.message;
  } finally {
    $("studio").inert = false;
  }
}
function login() {
  $("login").hidden = false;
  $("studio").hidden = true;
  $("password").value = "";
}
async function load(discard = false) {
  published = await api("projects");
  if (discard) await draft("clear");
  const saved = await draft("get");
  const conflict = saved && saved.revision !== published.revision;
  clearMedia();
  projects = saved?.projects ?? structuredClone(published.projects);
  uploads = saved?.uploads ?? new Map();
  receipts = saved?.receipts ?? new Map();
  dirty = false;
  $("publish").disabled = !!(published.demo || conflict);
  $("login").hidden = true;
  $("studio").hidden = false;
  status(
    conflict
      ? "Main changed since this draft. Copy any edits you need before discarding the draft to load the latest projects."
      : published.demo
        ? "Local demo · Publishing is disabled."
        : saved
          ? "Restored your draft from this browser."
          : "Loaded main · " + published.revision.slice(0, 7),
    !!conflict,
  );
  select();
}
$("sign-in").onsubmit = (event) => {
  event.preventDefault();
  $("login-error").textContent = "Signing in…";
  run(async () => {
    await api(
      "login",
      JSON.stringify({
        email: $("email").value,
        password: $("password").value,
      }),
    );
    $("password").value = "";
    $("login-error").textContent = "";
    await load();
  });
};
$("save").onclick = () => run(save);
$("discard").onclick = () => {
  if (confirm("Discard local changes and reload all services?"))
    run(() => load(true));
};
$("logout").onclick = () =>
  run(async () => {
    if (dirty) await save();
    await api("logout", "");
    location.reload();
  });

const group = () => projects.filter((p) => p.service === $("service").value);
function choice(label, image, active, action) {
  const button = document.createElement("button");
  if (image) {
    const img = new Image();
    img.alt = "";
    img.src = src(image);
    img.loading = "lazy";
    button.append(img);
  }
  button.setAttribute("aria-current", String(active));
  button.setAttribute("aria-label", label);
  button.onclick = action;
  return button;
}
function sidebar() {
  const list = group();
  document.querySelector("nav").replaceChildren(
    ...list.map((p) => {
      const label = p.title || "Untitled project";
      const button = choice(label, p.frames[0]?.image, p === project, () =>
        select(p),
      );
      button.append(label);
      return button;
    }),
  );
  $("order").hidden = list.length < 2;
  $("earlier").disabled = list[0] === project;
  $("later").disabled = list.at(-1) === project;
}
const centeredCrop = { x: 50, y: 50, zoom: 1, fit: false };
const cropWindow = $("preview");
let cropDrag;

function cropMetrics() {
  const image = cropWindow.querySelector("img");
  const video = cropWindow.querySelector("video");
  const width = video?.videoWidth || image?.naturalWidth;
  const height = video?.videoHeight || image?.naturalHeight;
  if (!width || !height) return;
  const zoom = (frame.crop || centeredCrop).zoom;
  return {
    width: zoom * Math.max(1, width / height),
    height: zoom * Math.max(1, height / width),
  };
}

function showCrop() {
  if (!frame) return;
  const { x, y, zoom, fit } = frame.crop || centeredCrop;
  const position = x + "% " + y + "%";
  for (const media of cropWindow.children) {
    media.style.objectFit = fit ? "contain" : "cover";
    media.style.objectPosition = fit ? "center" : position;
    media.style.transformOrigin = position;
    media.style.scale = fit ? "1" : String(zoom);
  }
  const metrics = cropMetrics();
  for (const [key, size] of [
    ["x", "width"],
    ["y", "height"],
    ["zoom", null],
  ]) {
    const slider = $("crop-" + key);
    slider.value = String({ x, y, zoom }[key]);
    slider.disabled = fit || !!(size && metrics && metrics[size] <= 1.001);
  }
  $("crop-fit").textContent = fit ? "Fill square" : "Fit whole media";
  $("crop-fit").setAttribute("aria-pressed", String(fit));
  const summary = fit
    ? "Whole media visible. Empty space may appear around it."
    : metrics
      ? Math.round(100 - 100 / (metrics.width * metrics.height)) +
        "% of the original area is cropped."
      : "Loading crop preview…";
  if ($("crop-summary").textContent !== summary)
    $("crop-summary").textContent = summary;
}

function updateCrop(patch) {
  frame.crop = { ...(frame.crop || centeredCrop), ...patch };
  showCrop();
}

for (const key of ["x", "y", "zoom"]) {
  $("crop-" + key).oninput = (event) => {
    updateCrop({ [key]: Number(event.target.value) });
    changed();
  };
}
$("crop-fit").onclick = () => {
  updateCrop({ fit: !(frame.crop || centeredCrop).fit });
  changed();
};
$("crop-reset").onclick = () => {
  delete frame.crop;
  showCrop();
  changed();
};
cropWindow.onpointerdown = (event) => {
  if (!frame || frame.crop?.fit || !event.isPrimary || event.button !== 0)
    return;
  const metrics = cropMetrics();
  if (!metrics) return;
  const { x, y } = frame.crop || centeredCrop;
  cropDrag = {
    pointer: event.pointerId,
    frame,
    x,
    y,
    metrics,
    left: event.clientX,
    top: event.clientY,
  };
  cropWindow.setPointerCapture(event.pointerId);
};
cropWindow.onpointermove = (event) => {
  if (cropDrag?.pointer !== event.pointerId || cropDrag.frame !== frame) return;
  const { x, y, left, top, metrics } = cropDrag;
  const size = cropWindow.clientWidth;
  const clamp = (n) => Math.min(100, Math.max(0, n));
  updateCrop({
    x:
      metrics.width > 1.001
        ? clamp(
            x - (100 * (event.clientX - left)) / (size * (metrics.width - 1)),
          )
        : x,
    y:
      metrics.height > 1.001
        ? clamp(
            y - (100 * (event.clientY - top)) / (size * (metrics.height - 1)),
          )
        : y,
  });
  changed();
};
cropWindow.onlostpointercapture = () => {
  cropDrag = undefined;
};

function select(p = group()[0], item = p?.frames[0]) {
  project = p;
  frame = item;
  sidebar();
  $("empty").hidden = !!project;
  $("project").hidden = !project;
  $("preview").replaceChildren();
  if (!project) return;
  $("name").value = project.title;
  $("slug").value = project.slug;
  const list = project.frames;
  $("strip").replaceChildren(
    ...list.map((f, i) =>
      choice("Item " + (i + 1), f.image, f === frame, () => select(project, f)),
    ),
  );
  $("frame").hidden = !frame;
  if (!frame) return;
  const pos = list.indexOf(frame);
  $("left").disabled = !pos;
  $("right").disabled = pos === list.length - 1;
  $("position").textContent =
    pos + 1 + " of " + list.length + (pos ? "" : " · Cover");
  const preview = new Image();
  preview.onload = showCrop;
  preview.src = src(frame.image);
  preview.alt = frame.alt;
  preview.draggable = false;
  cropWindow.append(preview);
  const playback = $("crop-play");
  playback.hidden = !frame.video;
  playback.textContent = "Play video";
  playback.onclick = null;
  if (frame.video) {
    const clip = document.createElement("video");
    clip.muted = clip.playsInline = clip.loop = true;
    clip.preload = "none";
    clip.hidden = true;
    clip.src = src(frame.video);
    clip.onloadedmetadata = showCrop;
    cropWindow.append(clip);
    playback.onclick = async () => {
      if (!clip.paused) {
        clip.pause();
        playback.textContent = "Play video";
        return;
      }
      try {
        await clip.play();
        clip.hidden = false;
        playback.textContent = "Pause video";
      } catch {
        status("Could not play this preview. Try an H.264 MP4.", true);
      }
    };
  }
  showCrop();
  for (const key of ["title", "caption", "alt"]) $(key).value = frame[key];
}
$("service").onchange = () => select();
$("first").onclick = $("add-project").onclick = () => {
  const p = { service: $("service").value, title: "", slug: "", frames: [] };
  projects.push(p);
  select(p);
  changed();
  $("name").focus();
};
$("delete-project").onclick = () => {
  if (!confirm("Remove this project and all its media from the draft?")) return;
  projects.splice(projects.indexOf(project), 1);
  select();
  changed();
};
const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
$("name").oninput = () => {
  const existing = published.projects.some(
    (p) => p.service === project.service && p.slug === project.slug,
  );
  if (!existing && (!project.slug || project.slug === slugify(project.title))) {
    $("slug").value = project.slug = slugify($("name").value);
  }
  project.title = $("name").value;
  sidebar();
  changed();
};
$("slug").oninput = () => {
  project.slug = $("slug").value;
  changed();
};
for (const key of ["title", "caption", "alt"]) {
  $(key).oninput = () => {
    frame[key] = $(key).value;
    changed();
  };
}
function move(list, value, delta, order = list) {
  const target = order[order.indexOf(value) + delta];
  if (!target) return;
  const a = list.indexOf(value),
    b = list.indexOf(target);
  [list[a], list[b]] = [list[b], list[a]];
  select(project, frame);
  changed();
}
$("earlier").onclick = () => move(projects, project, -1, group());
$("later").onclick = () => move(projects, project, 1, group());
$("left").onclick = () => move(project.frames, frame, -1);
$("right").onclick = () => move(project.frames, frame, 1);
$("remove").onclick = () => {
  if (!confirm("Remove this item from the draft?")) return;
  project.frames.splice(project.frames.indexOf(frame), 1);
  select(project);
  changed();
};

function keep(blob) {
  const key = "local-" + crypto.randomUUID();
  uploads.set(key, blob);
  return key;
}
async function poster(file, video) {
  const source = document.createElement(video ? "video" : "img");
  const url = URL.createObjectURL(file);
  try {
    await new Promise((resolve, reject) => {
      source.onloadeddata = source.onload = resolve;
      source.onerror = () =>
        reject(
          Error("This file cannot be previewed. For video, use H.264 MP4."),
        );
      source.muted = true;
      source.src = url;
    });
    const w = source.videoWidth || source.naturalWidth;
    const h = source.videoHeight || source.naturalHeight;
    const ratio = Math.min(1, 1600 / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * ratio));
    canvas.height = Math.max(1, Math.round(h * ratio));
    canvas
      .getContext("2d")
      .drawImage(source, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.86),
    );
    if (blob?.type !== "image/webp")
      throw Error("Use a browser with WebP export such as Chrome.");
    return keep(blob);
  } finally {
    URL.revokeObjectURL(url);
  }
}
$("add-media").onclick = () => {
  replacing = false;
  $("upload").click();
};
$("replace").onclick = () => {
  replacing = true;
  $("upload").click();
};
$("upload").onchange = () =>
  run(async () => {
    const file = $("upload").files[0];
    $("upload").value = "";
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) throw Error("Choose a file under 20 MB.");
    const video = file.type === "video/mp4";
    status("Preparing preview…");
    const image = await poster(file, video);
    const item = replacing ? frame : { title: "", caption: "", alt: "" };
    item.image = image;
    delete item.crop;
    if (video) item.video = keep(file);
    else delete item.video;
    if (!replacing) project.frames.push(item);
    select(project, item);
    changed();
  });

async function upload(key, file) {
  let receipt = receipts.get(key);
  if (!receipt) {
    const ticket = await api("sign-upload", file.type);
    const form = new FormData();
    for (const [field, value] of Object.entries(ticket.fields))
      form.append(field, value);
    form.append(
      "file",
      file,
      file.type === "video/mp4" ? "video.mp4" : "image.webp",
    );
    const response = await fetch(ticket.endpoint, {
      method: "POST",
      body: form,
      credentials: "omit",
    });
    if (!response.ok)
      throw Error(
        "Cloudinary upload failed (" +
          response.status +
          "). Check your account and upload limits.",
      );
    const { public_id, version, signature } = await response.json();
    if (public_id !== ticket.fields.public_id)
      throw Error("Unexpected Cloudinary asset.");
    receipt = { public_id, version, signature };
    receipts.set(key, receipt);
    await save();
  }
  return (await api("verify-upload", JSON.stringify(receipt))).name;
}

$("publish").onclick = () =>
  run(async () => {
    const slugs = new Set();
    for (const p of projects) {
      const key = p.service + "/" + p.slug;
      if (
        !p.title.trim() ||
        !p.slug ||
        slugify(p.slug) !== p.slug ||
        slugs.has(key)
      ) {
        throw Error("Give each project a name and a unique URL slug.");
      }
      slugs.add(key);
      if (
        !p.frames.length ||
        p.frames.some((f) => !f.title.trim() || !f.alt.trim())
      ) {
        throw Error(
          "Add media, titles and alternative text to " + p.title + ".",
        );
      }
    }
    if (
      !confirm(
        "Publish all services? New uploads will be public. Removed or replaced media will be deleted from Cloudinary if no project still uses it.",
      )
    )
      return;
    await save();
    const pending = referenced();
    const mapping = new Map();
    for (const [key, blob] of pending) {
      status("Uploading " + (mapping.size + 1) + " of " + pending.size + "…");
      mapping.set(key, await upload(key, blob));
    }
    const next = structuredClone(projects);
    for (const p of next)
      for (const f of p.frames) {
        for (const field of ["image", "video"])
          if (mapping.has(f[field])) f[field] = mapping.get(f[field]);
      }
    status("Publishing to GitHub…");
    const result = await api(
      "publish",
      JSON.stringify({ projects: next, revision: published.revision }),
    );
    const unchanged = result.revision === published.revision;
    published = result;
    await draft("clear");
    projects = structuredClone(result.projects);
    uploads.clear();
    receipts.clear();
    clearMedia();
    select();
    if (result.cleanupPending) {
      status(
        `Catalog published. Cloudinary could not delete ${result.cleanupPending} file(s). Publish again to retry.`,
        true,
      );
      return;
    }
    status(
      unchanged
        ? "Already up to date."
        : "Committed " +
            result.revision.slice(0, 7) +
            " to main. Check GitHub Actions for Pages deployment.",
    );
  });
run(async () => {
  try {
    await load();
  } catch (error) {
    if (error.message !== "Sign in to continue.") throw error;
  }
});
