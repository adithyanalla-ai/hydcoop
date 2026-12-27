import { requireMember } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { getT } from "@/lib/i18n";
import { PageHead, SectionHead, Table, Field, Select, Area, Badge } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { submitClaim } from "@/app/actions/finance";
import { CLAIM_KINDS } from "@/lib/finance";
import { formatINR } from "@/lib/money";
import { fmtDate } from "@/lib/rules";
import type { Claim } from "@/data/types";

export default async function Page() {
  await requireMember();
  const { t } = await getT();
  const claims = await rpc<Claim[]>("claim_list");
  return (
    <div className="space-y-5">
      <PageHead art="welfare" title={t("Benefit claims")} intro={t("Apply for welfare, scholarship or retirement benefits and follow each step. The Society decides every amount.")} />
      <details className="card"><summary className="min-h-11 cursor-pointer font-bold">{t("New claim")}</summary>
        <ActionForm action={submitClaim} className="mt-4 grid gap-3 sm:grid-cols-2">
          <Select label={t("Type")} name="kind" options={CLAIM_KINDS.map(([k, l]): [string, string] => [k, t(l)])} />
          <Field label={t("Amount requested (₹)")} name="requested" inputMode="decimal" />
          <div className="sm:col-span-2"><Area label={t("Details")} name="details" rows={3} required /></div>
          <div className="sm:col-span-2"><Field label={t("Supporting document (PDF or photo)")} name="document" type="file" accept="image/*,application/pdf" /></div>
          <div><Submit>{t("Submit claim")}</Submit></div>
        </ActionForm></details>
      <section><SectionHead title={t("Your claims")} />
        <Table head={[t("Reference"), t("Type"), t("Submitted"), t("Status"), t("Sanctioned"), t("Payment")]} empty={t("No claims yet.")}
          rows={claims.map((c) => [c.reference, t(CLAIM_KINDS.find(([k]) => k === c.kind)?.[1] ?? c.kind), fmtDate(c.date), <Badge key="s" value={c.status} label={t(c.status)} />, c.sanctioned ? formatINR(c.sanctioned) : "—", c.payment?.status === "Posted" ? fmtDate(c.payment.paidOn) : "—"])} />
      </section>
    </div>
  );
}
