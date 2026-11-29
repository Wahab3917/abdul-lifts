import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Home-screen icon: the barbell from icon.svg, drawn at 180 px. The phone rounds the corners.
// Coordinates are icon.svg's 64-unit grid scaled by 180 / 64.
const s = 180 / 64;
const bars = [
  { x: 6, y: 30, w: 52, h: 4, r: 2, c: "#EDEAE3" },
  { x: 14, y: 16, w: 7, h: 32, r: 2, c: "#EDEAE3" },
  { x: 43, y: 16, w: 7, h: 32, r: 2, c: "#EDEAE3" },
  { x: 8, y: 22, w: 5, h: 20, r: 1.5, c: "#8E8B86" },
  { x: 51, y: 22, w: 5, h: 20, r: 1.5, c: "#8E8B86" },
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
