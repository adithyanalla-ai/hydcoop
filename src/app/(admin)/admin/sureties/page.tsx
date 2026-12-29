import { T } from "@/components/T";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Avatar, PageHead, Table, Field } from "@/components/ui";
import { fileUrl } from "@/components/records";
import { ActionForm, Submit } from "@/components/client";
import { releaseSurety } from "@/app/actions/finance";

interface S { id: string; loan: string; borrower: string; guarantor: string; from: string; released: string | null; closed: boolean; guarantorStatus: string; active: number }

export default async function Page() {
  const me = await requireAdmin("loans.process", "loans.approve");
  const rows = await rpc<S[]>("surety_list");
  const who = await rpc<Record<string, { societyNo: string; rank: string | null; photoId: string | null }>>("surety_photos").catch(() => ({} as Record<string, never>));
  const person = (s: S) => <span key="p" className="inline-flex items-center gap-2 text-left"><Avatar name={s.guarantor} src={fileUrl(who[s.id]?.photoId)} className="size-11 text-sm" /><span>{s.guarantor}<span className="block text-sm text-muted">{[who[s.id]?.rank, who[s.id]?.societyNo].filter(Boolean).join(" · ")}</span></span></span>;
  return (
    <div className="space-y-5">
      <PageHead title="Sureties" intro="A surety is released by the Manager after the loan is closed. Check each surety's status and other commitments when verifying an application." />
      <Table head={["Loan", "Borrower", "Surety", "From", "Surety status", "Active commitments", "Released"]} empty="No sureties recorded."
        rows={rows.map((s) => [s.loan, s.borrower, person(s), s.from, s.guarantorStatus, s.active,
          s.released ?? (s.closed && me.perms.includes("loans.approve") ? <ActionForm key="a" action={releaseSurety} className="space-y-2"><input type="hidden" name="id" value={s.id} /><Field label="Reason" name="reason" required minLength={5} /><Submit><T s="Release" /></Submit></ActionForm> : "Active")])} />
    </div>
  );
}
