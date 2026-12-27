import { T } from "@/components/T";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { PageHead, Table, Field } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { releaseSurety } from "@/app/actions/finance";

interface S { id: string; loan: string; borrower: string; guarantor: string; from: string; released: string | null; closed: boolean; guarantorStatus: string; active: number }

export default async function Page() {
  const me = await requireAdmin("loans.process", "loans.approve");
  const rows = await rpc<S[]>("surety_list");
  return (
    <div className="space-y-5">
      <PageHead title="Sureties" intro="A surety is released by the Manager after the loan is closed. Check each surety's status and other commitments when verifying an application." />
      <Table head={["Loan", "Borrower", "Surety", "From", "Surety status", "Active commitments", "Released"]} empty="No sureties recorded."
        rows={rows.map((s) => [s.loan, s.borrower, s.guarantor, s.from, s.guarantorStatus, s.active,
          s.released ?? (s.closed && me.perms.includes("loans.approve") ? <ActionForm key="a" action={releaseSurety} className="space-y-2"><input type="hidden" name="id" value={s.id} /><Field label="Reason" name="reason" required minLength={5} /><Submit><T s="Release" /></Submit></ActionForm> : "Active")])} />
    </div>
  );
}
