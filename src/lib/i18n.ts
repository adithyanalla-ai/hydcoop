import "server-only";
import { cookies } from "next/headers";
import { te } from "./te";
import { hi } from "./hi";
import { LANGS, type Lang } from "./lang";
import { LAUNCH_STRINGS } from "./launch-strings";
import { ADMIN_STRINGS } from "./admin-strings";
import { UI_STRINGS } from "./ui-strings";
import { DETAIL_STRINGS } from "./detail-strings";
import { V13_STRINGS } from "./v13-strings";

// Existing dictionaries win; these fill the gaps.
const extra = [...V13_STRINGS, ...DETAIL_STRINGS, ...UI_STRINGS, ...ADMIN_STRINGS, ...LAUNCH_STRINGS];
const words = {
  te: { ...Object.fromEntries(extra.map(([en, x]) => [en, x])), ...te },
  hi: { ...Object.fromEntries(extra.map(([en, , x]) => [en, x])), ...hi },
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
