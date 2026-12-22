import { requireMember } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { ACCOUNT_LABEL, loansOf } from "@/data/queries";
import { PageHead } from "@/components/ui";
export default async function Page() {
  const { member } = await requireMember();
  const { t } = await getT();
  const list = [["Monthly deduction statement", "deductions?"], ...Object.entries(ACCOUNT_LABEL).map(([k, v]) => [`${v} statement`, `${k}?`]), ...loansOf(member.id).map((l) => [`Loan statement ${l.ref}`, `loan?loan=${l.id}&`])];
  return <><PageHead title={t("Statements")} intro="Download as PDF, Excel or CSV." />
    <ul className="space-y-2">{list.map(([label, path]) => <li key={label} className="card flex flex-wrap items-center justify-between gap-3 !py-3"><h2 className="font-bold">{label}</h2><div className="flex gap-2">{["pdf", "xlsx", "csv"].map((f) => <a key={f} className="btn-2" aria-label={`${label} as ${f}`} href={`/api/statements/${path}format=${f}`}>{f.toUpperCase()}</a>)}</div></li>)}</ul></>;
}
