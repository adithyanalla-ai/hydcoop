import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getSession } from "@/lib/session";
import { bundle } from "@/data/member";
import { fileMeta } from "@/lib/files";
import { supabase } from "@/lib/supabase";
import { blobs } from "@/data/demo-db";
import { isDemo } from "@/lib/config";
import { showsFictional } from "@/data/public";
import { latin, pdfResponse } from "@/lib/pdf";
import { verifyUrl } from "@/lib/idcard";

export async function GET() {
  const s = await getSession();
  if (!s?.memberId) return new Response("Unauthorised", { status: 401 });
  const m = (await bundle()).member!;
  const doc = await PDFDocument.create();
  const W = 340, H = 214, page = doc.addPage([W, H]);
  const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const deep = rgb(24 / 255, 54 / 255, 43 / 255);
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(1, 249 / 255, 236 / 255) });
  page.drawRectangle({ x: 0, y: 0, width: W, height: 8, color: rgb(8 / 255, 107 / 255, 59 / 255) });
  const logo = await doc.embedPng(await readFile(path.join(process.cwd(), "public/brand/logo-full.png")));
  page.drawImage(logo, { x: 16, y: H - 56, width: 186, height: 40 });
  const meta = m.photoId ? await fileMeta(m.photoId) : null;
  const bytes = !meta ? undefined : isDemo ? blobs.get(`${meta.bucket}/${meta.path}`) : await (await supabase()).storage.from(meta.bucket).download(meta.path).then(async (r) => r.data && new Uint8Array(await r.data.arrayBuffer()));
  if (bytes && meta && (meta.mime === "image/jpeg" || meta.mime === "image/png")) {
    const img = meta.mime === "image/png" ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
    page.drawImage(img, { x: 16, y: 52, width: 72, height: 90 });
  } else {
    page.drawRectangle({ x: 16, y: 52, width: 72, height: 90, borderColor: deep, borderWidth: 0.6 });
    page.drawText(latin(m.name.split(" ").slice(0, 2).map((w) => w[0]).join("")), { x: 38, y: 90, size: 20, font: bold, color: deep });
  }
  let y = 134;
  page.drawText(latin(m.name), { x: 100, y, size: 11, font: bold, color: deep });
  for (const [k, v] of [["Society no", m.societyNo], ["Rank", m.rank], ["General no", m.generalNo], ["Status", `${m.status} (${m.service})`], ["Issued", new Date().toISOString().slice(0, 10)]]) {
    y -= 15; page.drawText(latin(`${k}: ${v}`), { x: 100, y, size: 8, font, color: deep, maxWidth: 140 });
  }
  const qr = await doc.embedPng(await QRCode.toBuffer(verifyUrl(m.id), { margin: 1, width: 240 }));
  page.drawImage(qr, { x: 248, y: 52, width: 78, height: 78 });
  page.drawText((await showsFictional()) ? "DEMONSTRATION CARD - NOT VALID. QR link expires in 30 days." : "QR verification link expires in 30 days.", { x: 16, y: 20, size: 7.5, font: bold, color: deep });
  return pdfResponse(await doc.save(), "digital-member-id.pdf");
}
