import { T } from "@/components/T";
import Link from "next/link";
import { ActionForm, Submit } from "./client";

export function Pager({ page, total, size, params }: { page: number; total: number; size: number; params: Record<string, string> }) {
  const last = Math.max(1, Math.ceil(total / size));
  const href = (p: number) => `?${new URLSearchParams({ ...params, page: String(p) })}`;
  return <nav aria-label="Pages" className="flex items-center justify-between gap-3"><p className="text-sm text-muted">{total}{" "}<T s="record(s) · page" />{" "}{Math.min(page, last)} of {last}</p>
    <div className="flex gap-2">{page > 1 && <Link className="btn-2" href={href(page - 1)}><T s="Previous" /></Link>}{page < last && <Link className="btn-2" href={href(page + 1)}><T s="Next" /></Link>}</div></nav>;
}
export const pageNo = (v?: string) => Math.max(1, Math.trunc(Number(v)) || 1);
const NEXT_LABEL: Record<string, string> = { "Under review": "Send for review", Approved: "Approve", Published: "Publish", Archived: "Archive", Draft: "Return to draft" };
/** One button per step the signed-in officer may take; the database re-checks each. */
export function Workflow({ id, next, action }: { id: string; next: string[]; action: React.ComponentProps<typeof ActionForm>["action"] }) {
  if (!next.length) return null;
  return <div className="flex flex-wrap gap-2">{next.map((to) => <ActionForm key={to} action={action} className="contents"><input type="hidden" name="id" value={id} /><input type="hidden" name="to" value={to} />
    <Submit className={to === "Draft" || to === "Archived" ? "btn-2" : "btn"}>{NEXT_LABEL[to] ?? to}</Submit></ActionForm>)}</div>;
}
export const allowedNext = (next: string[], perms: string[]) => next.filter((t) => perms.includes(["Approved", "Published", "Archived"].includes(t) ? "content.publish" : "content.edit"));
