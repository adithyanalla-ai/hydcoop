import { createSign } from "node:crypto";
import type { Line } from "./fields";

/**
 * Hosted readers. Both send the document to an outside company, so index.ts offers them only when the
 * Society has approved that. Errors carry a status, never the document or a key.
 */
export interface CloudFile { bytes: Uint8Array; mime: string }
export class OcrError extends Error {}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");
const percent = (c: unknown) => (typeof c === "number" ? Math.round(c * 100) : null);
/** Corner points (x,y pairs as fractions of the page) to left, top, width, height. */
function box(points: [number, number][]): Line["box"] {
  if (points.length < 2) return undefined;
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return [x, y, Math.max(...xs) - x, Math.max(...ys) - y];
}

interface Span { offset: number; length: number }
interface AzurePage { pageNumber: number; width: number; height: number; lines?: { content: string; polygon?: number[]; spans?: Span[] }[]; words?: { confidence?: number; span?: Span }[] }
export function azureLines(pages: AzurePage[], first: number): Line[] {
  return pages.flatMap((p) => (p.lines ?? []).map((l) => {
    const inside = (p.words ?? []).filter((w) => w.span && (l.spans ?? []).some((s) => w.span!.offset >= s.offset && w.span!.offset < s.offset + s.length));
    const conf = inside.map((w) => w.confidence).filter((c): c is number => typeof c === "number");
    const pts: [number, number][] = [];
    for (let i = 0; i + 1 < (l.polygon?.length ?? 0); i += 2) pts.push([l.polygon![i] / p.width, l.polygon![i + 1] / p.height]);
    // The weakest word decides: one doubtful character in a number is what matters.
    return { text: l.content, confidence: conf.length ? percent(Math.min(...conf)) : null, page: first + p.pageNumber - 1, box: box(pts) };
  }));
}

export async function azureRead({ bytes }: CloudFile, page: number, env = process.env, send = fetch, pause = 1500): Promise<Line[]> {
  const base = new URL(env.AZURE_DI_ENDPOINT!), key = { "Ocp-Apim-Subscription-Key": env.AZURE_DI_KEY! };
  if (base.protocol !== "https:") throw new OcrError("The service address must use https.");
  const version = "api-version=2024-11-30";
  const res = await send(new URL(`/documentintelligence/documentModels/prebuilt-layout:analyze?${version}`, base), {
    method: "POST", headers: { ...key, "Content-Type": "application/json" }, body: JSON.stringify({ base64Source: b64(bytes) }), signal: AbortSignal.timeout(30_000) });
  if (res.status !== 202) throw new OcrError(`The reading service refused the document (${res.status}).`);
  const at = new URL(res.headers.get("operation-location") ?? "about:blank");
  if (at.host !== base.host) throw new OcrError("The reading service gave an unexpected result address.");
  for (let i = 0; i < 30; i++) {
    await wait(pause);
    const got = await send(at, { headers: key, signal: AbortSignal.timeout(15_000) });
    if (!got.ok) throw new OcrError(`The reading service failed (${got.status}).`);
    const data = (await got.json()) as { status: string; analyzeResult?: { pages?: AzurePage[] } };
    if (data.status === "failed") throw new OcrError("The reading service could not read the document.");
    if (data.status === "succeeded") {
      // Remove the stored result now instead of leaving it for the service's own expiry.
      await send(at, { method: "DELETE", headers: key, signal: AbortSignal.timeout(10_000) }).catch(() => {});
      return azureLines(data.analyzeResult?.pages ?? [], page);
    }
  }
  throw new OcrError("The reading service took too long. Retry later.");
}

interface GoogleDoc { text?: string; pages?: { pageNumber?: number; lines?: { layout: { confidence?: number; textAnchor?: { textSegments?: { startIndex?: string; endIndex?: string }[] }; boundingPoly?: { normalizedVertices?: { x?: number; y?: number }[] } } }[] }[] }
export function googleLines(doc: GoogleDoc, first: number): Line[] {
  return (doc.pages ?? []).flatMap((p, i) => (p.lines ?? []).map(({ layout }) => ({
    text: (layout.textAnchor?.textSegments ?? []).map((s) => (doc.text ?? "").slice(Number(s.startIndex ?? 0), Number(s.endIndex ?? 0))).join("").trim(),
    confidence: percent(layout.confidence), page: first + i,
    box: box((layout.boundingPoly?.normalizedVertices ?? []).map((v) => [v.x ?? 0, v.y ?? 0])),
  }))).filter((l) => l.text);
}

async function googleToken(json: string, send: typeof fetch): Promise<string> {
  const account = JSON.parse(json) as { client_email: string; private_key: string };
  const now = Math.floor(Date.now() / 1000), part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const body = `${part({ alg: "RS256", typ: "JWT" })}.${part({ iss: account.client_email, scope: "https://www.googleapis.com/auth/cloud-platform", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 })}`;
  const assertion = `${body}.${createSign("RSA-SHA256").update(body).sign(account.private_key, "base64url")}`;
  const res = await send("https://oauth2.googleapis.com/token", { method: "POST", signal: AbortSignal.timeout(15_000),
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
  if (!res.ok) throw new OcrError(`The reading service sign-in failed (${res.status}).`);
  return ((await res.json()) as { access_token: string }).access_token;
}

export async function googleRead({ bytes, mime }: CloudFile, page: number, env = process.env, send = fetch): Promise<Line[]> {
  const name = env.GOOGLE_DOCAI_PROCESSOR!;
  const m = name.match(/^projects\/[\w-]+\/locations\/([a-z0-9-]+)\/processors\/\w+$/);
  if (!m) throw new OcrError("GOOGLE_DOCAI_PROCESSOR is not a processor name.");
  const token = await googleToken(env.GOOGLE_SERVICE_ACCOUNT_JSON!, send);
  const res = await send(`https://${m[1]}-documentai.googleapis.com/v1/${name}:process`, { method: "POST", signal: AbortSignal.timeout(50_000),
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ rawDocument: { content: b64(bytes), mimeType: mime }, skipHumanReview: true }) });
  if (!res.ok) throw new OcrError(`The reading service refused the document (${res.status}).`);
  return googleLines(((await res.json()) as { document: GoogleDoc }).document, page);
}
