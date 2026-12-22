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
  return { mime };
}
