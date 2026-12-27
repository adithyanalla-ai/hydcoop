export const LANGS = ["en", "te", "hi"] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_NAMES: Record<Lang, string> = { en: "English", te: "తెలుగు", hi: "हिन्दी" };
