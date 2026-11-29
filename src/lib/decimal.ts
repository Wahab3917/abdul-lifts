/**
 * Keeps what's typed into a kg field to a plain positive decimal: digits and one point,
 * at most one decimal place, no minus, no letters ("-0.8" -> "0.8", "72,5" -> "72.5").
 */
export function cleanDecimal(raw: string, maxLength = 5) {
  const s = raw.replace(",", ".").replace(/[^\d.]/g, "");
  const [whole, ...rest] = s.split(".");
  const frac = rest.join("").slice(0, 1);
  const out = rest.length > 0 ? `${whole}.${frac}` : whole;
  return out.slice(0, maxLength);
}
