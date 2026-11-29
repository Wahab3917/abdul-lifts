import { ImageResponse } from "next/og";
import { barlow } from "@/lib/og-font";

export const alt = "Abdul Lifts: powerlifting training, filmed and reviewed";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The barbell from icon.svg (64-unit grid), drawn large on the right.
const BARS = [
  { x: 5, y: 30.5, w: 54, h: 3, r: 1.5, c: "#EDEAE3" },
  { x: 22, y: 27.5, w: 3, h: 9, r: 1, c: "#5A5A5A" },
  { x: 39, y: 27.5, w: 3, h: 9, r: 1, c: "#5A5A5A" },
  { x: 15, y: 15, w: 6, h: 34, r: 1.5, c: "#EDEAE3" },
  { x: 43, y: 15, w: 6, h: 34, r: 1.5, c: "#EDEAE3" },
  { x: 10, y: 21, w: 4, h: 22, r: 1.25, c: "#8E8B86" },
  { x: 50, y: 21, w: 4, h: 22, r: 1.25, c: "#8E8B86" },
];

const TITLE = "ABDUL LIFTS";
const LINE = "Powerlifting training, filmed and reviewed.";

/** Link preview (WhatsApp, iMessage, Slack...): wordmark, one line, the barbell. Chalk & Iron only. */
export default async function OpenGraphImage() {
  const [heavy, bold] = await Promise.all([barlow(800, TITLE), barlow(700, LINE)]);
  const s = 7; // barbell scale: 64 units -> 448 px
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#141414", position: "relative" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", paddingLeft: 80, width: 680 }}>
          <div
            style={{
              fontFamily: heavy ? "Barlow Condensed" : undefined,
              fontWeight: 800,
              fontSize: 132,
              lineHeight: 0.9,
              color: "#EDEAE3",
              letterSpacing: 1,
            }}
          >
            {TITLE}
          </div>
          <div
            style={{
              marginTop: 28,
              fontFamily: bold ? "Barlow Bold" : undefined,
              fontSize: 40,
              lineHeight: 1.2,
              color: "#9C9A95",
            }}
          >
            {LINE}
          </div>
          <div style={{ marginTop: 48, width: 96, height: 8, borderRadius: 4, background: "#E8392E" }} />
        </div>
        <div style={{ position: "absolute", right: 40, top: (630 - 64 * s) / 2, width: 64 * s, height: 64 * s, display: "flex" }}>
          {BARS.map((b, i) => (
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
      </div>
    ),
    {
      ...size,
      fonts: [
        ...(heavy ? [{ name: "Barlow Condensed", data: heavy, weight: 800 as const, style: "normal" as const }] : []),
        ...(bold ? [{ name: "Barlow Bold", data: bold, weight: 700 as const, style: "normal" as const }] : []),
      ],
    },
  );
}
