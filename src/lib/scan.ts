import { connect } from "node:net";
import { inflateSync } from "node:zlib";
import type { Mime } from "./upload";

/** Screening of uploads. The structural checks refuse files that carry scripts, attachments or a second file inside
    them. They are not a virus scanner: signature scanning needs a ClamAV daemon (CLAMAV_HOST), and when one is
    configured a file is refused unless the daemon answers that it is clean. */

const EICAR = "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE";
const ACTIVE = /\/(JavaScript|JS|Launch|EmbeddedFiles?|RichMedia|XFA|SubmitForm|ImportData|AA)(?![A-Za-z0-9])/;
// PDF names may spell any character as #xx, which would otherwise hide them from a text search.
const names = (s: string) => s.replace(/#([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
const active = (s: string) => ACTIVE.test(names(s));

function screenPdf(b: Buffer): string | null {
  const text = b.toString("latin1");
  if (/\/Encrypt(?![A-Za-z0-9])/.test(names(text))) return "The PDF is password protected, so it cannot be checked.";
  if (active(text)) return "The PDF contains scripts, forms that send data, or attached files.";
  // Compressed object streams can hide the same entries.
  let budget = 24 * 1024 * 1024;
  for (let at = text.indexOf("/ObjStm"); at !== -1; at = text.indexOf("/ObjStm", at + 7)) {
    const start = /stream\r?\n/g; start.lastIndex = at;
    const m = start.exec(text), end = m ? text.indexOf("endstream", start.lastIndex) : -1;
    if (!m || end === -1) return "The PDF is damaged and cannot be checked.";
    let inner: Buffer;
    try { inner = inflateSync(b.subarray(start.lastIndex, end), { maxOutputLength: budget, finishFlush: 2 /* tolerate a trailing newline */ }); }
    catch { return "Part of the PDF cannot be opened for checking. Scan the paper form again."; }
    budget -= inner.length;
    if (active(inner.toString("latin1"))) return "The PDF contains scripts, forms that send data, or attached files.";
  }
  return null;
}
function screenImage(b: Buffer, mime: Mime): string | null {
  const text = b.toString("latin1");
  if (/<script[\s>]|<\?php/i.test(text)) return "The image file contains program code.";
  // Cameras may append data after the picture, so only recognisable second files are refused.
  const end = mime === "image/jpeg" ? b.lastIndexOf(Buffer.from([0xff, 0xd9])) + 2 : mime === "image/png" ? b.indexOf("IEND") + 8 : b.readUInt32LE(4) + 8;
  const tail = end > 7 && end < b.length ? text.slice(end).replace(/^[\0\s]+/, "") : "";
  if (/^(PK\x03\x04|MZ|\x7fELF|%PDF-|Rar!|7z\xbc\xaf)/.test(tail) || text.slice(-65558).includes("PK\x05\x06")) return "The image file has another file hidden inside it.";
  return null;
}
export function structural(bytes: Uint8Array, mime: Mime): string | null {
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (b.includes(EICAR)) return "Antivirus test signature found.";
  return mime === "application/pdf" ? screenPdf(b) : screenImage(b, mime);
}

/** ClamAV's INSTREAM protocol: chunks prefixed by their length, ended by a zero length. */
export function clamScan(bytes: Uint8Array, host: string, port: number, timeoutMs = 15000): Promise<{ found: string | null }> {
  return new Promise((resolve, reject) => {
    const socket = connect({ host, port }), reply: Buffer[] = [];
    const fail = () => { socket.destroy(); reject(new Error("The virus scanner did not answer.")); };
    socket.setTimeout(timeoutMs, fail);
    socket.on("error", fail);
    socket.on("data", (d) => reply.push(d as Buffer));
    socket.on("end", () => {
      const text = Buffer.concat(reply).toString().replace(/\0/g, "").trim();
      const found = /: (.+) FOUND$/.exec(text);
      if (found) resolve({ found: found[1] });
      else if (/: OK$/.test(text)) resolve({ found: null });
      else fail();
    });
    socket.on("connect", () => {
      const size = (n: number) => { const x = Buffer.alloc(4); x.writeUInt32BE(n); return x; };
      socket.write("zINSTREAM\0");
      for (let i = 0; i < bytes.length; i += 65536) { const part = bytes.subarray(i, i + 65536); socket.write(size(part.length)); socket.write(part); }
      socket.write(size(0));
    });
  });
}

export type Screening = { clean: true } | { clean: false; reason: string; quarantine: boolean };
export async function screen(bytes: Uint8Array, mime: Mime, env: Record<string, string | undefined> = process.env): Promise<Screening> {
  const reason = structural(bytes, mime);
  if (reason) return { clean: false, reason, quarantine: true };
  if (!env.CLAMAV_HOST) return { clean: true };
  try {
    const { found } = await clamScan(bytes, env.CLAMAV_HOST, Number(env.CLAMAV_PORT) || 3310);
    return found ? { clean: false, reason: `The virus scanner reported ${found}.`, quarantine: true } : { clean: true };
  } catch { return { clean: false, reason: "The virus scanner is not available, so the file was not accepted. Try again later.", quarantine: false }; }
}
