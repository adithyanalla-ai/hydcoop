import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_URL, SUPABASE_KEY } from "./config";

/** Per-request client carrying the signed-in user's token, so row level security applies. */
export async function supabase() {
  const jar = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => jar.getAll(),
      // Server Components cannot write cookies; the middleware refreshes tokens there.
      setAll: (list) => { try { list.forEach((c) => jar.set(c.name, c.value, c.options)); } catch {} },
    },
  });
}
