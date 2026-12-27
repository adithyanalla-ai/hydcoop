import { getT } from "@/lib/i18n";

/** A phrase in the reader's language, for places that are handed plain English text. */
export async function T({ s }: { s: string }) {
  return (await getT()).t(s);
}
