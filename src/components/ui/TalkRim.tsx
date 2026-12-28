import { useEffect, useRef } from "react";

export default function TalkRim() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const surface = canvas.current!;
    const context = surface.getContext("2d");
    if (!context) return;
    const ctx = context;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const spectrum = new Image();
    let frame = 0;
    let last = -1;
    let colors: Uint8ClampedArray;

    // Each row holds the colors around the reference rim at one instant.
    function draw(time: number) {
      if (!motion.matches) frame = requestAnimationFrame(draw);
      const row = motion.matches
        ? 30
        : Math.floor(((time % 10_000) / 10_000) * spectrum.height);
      if (row === last) return;
      last = row;
      const { width, height } = surface;
      const pad = 24;
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      const path = new Path2D();
      for (const inset of [pad - 2.75, pad + 2.75]) {
        path.roundRect(
          inset,
          inset,
          width - inset * 2,
          height - inset * 2,
          height,
        );
      }
      ctx.clip(path, "evenodd");
      ctx.translate(width / 2, height / 2);
      ctx.scale((width - 2 * pad) / (height - 2 * pad), 1);
      const gradient = ctx.createConicGradient(0, 0, 0);
      for (let i = 0; i <= spectrum.width; i++) {
        const k = (row * spectrum.width + (i % spectrum.width)) * 4;
        gradient.addColorStop(
          i / spectrum.width,
          `rgb(${colors[k]} ${colors[k + 1]} ${colors[k + 2]})`,
        );
      }
      ctx.fillStyle = gradient;
      ctx.fillRect(-width, -height, width * 2, height * 2);
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.72;
      ctx.filter = "blur(8px)";
      ctx.drawImage(surface, 0, 0);
      ctx.restore();
    }
    function restart() {
      cancelAnimationFrame(frame);
      surface.width = surface.clientWidth * 2;
      surface.height = surface.clientHeight * 2;
      last = -1;
      draw(performance.now());
    }
    const observer = new ResizeObserver(restart);
    spectrum.onload = () => {
      surface.width = spectrum.width;
      surface.height = spectrum.height;
      ctx.drawImage(spectrum, 0, 0);
      colors = ctx.getImageData(0, 0, spectrum.width, spectrum.height).data;
      observer.observe(surface);
      motion.addEventListener("change", restart);
      restart();
    };
    spectrum.src = import.meta.env.BASE_URL + "talk-spectrum.png";
    return () => {
      spectrum.onload = null;
      observer.disconnect();
      motion.removeEventListener("change", restart);
      cancelAnimationFrame(frame);
    };
  }, []);
  return <canvas ref={canvas} className="talk-rim" aria-hidden="true" />;
}
