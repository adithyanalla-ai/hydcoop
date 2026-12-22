import { myRecords } from "@/data/member";
import { rpc } from "@/data/rpc";
import { PageHead } from "@/components/ui";
import { History, range } from "@/components/History";
import type { HistoryRow } from "@/data/types";

export default async function Page({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  await myRecords(); // requires a signed-in member
  const { from, to } = await searchParams;
  const rows = await rpc<HistoryRow[]>("member_history", range(from, to));
  return <div className="space-y-4"><PageHead art="savings" title="Transaction History" intro="Savings entries, loan repayments and salary recoveries." /><History rows={rows} from={from} to={to} /></div>;
}
