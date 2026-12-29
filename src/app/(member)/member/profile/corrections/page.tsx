import Link from "next/link";
import { myCorrections, myRecords } from "@/data/member";
import { getT } from "@/lib/i18n";
import { Badge, Empty, Field, PageHead } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { CorrectionValue } from "@/components/CorrectionValue";
import { replyCorrection } from "@/app/actions/member";
import { FIELD_LABEL } from "@/lib/corrections";
import { fmtDate } from "@/lib/rules";

export const metadata = { title: "Correction requests" };
export default async function Page() {
  const m = (await myRecords()).member!;
  const items = await myCorrections();
  const { t } = await getT();
  return <div className="space-y-4"><PageHead title="Correction requests" intro="Every request you have sent, with the decision on each detail."><Link className="btn" href="/member/profile/corrections/new">{t("Request Correction")}</Link></PageHead>
    {!items.length && <Empty text="You have not sent any correction request." />}
    {items.map((c) => <article key={c.ref} className="card space-y-3" data-testid="correction">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-bold">{c.ref}</h2><p className="text-sm text-muted">{t("Submitted")} {fmtDate(c.submitted.slice(0, 10))}</p></div><Badge value={c.status} label={t(c.status)} /></div>
      <ul className="divide-y divide-line">{c.items.map((i) => <li key={i.id} className="grid gap-1 py-2 sm:grid-cols-[12rem_1fr_1fr_auto] sm:items-center sm:gap-4">
        <p className="font-semibold">{t(FIELD_LABEL[i.field] ?? i.field)}</p>
        <div className="text-muted"><span className="text-xs">{t("Current value")}</span><br /><CorrectionValue field={i.field} value={i.old} name={m.name} /></div>
        <div><span className="text-xs text-muted">{t("Proposed value")}</span><br /><CorrectionValue field={i.field} value={i.new} name={m.name} /></div>
        <Badge value={i.status} label={t(i.status)} />{i.remark && <p className="text-sm sm:col-span-4">{i.remark}</p>}</li>)}</ul>
      {c.files.length > 0 && <p className="text-sm">{t("Documents")}: {c.files.map((f) => <a key={f.id} className="link mr-3" href={`/api/files/${f.id}`}>{f.name}</a>)}</p>}
      {c.items.some((i) => i.status === "Information Required") && <ActionForm action={replyCorrection} className="space-y-2 rounded-xl bg-cloud p-3"><input type="hidden" name="ref" value={c.ref} />
        <Field label="Your answer" name="remark" required minLength={5} /><Field label="Supporting documents (up to 3, PDF or image)" name="files" type="file" multiple accept="application/pdf,image/*" /><Submit>{t("Send")}</Submit></ActionForm>}
    </article>)}
  </div>;
}
