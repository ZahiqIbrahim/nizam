import { useEffect, useRef } from "react";

// Red and green encode the horizontal and vertical backdrop sample offsets.
const scale = 128;
function lensMap(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const map = ctx.createImageData(width, height);
  const radius = height / 2;
  const straight = width / 2 - radius;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x + 0.5 - width / 2;
      const dy = y + 0.5 - radius;
      // Distance from the pill's center line, including its round end caps.
      const cap = dx - Math.max(-straight, Math.min(straight, dx));
      const r = Math.min(1, Math.hypot(cap, dy) / radius);
      const rim = 0.58 * r ** 6;
      const i = (y * width + x) * 4;
      map.data[i] = 255 * (0.5 - (dx / 11 + cap * rim) / scale);
      map.data[i + 1] = 255 * (0.5 - (dy / 11 + dy * rim) / scale);
      map.data[i + 3] = 255;
    }
  }
  ctx.putImageData(map, 0, 0);
  return canvas.toDataURL();
}

export default function NavGlass() {
  const image = useRef<SVGFEImageElement>(null);
  useEffect(() => {
    const target = image.current!;
    const header = target.closest("header")!;
    const observer = new ResizeObserver(() => {
      const map = lensMap(header.offsetWidth, header.offsetHeight);
      if (map) target.setAttribute("href", map);
    });
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute">
      <defs>
        <filter
          id="nav-glass"
          x="0"
          y="0"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          <feImage ref={image} preserveAspectRatio="none" result="lens" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="lens"
            scale={scale}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
}
