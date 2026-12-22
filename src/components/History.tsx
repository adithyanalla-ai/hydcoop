import { Field, Table } from "./ui";
import { formatINR } from "@/lib/money";
import { fmtDate } from "@/lib/rules";
import type { HistoryRow } from "@/data/types";

const day = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null);
export const range = (from?: string, to?: string) => ({ p_from: day(from), p_to: day(to) });

export function History({ rows, from, to, member }: { rows: HistoryRow[]; from?: string; to?: string; member?: string }) {
  const q = new URLSearchParams({ ...(day(from) && { from: from! }), ...(day(to) && { to: to! }), ...(member && { member }) }).toString();
  return <div className="space-y-4">
    <form className="card flex flex-wrap items-end gap-3">{member && <input type="hidden" name="member" value={member} />}<Field label="From" name="from" type="date" defaultValue={from} /><Field label="To" name="to" type="date" defaultValue={to} /><button className="btn">Show</button><a className="btn-2" href={`/api/history?${q}`}>Download CSV</a></form>
    <Table head={["Date", "Type", "Account", "Details", "Amount"]} empty="No transactions recorded for these dates." rows={rows.map((r) => [fmtDate(r.date), r.source, r.account, r.ref ? `${r.detail} · ${r.ref}` : r.detail, formatINR(r.amount)])} />
    <p className="text-sm text-muted">{rows.length} entries. A salary recovery and the account entries it pays for can both appear, so amounts are not added together. Transactions from before data was imported are not included.</p></div>;
}
