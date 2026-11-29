import { ImageResponse } from "next/og";

// The barbell from icon.svg (64-unit grid): bar, inner sleeve stops, big chalk plates,
// small grey plates. Shared by the home-screen icons.
const BARS = [
  { x: 5, y: 30.5, w: 54, h: 3, r: 1.5, c: "#EDEAE3" },
  { x: 22, y: 27.5, w: 3, h: 9, r: 1, c: "#5A5A5A" },
  { x: 39, y: 27.5, w: 3, h: 9, r: 1, c: "#5A5A5A" },
  { x: 15, y: 15, w: 6, h: 34, r: 1.5, c: "#EDEAE3" },
  { x: 43, y: 15, w: 6, h: 34, r: 1.5, c: "#EDEAE3" },
  { x: 10, y: 21, w: 4, h: 22, r: 1.25, c: "#8E8B86" },
  { x: 50, y: 21, w: 4, h: 22, r: 1.25, c: "#8E8B86" },
];

/**
 * The barbell on Iron as a PNG of `px` pixels. `scale` below 1 shrinks it towards the
 * middle: Android crops "maskable" icons to a circle or squircle, so the drawing has
 * to sit inside the central safe zone.
 */
export function barbellIcon(px: number, scale = 1) {
  const s = (px / 64) * scale;
  const offset = (px - 64 * s) / 2;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#141414" }}>
        {BARS.map((b, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: offset + b.x * s,
              top: offset + b.y * s,
              width: b.w * s,
              height: b.h * s,
              borderRadius: b.r * s,
              background: b.c,
            }}
          />
        ))}
      </div>
    ),
    { width: px, height: px },
  );
}
