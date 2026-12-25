"use client";
import { useEffect } from "react";

/** Keeps the chosen period while moving between dashboard pages, for this browser session. */
export function RememberPeriod({ query }: { query: string }) {
  useEffect(() => { document.cookie = `dash_period=${encodeURIComponent(query)}; path=/admin; SameSite=Lax`; }, [query]);
  return null;
}
