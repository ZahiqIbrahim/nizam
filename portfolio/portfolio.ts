import "@fontsource-variable/manrope/index.css";
import "@fontsource/bodoni-moda/latin-900.css";
import { services } from "../src/services";
import { waveY, wordmarkPaths } from "../src/wordmark";
import "../src/glass-buttons.css";
import "./portfolio.css";
import { setupGallery } from "./marketing";

const adminLogin = document.querySelector<HTMLAnchorElement>("#admin-login")!;
const adminUrl = import.meta.env.VITE_ADMIN_URL?.trim();
if (adminUrl?.startsWith("https://")) {
  adminLogin.href = adminUrl;
  adminLogin.setAttribute("aria-label", "Portfolio admin sign-in");
}

const back = document.querySelector<HTMLAnchorElement>("#back")!;
document.querySelectorAll(".projects > span").forEach((caption) => {
  caption.replaceChildren(...Array.from(caption.textContent!, (letter, i) => {
    const span = document.createElement("span");
    span.textContent = letter;
    span.style.animationDelay = `${i * 0.115}s`;
    return span;
  }));
});

// Restore the previous scroll position when arriving from the main page.
const fromHome = document.referrer.split(/[?#]/)[0] === back.href && history.length > 1;
let departure: Animation | undefined;
document.querySelectorAll<HTMLAnchorElement>("a[data-return]").forEach((link) => {
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (departure) return;
    const navigate = () => fromHome ? history.back() : location.assign(link.href);
    if (reduced.matches) return navigate();
    departure = document.body.animate(
      [{ opacity: 1 }, { opacity: 0 }],
      { duration: 280, easing: "ease-in", fill: "forwards" },
    );
    departure.onfinish = navigate;
  });
});
window.addEventListener("pageshow", () => {
  departure?.cancel();
  departure = undefined;
});

// Only the central lettering is shared with the homepage, without the side flares.
const wordmark = document.querySelector("#wordmark")!;
wordmark.innerHTML = wordmarkPaths
  .map((path, i) => {
    const dot = i === 1 ? " M107 -23a16 16 0 1 0 32 0a16 16 0 1 0 -32 0" : "";
    return `<g>
    <defs><path id="glyph-${i}" d="${path}${dot}" /></defs>
    <use href="#glyph-${i}" />
    <use href="#glyph-${i}" />
  </g>`;
  })
  .join("");
let lines = "";
for (let row = -16; row < 38; row++) {
  for (let x = 0; x <= 480; x += 3) {
    lines += `${x ? "L" : "M"}${x} ${waveY(x, row, 0).toFixed(2)}`;
  }
}
document.querySelector("#waves path")!.setAttribute("d", lines);

const track = document.querySelector<HTMLElement>("#track")!;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const items = services.flatMap(({ title, items }) =>
  items.map((name) => ({
    name,
    group: title.toLowerCase().replaceAll(" ", "-"),
  })),
);
const count = items.length;
const wrap = (index: number) => ((index % count) + count) % count;
const initial = new URLSearchParams(location.search).get("service");
let selected = Math.max(
  0,
  items.findIndex(({ group }) => group === initial),
);
let timer: number | undefined;

// Repeat the subservices beyond the viewport for a seamless upward loop.
const radius = count + 10;
const rows = Array.from({ length: 2 * radius + 1 }, (_, i) => {
  const row = document.createElement("div");
  row.className = "service";
  row.innerHTML = "<span></span>";
  if (i === radius) row.classList.add("center");
  track.append(row);
  return row;
});

function render(advance = false) {
  if (advance) selected = wrap(selected + 1);
  rows.forEach((row, i) => {
    const offset = i - radius;
    const index = wrap(selected + offset);
    row.firstElementChild!.textContent = items[index].name;
  });
  if (reduced.matches) return;
  if (advance) {
    const height = rows[radius].getBoundingClientRect().height;
    rows[radius - 1].animate(
      [{ color: "var(--ink)" }, { color: "var(--muted)" }],
      { duration: 500, easing: "ease-in" },
    );
    track.animate(
      [
        { transform: `translateY(${height}px)` },
        { transform: "translateY(0)" },
      ],
      { duration: 720, easing: "cubic-bezier(.65,0,.18,1)" },
    );
  }
  const label = rows[radius].firstElementChild!;
  label.getAnimations().forEach((animation) => animation.cancel());
  label.animate(
    [
      { backgroundPosition: "100% center" },
      { backgroundPosition: "0% center" },
    ],
    { duration: 680, delay: advance ? 220 : 0, fill: "backwards" },
  );
}

function schedule() {
  clearInterval(timer);
  if (!reduced.matches && !document.hidden && !document.querySelector("main")!.inert) {
    timer = window.setInterval(() => render(true), 2000);
  }
}

const folders = document.querySelector("#folders")!;
for (const service of services) {
  const button = document.createElement("button");
  button.type = "button";
  button.innerHTML = `
    <span class="folder-title"></span>
    <span class="folder" aria-hidden="true">
      <span class="sheet"></span>
      <span class="sheet"></span>
      <span class="sheet"></span>
      <span class="pocket"></span>
    </span>`;
  button.querySelector(".folder-title")!.textContent = service.title;
  folders.append(button);
  button.dataset.service = service.title.toLowerCase().replaceAll(" ", "-");
}
setupGallery(folders.querySelectorAll("button"), schedule);

reduced.onchange = () => {
  track
    .getAnimations({ subtree: true })
    .forEach((animation) => animation.cancel());
  schedule();
};
document.addEventListener("visibilitychange", schedule);
render();
schedule();
