import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Avatar, Badge, Field, PageHead, Select, Table } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { Pager, pageNo } from "@/components/admin";
import { addMember } from "@/app/actions/admin";
import { fileUrl } from "@/components/records";

interface Row { id: string; name: string; societyNo: string; employeeId: string; generalNo: string; rank: string; unit: string; status: string; service: string; photoId: string | null; nominees: number }
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requireAdmin("members.read");
  const sp = await searchParams;
  const f = { q: sp.q ?? "", rank: sp.rank ?? "", unit: sp.unit ?? "", status: sp.status ?? "", service: sp.service ?? "", photo: sp.photo ?? "", nominee: sp.nominee ?? "", account: sp.account ?? "" };
  const page = pageNo(sp.page);
  const r = await rpc<{ total: number; rows: Row[]; ranks: string[]; units: string[] }>("admin_members", { p_q: f.q, p_rank: f.rank, p_unit: f.unit, p_status: f.status, p_service: f.service, p_page: page, p_photo: f.photo, p_nominee: f.nominee, p_account: f.account });
  const any = (xs: string[]): [string, string][] => [["", "Any"], ...xs.map((x): [string, string] => [x, x])];
  return <div className="space-y-4"><PageHead title="Members" />
    <form method="get" role="search" className="card grid items-end gap-3 sm:grid-cols-3 xl:grid-cols-5">
      <Field label="Name, number, GL ID, rank or unit" name="q" type="search" defaultValue={f.q} /><Select label="Rank" name="rank" options={any(r.ranks)} defaultValue={f.rank} /><Select label="Unit" name="unit" options={any(r.units)} defaultValue={f.unit} />
      <Select label="Status" name="status" options={any(["Active", "Inactive", "Closed"])} defaultValue={f.status} /><Select label="Service" name="service" options={any(["Serving", "Retired"])} defaultValue={f.service} /><Select label="Photograph" name="photo" options={[["", "Any"], ["with", "With photograph"], ["without", "Without photograph"]]} defaultValue={f.photo} />
      <Select label="Nominee" name="nominee" options={[["", "Any"], ["with", "Recorded"], ["without", "Not recorded"]]} defaultValue={f.nominee} />
      <Select label="Account" name="account" options={[["", "Any"], ["activated", "Activated"], ["pending", "Awaiting first sign-in"], ["suspended", "Suspended"], ["none", "No account"]]} defaultValue={f.account} /><button className="btn">Search</button></form>
    <Table head={["Member", "Society no", "Employee Code", "General no", "Rank", "Unit", "Status", "Nominees"]} empty="No member matches."
      rows={r.rows.map((m) => [<Link key="l" className="flex items-center gap-2 font-semibold text-society hover:underline" href={`/admin/members/${m.id}`}><Avatar name={m.name} src={fileUrl(m.photoId)} className="size-10 text-sm" />{m.name}</Link>,
        m.societyNo, m.employeeId || "—", m.generalNo || "—", m.rank || "—", m.unit || "—", <Badge key="s" value={m.status} label={`${m.status} · ${m.service}`} />, m.nominees])} />
    <Pager page={page} total={r.total} size={20} params={f} />
    {me.perms.includes("members.write") && <details id="add" className="card"><summary className="min-h-11 cursor-pointer text-lg font-bold">Add member</summary>
      <p className="mb-3 text-muted">The record stays Inactive until a second officer approves it.</p>
      <ActionForm action={addMember}><div className="grid gap-4 md:grid-cols-3">
        <Field label="Society number" name="societyNo" required /><Field label="Full name" name="name" required /><Field label="Mobile (10 digits)" name="mobile" pattern="\d{10}" required />
        <Field label="Date of birth" name="dob" type="date" required /><Select label="Gender" name="gender" options={["Male", "Female", "Other"]} /><Field label="Employee Code" name="employeeId" />
        <Field label="General number" name="generalNo" /><Field label="Rank" name="rank" /><Field label="Unit" name="unit" /><Field label="Police joining date" name="joined" type="date" /></div><Submit>Add member</Submit></ActionForm></details>}
  </div>;
}
