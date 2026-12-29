import { myRecords, myCorrections } from "@/data/member";
import { getT } from "@/lib/i18n";
import { Field, PageHead, Select, Avatar } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { fileUrl } from "@/components/records";
import { submitCorrection } from "@/app/actions/member";
import { CORRECTION_GROUPS } from "@/lib/corrections";
import { fmtDate } from "@/lib/rules";
import Link from "next/link";
import { More } from "@/components/More";

export const metadata = { title: "Request Correction" };
export default async function Page() {
  const m = (await myRecords()).member!;
  const { t } = await getT();
  const waiting = new Set((await myCorrections()).flatMap((c) => c.items).filter((i) => i.status === "Pending" || i.status === "Information Required").map((i) => i.field));
  const current: Record<string, string | null | undefined> = { name: m.name, relative_name: m.relativeName, gender: m.gender, dob: m.dob, mobile: m.mobile, email: m.email, address: m.address,
    admission_date: m.joinedSociety, general_no: m.generalNo, rank: m.rank, posting: m.posting, unit: m.unit, joined_service: m.joinedService, retirement_date: m.retirement };
  const shown = (k: string, date?: boolean) => { const v = current[k]; return !v || v === "—" ? "—" : date ? fmtDate(v) : v; };
  return <div className="space-y-4">
    <PageHead title="Request Correction" intro="Fill in only the details that are wrong. They are sent together under one reference, and your record stays as it is until the Society office approves each change." />
    <ActionForm action={submitCorrection} className="space-y-4">
      {CORRECTION_GROUPS.map((g) => <fieldset key={g.title} className="card min-w-0"><legend className="float-left mb-3 w-full text-lg font-bold">{t(g.title)}</legend>
        <More className="clear-left" label="Show fields"><div className="grid gap-3 md:grid-cols-2">{g.fields.map((x) => <div key={x.field} className="min-w-0 rounded-xl bg-cloud p-3">
          {waiting.has(x.field) ? <p className="mt-2 text-sm font-semibold text-crimson">{t(x.label)}: {t("A request is already waiting.")}</p>
            : x.options ? <Select label={x.label} name={x.field} options={[["", t("No change")], ...x.options.map((o) => [o, t(o)] as [string, string])]} />
            : <Field label={x.label} name={x.field} type={x.type ?? "text"} maxLength={300} />}
          <p className="mt-2 text-sm text-muted">{t("Current value")}: <strong className="break-words text-ink">{shown(x.field, x.type === "date")}</strong></p>
        </div>)}</div></More></fieldset>)}
      <section className="card"><h2 className="mb-3 text-lg font-bold">{t("Member photograph")}</h2>
        <div className="flex flex-wrap items-center gap-4"><Avatar name={m.name} src={fileUrl(m.photoId)} className="h-28 w-24 text-2xl" />
          {waiting.has("photo") ? <p className="text-sm font-semibold text-crimson">{t("A request is already waiting.")}</p> : <Field label="New photograph (under 4 MB)" name="photo" type="file" accept="image/jpeg,image/png,image/webp" />}</div></section>
      <section className="card space-y-4"><h2 className="text-lg font-bold">{t("Reason and supporting documents")}</h2>
        <div><label className="label" htmlFor="reason">{t("Why do these details need to change?")}</label><textarea id="reason" name="reason" className="input min-h-24" required minLength={5} maxLength={1000} /></div>
        <Field label="Supporting documents (up to 3, PDF or image)" name="files" type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp" />
        <p className="text-sm text-muted">{t("For a bank account change, use the bank details request.")} <Link className="link" href="/member/grievances/new?category=Bank%20Details%20Correction">{t("Bank Details Correction")}</Link></p>
      </section>
      <Submit>{t("Submit request")}</Submit>
    </ActionForm>
  </div>;
}
