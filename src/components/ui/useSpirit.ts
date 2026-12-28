import { dotCenter } from "./HeroWordmark";
import { useRef } from "react";

const clamp = (n: number) => Math.max(0, Math.min(1, n));
type Point = { x: number; y: number };

// Reserve a short stretch of scroll on both sides of each heading.
// The home dot still releases immediately on the first scroll.
export function spiritPosition(value: number) {
  const section = Math.floor(value);
  const departure = section === 0 ? 0 : 0.14;
  const t = clamp((value - section - departure) / (0.86 - departure));
  return section + t * t * (3 - 2 * t);
}

// Render the largest glow once, then scale the same texture along the path.
function glowTexture() {
  const texture = document.createElement("canvas");
  const radius = 192;
  texture.width = texture.height = 2 * radius;
  const ctx = texture.getContext("2d")!;
  ctx.translate(radius, radius);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  for (const [stop, color] of [
    [0, "#ffffff"],
    [0.064, "#ffffec"],
    [0.105, "#fff990"],
    [0.16, "#ffdf38dc"],
    [0.31, "#ffc40077"],
    [0.58, "#ffad0030"],
    [1, "#ffae0000"],
  ] as const)
    glow.addColorStop(stop, color);
  ctx.fillStyle = glow;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  return texture;
}

const trail = Array.from({ length: 52 }, (_, i) => {
  const k = 52 - i;
  const f = k / 52;
  return {
    f,
    x: Math.sin(k * 83.7),
    y: Math.cos(k * 31.8),
    ink: "rgba(255,223,112," + (1 - f) * 0.94 + ")",
  };
});

// All positions, including the trail, are functions of scroll alone.
export function useSpirit() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const glow = useRef<HTMLCanvasElement | null>(null);
  const targets = useRef<Point[]>([]);
  const sceneHeight = useRef(0);
  function measure(panels: HTMLElement[]) {
    const el = canvas.current!;
    const ratio = Math.min(1.5, devicePixelRatio);
    el.width = Math.round(innerWidth * ratio);
    sceneHeight.current = panels[0].offsetHeight;
    el.height = Math.round(sceneHeight.current * ratio);
    el.getContext("2d")!.setTransform(ratio, 0, 0, ratio, 0, 0);
    targets.current = panels.map((panel) => {
      const mark = panel.querySelector("h1");
      if (mark)
        return {
          x: mark.offsetLeft + mark.offsetWidth * dotCenter.x - innerWidth / 2,
          y:
            mark.offsetTop +
            mark.offsetHeight * dotCenter.y -
            sceneHeight.current / 2,
        };
      const word = panel.querySelector("h2 em");
      if (!(word instanceof HTMLElement)) return { x: 0, y: 0 };
      // The fixed article is the offset parent. Its unprojected coordinates
      // remain stable even while it fades and turns away from the camera.
      return {
        x: word.offsetLeft + word.offsetWidth * 0.5 - innerWidth / 2,
        y: word.offsetTop + word.offsetHeight * 0.54 - sceneHeight.current / 2,
      };
    });
  }
  function draw(value: number, reduced: boolean) {
    if (!targets.current.length) return;
    const el = canvas.current!,
      ctx = el.getContext("2d")!;
    const w = innerWidth,
      h = sceneHeight.current;
    ctx.clearRect(0, 0, w, h);
    if (reduced) return;
    glow.current ??= glowTexture();
    const position = spiritPosition(value);
    const i = Math.min(Math.floor(position), targets.current.length - 2);
    const t = position - i;
    const flight = clamp(Math.min(t, 1 - t) / 0.12);
    const energy = i === 0 && t === 0 ? 1 : 0.78 + 0.22 * flight;
    const small = w <= 760;
    const size = Math.min(w, h);
    const dir = i % 2 ? 1 : -1;
    const arc = Math.min(size * 0.27, 205);
    function anchor(index: number, delta: number) {
      const center = targets.current[index];
      const side =
        !index || small || index === targets.current.length - 1
          ? 0
          : index % 2
            ? -1
            : 1;
      const scale =
        1 / (1 + delta * (delta < 0 ? (index === 0 ? 0.2 : 0.56) : 1.02));
      return {
        x: w / 2 + (center.x + side * w * 0.2) * scale,
        y: h / 2 + center.y * scale,
      };
    }
    // The text keeps moving with the camera even while the light is held.
    const a = anchor(i, i - value),
      b = anchor(i + 1, i + 1 - value);
    function curve(u: number) {
      const wave = Math.sin(Math.PI * u);
      const x = a.x + (b.x - a.x) * u;
      const y = a.y + (b.y - a.y) * u;
      if (i === 0)
        return {
          x: x + wave * w * (small ? 0.24 : 0.19),
          y: y - wave * arc * 0.46,
        };
      return {
        x:
          x +
          dir *
            wave *
            (small ? w * 0.3 : i === 4 ? w * 0.13 : w * 0.042) *
            Math.cos(Math.PI * u),
        y:
          y +
          wave * arc * (i % 2 ? -0.82 : 0.76) +
          Math.sin(2 * Math.PI * u) * arc * 0.27,
      };
    }
    const head = curve(t);
    const unit = Math.min(1.4, Math.max(0.72, size / 790));
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = flight;
    const tailLength = Math.min(0.185, t * 0.94, (1 - t) * 1.6);
    // Taper several curved filaments into the same core, with scattered sparks.
    if (flight > 0)
      for (const { f, x, y, ink } of trail) {
        const p = curve(t - tailLength * f);
        const spread = unit * (4 + f * 26);
        const phase = f * 9 + value * 18;
        for (let j = 0; j < 3; j++) {
          const r = (1 - f) * (j === 0 ? 7 : 2) * unit;
          const shift = j === 0 ? 0 : Math.sin(phase + j * 2.4) * spread * 0.46;
          ctx.fillStyle = j === 0 ? "#ffad001c" : "#ffdf6659";
          ctx.beginPath();
          ctx.arc(p.x + shift * 0.54, p.y + shift, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.arc(
          p.x + spread * x,
          p.y + spread * y,
          unit * (0.55 + 1.1 * (1 - f)),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    ctx.globalAlpha = energy;
    ctx.translate(head.x, head.y);
    const radius =
      unit * (0.38 + 0.62 * energy) * (80 + 11 * Math.sin(t * Math.PI));
    ctx.drawImage(glow.current, -radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }
  return { canvas, measure, draw };
}
