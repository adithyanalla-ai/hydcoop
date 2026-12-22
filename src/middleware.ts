import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/** Refreshes the Supabase session in production. Demo mode has nothing to refresh. */
export async function middleware(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (process.env.APP_MODE !== "production" || !url || !key) return NextResponse.next();
  let res = NextResponse.next({ request: req });
  const sb = createServerClient(url, key, { cookies: {
    getAll: () => req.cookies.getAll(),
    setAll: (list) => {
      list.forEach((c) => req.cookies.set(c.name, c.value));
      res = NextResponse.next({ request: req });
      list.forEach((c) => res.cookies.set(c.name, c.value, c.options));
    },
  } });
  await sb.auth.getUser();
  return res;
}
export const config = { matcher: ["/member/:path*", "/admin/:path*", "/api/:path*"] };
