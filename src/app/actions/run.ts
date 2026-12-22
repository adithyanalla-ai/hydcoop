import "server-only";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { UserError, NotConfigured } from "@/data/rpc";
import type { FormState } from "@/components/client";

/** Turns a refused or invalid operation into a message on the form. Permission is checked by the database. */
export async function run(fn: () => Promise<string | void>): Promise<FormState> {
  try {
    const ok = await fn();
    revalidatePath("/", "layout");
    return { ok: ok || "Saved." };
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof UserError || e instanceof NotConfigured) return { error: e.message };
    console.error("action failed");
    return { error: "The request could not be completed." };
  }
}
export const s = (f: FormData, k: string, max = 2000) => String(f.get(k) ?? "").trim().slice(0, max);
