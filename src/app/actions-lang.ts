"use server";
import { cookies } from "next/headers";
import { LANGS, type Lang } from "@/lib/lang";
export async function setLanguage(form: FormData) {
  const asked = form.get("lang") as Lang;
  (await cookies()).set("lang", LANGS.includes(asked) ? asked : "en", { path: "/", maxAge: 31536000, sameSite: "lax" });
}
