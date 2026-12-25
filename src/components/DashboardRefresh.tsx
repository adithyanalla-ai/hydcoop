"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

/** Re-reads figures from the server every minute, on return to the page and on request. A refresh that brings nothing new is reported, not hidden. */
export function DashboardRefresh({ stamp, labels }: { stamp: string; labels: Record<"updated" | "refresh" | "refreshing" | "retry" | "offline" | "stale", string> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [problem, setProblem] = useState("");
  const latest = useRef(stamp);
  useEffect(() => { latest.current = stamp; setProblem(""); }, [stamp]);
  const refresh = useCallback(() => {
    if (!navigator.onLine) return setProblem(labels.offline);
    const before = latest.current;
    start(() => router.refresh());
    setTimeout(() => { if (latest.current === before) setProblem(labels.stale); }, 20_000);
  }, [router, labels.offline, labels.stale]);
  useEffect(() => {
    const seen = () => { if (document.visibilityState === "visible") refresh(); };
    const id = setInterval(seen, 60_000);
    document.addEventListener("visibilitychange", seen); window.addEventListener("online", seen);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", seen); window.removeEventListener("online", seen); };
  }, [refresh]);
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted">{labels.updated} {new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(stamp))} IST</span>
      <button type="button" className="btn-2 !min-h-11 !px-3 text-sm" onClick={refresh} disabled={pending}><RefreshCw size={15} aria-hidden className={pending ? "animate-spin" : ""} />{pending ? labels.refreshing : problem ? labels.retry : labels.refresh}</button>
      {problem && <span role="alert" className="font-semibold text-[#9b1c14]">{problem}</span>}
    </div>
  );
}
