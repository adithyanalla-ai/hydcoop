import "server-only";
import { cookies } from "next/headers";
import { te } from "./te";
import { hi } from "./hi";
import { LANGS, type Lang } from "./lang";
import { LAUNCH_STRINGS } from "./launch-strings";

// Existing dictionaries win; these fill the gaps.
const words = {
  te: { ...Object.fromEntries(LAUNCH_STRINGS.map(([en, x]) => [en, x])), ...te },
  hi: { ...Object.fromEntries(LAUNCH_STRINGS.map(([en, , x]) => [en, x])), ...hi },
};

export type { Lang } from "./lang";
export async function getLang(): Promise<Lang> {
  const value = (await cookies()).get("lang")?.value as Lang;
  return LANGS.includes(value) ? value : "en";
}
/** English is the key and the fallback: a phrase without a translation is shown in English. */
export async function getT() {
  const lang = await getLang();
  const dictionary = lang === "en" ? null : words[lang];
  return { lang, t: (s: string) => dictionary?.[s] ?? s };
}
