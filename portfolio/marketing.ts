import { catalog, type Frame } from "./projects";
import { deckIndex, galleryWheel, swipeDirection } from "../src/deck-input";
import "./marketing.css";

function asset(file: string, width = 1600) {
  if (!file.startsWith("https://res.cloudinary.com/")) {
    return import.meta.env.BASE_URL + "portfolio/marketing/" + file;
  }
  const format = file.endsWith(".mp4") ? "f_mp4" : "f_auto";
  // This screen recording has player controls baked into the opening and ending.
  // Deliver its uninterrupted loop without modifying the original upload.
  const trim = file.endsWith("/video-b09f3694-9586-4921-8409-0577542d8962.mp4")
    ? "so_3.4,du_5/"
    : "";
  return file.replace(
    "/upload/",
    `/upload/${trim}c_limit,w_${width},q_auto,${format}/`,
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
  const title = view.querySelector<HTMLElement>(".work-title")!;
  const lettering = document.createElement("span");
  title.append(lettering);
  // Fit each title across the space behind the media as fonts and viewports change.
  const fitTitle = () => {
    if (!lettering.offsetWidth) return;
    lettering.style.scale = String(
      0.92 * Math.min(1, title.clientWidth / lettering.offsetWidth),
    );
  };
  const observer = new ResizeObserver(fitTitle);
  observer.observe(title);
  observer.observe(lettering);
  const copy = view.querySelector<HTMLElement>(".work-copy")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const preview = document.querySelector<HTMLDialogElement>("#work-preview")!;
  let project = projects[0];
  let selection = 0;
  let frame = 0;
  let wheel = galleryWheel(step);
  let startY: number | undefined;
  const stepDuration = 940;
  view.style.setProperty("--step-time", stepDuration + "ms");
  let titleTimer = 0;
  preloadGallery();

  function applyCrop(
    media: HTMLImageElement | HTMLVideoElement,
    crop: Frame["crop"],
  ) {
    if (!crop) return;
    const position = `${crop.x}% ${crop.y}%`;
    media.style.objectFit = crop.fit ? "contain" : "cover";
    media.style.objectPosition = crop.fit ? "center" : position;
    media.style.transformOrigin = position;
    media.style.scale = crop.fit ? "1" : String(crop.zoom);
  }

  function media(item: Frame, mode: "poster" | "full" | "thumb" = "poster") {
    const width = mode === "thumb" ? 160 : mode === "full" ? 1600 : 900;
    const image = new Image();
    image.src = asset(item.image, width);
    image.alt = item.alt;
    image.draggable = false;
    if (mode === "poster") applyCrop(image, item.crop);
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

  function attachClip(button: HTMLButtonElement, item: Frame) {
    const source = videos.get(asset(item.video!, 900))!;
    const clip = source.parentNode
      ? (source.cloneNode() as HTMLVideoElement)
      : source;
    clip.defaultMuted = clip.muted = clip.loop = clip.playsInline = true;
    clip.disablePictureInPicture = clip.disableRemotePlayback = true;
    clip.setAttribute("aria-hidden", "true");
    applyCrop(clip, item.crop);
    clip.onplaying = () => clip.classList.add("playing");
    clip.onpause = () => clip.classList.remove("playing");
    button.append(clip);
  }

  function playVisible() {
    if (view.inert || document.hidden) return;
    reel.querySelectorAll("video").forEach((video) => {
      if (video.paused && !video.closest("[inert]")) {
        video.play().catch(() => {}); // Retry blocked playback on the next interaction.
      }
    });
  }
  function pauseClips() {
    reel.querySelectorAll("video").forEach((video) => video.pause());
  }
  view.addEventListener("pointerdown", playVisible);
  document.addEventListener("visibilitychange", () =>
    document.hidden ? pauseClips() : playVisible(),
  );

  const radius = 3;
  function card(i: number) {
    const item = project.frames[i];
    const row = document.createElement("div");
    row.className = "work-row";
    const label = document.createElement("div");
    label.className = "row-caption";
    label.setAttribute("aria-hidden", "true");
    const name = document.createElement("span");
    name.textContent = item.title;
    label.append(name, number(i));
    const button = document.createElement("button");
    button.className = "work-card";
    button.type = "button";
    row.append(label, button);
    button.append(media(item));
    button.onclick = () => {
      if (i !== frame) return step(i - frame);
      if (item.video) return;
      preview.append(media(item, "full"));
      preview.showModal();
    };
    position(row, i - frame);
    return row;
  }

  function position(row: HTMLElement, offset: number) {
    row.dataset.slot = String(Math.max(-radius, Math.min(radius, offset)));
    const button = row.querySelector("button")!;
    const item = project.frames[frame + offset];
    const centeredVideo = !!item.video && offset === 0;
    row.inert = Math.abs(offset) >= radius;
    if (row.inert && item.video) button.querySelector("video")?.pause();
    button.tabIndex = offset === 0 && !centeredVideo ? 0 : -1;
    button.disabled = centeredVideo;
    button.setAttribute(
      "aria-label",
      (offset ? "View " : centeredVideo ? "" : "Enlarge ") + item.alt,
    );
    if (item.video && !row.inert && !button.querySelector("video"))
      attachClip(button, item);
  }

  function update() {
    Array.from(index.children).forEach((thumb, i) => {
      thumb.setAttribute("aria-current", String(i === selection));
    });
    const item = project.frames[frame];
    copy.querySelector("small")!.textContent = project.title;
    copy.querySelector("h2")!.textContent = item.title;
    copy.querySelector("p")!.textContent = item.caption;
    lettering.textContent = item.title;
    fitTitle();
    if (!reduced.matches) {
      copy.animate(
        [
          { opacity: 0, transform: "translateY(12px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 460, easing: "ease-out" },
      );
    }
  }

  function step(direction: number) {
    if (!project || view.inert) return;
    view.classList.toggle("scrolling-down", direction > 0);
    const next = deckIndex(frame, project.frames.length, direction);
    if (next === frame) return;
    const focused = reel.contains(document.activeElement);
    frame = next;
    reel
      .querySelectorAll<HTMLElement>(".work-row")
      .forEach((row, i) => position(row, i - frame));
    playVisible();
    if (focused)
      reel.querySelectorAll("button")[frame].focus({ preventScroll: true });
    // The lettering switches when the new row crosses the central baseline.
    clearTimeout(titleTimer);
    if (reduced.matches) update();
    else titleTimer = window.setTimeout(update, stepDuration * 0.4);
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
    pauseClips();
    clearTimeout(titleTimer);
    wheel = galleryWheel(step);
    startY = undefined;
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
    view.classList.remove("scrolling-down");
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
      lettering.textContent = "";
      copy.querySelector("small")!.textContent = folder.textContent!.trim();
      copy.querySelector("h2")!.textContent = "No projects yet";
      copy.querySelector("p")!.textContent = "";
      back.focus({ preventScroll: true });
      return;
    }
    reel.replaceChildren();
    project.frames.forEach((_, i) => reel.append(card(i)));
    playVisible();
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
  window.addEventListener(
    "wheel",
    (event) => {
      if (view.inert || preview.open) return;
      if (
        index.contains(event.target as Node) &&
        index.scrollHeight > index.clientHeight
      )
        return;
      wheel(event);
    },
    { passive: false, capture: true },
  );
  view.ontouchstart = (e) => {
    startY = e.touches.length === 1 ? e.touches[0].clientY : undefined;
  };
  view.ontouchend = (e) => {
    if (startY === undefined) return;
    const distance = startY - e.changedTouches[0].clientY;
    startY = undefined;
    const direction = swipeDirection(distance);
    if (direction && !index.contains(e.target as Node)) step(direction);
  };
  show();
  view.hidden = false;
}
