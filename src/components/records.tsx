import Link from "next/link";
import { PencilLine, Clock } from "lucide-react";
import { fmtDate } from "@/lib/rules";

export const UNAVAILABLE = "Not available";
/** Missing values say so; a real zero is shown as zero. */
export const show = (v: string | number | null | undefined) => (v === null || v === undefined || v === "" || v === "—" ? <span className="font-normal text-muted">{UNAVAILABLE}</span> : v);
export const fileUrl = (id?: string | null) => (id ? `/api/files/${id}` : undefined);
export const correctionHref = (category: string, related?: string) => `/member/grievances/new?category=${encodeURIComponent(category)}${related ? `&related=${encodeURIComponent(related)}` : ""}`;

export function CorrectionLink({ category, related, label = "Request Correction" }: { category: string; related?: string; label?: string }) {
  return <Link className="btn-2" href={correctionHref(category, related)}><PencilLine size={18} aria-hidden />{label}</Link>;
}
export function AsOf({ date }: { date: string | null }) {
  return <p className="flex items-center gap-1.5 text-sm text-muted"><Clock size={15} aria-hidden />{date ? `Financial records as of ${fmtDate(date)}` : "Financial records have not been imported yet"}</p>;
}
