import "server-only";
import { PDFDocument, StandardFonts, rgb, PageSizes } from "pdf-lib";
import { readFile } from "node:fs/promises";
import path from "node:path";

const green = rgb(8 / 255, 107 / 255, 59 / 255), deep = rgb(24 / 255, 54 / 255, 43 / 255), gold = rgb(212 / 255, 166 / 255, 74 / 255);
/** Standard PDF fonts cover Latin only: rupee sign becomes "Rs." and other scripts are replaced. */
export const latin = (s: string) => s.replace(/₹/g, "Rs.").replace(/[−–—]/g, "-").replace(/[^\x20-\xff]/g, "?");

export async function tablePdf(title: string, meta: string[], head: string[], rows: string[][], footer: string, opts: { landscape?: boolean; widths?: number[] } = {}) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const logo = await doc.embedPng(await readFile(path.join(process.cwd(), "public/brand/logo-full.png")));
  const [W, H] = opts.landscape ? [PageSizes.A4[1], PageSizes.A4[0]] : PageSizes.A4, M = 40;
  const parts = opts.widths ?? head.map(() => 1), unit = (W - 2 * M) / parts.reduce((a, b) => a + b, 0);
  const at = parts.map((_, i) => M + parts.slice(0, i).reduce((a, b) => a + b, 0) * unit);
  let page = doc.addPage([W, H]), y = H - M;
  const text = (s: string, x: number, size = 9, f = font, color = deep, max = W - M - x) => {
    let v = latin(s);
    while (v.length > 1 && f.widthOfTextAtSize(v, size) > max) v = v.slice(0, -1);
    page.drawText(v, { x, y, size, font: f, color });
  };
  page.drawImage(logo, { x: M, y: y - 40, width: 186, height: 40 }); y -= 64;
  text(title, M, 14, bold, green); y -= 18;
  for (const m of meta) { text(m, M); y -= 13; }
  y -= 8;
  const row = (cells: string[], f = font) => {
    if (y < M + 40) { page = doc.addPage([W, H]); y = H - M; }
    cells.forEach((c, i) => text(c, at[i], 8.5, f, deep, parts[i] * unit - 6));
    page.drawLine({ start: { x: M, y: y - 5 }, end: { x: W - M, y: y - 5 }, thickness: 0.4, color: gold }); y -= 17;
  };
  row(head, bold); rows.forEach((r) => row(r));
  y -= 10; text(footer, M, 8);
  return doc.save();
}
export const pdfResponse = (bytes: Uint8Array, name: string) => new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "private, no-store" } });
