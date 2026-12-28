import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { Badge, PageHead, Table } from "@/components/ui";
import { Workflow, allowedNext } from "@/components/admin";
import { T } from "@/components/T";
import { moveContent } from "@/app/actions/admin";
import { nextContentStates } from "@/lib/rules";
import type { Content } from "@/data/types";

export default async function Page() {
  const me = await requireAdmin("content.edit", "content.publish");
  const events = (await rpc<{ content: Content[] }>("admin_content")).content.filter((c) => c.type === "activity");
  return <div className="space-y-4"><PageHead title="Photo gallery and albums" intro="Each event is an album. Upload photographs, write captions and set their order; a second officer approves before anything is public. Homepage photographs are chosen separately under Homepage Media.">
    {me.perms.includes("content.edit") && <Link className="btn" href="/admin/content/new?type=activity&category=Society%20Meetings"><T s="New album" /></Link>}</PageHead>
    <p className="card !border-l-4 !border-l-crimson text-sm"><T s="Upload only photographs cleared for public display. Never upload member identity photographs or confidential documents." /></p>
    <Table head={["Album", "Category", "Status", "Actions"]} empty="No albums yet." rows={events.map((c) => [
      me.perms.includes("content.edit") ? <Link key="l" className="link" href={`/admin/content/${c.id}`}>{c.title}</Link> : c.title, c.category, <Badge key="s" value={c.state} />,
      <Workflow key="w" id={c.id} next={allowedNext(nextContentStates(c.state), me.perms).filter((n) => !(n === "Approved" && c.author === me.uid))} action={moveContent} />])} />
  </div>;
}
