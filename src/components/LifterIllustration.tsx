/**
 * Abdul standing behind the bar. This is the approved artwork, converted from
 * the exported SVG with shapes and colours unchanged. The only change is that
 * "ABDUL" behind him uses surface grey to match the design (the export lost its
 * transparency) and uses the site's Barlow Condensed font.
 *
 * The bar is loaded with his deadlift best: a 20 kg bar plus plates per side,
 * biggest first from the collar out (20, 15, 10, 5, 2.5, 1.25 kg).
 */

const CHALK = "#EDEAE3";
const IRON = "#141414";
const SURFACE = "#1C1C1C";
const LINE = "#2A2A2A";
const MUTED = "#9C9A95";
const RED = "#E8392E";
// Extra shades used only inside the artwork.
const COLLAR = "#5A5A5A";
const BUCKLE = "#0A0A0A";
const JAW = "#CFCBC3";
const NECK = "#B5B1A9";

// Plate sizes in the artwork. Told apart by size, never colour.
const PLATES = [
  { kg: 20, w: 20, h: 148, fill: CHALK },
  { kg: 15, w: 16, h: 124, fill: CHALK },
  { kg: 10, w: 13, h: 100, fill: MUTED },
  { kg: 5, w: 9, h: 70, fill: MUTED },
  { kg: 2.5, w: 6, h: 48, fill: COLLAR },
  { kg: 1.25, w: 4, h: 36, fill: COLLAR },
];
const BAR_KG = 20;
const GAP = 2;
const COLLAR_EDGE = 66; // left collar's outer edge; plates go out from here
const SLEEVE_END = 4; // furthest out a plate may reach
const BAR_Y = 200.5; // centre line of the bar

/** Plates for one side, biggest first, scaled down if they'd run off the sleeve. */
export function platesPerSide(totalKg: number | null | undefined) {
  let side = totalKg && totalKg > BAR_KG ? (totalKg - BAR_KG) / 2 : 0;
  const picked: (typeof PLATES)[number][] = [];
  for (const p of PLATES) {
    while (side >= p.kg - 1e-9 && picked.length < 12) {
      picked.push(p);
      side -= p.kg;
    }
  }
  const width = picked.reduce((sum, p) => sum + p.w + GAP, 0);
  const scale = Math.min(1, (COLLAR_EDGE - SLEEVE_END) / Math.max(width, 1));
  let x = COLLAR_EDGE;
  return picked.map((p) => {
    x -= (p.w + GAP) * scale; // each plate sits GAP outside the previous one
    return { x: x + GAP * scale, w: p.w * scale, h: p.h, fill: p.fill };
  });
}

type Props = { className?: string; /** Deadlift best in kg; the bar is loaded with it. */ deadliftKg?: number | null };

export function LifterIllustration({ className = "", deadliftKg = null }: Props) {
  const plates = platesPerSide(deadliftKg);
  const outer = plates.length ? plates[plates.length - 1].x : COLLAR_EDGE;
  const barStart = Math.max(0, Math.min(18, outer - 6));
  return (
    <svg
      viewBox="0 0 350 330"
      role="img"
      aria-labelledby="lifter-title"
      className={`block h-auto w-full ${className}`}
    >
      <title id="lifter-title">{deadliftKg ? `Abdul standing behind a ${deadliftKg} kg barbell` : "Abdul standing behind a barbell"}</title>

      {/* name behind */}
      <text
        x="175"
        y="236"
        textAnchor="middle"
        textLength="344"
        lengthAdjust="spacingAndGlyphs"
        fontWeight="800"
        fontSize="170"
        fill={SURFACE}
        style={{ fontFamily: "var(--font-barlow-condensed), 'Arial Narrow', sans-serif" }}
      >
        ABDUL
      </text>

      {/* floor */}
      <rect x="0" y="312" width="350" height="3" fill={LINE} />

      {/* collars and plates, mirrored on the right */}
      <rect x="68" y="189" width="8" height="24" rx="2" fill={COLLAR} />
      <rect x="274" y="189" width="8" height="24" rx="2" fill={COLLAR} />
      {plates.map((p, i) => (
        <g key={i}>
          <rect x={p.x} y={BAR_Y - p.h / 2} width={p.w} height={p.h} rx={Math.min(4, p.w / 3)} fill={p.fill} />
          <rect x={350 - p.x - p.w} y={BAR_Y - p.h / 2} width={p.w} height={p.h} rx={Math.min(4, p.w / 3)} fill={p.fill} />
        </g>
      ))}

      {/* legs */}
      <path d="M160 206 L158 262 M190 206 L192 262" stroke={CHALK} strokeWidth="25" fill="none" />
      <rect x="145" y="250" width="26" height="31" rx="6" fill={SURFACE} stroke={RED} strokeWidth="1.5" />
      <rect x="179" y="250" width="26" height="31" rx="6" fill={SURFACE} stroke={RED} strokeWidth="1.5" />
      <path d="M158 280 L158 302 M192 280 L192 302" stroke={CHALK} strokeWidth="18" fill="none" />
      <rect x="139" y="298" width="36" height="14" rx="5" fill={SURFACE} stroke={RED} strokeWidth="1.2" />
      <rect x="175" y="298" width="36" height="14" rx="5" fill={SURFACE} stroke={RED} strokeWidth="1.2" />
      <rect x="139" y="308" width="36" height="4" rx="2" fill={RED} />
      <rect x="175" y="308" width="36" height="4" rx="2" fill={RED} />

      {/* neck, traps, torso */}
      <path d="M166.5 70 Q166.5 82 160 92 L190 92 Q183.5 82 183.5 70 Z" fill={CHALK} />
      <path d="M163 86 Q148 92 132 100 L218 100 Q202 92 187 86 Z" fill={CHALK} />
      <path d="M118 104 Q175 89 232 104 L206 176 Q175 182 144 176 Z" fill={CHALK} />

      {/* singlet and shorts */}
      <path
        d="M149 102 L152 89 L161 85.5 L161 101 Q175 126 189 101 L189 85.5 L198 89 L201 102 Q204 124 218 140 L206 176 L210 230 L192 232 L186 214 L164 214 L158 232 L140 230 L144 176 L132 140 Q146 124 149 102 Z"
        fill={SURFACE}
        stroke={RED}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M160 108 Q168 117 175 113 Q182 117 190 108"
        fill="none" stroke={IRON} strokeWidth="1.8" strokeLinecap="round"
      />

      {/* arms */}
      <path d="M123 112 Q113 134 117 156" fill="none" stroke={CHALK} strokeWidth="19" strokeLinecap="round" />
      <path d="M227 112 Q237 134 233 156" fill="none" stroke={CHALK} strokeWidth="19" strokeLinecap="round" />
      <path d="M117 156 Q119 180 124 200" fill="none" stroke={CHALK} strokeWidth="14" strokeLinecap="round" />
      <path d="M233 156 Q231 180 226 200" fill="none" stroke={CHALK} strokeWidth="14" strokeLinecap="round" />
      <circle cx="124" cy="109" r="16" fill={CHALK} />
      <circle cx="226" cy="109" r="16" fill={CHALK} />
      <path d="M112 120 Q121 128 133 122" fill="none" stroke={IRON} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M238 120 Q229 128 217 122" fill="none" stroke={IRON} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M118 150 Q116 160 119 168" fill="none" stroke={IRON} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M232 150 Q234 160 231 168" fill="none" stroke={IRON} strokeWidth="1.5" strokeLinecap="round" />

      {/* belt */}
      <rect x="142" y="167" width="66" height="27" rx="3" fill={LINE} stroke={BUCKLE} strokeWidth="2" />
      <rect
        x="144.5" y="169.5" width="61" height="22" rx="2"
        fill="none" stroke={RED} strokeWidth="0.8" strokeDasharray="2.5 2"
      />
      <path
        d="M147 183 L150 176 L153 183 L156 176 L159 183 L162 176 L165 181"
        fill="none" stroke={RED} strokeWidth="1.6" strokeLinejoin="miter"
      />
      <path
        d="M185 181 L188 176 L191 183 L194 176 L197 183 L200 176 L203 183"
        fill="none" stroke={RED} strokeWidth="1.6" strokeLinejoin="miter"
      />
      <rect x="168" y="171" width="14" height="19" rx="2" fill={BUCKLE} stroke={CHALK} strokeWidth="1.2" />
      <rect x="171" y="175" width="8" height="2" fill={CHALK} />

      {/* bar and grip */}
      <rect x={barStart} y="197" width={350 - 2 * barStart} height="7" rx="3" fill={CHALK} />
      <circle cx="124" cy="201" r="9" fill={CHALK} />
      <circle cx="226" cy="201" r="9" fill={CHALK} />

      {/* head */}
      <ellipse cx="158.5" cy="57" rx="3" ry="5.5" fill={CHALK} />
      <ellipse cx="191.5" cy="57" rx="3" ry="5.5" fill={CHALK} />
      <path d="M164.5 71.5 L175 77.5 L185.5 71.5 L184.5 75 L175 80.5 L165.5 75 Z" fill={JAW} />
      <path d="M168 79 Q170.5 86 173.5 92" fill="none" stroke={NECK} strokeWidth="1.2" strokeLinecap="round" />
      <path d="M182 79 Q179.5 86 176.5 92" fill="none" stroke={NECK} strokeWidth="1.2" strokeLinecap="round" />
      <path
        d="M159 50 Q159 33 175 33 Q191 33 191 50 L191.5 62 L186 71.5 L175 77.5 L164 71.5 L158.5 62 Z"
        fill={CHALK}
      />
      <path d="M163.5 50.5 L171 51.5" stroke={IRON} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M179 51.5 L186.5 50.5" stroke={IRON} strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="167.5" cy="55.8" rx="2.1" ry="1.3" fill={IRON} />
      <ellipse cx="182.5" cy="55.8" rx="2.1" ry="1.3" fill={IRON} />
      <path
        d="M175.5 56 L173.8 63 L176.5 63.6"
        fill="none" stroke={MUTED} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"
      />
      <path d="M171 68.6 L179 68.6" stroke={IRON} strokeWidth="1.6" strokeLinecap="round" />

      {/* hair */}
      <path
        d="M157.5 52 L157 40 Q155 28 163 24 Q167 19 173 22 Q178 17 184 21 Q193 22 194 32 Q195 37 193 40 L192.5 52 Q191.5 46 190 43 Q184 40 178 43.5 Q172 40.5 166 43 Q161 41.5 159.5 44 Q158.5 47 157.5 52 Z"
        fill={IRON}
        stroke={CHALK}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M162 31 Q167 27 172 30 Q177 33 182 29 Q187 26 190 30"
        fill="none" stroke={COLLAR} strokeWidth="1.6" strokeLinecap="round"
      />
      <path
        d="M163 37 Q168 34 173 37 Q178 39.5 183 36"
        fill="none" stroke={COLLAR} strokeWidth="1.4" strokeLinecap="round"
      />
    </svg>
  );
}
