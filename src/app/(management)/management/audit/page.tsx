import { requireStaff } from "@/lib/session";
import { db } from "@/data/store";
import { PageHead, Table } from "@/components/ui";
import { SearchBar } from "@/components/SearchBar";
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireStaff("audit.read");
  const { q = "" } = await searchParams;
  return <><PageHead title="Audit history" intro="Newest first. In the database this table is append-only." /><SearchBar q={q} />
    <Table head={["Time (UTC)", "Actor", "Action", "Target"]} empty="No actions recorded yet." rows={db().audit.filter((a) => `${a.actor} ${a.action} ${a.target}`.toLowerCase().includes(q.toLowerCase())).slice(0, 100).map((a) => [a.at.slice(0, 19).replace("T", " "), a.actor, a.action, a.target])} /></>;
}
