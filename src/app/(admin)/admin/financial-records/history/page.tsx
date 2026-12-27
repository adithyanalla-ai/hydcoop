import { T } from "@/components/T";
import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { PageHead } from "@/components/ui";
import { History } from "@/components/History";
import type { HistoryQuery } from "@/lib/history";
import type { HistoryRow } from "@/data/types";

export default async function Page({ searchParams }: { searchParams: Promise<HistoryQuery & { member?: string }> }) {
  await requireAdmin("financial.read");
  const { member, ...query } = await searchParams;
  if (!member || !/^[0-9a-f-]{36}$/.test(member)) return <div className="space-y-4"><PageHead title="Transaction History" /><p className="card"><T s="Choose a member first: open" />{" "}<Link className="link" href="/admin/members"><T s="Members" /></Link><T s=", then the member’s record." /></p></div>;
  const rows = await rpc<HistoryRow[]>("member_history", { p_member: member });
  return <div className="space-y-4"><PageHead title="Transaction History" /><History rows={rows} query={query} member={member} /></div>;
}
