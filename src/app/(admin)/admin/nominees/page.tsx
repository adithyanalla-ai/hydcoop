import { T } from "@/components/T";
import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { PageHead, Empty } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { decideNomination } from "@/app/actions/admin";

interface Pending { versionId: string; memberId: string; member: string; societyNo: string; version: number; mine: boolean; nominees: { name: string; relation: string; share: number; guardian: string | null }[] }
export default async function Page() {
  const me = await requireAdmin("nominees.write", "nominees.approve");
  const list = await rpc<Pending[]>("admin_nominations");
  return <div className="space-y-4"><PageHead title="Nominees" intro="Nomination changes take effect only after a different officer approves them. Open a member to add or replace nominees.">
    {me.perms.includes("members.read") && <Link className="btn" href="/admin/members"><T s="Find a member" /></Link>}</PageHead>
    {!list.length && <Empty text="No nomination change is awaiting approval." />}
    {list.map((v) => <article key={v.versionId} className="card space-y-3"><h2 className="font-bold">{me.perms.includes("members.read") ? <Link className="link" href={`/admin/members/${v.memberId}?tab=Nominees`}>{v.member}</Link> : v.member} <span className="text-muted">{v.societyNo}{" "}<T s="· version" />{" "}{v.version}</span></h2>
      <ul>{v.nominees?.map((n) => <li key={n.name} className="border-b border-line py-1">{n.name} · {n.relation} · <strong>{n.share}%</strong>{n.guardian ? ` · guardian ${n.guardian}` : ""}</li>)}</ul>
      {me.perms.includes("nominees.approve") && !v.mine ? <ActionForm action={decideNomination} className="flex flex-wrap gap-2"><input type="hidden" name="version" value={v.versionId} /><Submit name="decision" value="approve"><T s="Approve" /></Submit><Submit className="btn-2" name="decision" value="decline"><T s="Decline" /></Submit></ActionForm>
        : <p className="text-sm text-muted">{v.mine ? "You proposed this, so another officer must decide it." : "Awaiting an approving officer."}</p>}</article>)}
  </div>;
}
