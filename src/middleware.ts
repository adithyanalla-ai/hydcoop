import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { LAUNCH_MODE } from "@/lib/mode";
import { ACTIVE_COOKIE, IDLE_SECONDS } from "@/lib/idle";

/** Refreshes the Supabase session in production. Demo mode has nothing to refresh. */
export async function middleware(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  // Same rule as lib/config: with a Supabase project configured, only an explicit "demo" switches this off.
  if (LAUNCH_MODE || (process.env.APP_ENVIRONMENT || process.env.APP_MODE) === "demo" || !url || !key) return NextResponse.next();
  // Idle timeout: without the short-lived activity cookie, the stored sign-in is discarded.
  const stored = req.cookies.getAll().filter((c) => c.name.startsWith("sb-"));
  if (stored.length && !req.cookies.has(ACTIVE_COOKIE)) {
    stored.forEach((c) => req.cookies.delete(c.name));
    const out = NextResponse.next({ request: req });
    stored.forEach((c) => out.cookies.delete(c.name));
    return out;
  }
  let res = NextResponse.next({ request: req });
  const sb = createServerClient(url, key, { cookies: {
    getAll: () => req.cookies.getAll(),
    setAll: (list) => {
      list.forEach((c) => req.cookies.set(c.name, c.value));
      res = NextResponse.next({ request: req });
      list.forEach((c) => res.cookies.set(c.name, c.value, c.options));
    },
  } });
  const { data } = await sb.auth.getUser();
  if (data.user) res.cookies.set(ACTIVE_COOKIE, "1", { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: IDLE_SECONDS });
  return res;
}
export const config = { matcher: ["/member/:path*", "/admin/:path*", "/api/:path*"] };
