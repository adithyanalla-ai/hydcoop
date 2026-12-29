import { myRecords } from "@/data/member";
import { AsOf } from "@/components/records";
import { getT } from "@/lib/i18n";
import { ACCOUNT_LABEL } from "@/data/queries";
import { PageHead } from "@/components/ui";
export default async function Page() {
  const data = await myRecords();
  const { t } = await getT();
  const list = [["Member account summary", "summary?"], ["Surety summary", "sureties?"], ["Monthly deduction statement", "deductions?"], ...data.member!.accounts.map((a) => [`${ACCOUNT_LABEL[a.key]} statement`, `${a.key}?`]), ...data.loans.map((l) => [`Loan statement ${l.ref}`, `loan?loan=${l.id}&`])];
  return <><PageHead art="statements" title={t("Statements")} intro="Download as PDF, Excel or CSV." />
    <div className="mb-3"><AsOf date={data.asOf} /></div>
    <ul className="space-y-2">{list.map(([label, path]) => <li key={label} className="card flex flex-wrap items-center justify-between gap-3 !py-3"><h2 className="font-bold">{label}</h2><div className="flex flex-wrap gap-2">{["pdf", "xlsx", "csv"].map((f) => <a key={f} className="btn-2" aria-label={`${label} as ${f}`} href={`/api/statements/${path}format=${f}`}>{f.toUpperCase()}</a>)}</div></li>)}</ul></>;
}
