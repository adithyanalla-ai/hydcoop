import { getT } from "@/lib/i18n";
import { fmtDate } from "@/lib/rules";
import type { LoanSurety } from "@/data/member";
import { Avatar, Badge } from "./ui";
import { fileUrl } from "./records";

/** Identity and relationship only: nothing about the other member's money or contact details. */
export async function SuretyCards({ sureties, showLoan }: { sureties: LoanSurety[]; showLoan?: boolean }) {
  const { t } = await getT();
  return <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{sureties.map((s) => (
    <li key={s.loanId + s.societyNo} data-testid="surety-card" className="card flex gap-3 !p-3">
      <Avatar name={s.name} src={fileUrl(s.photoId)} className="h-20 w-16 text-lg" />
      <div className="min-w-0"><p className="font-bold">{s.name}</p><p className="text-sm text-muted">{[s.rank, s.societyNo].filter(Boolean).join(" · ")}</p>
        {showLoan && <p className="text-sm">{t("Surety for")} {s.scheme} · {s.loanRef}</p>}
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted"><Badge value={s.status} label={t(s.status)} />{t("From")} {fmtDate(s.start)}</p></div>
    </li>))}</ul>;
}
