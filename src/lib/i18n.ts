import "server-only";
import { cookies } from "next/headers";
import { te } from "./te";
import { hi } from "./hi";
import { LANGS, type Lang } from "./lang";

export type { Lang } from "./lang";
export async function getLang(): Promise<Lang> {
  const value = (await cookies()).get("lang")?.value as Lang;
  return LANGS.includes(value) ? value : "en";
}
/** English is the key and the fallback: a phrase without a translation is shown in English. */
export async function getT() {
  const lang = await getLang();
  const words = lang === "te" ? te : lang === "hi" ? hi : null;
  return { lang, t: (s: string) => words?.[s] ?? s };
}
