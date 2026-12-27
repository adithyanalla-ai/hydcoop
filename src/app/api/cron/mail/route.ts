import { createHash, timingSafeEqual } from "node:crypto";
import { flushOutbox } from "@/lib/mail";
import { hasBackend } from "@/lib/config";

const digest = (s: string) => createHash("sha256").update(s).digest();
/** Retries queued mail. Closed unless CRON_SECRET (16 characters or more) is set and presented. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  if (!hasBackend || secret.length < 16 || !timingSafeEqual(digest(request.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`))) return new Response("Not found", { status: 404 });
  return Response.json(await flushOutbox(50));
}
