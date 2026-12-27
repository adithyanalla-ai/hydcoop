import { T } from "@/components/T";
import Link from "next/link";
import { Search } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { provisionAccounts, resetAccountPassword, setAccountStatus } from "@/app/actions/accounts";
import { IssueForm } from "@/components/Credentials";
import { ActionForm, Submit } from "@/components/client";
import { Badge, Field, PageHead, Table } from "@/components/ui";
import { fmtDate } from "@/lib/rules";

interface Row { memberId: string; name: string; societyNo: string; membership: string; employeeId: string | null; state: string; lastLogin: string | null }
interface Accounts { total: number; counts: Record<string, number>; rows: Row[]; history: { at: string; action: string; target: string | null; by: string }[] }
const STATES: [string, string][] = [["none", "Not provisioned"], ["first-sign-in", "Awaiting first sign-in"], ["expired", "Temporary password expired"], ["active", "Active"], ["suspended", "Suspended"]];
const label = Object.fromEntries(STATES);

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; state?: string; page?: string; reset?: string }> }) {
  await requireAdmin("accounts.manage");
  const { q = "", state = "", page = "1", reset = "" } = await searchParams;
  const n = Math.max(1, Number(page) || 1);
  const data = await rpc<Accounts>("admin_accounts", { p_q: q.slice(0, 60), p_state: state.slice(0, 20), p_page: n });
  const link = (over: Record<string, string>) => `?${new URLSearchParams({ q, state, page: String(n), ...over })}`;

  return <div className="space-y-5">
    <PageHead title="Member Accounts" intro="Members sign in with their employee code. Create access only after verifying identity. Passwords can never be viewed, only replaced." />
    <form className="card flex flex-wrap items-end gap-3">
      <label className="min-w-56 flex-1"><span className="label"><T s="Search by name, society number or employee code" /></span><input className="input" name="q" defaultValue={q} /></label>
      <label><span className="label"><T s="Access status" /></span><select className="input" name="state" defaultValue={state}><option value=""><T s="All" /></option>{STATES.map(([v, t]) => <option key={v} value={v}>{t} ({data.counts[v] ?? 0})</option>)}</select></label>
      <button className="btn"><Search size={18} aria-hidden /><T s="Search" /></button>
    </form>

    <section className="space-y-3">
      <IssueForm id="provision" action={provisionAccounts}>
        <div className="card flex flex-wrap items-center justify-between gap-3">
          <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="verified" value="yes" className="size-5" /><T s="I have verified the identity of every selected member." /></label>
          <Submit><T s="Create access for selected" /></Submit>
        </div>
      </IssueForm>
      <Table head={["Member", "Employee code", "Status", "Last sign-in", "Actions"]} empty="No members match." rows={data.rows.map((r) => [
        <span key="m"><Link className="font-semibold underline-offset-4 hover:underline" href={`/admin/members/${r.memberId}`}>{r.name}</Link><br /><span className="text-sm text-muted">{r.societyNo}</span></span>,
        r.employeeId ?? <Link key="c" className="link" href={`/admin/members/${r.memberId}?tab=Service`}><T s="Assign code" /></Link>,
        <Badge key="s" value={r.state === "active" ? "Active" : r.state === "suspended" ? "Rejected" : r.state === "none" ? "Inactive" : "Pending"} label={label[r.state]} />,
        r.lastLogin ? fmtDate(r.lastLogin.slice(0, 10)) : "—",
        r.state === "none"
          ? r.employeeId && r.membership === "Active"
            ? <label key="a" className="inline-flex min-h-11 items-center gap-2"><input type="checkbox" form="provision" name="code" value={r.employeeId} className="size-5" /><T s="Select" />{" "}{r.employeeId}</label>
            : <span key="a" className="text-sm text-muted">{r.membership === "Active" ? "Needs an employee code" : "Membership not active"}</span>
          : <div key="a" className="flex flex-col items-end gap-1 lg:items-start">
            <Link className="link" href={`${link({ reset: r.employeeId ?? "" })}#reset`}><T s="Reset password" /></Link>
            <details key={r.state}><summary className="link cursor-pointer">{r.state === "suspended" ? "Reactivate" : "Suspend"}</summary>
              <ActionForm action={setAccountStatus} className="w-56 space-y-2 py-2 text-left"><input type="hidden" name="member" value={r.memberId} /><input type="hidden" name="active" value={r.state === "suspended" ? "yes" : "no"} />
                <Field label="Reason" name="reason" required minLength={5} /><Submit className="btn-2"><T s="Confirm" /></Submit></ActionForm></details>
          </div>,
      ])} />
      {data.total > 25 && <nav aria-label="Pages" className="flex items-center justify-between">{n > 1 ? <Link className="btn-2" href={link({ page: String(n - 1) })}><T s="Previous" /></Link> : <span />}<span><T s="Page" />{" "}{n} of {Math.ceil(data.total / 25)}</span>{n * 25 < data.total ? <Link className="btn-2" href={link({ page: String(n + 1) })}><T s="Next" /></Link> : <span />}</nav>}
    </section>

    <section id="reset" className="card scroll-mt-20">
      <h2 className="text-lg font-bold"><T s="Verified password reset" /></h2>
      <p className="mb-3 text-muted"><T s="The member is signed out everywhere and receives a new temporary password." /></p>
      <IssueForm action={resetAccountPassword}>
        <div className="grid gap-3 md:grid-cols-2"><Field key={reset} label="Employee code" name="code" defaultValue={reset} required /><Field label="How identity was verified" name="verification" required minLength={10} hint="For example: in person, police identity card checked." /></div>
        <Submit><T s="Reset password" /></Submit>
      </IssueForm>
    </section>

    <section><h2 className="mb-2 text-lg font-bold"><T s="Recent sign-in and account history" /></h2>
      <Table head={["When", "Event", "Account", "By"]} empty="Nothing recorded yet." rows={data.history.map((h) => [new Date(h.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }), h.action, h.target ?? "—", h.by])} /></section>
  </div>;
}
