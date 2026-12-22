import "server-only";
import { cookies } from "next/headers";
import { te } from "./te";

export type Lang = "en" | "te";
export async function getLang(): Promise<Lang> {
  return (await cookies()).get("lang")?.value === "te" ? "te" : "en";
}
export async function getT() {
  const lang = await getLang();
  return { lang, t: (s: string) => (lang === "te" ? (te[s] ?? s) : s) };
}
