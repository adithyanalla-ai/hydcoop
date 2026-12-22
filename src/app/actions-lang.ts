"use server";
import { cookies } from "next/headers";
export async function setLanguage(form: FormData) {
  const lang = form.get("lang") === "te" ? "te" : "en";
  (await cookies()).set("lang", lang, { path: "/", maxAge: 31536000, sameSite: "lax" });
}
