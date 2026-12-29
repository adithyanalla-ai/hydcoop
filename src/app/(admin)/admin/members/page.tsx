import { T } from "@/components/T";
import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Avatar, Badge, Field, PageHead, Select, Table } from "@/components/ui";
import { Pager, pageNo } from "@/components/admin";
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
    <form method="get" role="search" className="filters card grid items-end gap-3 sm:grid-cols-3 xl:grid-cols-5">
      <Field label="Name, number, GL ID, rank or unit" name="q" type="search" defaultValue={f.q} /><Select label="Rank" name="rank" options={any(r.ranks)} defaultValue={f.rank} /><Select label="Unit" name="unit" options={any(r.units)} defaultValue={f.unit} />
      <Select label="Status" name="status" options={any(["Active", "Inactive", "Closed"])} defaultValue={f.status} /><Select label="Service" name="service" options={any(["Serving", "Retired"])} defaultValue={f.service} /><Select label="Photograph" name="photo" options={[["", "Any"], ["with", "With photograph"], ["without", "Without photograph"]]} defaultValue={f.photo} />
      <Select label="Nominee" name="nominee" options={[["", "Any"], ["with", "Recorded"], ["without", "Not recorded"]]} defaultValue={f.nominee} />
      <Select label="Account" name="account" options={[["", "Any"], ["activated", "Activated"], ["pending", "Awaiting first sign-in"], ["suspended", "Suspended"], ["none", "No account"]]} defaultValue={f.account} /><button className="btn"><T s="Search" /></button></form>
    <Table head={["Member", "Society no", "Employee Code", "General no", "Rank", "Unit", "Status", "Nominees"]} empty="No member matches."
      rows={r.rows.map((m) => [<Link key="l" className="flex items-center gap-2 font-semibold text-blue hover:underline" href={`/admin/members/${m.id}`}><Avatar name={m.name} src={fileUrl(m.photoId)} className="size-10 text-sm" />{m.name}</Link>,
        m.societyNo, m.employeeId || "—", m.generalNo || "—", m.rank || "—", m.unit || "—", <Badge key="s" value={m.status} label={`${m.status} · ${m.service}`} />, m.nominees])} />
    <Pager page={page} total={r.total} size={20} params={f} />
    {me.perms.includes("members.write") && <p className="card"><T s="New members join through" />{" "}<Link className="link" href="/admin/applications"><T s="Membership Applications" /></Link><T s=": office verification first, then approval. Existing members are brought in through Data Imports." /></p>}
  </div>;
}
