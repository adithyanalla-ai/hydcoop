import { T } from "@/components/T";
import { notFound } from "next/navigation";
import { myRecords } from "@/data/member";
import { CorrectionLink, show } from "@/components/records";
import { getT } from "@/lib/i18n";
import { ACCOUNT_LABEL } from "@/data/queries";
import { accountRows } from "@/lib/statement";
import { Facts, Field, PageHead, Table } from "@/components/ui";
import { Term } from "@/components/Term";
import { formatINR } from "@/lib/money";
import { fmtDate } from "@/lib/rules";
export default async function Page({ params, searchParams }: { params: Promise<{ type: string }>; searchParams: Promise<{ month?: string; from?: string; to?: string; q?: string }> }) {
  const member = (await myRecords()).member!;
  const { t, lang } = await getT();
  const type = (await params).type;
  const sp = await searchParams;
  const from = sp.month ? `${sp.month}-01` : sp.from ?? "", to = sp.month ? `${sp.month}-31` : sp.to ?? "";
  const r = accountRows(member, type, from, to, sp.q);
  if (!r) notFound();
  const qs = new URLSearchParams({ from, to, q: sp.q ?? "" }).toString();
  return <div className="space-y-4"><PageHead art={type === "share" ? "shareCapital" : type === "mbf" ? "welfare" : "savings"} title={t(ACCOUNT_LABEL[type as keyof typeof ACCOUNT_LABEL])} intro={type === "mbf" ? t("Welfare contribution, not a withdrawable saving") : undefined}><Term id={type === "share" ? "shareCapital" : type === "mbf" ? "mbf" : type === "voluntary" ? "voluntaryThrift" : "thriftBalance"} lang={lang} /></PageHead>
    <div className="card"><Facts items={[[<>{t("Opening balance")} <Term key="o" id="openingBalance" lang={lang} /></>, formatINR(r.account.opening)], ["Contributions", formatINR(r.contributions)], ["Withdrawals", formatINR(r.withdrawals)], ["Adjustments", formatINR(r.adjustments)], [<>{t("Current balance")} <Term key="c" id="closingBalance" lang={lang} /></>, <strong key="b" className="text-xl text-blue">{formatINR(r.current)}</strong>], ["Last entry", show(r.account.updated && fmtDate(r.account.updated))]]} /></div>
    <CorrectionLink category="Savings Balance Discrepancy" related={ACCOUNT_LABEL[type as keyof typeof ACCOUNT_LABEL]} label="Report a discrepancy" />
    <form method="get" className="filters card grid items-end gap-3 sm:grid-cols-5"><Field label="Month" name="month" type="month" defaultValue={sp.month} /><Field label="From" name="from" type="date" defaultValue={sp.from} /><Field label="To" name="to" type="date" defaultValue={sp.to} /><Field label="Search" name="q" defaultValue={sp.q} /><button className="btn"><T s="Filter" /></button></form>
    <div className="flex flex-wrap gap-2">{["pdf", "xlsx", "csv"].map((f) => <a key={f} className="btn-2" href={`/api/statements/${type}?${qs}&format=${f}`}><T s="Download" />{" "}{f.toUpperCase()}</a>)}</div>
    <Table head={["Date", "Particulars", "Type", "Amount", "Balance"]} empty="No transactions match these filters." rows={[...r.rows].reverse().map((x) => [fmtDate(x.date), x.label, x.kind, formatINR(x.amount), formatINR(x.balance)])} /></div>;
}
