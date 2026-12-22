import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/session";
import { can } from "@/lib/permissions";
import { db, audit } from "@/data/store";
import { acct, ACCOUNT_LABEL, loansOf } from "@/data/queries";
import { Avatar, Badge, Facts, PageHead, Table } from "@/components/ui";
import { formatINR } from "@/lib/money";
import { fmtDate, mask } from "@/lib/rules";
import { activateMember } from "@/app/actions/staff";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireStaff("members.read");
  const id = (await params).id;
  const m = db().members.find((x) => x.id === id);
  if (!m) notFound();
  audit(user.name, "Viewed member record", m.societyNo);
  const fin = can(user.role, "members.financial");
  return <div className="space-y-4"><PageHead title={m.name} intro={m.societyNo}><Badge value={m.status} /></PageHead>
    <div className="card flex flex-col gap-4 sm:flex-row"><Avatar name={m.name} src={m.photoId && `/api/files/${m.photoId}`} className="h-32 w-24 text-2xl" /><div className="flex-1"><Facts cols="sm:grid-cols-3" items={[["Rank", m.rank], ["Unit", m.unit], ["General number", m.generalNo], ["Employee ID", m.employeeId], ["Date of birth", fmtDate(m.dob)], ["Mobile", m.mobile], ["Address", m.address || "—"], ["Bank", `${m.bank.name} ${mask(m.bank.last4)}`], ["Admitted", fmtDate(m.joinedSociety)]]} /></div></div>
    {m.status === "Inactive" && can(user.role, "requests.approve") && <form action={activateMember}><input type="hidden" name="id" value={m.id} /><button className="btn">Approve and activate record</button></form>}
    {fin && <><h2 className="text-lg font-bold">Accounts (read-only, sourced from Smart CBS)</h2><Table head={["Account", "Balance"]} rows={m.accounts.map((a) => [ACCOUNT_LABEL[a.key], formatINR(acct(m, a.key))])} />
      <h2 className="text-lg font-bold">Loans</h2><Table head={["Reference", "Scheme", "Outstanding", "Status"]} rows={loansOf(m.id).map((l) => [l.ref, l.scheme, formatINR(l.outstanding), l.closed ? "Closed" : "Active"])} />
      <h2 className="text-lg font-bold">Nominees</h2><Table head={["Name", "Relationship", "Share", "Record"]} rows={m.nominees.map((n) => [n.name, n.relation, `${n.share}%`, n.active ? "Current" : "Historical"])} /></>}</div>;
}
