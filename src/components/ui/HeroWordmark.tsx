import { useLayoutEffect, useRef, type RefObject } from "react";

// The title's layout box is 480 x 140, including the dot above the baseline.
export const dotCenter = { x: 123 / 480, y: 17 / 140 };
const letters = [
  "M0 96V6H30V16C48 -6 94 -2 94 41V96H63V47C63 22 31 22 31 47V96Z",
  "M108 6H138V96H108Z",
  "M149 6H232V30L191 70H233V96H147V72L188 32H149Z",
  "M312 6H342V96H312V87C285 112 239 95 239 51C239 7 285 -10 312 15Z M270 51A21 22 0 1 0 312 51A21 22 0 1 0 270 51Z",
  "M354 96V6H383V16C394 0 418 0 430 17C447 -4 480 0 480 39V96H452V45C452 25 431 25 431 45V96H403V45C403 25 383 25 383 45V96Z",
].join(" ");

// Store geometry in logo coordinates so it survives viewport and DPR changes.
function traceFlow(strength: number) {
  const { sin, cos, exp } = Math;
  function fan(side: number) {
    const right = side > 0;
    const power = (right ? 1 : 0.74) + strength * 1.25;
    const reach = 115 + 40 * strength;
    const curve = new Path2D();
    for (let j = -20; j <= 20; j++) {
      const q = j / 20;
      for (let s = -44; s <= reach; s += 2) {
        const t = Math.max(0, s + 26) / reach;
        let x = s;
        let y =
          44 * q +
          power *
            (q * 80 * t * t +
              12 *
                sin(5 * t + q * 2 + side + strength * 3) *
                Math.min(1, t * 2));
        for (const sign of [-1, 1]) {
          const a = x - 64,
            b = y - sign * (69 + strength * 23);
          const angle =
            sign * power * (right ? 1 : 0.8) * exp(-(a * a + b * b) / 2600);
          x += a * (cos(angle) - 1) - b * sin(angle);
          y += b * (cos(angle) - 1) + a * sin(angle);
        }
        if (s === -44) curve.moveTo(x, y);
        else curve.lineTo(x, y);
      }
    }
    return curve;
  }
  const lines = new Path2D();
  for (let j = -16; j < 38; j++) {
    for (let x = 0; x <= 480; x += 3) {
      const y =
        j * 3.3 +
        7 * sin(x * 0.042 + j * 0.1) +
        6 * cos(x * 0.072 - j * 0.09 + strength * 2);
      if (!x) lines.moveTo(x, y);
      else lines.lineTo(x, y);
    }
  }
  return { left: fan(-1), right: fan(1), lines };
}

function drawFlow(
  ctx: CanvasRenderingContext2D,
  strength: number,
  type: Path2D,
  dot: Path2D,
  lettering: HTMLCanvasElement,
  paths: ReturnType<typeof traceFlow>,
) {
  const { sin, abs } = Math;
  ctx.clearRect(-160, -120, 800, 340);
  function bloom(x: number, y: number, rx: number, ry: number, color: string) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    glow.addColorStop(0, color);
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  // Trace a fan of streamlines through a spreading jet on each side.
  // Opposite vortices roll the outer filaments back into the flow.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side < 0 ? 0 : 480, 51);
    ctx.scale(side * (innerWidth <= 760 ? 0.78 : 1), 1);
    const right = side > 0;
    const power = (right ? 1 : 0.74) + strength * 1.25;
    const reach = 115 + 40 * strength;
    ctx.globalCompositeOperation = "lighter";
    bloom(14, 0, 145, 84 * power, "#5534e1a0");
    bloom(27, -17 * power, 92, 61 * power, right ? "#ff63e79a" : "#b979fd75");
    bloom(36, 48 * power, 90, 61 * power, "#335eff87");
    const fade = ctx.createLinearGradient(-44, 0, reach, 0);
    fade.addColorStop(0, "#c4d5ff00");
    fade.addColorStop(0.19, "#ffeaffb0");
    fade.addColorStop(0.35, "#d19bff96");
    fade.addColorStop(0.7, "#807aff42");
    fade.addColorStop(1, "#5962ff00");
    ctx.strokeStyle = fade;
    ctx.lineWidth = 0.8 + strength * 0.45;
    ctx.stroke(side < 0 ? paths.left : paths.right);
    bloom(0, 0, 47, 67, "#e4bdffbf");
    bloom(2, 0, 23, 52, "#fff4ffbb");
    ctx.restore();
  }

  // Close, offset contours give the strokes a fine interference texture.
  ctx.save();
  ctx.resetTransform();
  ctx.drawImage(lettering, 0, 0);
  ctx.restore();
  ctx.save();
  ctx.lineWidth = 0.6;
  for (let n = -5; n <= 5; n++) {
    ctx.save();
    ctx.translate(n * 2.75, 3 * sin(n * 0.7 + strength * 2));
    ctx.strokeStyle = "rgba(175,190,255," + (0.32 - 0.05 * abs(n)) + ")";
    ctx.stroke(type);
    ctx.strokeStyle = "rgba(255,224,106," + (0.32 - 0.05 * abs(n)) + ")";
    ctx.stroke(dot);
    ctx.restore();
  }
  ctx.lineWidth = 0.67;
  for (const [shape, ink] of [
    [type, "#5440bc51"],
    [dot, "#98470085"],
  ] as const) {
    ctx.save();
    ctx.clip(shape, "evenodd");
    ctx.strokeStyle = ink;
    ctx.stroke(paths.lines);
    ctx.restore();
  }
  ctx.restore();
  bloom(0, 51, 38, 70, "#fff2ffb0");
  bloom(480, 51, 34, 70, "#fff2ffcb");
  ctx.save();
  ctx.globalCompositeOperation = "destination-in";
  const edge = ctx.createLinearGradient(0, -120, 0, 220);
  edge.addColorStop(0, "transparent");
  edge.addColorStop(0.22, "black");
  edge.addColorStop(0.78, "black");
  edge.addColorStop(1, "transparent");
  ctx.fillStyle = edge;
  ctx.fillRect(-160, -120, 800, 340);
  ctx.restore();
}

export default function HeroWordmark({
  onProgress,
}: {
  onProgress: RefObject<(value: number) => void>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d")!;
    const type = new Path2D(letters);
    const dot = new Path2D();
    dot.arc(123, -23, 16, 0, Math.PI * 2);
    const lettering = document.createElement("canvas");
    // A bounded cache avoids retaining dozens of full-resolution bitmaps.
    const frames = new Map<number, ReturnType<typeof traceFlow>>();
    let last = -1;
    function paint(value: number) {
      if (value > 0.43) return;
      const strength = Math.round(Math.min(1, value / 0.34) * 96) / 96;
      const width = Math.round(el.clientWidth * Math.min(devicePixelRatio, 2));
      if (last === strength && width === el.width) return;
      last = strength;
      if (lettering.width !== width || el.width !== width || !frames.size) {
        el.width = width;
        el.height = Math.round((width * 340) / 800);
        const ratio = width / 800;
        ctx.setTransform(ratio, 0, 0, ratio, 160 * ratio, 120 * ratio);
        // The fills and blurred shadows only change when the canvas resizes.
        lettering.width = width;
        lettering.height = el.height;
        const ink = lettering.getContext("2d")!;
        ink.setTransform(ctx.getTransform());
        ink.shadowColor = "#706eff";
        ink.shadowBlur = width * 0.009;
        ink.fillStyle = "#fffaff";
        ink.fill(type, "evenodd");
        ink.shadowColor = "#ffbd23";
        ink.fillStyle = "#ffdf38";
        ink.fill(dot);
      }
      let paths = frames.get(strength);
      if (!paths) {
        paths = traceFlow(strength);
        if (frames.size >= 32) frames.delete(frames.keys().next().value!);
        frames.set(strength, paths);
      }
      drawFlow(ctx, strength, type, dot, lettering, paths);
    }
    onProgress.current = paint;
    paint(0);
    return () => {
      onProgress.current = () => {};
    };
  }, [onProgress]);
  return (
    <h1 className="hero-wordmark" aria-label="Nizam">
      <canvas ref={canvas} aria-hidden="true" />
    </h1>
  );
}
