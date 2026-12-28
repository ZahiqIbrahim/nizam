import { useEffect, useRef } from "react";

const bubbles = [
  { color: "purple", size: 68, x: 0.14, y: 0.2, vx: 13, vy: 10 },
  { color: "gold", size: 48, x: 0.72, y: 0.45, vx: -11, vy: 14 },
  { color: "white", size: 34, x: 0.43, y: 0.76, vx: 16, vy: -9 },
];

export default function DropdownOrbs() {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = layer.current!;
    const elements = Array.from(container.children) as HTMLElement[];
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const particles = bubbles.map((bubble) => ({
      ...bubble,
      x: bubble.x * Math.max(0, container.clientWidth - bubble.size),
      y: bubble.y * Math.max(0, container.clientHeight - bubble.size),
    }));
    let frame = 0;
    let previous = 0;

    function draw(time: number) {
      const dt = previous ? Math.min((time - previous) / 1000, 0.05) : 0;
      previous = time;
      particles.forEach((particle, index) => {
        const maxX = Math.max(0, container.clientWidth - particle.size);
        const maxY = Math.max(0, container.clientHeight - particle.size);
        if (!motion.matches) {
          particle.x += particle.vx * dt;
          particle.y += particle.vy * dt;
          if (particle.x <= 0 || particle.x >= maxX) particle.vx *= -1;
          if (particle.y <= 0 || particle.y >= maxY) particle.vy *= -1;
        }
        particle.x = Math.max(0, Math.min(maxX, particle.x));
        particle.y = Math.max(0, Math.min(maxY, particle.y));
        elements[index].style.transform =
          `translate(${particle.x}px, ${particle.y}px)`;
      });
      if (!motion.matches) frame = requestAnimationFrame(draw);
    }
    function restart() {
      cancelAnimationFrame(frame);
      previous = 0;
      frame = requestAnimationFrame(draw);
    }
    const observer = new ResizeObserver(restart);
    observer.observe(container);
    motion.addEventListener("change", restart);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", restart);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div className="dropdown-orbs" ref={layer} aria-hidden="true">
      {bubbles.map(({ color, size }) => (
        <span
          key={color}
          className={`dropdown-orb dropdown-orb--${color}`}
          style={{ width: size, height: size }}
        />
      ))}
    </div>
  );
}
