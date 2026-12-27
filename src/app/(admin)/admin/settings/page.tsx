import { T } from "@/components/T";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { grievanceSetup } from "@/data/member";
import { Field, PageHead, SectionHead } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { setApplications } from "@/app/actions/registry";
import { publicExtras } from "@/data/public";
import { mailMissing } from "@/lib/mail";
import { sendQueuedEmail, setEmail, testEmail, saveCategory, saveSecurity, saveSettings, saveStatus } from "@/app/actions/admin";

export default async function Page() {
  await requireAdmin("settings.manage");
  const s = await grievanceSetup();
  const security = await rpc<{ requireAdminMfa: boolean }>("security_settings");
  const { applicationsOpen } = await publicExtras();
  const mail = await rpc<{ enabled: boolean; queued: number; sent: number; failed: number; lastError: string | null }>("email_status"), missing = mailMissing();
  const category = (c?: (typeof s.categories)[number]) => (
    <ActionForm action={saveCategory} key={c?.name ?? "new"} className="card grid items-end gap-3 sm:grid-cols-[2fr_1fr_1fr_auto_auto]">
      <Field label="Category" name="name" defaultValue={c?.name} readOnly={!!c} required /><Field label="Reply within (days)" name="sla" type="number" min={1} defaultValue={c?.slaDays ?? 15} /><Field label="Order" name="order" type="number" defaultValue={c?.order ?? 100} />
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="active" defaultChecked={c?.active ?? true} className="size-5 accent-blue" /><T s="Active" /></label><Submit className="btn-2"><T s="Save" /></Submit></ActionForm>);
  return <div className="space-y-6"><PageHead title="Settings" />
    <ActionForm action={saveSettings} className="card flex flex-wrap items-end gap-3"><Field label="Maximum nominees per member" name="maxNominees" type="number" min={1} max={10} defaultValue={s.maxNominees} /><Submit><T s="Save" /></Submit></ActionForm>
    <ActionForm action={setApplications} className="card space-y-2"><h2 className="font-bold"><T s="Online membership applications" /></h2>
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="open" defaultChecked={applicationsOpen} className="size-5 accent-blue" /><T s="Accept applications from the public website" /></label><Submit className="btn-2"><T s="Save application setting" /></Submit></ActionForm>
    <ActionForm action={saveSecurity} className="card space-y-2"><h2 className="font-bold"><T s="Administrator sign-in security" /></h2>
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="requireMfa" defaultChecked={security.requireAdminMfa} className="size-5 accent-blue" /><T s="Require an authenticator code from every administrator" /></label>
      <p className="text-sm text-muted"><T s="Set up your own authenticator first (" /><a className="font-semibold text-blue underline" href="/admin/mfa"><T s="Two-step sign-in" /></a><T s="). This can be switched on only from a session that used it." /></p><Submit className="btn-2"><T s="Save" /></Submit></ActionForm>
    <section id="email" className="card space-y-3"><h2 className="font-bold"><T s="Email notifications" /></h2>
      <p className="text-sm">{missing.length ? `Not configured. Set on the server: ${missing.join(", ")}.` : "The mail server settings are present."}</p>
      <p className="text-sm text-muted"><T s="Sent for: account created, password changed, access changed, application status and new member notifications. Messages carry no amounts or passwords. Administrator password recovery is sent by Supabase Auth and is set up there." /></p>
      <p className="text-sm"><T s="Waiting" />{" "}{mail.queued}{" "}<T s="· Sent" />{" "}{mail.sent}{" "}<T s="· Failed" />{" "}{mail.failed}{mail.lastError ? ` · Last error: ${mail.lastError}` : ""}</p>
      <ActionForm action={setEmail} className="space-y-2"><label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="enabled" defaultChecked={mail.enabled} className="size-5 accent-blue" /><T s="Send email notifications" /></label><Submit className="btn-2"><T s="Save" /></Submit></ActionForm>
      <div className="flex flex-wrap items-start gap-3"><ActionForm action={testEmail}><Submit className="btn-2"><T s="Send a test to my address" /></Submit></ActionForm>
        <ActionForm action={sendQueuedEmail}><Submit className="btn-2"><T s="Send waiting messages" /></Submit></ActionForm></div>
    </section>
    <section className="space-y-2"><SectionHead title="Request statuses" /><p className="text-muted"><T s="Rename the labels members see. The workflow steps themselves are fixed." /></p>
      <div className="grid gap-2 md:grid-cols-2">{s.statuses.map((x) => <ActionForm key={x.code} action={saveStatus} className="card flex flex-wrap items-end gap-2"><input type="hidden" name="code" value={x.code} /><div className="flex-1"><label className="label" htmlFor={`st-${x.code}`}>{x.code}</label><input id={`st-${x.code}`} name="label" className="input" defaultValue={x.label} /></div><Submit className="btn-2"><T s="Save" /></Submit></ActionForm>)}</div></section>
    <section className="space-y-2"><SectionHead title="Request categories" />{s.categories.map((c) => category(c))}<h3 className="pt-2 font-bold"><T s="Add a category" /></h3>{category()}</section></div>;
}
