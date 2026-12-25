import { cookies } from "next/headers";
import { period } from "./period";

/** The period in the address, or else the one last chosen. */
export async function chosenPeriod(q: { range?: string; from?: string; to?: string }) {
  if (q.range || q.from || q.to) return period(q);
  const saved = new URLSearchParams((await cookies()).get("dash_period")?.value ?? "");
  return period({ range: saved.get("range") ?? undefined, from: saved.get("from") ?? undefined, to: saved.get("to") ?? undefined });
}
