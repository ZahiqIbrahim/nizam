import { memo } from "react";

// A single clipped backdrop keeps the live blur cost independent of tile count.
// Tile coordinates are in units of one square. The a uses shorter
// horizontal strokes to leave both openings clear at phone sizes.
const gap = 0.65;
const tiles: { x: number; y: number; h: number; shape: string }[] = [];
let columns = 0;
function letter(rows: string[]) {
  rows.forEach((row, y) =>
    [...row].forEach((shape, x) => {
      if (shape !== ".")
        tiles.push({ x: columns + x, y: y + 1.42, h: 1, shape });
    }),
  );
  columns += rows[0].length + gap;
}
letter(["L-R", "|.|", "|.|", "|.|"]);
const dot = { x: columns, y: 0, h: 1, shape: "o" };
tiles.push(dot);
letter(["|", "|", "|", "|"]);
letter(["----", "..-.", ".-..", "----"]);
const a = columns;
letter(["..R", "..|", "|.|", "B--"]);
for (const x of [a, a + 1]) {
  tiles.push(
    { x, y: 1.42, h: 0.7, shape: "-" },
    { x, y: 2.72, h: 0.7, shape: x === a ? "L" : "-" },
  );
}
letter(["L-R-R", "|.|.|", "|.|.|", "|.|.|"]);
columns -= gap;
const height = 5.42;
export const dotCenter = {
  x: (dot.x + 0.5) / columns,
  y: (dot.y + 0.5) / height,
};
// Use the same rounded outlines for the blur mask and the reflective rims.
function outline(shape: string) {
  const r = 0.15;
  const [tl, tr, br, bl] =
    shape === "o"
      ? [0.46, 0.46, 0.46, 0.46]
      : [
          shape === "L" ? 0.72 : r,
          shape === "R" ? 0.72 : r,
          r,
          shape === "B" ? 0.72 : r,
        ];
  return `M${tl} 0 H${1 - tr} Q1 0 1 ${tr} V${1 - br} Q1 1 ${1 - br} 1 H${bl} Q0 1 0 ${1 - bl} V${tl} Q0 0 ${tl} 0Z`;
}
const FrostedWordmark = memo(function FrostedWordmark() {
  return (
    <h1
      className="frosted"
      aria-label="Nizam"
      style={{ aspectRatio: columns + "/" + height }}
    >
      <span className="glass-surface" aria-hidden />
      <svg viewBox={`0 0 ${columns} ${height}`} aria-hidden>
        <defs>
          <clipPath id="nizam-glass" clipPathUnits="objectBoundingBox">
            {tiles.map(({ x, y, h, shape }) => (
              <path
                key={x + "-" + y}
                d={outline(shape)}
                transform={`translate(${(x + 0.025) / columns} ${(y + 0.025) / height}) scale(${0.95 / columns} ${(h - 0.05) / height})`}
              />
            ))}
          </clipPath>
          <linearGradient id="glass-face" x2=".55" y2="1">
            <stop stopColor="#fff" stopOpacity=".53" />
            <stop offset=".22" stopColor="#fff" stopOpacity=".22" />
            <stop offset=".62" stopColor="#fff" stopOpacity=".08" />
            <stop offset=".91" stopColor="#fff" stopOpacity=".22" />
            <stop offset="1" stopColor="#fff" stopOpacity=".55" />
          </linearGradient>
          <linearGradient id="glass-rim" x2=".75" y2="1">
            <stop stopColor="white" />
            <stop offset=".4" stopColor="#fff" stopOpacity=".36" />
            <stop offset=".65" stopColor="#999" stopOpacity=".4" />
            <stop offset="1" stopColor="#fff" />
          </linearGradient>
        </defs>
        {tiles.map(({ x, y, h, shape }) => (
          <path
            key={x + "-" + y}
            d={outline(shape)}
            transform={`translate(${x + 0.045} ${y + 0.045}) scale(.91 ${h - 0.09})`}
            fill="url(#glass-face)"
            stroke="url(#glass-rim)"
            strokeWidth=".045"
          />
        ))}
      </svg>
    </h1>
  );
});
export default FrostedWordmark;
