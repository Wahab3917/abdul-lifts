import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Home-screen icon: the barbell from icon.svg, drawn at 180 px. The phone rounds the corners.
// Coordinates are icon.svg's 64-unit grid scaled by 180 / 64.
const s = 180 / 64;
const bars = [
  { x: 5, y: 30.5, w: 54, h: 3, r: 1.5, c: "#EDEAE3" },
  { x: 22, y: 27.5, w: 3, h: 9, r: 1, c: "#5A5A5A" },
  { x: 39, y: 27.5, w: 3, h: 9, r: 1, c: "#5A5A5A" },
  { x: 15, y: 15, w: 6, h: 34, r: 1.5, c: "#EDEAE3" },
  { x: 43, y: 15, w: 6, h: 34, r: 1.5, c: "#EDEAE3" },
  { x: 10, y: 21, w: 4, h: 22, r: 1.25, c: "#8E8B86" },
  { x: 50, y: 21, w: 4, h: 22, r: 1.25, c: "#8E8B86" },
];

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#141414" }}>
        {bars.map((b, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: b.x * s,
              top: b.y * s,
              width: b.w * s,
              height: b.h * s,
              borderRadius: b.r * s,
              background: b.c,
            }}
          />
        ))}
      </div>
    ),
    size,
  );
}
