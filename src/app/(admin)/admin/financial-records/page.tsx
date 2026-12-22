import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { PageHead, Table, SectionHead } from "@/components/ui";
import { SearchBar } from "@/components/SearchBar";
import { Pager, pageNo } from "@/components/admin";
import { formatINR } from "@/lib/money";
import { fmtDate } from "@/lib/rules";

interface R { total: number; rows: { id: string; societyNo: string; name: string; share: number | null; thrift: number | null; voluntary: number | null; mbf: number | null }[]; sync: { system: string; asOf: string | null }[] }
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const me = await requireAdmin("financial.read");
  const sp = await searchParams; const q = sp.q ?? "", page = pageNo(sp.page);
  const r = await rpc<R>("admin_balances", { p_q: q, p_page: page });
  const v = (x: number | null) => (x === null ? "Not available" : formatINR(x));
  return <div className="space-y-4"><PageHead title="Financial Records" intro="Read-only. Smart CBS is authoritative: balances change only through approved imports, which post traceable adjustments." />
    <SearchBar q={q} />
    <Table head={["Member", "Society no", "Share", "Thrift", "Voluntary", "MBF"]} empty="No matching member." rows={r.rows.map((x) => [me.perms.includes("members.read") ? <Link key="l" className="link" href={`/admin/members/${x.id}?tab=Savings`}>{x.name}</Link> : x.name, x.societyNo, v(x.share), v(x.thrift), v(x.voluntary), v(x.mbf)])} />
    <Pager page={page} total={r.total} size={20} params={{ q }} />
    <section><SectionHead title="Last synchronised" /><Table head={["Source", "Data as of"]} empty="Nothing has been imported yet." rows={r.sync.map((s) => [s.system, s.asOf ? fmtDate(s.asOf) : "Not available"])} /></section></div>;
}
