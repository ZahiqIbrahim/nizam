import { catalog, type Frame } from "./projects";
import "./marketing.css";

function asset(file: string, width = 1600) {
  if (!file.startsWith("https://res.cloudinary.com/")) {
    return import.meta.env.BASE_URL + "portfolio/marketing/" + file;
  }
  const format = file.endsWith(".mp4") ? "f_mp4" : "f_auto";
  return file.replace(
    "/upload/",
    `/upload/c_limit,w_${width},q_auto,${format}/`,
  );
}
const number = (i: number) => String(i + 1).padStart(2, "0");

// Start warming the gallery on portfolio entry, before a folder is opened.
// Keep the actual video elements so playback can use their existing buffers.
const videos = new Map<string, HTMLVideoElement>();
function preloadGallery() {
  const images = new Set<string>();
  for (const project of catalog) {
    images.add(asset(project.frames[0].image, 160));
    for (const item of project.frames) {
      images.add(asset(item.image, 900));
      if (!item.video) {
        images.add(asset(item.image, 1600));
        continue;
      }
      const url = asset(item.video, 900);
      if (videos.has(url)) continue;
      const video = document.createElement("video");
      video.muted = video.defaultMuted = video.loop = video.playsInline = true;
      video.controls = false;
      video.disablePictureInPicture = true;
      video.disableRemotePlayback = true;
      video.preload = "auto";
      video.src = url;
      video.load();
      videos.set(url, video);
    }
  }
  for (const url of images) {
    const image = new Image();
    image.fetchPriority = "low";
    image.src = url;
  }
}

export function setupGallery(
  folders: NodeListOf<HTMLButtonElement>,
  schedule: () => void,
) {
  let folder = folders[0];
  let indexPath = "";
  let projects = catalog;
  const home = document.querySelector("main")!;
  const view = document.querySelector<HTMLElement>("#marketing")!;
  const back = view.querySelector<HTMLButtonElement>(".work-back")!;
  const reel = view.querySelector<HTMLElement>(".work-reel")!;
  const index = view.querySelector("nav")!;
  const counter = view.querySelector("output")!;
  const title = view.querySelector<HTMLElement>(".work-title")!;
  const copy = view.querySelector<HTMLElement>(".work-copy")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const preview = document.querySelector<HTMLDialogElement>("#work-preview")!;
  const controls = view.querySelectorAll<HTMLButtonElement>(
    ".work-controls button",
  );
  let project = projects[0];
  let selection = 0;
  let frame = 0;
  let lastWheel = -Infinity;
  let wheelDistance = 0;
  let advanced = false;
  preloadGallery();
  const wrap = (n: number) =>
    (n + project.frames.length) % project.frames.length;

  function media(
    item: Frame,
    mode: "poster" | "inline" | "full" | "thumb" = "poster",
  ) {
    const width = mode === "thumb" ? 160 : mode === "full" ? 1600 : 900;
    if (item.video && mode === "inline") {
      const video = videos.get(asset(item.video, width))!;
      video.poster = asset(item.image, width);
      video.autoplay = true;
      video.setAttribute("aria-label", item.alt);
      return video;
    }
    const image = new Image();
    image.src = asset(item.image, width);
    image.alt = item.alt;
    image.draggable = false;
    return image;
  }

  preview.querySelector("button")!.onclick = () => preview.close();
  preview.onclick = (e) => {
    if (e.target === preview) preview.close();
  };
  preview.onclose = () => preview.querySelector("img")?.remove();

  function selectProject(i: number) {
    const hash = indexPath + "/" + projects[i].slug;
    if (selection === i) return;
    history.replaceState(history.state, "", hash);
    show();
    (index.children[i] as HTMLButtonElement).focus({ preventScroll: true });
  }

  function open(i: number) {
    if (i !== frame) {
      step(wrap(i - frame) === 1 ? 1 : -1);
      return;
    }
    if (project.frames[i].video) return;
    preview.append(media(project.frames[i], "full"));
    preview.showModal();
  }

  function card(offset: number) {
    const i = wrap(frame + offset);
    const item = project.frames[i];
    const button = document.createElement("button");
    button.className = "work-card";
    button.type = "button";
    button.append(media(item));
    button.onclick = () => open(i);
    return button;
  }

  function position(button: HTMLButtonElement, offset: number) {
    button.style.setProperty("--slot", String(offset));
    const item = project.frames[wrap(frame + offset)];
    const playing = !!item.video && offset === 0;
    button.tabIndex = offset === 0 && !playing ? 0 : -1;
    button.inert = Math.abs(offset) > 1;
    button.disabled = playing;
    button.setAttribute(
      "aria-label",
      (offset ? "View " : playing ? "" : "Enlarge ") + item.alt,
    );
    if (item.video) {
      const current = button.querySelector("video");
      if (playing !== !!current) {
        current?.pause();
        button.replaceChildren(media(item, playing ? "inline" : "poster"));
      }
    }
  }

  function update() {
    const video = reel.querySelector("video");
    if (video)
      video.play().catch(() => {
        if (!video.isConnected || view.inert) return;
        view.addEventListener(
          "pointerdown",
          () => {
            if (video.isConnected && !view.inert) video.play().catch(() => {});
          },
          { once: true },
        );
      });
    counter.value = number(frame) + " / " + number(project.frames.length - 1);
    Array.from(index.children).forEach((thumb, i) => {
      thumb.setAttribute("aria-current", String(i === selection));
    });
    const item = project.frames[frame];
    copy.querySelector("small")!.textContent =
      project.title + (item.video ? " / Video" : " / Photo");
    copy.querySelector("h2")!.textContent = item.title;
    copy.querySelector("p")!.textContent = item.caption;
    title.textContent = item.title;
    if (!reduced.matches) {
      for (const element of [title, copy]) {
        element.animate(
          [
            { opacity: 0, transform: "translateY(12px)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 460, easing: "ease-out" },
        );
      }
    }
  }

  // Recycle the offscreen slot so visible frames rotate continuously across the seam.
  function step(direction: number) {
    if (!project || project.frames.length < 2) return;
    const focused = reel.contains(document.activeElement);
    frame = wrap(frame + direction);
    if (direction > 0) {
      reel.firstElementChild!.remove();
      reel.append(card(2));
    } else {
      reel.lastElementChild!.remove();
      reel.prepend(card(-2));
    }
    reel
      .querySelectorAll("button")
      .forEach((button, i) => position(button, i - 2));
    if (focused)
      reel.querySelectorAll("button")[2].focus({ preventScroll: true });
    update();
  }

  function show() {
    const hash = location.hash;
    const next = Array.from(folders).find(
      (button) => button.dataset.service === hash.slice(1).split("/")[0],
    );
    const active = !!next;
    if (!active && !home.inert) return;
    // Only slide between views after the initial route has been laid out.
    if (!view.hidden) document.body.classList.add("marketing-navigation");
    preview.close();
    home.inert = active;
    view.inert = !active;
    schedule();
    reel.querySelector("video")?.pause();
    if (!next) {
      folder.focus({ preventScroll: true });
      return;
    }
    folder = next;
    indexPath = "#" + folder.dataset.service;
    view.setAttribute("aria-label", folder.textContent!.trim());
    projects = catalog.filter(
      (item) => item.service === folder.dataset.service,
    );
    const selected = projects.find(
      (item) => hash === indexPath + "/" + item.slug,
    );
    project = selected ?? projects[0];
    selection = projects.indexOf(project);
    frame = 0;
    view.classList.toggle("empty", !project);
    view.classList.toggle("single", project?.frames.length === 1);
    if (index.dataset.service !== folder.dataset.service) {
      index.replaceChildren();
      index.dataset.service = folder.dataset.service;
      projects.forEach((item, i) => {
        const thumb = document.createElement("button");
        thumb.setAttribute("aria-label", item.title);
        thumb.append(media(item.frames[0], "thumb"), item.title);
        thumb.onclick = () => selectProject(i);
        index.append(thumb);
      });
    }
    if (!project) {
      reel.replaceChildren();
      title.textContent = "";
      copy.querySelector("small")!.textContent = folder.textContent!.trim();
      copy.querySelector("h2")!.textContent = "No projects yet";
      copy.querySelector("p")!.textContent = "";
      back.focus({ preventScroll: true });
      return;
    }
    const offsets = project.frames.length === 1 ? [0] : [-2, -1, 0, 1, 2];
    reel.replaceChildren(
      ...offsets.map((offset) => {
        const button = card(offset);
        position(button, offset);
        return button;
      }),
    );
    update();
    back.focus({ preventScroll: true });
  }

  folders.forEach((button) => {
    button.onclick = () => {
      history.pushState(
        { fromPortfolio: true },
        "",
        "#" + button.dataset.service,
      );
      show();
    };
  });
  back.onclick = () => {
    if (history.state?.fromPortfolio) history.back();
    else {
      history.replaceState(null, "", location.pathname + location.search);
      show();
    }
  };
  controls[0].onclick = () => step(-1);
  controls[1].onclick = () => step(1);
  window.addEventListener("popstate", show);
  window.addEventListener("keydown", (event) => {
    if (
      view.inert ||
      preview.open ||
      event.altKey ||
      event.metaKey ||
      event.ctrlKey
    )
      return;
    if (event.key === "Escape") back.click();
    else if (
      ["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"].includes(event.key)
    ) {
      event.preventDefault();
      step(["ArrowDown", "ArrowRight"].includes(event.key) ? 1 : -1);
    }
  });
  view.addEventListener(
    "wheel",
    (event) => {
      if (event.ctrlKey || !event.deltaY || view.inert) return;
      // A trackpad can send momentum events long after the fingers lift.
      // Count the entire burst, including its tiny tail, as a single gesture.
      const now = performance.now();
      if (now - lastWheel > 220) {
        wheelDistance = 0;
        advanced = index.contains(event.target as Node);
      }
      lastWheel = now;
      if (advanced) return;
      wheelDistance += event.deltaY * (event.deltaMode === 0 ? 1 : 32);
      if (Math.abs(wheelDistance) < 16) return;
      advanced = true;
      step(Math.sign(wheelDistance));
    },
    { passive: true },
  );
  let startY = 0;
  view.ontouchstart = (e) => {
    startY = e.touches[0].clientY;
  };
  view.ontouchend = (e) => {
    const distance = startY - e.changedTouches[0].clientY;
    if (!index.contains(e.target as Node) && Math.abs(distance) > 30)
      step(Math.sign(distance));
  };
  show();
  view.hidden = false;
}
