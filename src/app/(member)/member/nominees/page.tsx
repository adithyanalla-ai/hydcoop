import { requireMember } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { Avatar, Badge, Facts, PageHead, Field, Table } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { submitNominee } from "@/app/actions/member";
import { age, fmtDate } from "@/lib/rules";
import { requestsOf } from "@/data/queries";
import { db } from "@/data/store";

export default async function Page({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const { member: m } = await requireMember();
  const { t } = await getT();
  const { edit } = await searchParams;
  const active = m.nominees.filter((n) => n.active);
  const target = active.find((n) => n.id === edit);
  return (
    <div className="space-y-6">
      <PageHead title={t("My Nominees")} intro={`Visible only to you and authorised staff. Shares must total 100%. Up to ${db().settings.maxNominees} nominees.`} />
      <ul className="grid gap-4 lg:grid-cols-2">{active.map((n) => (
        <li key={n.id} className="card">
          <div className="mb-4 flex gap-4"><Avatar name={n.name} src={n.photoId && `/api/files/${n.photoId}`} className="h-32 w-24 text-2xl" />
            <div><h2 className="text-xl font-bold">{n.name}</h2><p className="text-muted">{n.relation}</p><p className="money text-3xl font-extrabold text-society">{n.share}%</p><Badge value={n.verified ? "Verified" : "Pending"} label={t(n.verified ? "Verified" : "Not verified")} /></div></div>
          <Facts cols="sm:grid-cols-3" items={[["Date of birth", fmtDate(n.dob)], ["Age", age(n.dob, new Date())], ["Contact", n.phone || "—"], ["Guardian", n.guardian || "Not applicable"], ["Nominated on", fmtDate(n.nominatedOn)], ["Record", "Active"], ["Address", n.address || "—"], ["Documents", n.documents.join(", ") || "—"]]} />
          <a className="btn-2 mt-4" href={`/member/nominees?edit=${n.id}#form`}>Update or replace</a>
        </li>))}</ul>
      <section id="form" className="card scroll-mt-20"><h2 className="mb-3 text-lg font-bold">{target ? `Update or replace ${target.name}` : "Add a nominee"}</h2>
        <ActionForm action={submitNominee} key={target?.id ?? "new"}>
          <input type="hidden" name="target" value={target?.id ?? ""} />
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Nominee name" name="name" defaultValue={target?.name} required /><Field label={t("Relationship")} name="relation" defaultValue={target?.relation} required />
            <Field label={t("Date of birth")} name="dob" type="date" defaultValue={target?.dob} required /><Field label="Phone" name="phone" inputMode="numeric" />
            <Field label="Address" name="address" defaultValue={target?.address} /><Field label="Guardian (required if under 18)" name="guardian" defaultValue={target?.guardian} />
            <Field label={`${t("Nomination share")} (%)`} name="share" type="number" min={1} max={100} defaultValue={target?.share} required />
            {active.filter((n) => n.id !== target?.id).map((n) => <Field key={n.id} label={`New share for ${n.name} (%)`} name={`share_${n.id}`} type="number" min={1} max={100} defaultValue={n.share} />)}
            <Field label="Nominee photograph (optional)" name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
            <Field label="Supporting documents" name="files" type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" />
          </div>
          {!target && <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="replaceAll" className="size-5 accent-society" />Replace all current nominees with this one</label>}
          <Submit>{t("Submit request")}</Submit>
        </ActionForm></section>
      <section><h2 className="mb-2 text-lg font-bold">Nomination history</h2>
        <Table head={["Item", "Date", "Status"]} rows={[
          ...requestsOf(m.id).filter((r) => r.change?.kind === "nominee").map((r) => [r.details, fmtDate(r.submitted), <Badge key={r.id} value={r.status} />]),
          ...m.nominees.map((n) => [`${n.name} at ${n.share}%`, fmtDate(n.nominatedOn), <Badge key={n.id} value={n.active ? "Active" : "Inactive"} label={n.active ? "Current" : "Historical"} />]),
        ]} /></section>
    </div>
  );
}
