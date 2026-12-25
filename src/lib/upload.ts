export const UPLOAD_COOKIE = "apply_upload";
export const MAX_UPLOAD = 4 * 1024 * 1024;
export type Mime = "image/jpeg" | "image/png" | "image/webp" | "application/pdf";

/** Type is decided by file signature, never by the client-supplied name or MIME type. */
export function sniff(b: Uint8Array): Mime | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  const s = String.fromCharCode(...b.slice(0, 12));
  if (s.startsWith("RIFF") && s.slice(8) === "WEBP") return "image/webp";
  if (s.startsWith("%PDF-")) return "application/pdf";
  return null;
}
export function validateUpload(b: Uint8Array, allow: "image" | "document"): { mime: Mime } | { error: string } {
  if (b.length === 0) return { error: "The file is empty." };
  if (b.length > MAX_UPLOAD) return { error: "The file is larger than 4 MB." };
  const mime = sniff(b);
  if (!mime) return { error: "Only JPG, PNG, WebP or PDF files are accepted." };
  if (allow === "image" && mime === "application/pdf") return { error: "Please choose a JPG, PNG or WebP photograph." };
  // A basic screen for scripted or file-carrying PDFs. It is not a virus scanner.
  if (mime === "application/pdf" && /\/(JavaScript|JS|Launch|EmbeddedFile)\b/.test(Buffer.from(b).toString("latin1"))) return { error: "This PDF contains scripts or attached files. Scan the paper form again." };
  return { mime };
}
/** Pixel size from the file header, to warn about scans too small to read. */
export function imageSize(b: Uint8Array): { width: number; height: number } | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (sniff(b) === "image/png" && b.length > 24) return { width: v.getUint32(16), height: v.getUint32(20) };
  if (sniff(b) !== "image/jpeg") return null;
  for (let i = 2; i + 9 < b.length; ) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { height: v.getUint16(i + 5), width: v.getUint16(i + 7) };
    i += m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7) || m === 0xff ? 2 : 2 + v.getUint16(i + 2);
  }
  return null;
}
