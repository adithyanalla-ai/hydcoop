import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { PageHead } from "@/components/ui";
import { History, range } from "@/components/History";
import type { HistoryRow } from "@/data/types";

export default async function Page({ searchParams }: { searchParams: Promise<{ member?: string; from?: string; to?: string }> }) {
  await requireAdmin("financial.read");
  const { member, from, to } = await searchParams;
  if (!member || !/^[0-9a-f-]{36}$/.test(member)) return <div className="space-y-4"><PageHead title="Transaction History" /><p className="card">Choose a member first: open <Link className="link" href="/admin/members">Members</Link>, then the member’s record.</p></div>;
  const rows = await rpc<HistoryRow[]>("member_history", { p_member: member, ...range(from, to) });
  return <div className="space-y-4"><PageHead title="Transaction History" /><History rows={rows} from={from} to={to} member={member} /></div>;
}
