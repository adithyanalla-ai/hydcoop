import { T } from "@/components/T";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { PageHead, Table, Field, Select, Area, Badge } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { Pager, pageNo } from "@/components/admin";
import { prepareVoucher, setPeriod } from "@/app/actions/posting";
import { KINDS, TEMPLATE_HEADERS } from "@/lib/posting";
import { formatINR } from "@/lib/money";

interface Row { id: string; reference: string; kind: string; status: string; date: string; sourceRef: string; lines: number; total: number; preparedBy: string }
interface List { count: number; rows: Row[]; periods: { month: string; locked: boolean; reason: string }[] }
const STATUSES = ["", "Pending approval", "Posted", "Rejected", "Reversed"];
const kindName = (k: string) => KINDS.find(([v]) => v === k)?.[1] ?? (k === "loan_disbursement" ? "Loan disbursement" : "Reversal");

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const me = await requireAdmin("finance.prepare", "finance.approve", "financial.read");
  const q = await searchParams, status = STATUSES.includes(q.status ?? "") ? q.status ?? "" : "", page = pageNo(q.page);
  const list = await rpc<List>("voucher_list", { p_status: status || null, p_offset: (page - 1) * 25 });
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  return (
    <div className="space-y-6">
      <PageHead title="Posting and approvals" intro="A transaction changes member balances only after a second officer approves it." />
      {me.perms.includes("finance.prepare") && (
        <details className="card" data-testid="prepare">
          <summary className="min-h-11 cursor-pointer text-lg font-bold"><T s="Prepare a transaction or recovery batch" /></summary>
          <ActionForm action={prepareVoucher} className="mt-4 grid gap-4 md:grid-cols-2">
            <input type="hidden" name="key" value={randomUUID()} />
            <Select label="Type" name="kind" options={KINDS.map(([v, l]) => [v, l])} />
            <Field label="Transaction date" name="date" type="date" max={today} defaultValue={today} required />
            <Field label="Recovery month" name="month" type="month" hint="Needed for salary recovery" />
            <Field label="Source or batch reference" name="sourceRef" required minLength={2} maxLength={60} />
            <div className="md:col-span-2"><Field label="Description" name="narration" required minLength={3} maxLength={200} /></div>
            <div className="md:col-span-2"><Field label="Excel or CSV file" name="file" type="file" accept=".csv,.xlsx" /></div>
            <div className="md:col-span-2"><Area label="Or type rows (comma separated, first line is the headings)" name="rows" rows={4} placeholder={"Employee Code,Membership Number,Share Capital,Regular Thrift\n,DEMO-0001,500,1000"} /></div>
            <p className="text-sm text-muted md:col-span-2"><T s="Columns:" />{" "}{TEMPLATE_HEADERS.join(", ")}<T s=". Amounts are in rupees. Row Total is optional and is checked when given." /></p>
            <div className="flex flex-wrap gap-2 md:col-span-2">
              <Submit className="btn-2" name="mode" value="check"><T s="Check without saving" /></Submit>
              <Submit name="mode" value="submit"><T s="Send for approval" /></Submit>
            </div>
          </ActionForm>
        </details>
      )}
      <nav aria-label="Status" className="flex flex-wrap gap-2">
        {STATUSES.map((x) => <Link key={x} href={x ? `/admin/posting?status=${encodeURIComponent(x)}` : "/admin/posting"} aria-current={x === status ? "page" : undefined} className="btn-2 !px-3 text-sm aria-[current=page]:!border-navy aria-[current=page]:!bg-navy aria-[current=page]:!text-white">{x || "All"}</Link>)}
      </nav>
      <Table head={["Reference", "Date", "Type", "Source", "Lines", "Total", "Status", "Prepared by"]} empty="No transactions to show."
        rows={list.rows.map((r) => [<Link key={r.id} href={`/admin/posting/${r.id}`} className="font-semibold text-blue underline">{r.reference}</Link>, r.date, kindName(r.kind), r.sourceRef, r.lines, formatINR(r.total), <Badge key="s" value={r.status} />, r.preparedBy])} />
      <Pager page={page} total={list.count} size={25} params={status ? { status } : {}} />
      {me.perms.includes("finance.approve") && (
        <details className="card">
          <summary className="min-h-11 cursor-pointer text-lg font-bold"><T s="Accounting periods" /></summary>
          <ul className="my-3 space-y-1 text-sm">{list.periods.map((p) => <li key={p.month}>{p.month}: {p.locked ? "Locked" : "Reopened"}. {p.reason}</li>)}</ul>
          <ActionForm action={setPeriod} className="grid gap-4 md:grid-cols-3">
            <Field label="Month" name="month" type="month" required />
            <Select label="Action" name="lock" options={[["lock", "Lock"], ["reopen", "Reopen"]]} />
            <Field label="Reason" name="reason" required minLength={5} />
            <div className="md:col-span-3"><Submit><T s="Apply" /></Submit></div>
          </ActionForm>
        </details>
      )}
    </div>
  );
}
