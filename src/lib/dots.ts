// DOTS score (men's coefficients), as used by most federations.
const MALE = {
  a: -0.000001093,
  b: 0.0007391293,
  c: -0.1918759221,
  d: 24.0900756,
  e: -307.75076,
};

export function dots(totalKg: number, bodyweightKg: number) {
  const { a, b, c, d, e } = MALE;
  const w = bodyweightKg;
  const denominator = a * w ** 4 + b * w ** 3 + c * w ** 2 + d * w + e;
  return (totalKg * 500) / denominator;
}
