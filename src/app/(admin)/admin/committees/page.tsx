import { T } from "@/components/T";
import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Area, Badge, Field, PageHead } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { Workflow, allowedNext } from "@/components/admin";
import { moveCommittee, saveCommittee } from "@/app/actions/registry";
import { nextContentStates, fmtDate } from "@/lib/rules";
import type { Committee } from "@/data/public";

export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const me = await requireAdmin("content.edit", "content.publish");
  const list = await rpc<Committee[]>("admin_committees");
  const id = (await searchParams).id, current = list.find((c) => c.id === id);
  const edit = me.perms.includes("content.edit") && (current || id === "new");
  return <div className="space-y-4"><PageHead title="Committee History" intro="Published committees appear on the Former Committees page.">{me.perms.includes("content.edit") && <Link className="btn" href="?id=new#edit"><T s="Add committee" /></Link>}</PageHead>
    <ul className="space-y-3">{list.map((c) => <li key={c.id} className="card space-y-2"><h2 className="font-bold">{c.name}</h2><p className="text-sm text-muted">{fmtDate(c.startsOn)} – {c.endsOn ? fmtDate(c.endsOn) : "present"} · {c.members.length}{" "}<T s="member(s)" /></p><Badge value={c.state} />
      <div className="flex flex-wrap gap-2">{me.perms.includes("content.edit") && <Link className="btn-2" href={`?id=${c.id}#edit`}><T s="Edit" /></Link>}<Workflow id={c.id} next={allowedNext(nextContentStates(c.state as never), me.perms).filter((t) => !(t === "Approved" && c.author === me.uid))} action={moveCommittee} /></div></li>)}
      {!list.length && <li className="card text-muted"><T s="No committee has been recorded." /></li>}</ul>
    {edit && <section id="edit" className="card scroll-mt-20"><ActionForm action={saveCommittee} key={current?.id ?? "new"}><input type="hidden" name="id" value={current?.id ?? ""} />
      <div className="grid gap-4 md:grid-cols-2"><Field label="Committee name" name="name" defaultValue={current?.name} required /><Field label="Group photograph (optional)" name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
        <Field label="Tenure start" name="startsOn" type="date" defaultValue={current?.startsOn} required /><Field label="Tenure end" name="endsOn" type="date" defaultValue={current?.endsOn ?? ""} /></div>
      <Area label="Members, one per line: Name | Designation" name="members" defaultValue={current?.members.map((m) => `${m.name} | ${m.designation}`).join("\n")} required /><Submit><T s="Save draft" /></Submit></ActionForm></section>}
  </div>;
}
