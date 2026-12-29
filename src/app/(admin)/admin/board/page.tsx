import { T } from "@/components/T";
import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Area, Badge, Field, PageHead, Select } from "@/components/ui";
import { TIERS } from "@/components/board";
import { boardDetails } from "@/data/public";
import { ActionForm, Submit } from "@/components/client";
import { Workflow, allowedNext } from "@/components/admin";
import { PhotoSlot } from "@/components/public";
import { moveBoard, saveBoard } from "@/app/actions/admin";
import { nextContentStates } from "@/lib/rules";
import type { BoardMember } from "@/data/types";

export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const me = await requireAdmin("content.edit", "content.publish");
  const { board } = await rpc<{ board: BoardMember[] }>("admin_content");
  const id = (await searchParams).id;
  const details = await boardDetails();
  for (const b of board) Object.assign(b, details[b.id] ?? { tier: b.featured ? 1 : 3 });
  const current = board.find((b) => b.id === id);
  const form = current ?? (id === "new" ? undefined : null);
  return <div className="space-y-4"><PageHead title="Board Management" intro="The tier sets the row a profile appears in; display order sets the sequence within it. Former members are listed on the Former Committees page.">
    {me.perms.includes("content.edit") && <Link className="btn" href="?id=new#edit"><T s="Add profile" /></Link>}</PageHead>
    <ul className="space-y-3">{board.map((b) => <li key={b.id} className="card flex flex-col gap-3 sm:flex-row sm:items-start">
      <div className="w-24 shrink-0 overflow-hidden rounded-xl"><PhotoSlot id={b.photoId ?? undefined} alt={b.name} /></div>
      <div className="flex-1"><p className="eyebrow">{b.designation}{" "}<T s="· order" />{" "}{b.order}{" · "}<T s={TIERS.find(([n]) => n === b.tier)?.[1] ?? "Directors"} />{b.former && <> · <T s="Former committee" /></>}</p><h2 className="font-bold">{b.name}</h2>
        <p className="flex flex-wrap gap-2 py-1"><Badge value={b.state!} />{!b.active && <Badge value="Inactive" />}</p>
        <div className="flex flex-wrap items-center gap-2">{me.perms.includes("content.edit") && <Link className="btn-2" href={`?id=${b.id}#edit`} aria-label={`Edit ${b.designation}`}><T s="Edit" /></Link>}
          <Workflow id={b.id} next={allowedNext(nextContentStates(b.state!), me.perms).filter((t) => !(t === "Approved" && b.author === me.uid))} action={moveBoard} /></div></div></li>)}</ul>
    {form !== null && me.perms.includes("content.edit") && <section id="edit" className="card scroll-mt-20"><h2 className="mb-3 text-lg font-bold">{current ? `Edit: ${current.designation}` : "Add profile"}</h2>
      <ActionForm action={saveBoard} key={current?.id ?? "new"}><input type="hidden" name="id" value={current?.id ?? ""} />
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Full name" name="name" defaultValue={current?.name} required /><Field label="Full name (Telugu)" name="nameTe" defaultValue={current?.nameTe ?? ""} lang="te" />
          <Field label="Society designation" name="designation" defaultValue={current?.designation} required /><Field label="Police designation (optional)" name="policeDesignation" defaultValue={current?.policeDesignation ?? ""} />
          <Field label="Tenure start" name="tenureStart" type="date" defaultValue={current?.tenureStart ?? ""} /><Field label="Tenure end" name="tenureEnd" type="date" defaultValue={current?.tenureEnd ?? ""} />
          <Area label="Biography" name="biography" defaultValue={current?.biography ?? ""} /><Area label="Responsibilities" name="responsibilities" defaultValue={current?.responsibilities ?? ""} />
          <Select label="Leadership tier" name="tier" defaultValue={String(current?.tier ?? 3)} options={TIERS.map(([n, l]) => [String(n), l])} /><Field label="Unit (if applicable)" name="unit" defaultValue={current?.unit ?? ""} />
          <Field label="Display order" name="order" type="number" min={1} defaultValue={current?.order ?? board.length + 1} /><Field label="Official photograph (under 4 MB)" name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
        </div>
        <div className="flex gap-6">{([["former", "Former committee", current?.former ?? false], ["active", "Active", current?.active ?? true]] as const).map(([k, l, v]) => <label key={k} className="flex min-h-11 items-center gap-2"><input type="checkbox" name={k} defaultChecked={v} className="size-5 accent-blue" />{l}</label>)}</div>
        <Submit><T s="Save draft" /></Submit></ActionForm></section>}
  </div>;
}
