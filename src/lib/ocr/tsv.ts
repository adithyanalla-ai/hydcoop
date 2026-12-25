import type { Line } from "./fields";

/** Tesseract's table output: words grouped into lines, with the box as fractions of the page. */
export function parseTsv(tsv: string, page: number): Line[] {
  let width = 1, height = 1;
  const lines = new Map<string, { words: string[]; conf: number[]; x0: number; y0: number; x1: number; y1: number }>();
  for (const row of tsv.split("\n").slice(1)) {
    const c = row.split("\t");
    if (c.length < 12) continue;
    const [level, block, par, line] = [+c[0], c[2], c[3], c[4]], [x, y, w, h] = c.slice(6, 10).map(Number), conf = +c[10], text = c.slice(11).join(" ").trim();
    if (level === 1) { width = w || 1; height = h || 1; }
    if (level !== 5 || !text) continue;
    const key = `${block}.${par}.${line}`, at = lines.get(key) ?? { words: [], conf: [], x0: x, y0: y, x1: x + w, y1: y + h };
    at.words.push(text); at.conf.push(conf);
    at.x0 = Math.min(at.x0, x); at.y0 = Math.min(at.y0, y); at.x1 = Math.max(at.x1, x + w); at.y1 = Math.max(at.y1, y + h);
    lines.set(key, at);
  }
  // The weakest word decides: one doubtful character in a number is what matters.
  return [...lines.values()].map((l) => ({ text: l.words.join(" "), confidence: Math.round(Math.min(...l.conf)), page,
    box: [l.x0 / width, l.y0 / height, (l.x1 - l.x0) / width, (l.y1 - l.y0) / height] }));
}
