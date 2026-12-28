import { useEffect, useRef } from "react";
import { handRenderer } from "./handRenderer";

// Stable origins and arrival times let reverse scrolling retrace each path.
function createPaths(points: Float32Array) {
  let seed = 157;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  return Array.from({ length: points.length / 3 }, (_, i) => {
    const offsetX = (random() + random() - 1) * 54;
    const offsetY = (random() + random() - 1) * 42;
    const arrival = 0.48 + random() * 0.52;
    const phaseX = random() * Math.PI * 2;
    const light = points[i * 3 + 2] / 231;
    const wave = Math.sin(phaseX);
    return {
      // Scatter around the moving hand in reference-image coordinates.
      offsetX,
      offsetY,
      arrival,
      phaseX,
      light,
      depth: 0.92 + 0.08 * light + 0.025 * wave,
      intensity: Math.pow(light, 0.85) * 1.26,
      push: 1.08 + 0.09 * wave,
      phaseY: random() * Math.PI * 2,
      speedX: 0.28 + random() * 0.46,
      speedY: 0.24 + random() * 0.41,
    };
  });
}

// Rotate around each palm so the wrist and fingers drift as a unit.
function floatingPose(time: number, left: boolean, reduced: boolean) {
  const pivotX = left ? 205 : 990;
  const pivotY = left ? 460 : 334;
  const phase = left
    ? (time * 2 * Math.PI) / 18
    : (time * 2 * Math.PI) / 23 + 2.4;
  const amplitude = reduced ? 0 : 1;
  const tilt = amplitude * 0.021 * Math.sin(phase * 0.78 + 0.6);
  const sin = Math.sin(tilt);
  const cos = Math.cos(tilt);
  return {
    sin,
    cos,
    x:
      pivotX * (1 - cos) +
      pivotY * sin +
      amplitude * 8 * Math.cos(phase * 0.69),
    y: pivotY * (1 - cos) - pivotX * sin + amplitude * 14 * Math.sin(phase),
  };
}

// Each point stores x, y and brightness sampled from one of the two hands.
export default function ParticleHands({
  onProgress,
}: {
  onProgress: React.RefObject<(value: number) => void>;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!;
    let vertices = new Float32Array(0);
    let ratio = 1;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const controller = new AbortController();
    let points = new Float32Array(0);
    let paths = createPaths(points);
    // Each particle has its own displacement and velocity relative to the hand.
    let motion = new Float32Array(0);
    let pointer: { x: number; y: number } | null = null;
    function track(event: PointerEvent) {
      if (event.isPrimary && !reduced.matches) {
        pointer = { x: event.clientX, y: event.clientY };
      }
    }
    function leave() {
      pointer = null;
    }
    function release(event: PointerEvent) {
      if (event.pointerType !== "mouse") leave();
    }
    let frame = 0;
    let last = -100;
    let width = 0,
      height = 0;
    let progress = 0;
    let view = 0;
    let previous = -1;

    // Pre-render a luminous dot once and reuse it across the cloud.
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 32;
    const brush = sprite.getContext("2d")!;
    const glow = brush.createRadialGradient(16, 16, 0, 16, 16, 16);
    glow.addColorStop(0, "#e4bdff");
    glow.addColorStop(0.26, "#b979fd");
    glow.addColorStop(0.48, "#8d4cff88");
    glow.addColorStop(1, "#5534e100");
    brush.fillStyle = glow;
    brush.fillRect(0, 0, 32, 32);
    const renderer = handRenderer(el, sprite);

    function resize() {
      motion.fill(0);
      leave();
      width = el.clientWidth;
      height = el.clientHeight;
      ratio = Math.min(2, devicePixelRatio);
      el.width = Math.round(width * ratio);
      el.height = Math.round(height * ratio);
      previous = -1;
      update();
    }

    function draw(now: number) {
      frame = 0;
      if (view <= 0 || !points.length) return;
      if (!reduced.matches) frame = requestAnimationFrame(draw);
      if (previous === view && now - last < (pointer ? 12 : 32)) return;
      const dt = Math.min(0.04, (now - last) / 1000);
      const damping = Math.exp(-dt * 13);
      previous = view;
      last = now;
      let end = 0;
      const time = reduced.matches ? 0 : now * 0.001;
      const scale = Math.min(
        (width / 1163) * (width < height ? 1.26 : 1.02),
        height / 425,
      );
      const distance = (1 - view) * Math.min(width * 0.15, scale * 165);
      const radius = Math.max(
        23,
        Math.min(48, Math.min(width, height) * 0.046),
      );
      const centerY = height * (width < height ? 0.78 : 0.71);
      const robot = floatingPose(time, true, reduced.matches);
      const human = floatingPose(time, false, reduced.matches);
      for (let j = 0; j < points.length; j += 3) {
        const path = paths[j / 3];
        const { light, depth, phaseX: phase } = path;
        const x = points[j],
          y = points[j + 1];
        if (!light) continue;
        const side = x < 600 ? -1 : 1;
        const pose = side < 0 ? robot : human;
        const rotatedX = x * pose.cos - y * pose.sin + pose.x;
        const rotatedY = x * pose.sin + y * pose.cos + pose.y;
        const perspective = depth / (depth + 0.12 * (1 - view));
        const handX =
          width / 2 +
          ((rotatedX - 595) * scale + side * distance) * perspective;
        const handY =
          centerY +
          ((rotatedY - 373) * scale - side * distance * 0.17) * perspective;
        const scatter =
          Math.max(0, 1 - view / path.arrival) * (1 - 0.65 * light);
        const drift = scale * (1.05 - 0.7 * light + 3 * scatter);
        let px =
          handX +
          path.offsetX * scale * scatter +
          drift * Math.sin(phase + time * path.speedX);
        let py =
          handY +
          path.offsetY * scale * scatter +
          drift * Math.cos(path.phaseY + time * path.speedY);
        const index = (j / 3) * 4;
        let targetX = 0,
          targetY = 0;
        if (pointer) {
          const dx = px - pointer.x,
            dy = py - pointer.y;
          const separation = Math.sqrt(dx * dx + dy * dy);
          if (separation < radius * 1.6) {
            const push = Math.max(0, radius * path.push - separation * 0.77);
            const angle = Math.atan2(dy, dx) + 0.21 * Math.sin(phase + time);
            targetX = Math.cos(angle) * push;
            targetY = Math.sin(angle) * push;
          }
        }
        // Damped springs let the rim disperse smoothly after a sweep.
        motion[index + 2] =
          (motion[index + 2] + (targetX - motion[index]) * 320 * dt) * damping;
        motion[index + 3] =
          (motion[index + 3] + (targetY - motion[index + 1]) * 320 * dt) *
          damping;
        motion[index] += motion[index + 2] * dt;
        motion[index + 1] += motion[index + 3] * dt;
        px += motion[index];
        py += motion[index + 1];
        if (px < -6 || px > width + 6 || py < -6 || py > height + 6) continue;
        const glowBoost =
          (Math.abs(motion[index]) + Math.abs(motion[index + 1])) / radius;
        const diameter =
          Math.max(1.45, scale * (2.15 + 1.25 * light)) *
          perspective *
          (1 - 0.22 * scatter);
        vertices[end++] = px;
        vertices[end++] = py;
        vertices[end++] = diameter;
        vertices[end++] = Math.min(
          1,
          path.intensity *
            (0.89 + 0.08 * Math.sin(phase + time * path.speedY) + glowBoost),
        );
      }
      renderer.draw(vertices, end, ratio);
    }

    function update(value = progress) {
      progress = value;
      if (view > 0 && progress <= 0.15) motion.fill(0);
      view = reduced.matches
        ? Number(progress >= 0.5)
        : Math.min(1, Math.max(0, (progress - 0.15) / 0.85));
      el.style.opacity = String(points.length ? Math.min(1, view * 3) : 0);
      if (view > 0 && !frame) frame = requestAnimationFrame(draw);
    }
    onProgress.current = update;
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    fetch(import.meta.env.BASE_URL + "hands.bin", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw Error("Hand particles unavailable");
        return response.arrayBuffer();
      })
      .then((data) => {
        if (!controller.signal.aborted) {
          points = new Float32Array(new Uint16Array(data));
          paths = createPaths(points);
          // Break up the robot's sampled rows, even once the scatter settles.
          // Seeded offsets keep the same fine grain when returning to the hands.
          for (let j = 0; j < points.length; j += 3) {
            if (points[j] >= 600) continue;
            const path = paths[j / 3];
            points[j] += path.offsetX / 11;
            points[j + 1] += path.offsetY / 9;
          }
          motion = new Float32Array((points.length / 3) * 4);
          vertices = new Float32Array(motion.length);
          // Compile the GPU draw pipeline while the hands are still hidden.
          if (!view) {
            vertices[2] = 1;
            renderer.draw(vertices, 4, ratio);
          }
          update();
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) console.error(error);
      });
    const options = { signal: controller.signal };
    window.addEventListener("pointermove", track, options);
    window.addEventListener("pointerdown", track, options);
    window.addEventListener("pointerup", release, options);
    window.addEventListener("pointercancel", leave, options);
    document.documentElement.addEventListener("pointerleave", leave, options);
    window.addEventListener("blur", leave, options);

    reduced.addEventListener("change", resize);
    return () => {
      controller.abort();
      cancelAnimationFrame(frame);
      renderer.dispose();
      observer.disconnect();
      onProgress.current = () => {};
      reduced.removeEventListener("change", resize);
    };
  }, [onProgress]);
  return (
    <canvas
      className="hands fixed inset-0 pointer-events-none"
      ref={canvas}
      role="img"
      aria-label="A robotic hand reaches up from the left toward a human hand on the right."
    />
  );
}
