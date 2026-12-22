/** All money is integer paise. No floating point is used for authoritative amounts. */
export type Paise = number;

export const rupees = (r: number): Paise => r * 100;

export function formatINR(p: Paise, opts: { paise?: boolean } = {}): string {
  const neg = p < 0;
  const abs = Math.abs(Math.trunc(p));
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  const s = whole.toLocaleString("en-IN");
  const showFrac = opts.paise ?? frac !== 0;
  return `${neg ? "−" : ""}₹${s}${showFrac ? "." + String(frac).padStart(2, "0") : ""}`;
}

/** Parses "1,234.50" style input into paise without floating point. Returns null if invalid. */
export function parsePaise(input: string): Paise | null {
  const m = /^\s*(-)?(\d{1,12})(?:\.(\d{1,2}))?\s*$/.exec(input.replace(/,/g, ""));
  if (!m) return null;
  const v = Number(m[2]) * 100 + Number((m[3] ?? "").padEnd(2, "0") || 0);
  return m[1] ? -v : v;
}

export const sum = (xs: Paise[]): Paise => xs.reduce((a, b) => a + b, 0);
