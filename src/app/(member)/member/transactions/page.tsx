import { myRecords } from "@/data/member";
import { rpc } from "@/data/rpc";
import { PageHead } from "@/components/ui";
import { History } from "@/components/History";
import type { HistoryQuery } from "@/lib/history";
import type { HistoryRow } from "@/data/types";

export default async function Page({ searchParams }: { searchParams: Promise<HistoryQuery> }) {
  await myRecords(); // requires a signed-in member
  const query = await searchParams;
  const rows = await rpc<HistoryRow[]>("member_history");
  return <div className="space-y-4"><PageHead art="savings" title="Transaction History" intro="Savings entries, loan disbursements and repayments, and salary recoveries." /><History rows={rows} query={query} /></div>;
}
