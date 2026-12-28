import { T } from "@/components/T";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { bundle, grievanceSetup } from "@/data/member";
import { acct, ACCOUNT_LABEL, demandTotal, demandPending } from "@/data/queries";
import { Avatar, Badge, Facts, Field, PageHead, Table, Timeline, Empty } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { PhotoEditor } from "@/components/PhotoEditor";
import { NomineeEditor } from "@/components/NomineeEditor";
import { show, fileUrl } from "@/components/records";
import { setMemberPhoto, updateMember } from "@/app/actions/admin";
import { formatINR } from "@/lib/money";
import { fmtDate, fmtMonth, mask } from "@/lib/rules";
import { getT } from "@/lib/i18n";

const TABS = ["Overview", "Personal", "Service", "Nominees", "Loans", "Savings", "Deductions", "Grievances", "Audit History"];
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const me = await requireAdmin("members.read");
  const { t } = await getT();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const data = await bundle(id);
  const m = data.member;
  if (!m) notFound();
  const wanted = (await searchParams).tab;
  const tab = TABS.find((x) => x === wanted) ?? "Overview";
  const can = (p: string) => me.perms.includes(p);
  const money = can("financial.read");
  const d = (v: string | null) => show(v && fmtDate(v));
  const edit = (fields: [string, string, string?, string?][]) => can("members.write") && (
    <details className="card"><summary className="min-h-11 cursor-pointer py-2 font-bold"><T s="Edit these details" /></summary>
      <ActionForm action={updateMember}><input type="hidden" name="member" value={m.id} />
        <div className="grid gap-3 md:grid-cols-3">{fields.map(([name, label, value, type]) => <Field key={name} name={name} label={label} type={type} defaultValue={value} />)}</div>
        <Field label="Reason for the change (required, recorded in the audit history)" name="reason" required minLength={5} />
        <Submit><T s="Save changes" /></Submit></ActionForm></details>);
  const maxNominees = (await grievanceSetup()).maxNominees;
  const restricted = <p className="card text-muted"><T s="Your role does not include financial records." /></p>;

  return <div className="space-y-4">
    <PageHead title={m.name} intro={`${m.societyNo} · ${m.rank || "Rank not recorded"}`}><Badge value={m.status} label={`${t(m.status)} · ${t(m.service)}`} /></PageHead>
    <nav aria-label="Member sections" className="flex gap-1 overflow-x-auto rounded-2xl border border-line bg-white p-1">{TABS.map((x) => <Link key={x} href={`?tab=${encodeURIComponent(x)}`} aria-current={x === tab ? "page" : undefined} className={`flex min-h-11 shrink-0 items-center rounded-xl px-3 font-semibold ${x === tab ? "bg-navy text-white" : "hover:bg-cloud"}`}>{t(x)}</Link>)}</nav>

    {tab === "Overview" && <>
      <section className="card flex flex-col gap-4 sm:flex-row"><Avatar name={m.name} src={fileUrl(m.photoId)} className="h-40 w-32 text-3xl" />
        <div className="flex-1"><Facts cols="sm:grid-cols-3" items={[["Society number", m.societyNo], ["Employee Code", show(m.employeeId)], ["General number", show(m.generalNo)], ["Mobile", show(m.mobile)], ["Unit", show(m.unit)], ["Nominees", m.nominees.filter((n) => n.active).length], ["Active loans", data.loans.filter((l) => !l.closed).length], ["Requests", data.grievances.length], ["Records as of", d(data.asOf)]]} /></div></section>
      {can("financial.read") && <p className="card"><Link className="link" href={`/admin/financial-records/history?member=${m.id}`}><T s="Complete transaction history" /></Link></p>}
      {can("members.write") && <section className="card"><h2 className="mb-2 font-bold"><T s={m.photoId ? "Replace photograph" : "Upload photograph"} /></h2><PhotoEditor action={setMemberPhoto} fields={{ member: m.id }} needReason />
        {m.photoHistory.length > 0 && <p className="mt-2 text-sm text-muted">{m.photoHistory.length}{" "}<T s="earlier photograph(s) kept in history." /></p>}</section>}
    </>}

    {tab === "Personal" && <>
      <section className="card"><Facts cols="sm:grid-cols-3" items={[["Full name", m.name], ["Father/Husband name", show(m.relativeName)], ["Gender", show(m.gender)], ["Date of birth", d(m.dob)], ["Mobile", show(m.mobile)], ["Email", show(m.email)], ["Address", show(m.address)], ["Bank", show(m.bank && `${m.bank.name} ${mask(m.bank.last4)} · ${m.bank.ifsc}`)], ["Admission date", d(m.joinedSociety)]]} /></section>
      {edit([["name", "Full name", m.name], ["relative_name", "Father/Husband name", m.relativeName], ["gender", "Gender", m.gender], ["dob", "Date of birth", m.dob, "date"], ["mobile", "Mobile", m.mobile], ["email", "Email", m.email], ["address", "Address", m.address], ["admission_date", "Admission date", m.joinedSociety ?? "", "date"], ["status", "Status (Active, Inactive or Closed)", m.status]])}
      {can("members.write") && <details className="card"><summary className="min-h-11 cursor-pointer py-2 font-bold"><T s="Change bank details" /></summary><ActionForm action={updateMember}><input type="hidden" name="member" value={m.id} />
        <div className="grid gap-3 md:grid-cols-3"><Field label="Bank" name="bank" required /><Field label="IFSC" name="ifsc" required /><Field label="Account number" name="account" autoComplete="off" required hint="Only the last four digits are stored." /></div><Field label="Reason" name="reason" required minLength={5} /><Submit><T s="Save bank details" /></Submit></ActionForm></details>}
      <section><h2 className="mb-2 font-bold"><T s="Documents" /></h2><Table head={["Document", "Category", "Status"]} empty="No documents on record." rows={m.documents.map((x) => [x.fileId ? <a key="a" className="link" href={`/api/files/${x.fileId}`}>{x.name}</a> : x.name, x.category, <Badge key="b" value={x.verified ? "Verified" : "Pending"} />])} /></section>
    </>}

    {tab === "Service" && <>
      <section className="card"><Facts cols="sm:grid-cols-3" items={[["Employee Code", show(m.employeeId)], ["General number", show(m.generalNo)], ["Rank", show(m.rank)], ["Unit", show(m.unit)], ["Posting", show(m.posting)], ["Police joining date", d(m.joinedService)], ["Retirement date", d(m.retirement)], ["Service status", m.service]]} /></section>
      {edit([["employee_id", "Employee Code", m.employeeId], ["general_no", "General number", m.generalNo], ["rank", "Rank", m.rank], ["unit", "Unit", m.unit], ["posting", "Posting", m.posting], ["joined_service", "Police joining date", m.joinedService ?? "", "date"], ["retirement_date", "Retirement date", m.retirement ?? "", "date"], ["service_status", "Service status (Serving or Retired)", m.service]])}
    </>}

    {tab === "Nominees" && <>
      {!m.nominees.length && <Empty text="No nominee is recorded." />}
      <Table head={["Nominee", "Relationship", "Date of birth", "Share", "Guardian", "Document", "Version", "Record"]} empty="No nomination history." rows={m.nominees.map((n) => [
        <span key="n" className="flex items-center gap-2"><Avatar name={n.name} src={fileUrl(n.photoId)} className="size-10 text-sm" />{n.name}</span>, n.relation, fmtDate(n.dob), `${n.share}%`, n.guardian || "—",
        n.documentId ? <a key="d" className="link" href={`/api/files/${n.documentId}`}><T s="Open" /></a> : "—", n.version, <Badge key="s" value={n.active ? "Active" : n.pending ? "Pending" : "Inactive"} label={n.active ? "Current" : n.pending ? "Awaiting approval" : "Historical"} />])} />
      {can("nominees.write") && <NomineeEditor member={m} max={maxNominees} />}
    </>}

    {tab === "Loans" && (!money ? restricted : <>
      <Table head={["Reference", "Scheme", "Sanctioned", "Outstanding", "EMI", "Sureties", "Status"]} empty="No loans on record." rows={data.loans.map((l) => [l.ref, l.scheme, formatINR(l.amount), formatINR(l.outstanding), formatINR(l.emi), l.sureties.join(", ") || "—", <Badge key="s" value={l.closed ? "Closed" : "Active"} />])} />
      <Table head={["Application", "Amount", "Stage"]} empty="No applications." rows={data.applications.map((a) => [a.ref, formatINR(a.amount), <Badge key="s" value={a.stage} />])} /></>)}
    {tab === "Savings" && (!money ? restricted : <Table head={["Account", "Balance", "Last entry"]} empty="Account records are not available yet." rows={m.accounts.map((a) => [ACCOUNT_LABEL[a.key], formatINR(acct(m, a.key)!), d(a.updated)])} />)}
    {tab === "Deductions" && (!money ? restricted : <Table head={["Month", "Demand", "Recovered", "Pending"]} empty="No demand records." rows={data.demands.map((x) => [fmtMonth(x.month), formatINR(demandTotal(x)), formatINR(x.recovered), formatINR(demandPending(x))])} />)}
    {tab === "Grievances" && (can("grievances.manage")
      ? <Table head={["Reference", "Category", "Submitted", "Status"]} empty="No requests." rows={data.grievances.map((g) => [<Link key="l" className="link" href={`/admin/grievances/${g.ref}`}>{g.ref}</Link>, g.category, fmtDate(g.submitted), <Badge key="s" value={g.status} />])} />
      : <p className="card text-muted"><T s="Your role does not include grievances." /></p>)}
    {tab === "Audit History" && (m.history.length ? <section className="card"><Timeline items={[...m.history].reverse().map((h) => ({ title: h.text, meta: `${fmtDate(h.date)} · by ${h.by}${h.approver ? ` · approved by ${h.approver}` : ""}`, note: [h.old !== null ? `Was: ${h.old}` : "", h.new !== null ? `Now: ${h.new}` : "", h.reason].filter(Boolean).join(" · ") }))} /></section> : <Empty text="No recorded changes." />)}
  </div>;
}
