import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { PageHead, Table } from "@/components/ui";
import { SearchBar } from "@/components/SearchBar";
import { Pager, pageNo } from "@/components/admin";
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireAdmin("audit.read");
  const sp = await searchParams; const q = sp.q ?? "", page = pageNo(sp.page);
  const r = await rpc<{ total: number; rows: { at: string; actor: string; action: string; target: string | null }[] }>("admin_audit", { p_q: q, p_page: page });
  return <div className="space-y-4"><PageHead title="Audit Logs" intro="Append-only. Entries cannot be edited or deleted." /><SearchBar q={q} />
    <Table head={["When (IST)", "Who", "Action", "Target"]} empty="No entries." rows={r.rows.map((x) => [new Date(x.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }), x.actor, x.action, x.target ?? "—"])} />
    <Pager page={page} total={r.total} size={30} params={{ q }} /></div>;
}
