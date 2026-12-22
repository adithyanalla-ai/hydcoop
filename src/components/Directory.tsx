import Link from "next/link";
import { db } from "@/data/store";
import { Avatar, Badge, Empty } from "./ui";

/** Projects only approved attributes. Balances, loans, nominees and contact details never reach this component. */
export function Directory({ params, linkBase }: { params: Record<string, string>; linkBase?: string }) {
  const f = db().settings.directoryFields;
  const all = db().members.map((m) => ({ id: m.id, name: m.name, photoId: m.photoId, rank: m.rank, societyNo: m.societyNo, unit: m.unit, status: m.status, service: m.service }));
  const { q = "", rank = "", unit = "", service = "", status = "", view = "grid" } = params;
  const hits = all.filter((m) => `${m.name} ${f.includes("societyNo") ? m.societyNo : ""}`.toLowerCase().includes(q.toLowerCase()) && (!rank || m.rank === rank) && (!unit || m.unit === unit) && (!service || m.service === service) && (!status || m.status === status));
  const size = 4, pages = Math.max(1, Math.ceil(hits.length / size)), page = Math.min(pages, Math.max(1, Number(params.page) || 1));
  const sel = (name: string, label: string, values: string[], v: string) => <select name={name} defaultValue={v} aria-label={label} className="input"><option value="">{label}: all</option>{[...new Set(values)].map((x) => <option key={x}>{x}</option>)}</select>;
  const url = (p: number) => `?${new URLSearchParams({ ...params, page: String(p) })}`;
  return (<>
    <form method="get" className="mb-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
      <input className="input" name="q" defaultValue={q} placeholder="Name or society no." aria-label="Search" />
      {f.includes("rank") && sel("rank", "Rank", all.map((m) => m.rank), rank)}
      {f.includes("unit") && sel("unit", "Unit", all.map((m) => m.unit), unit)}
      {sel("service", "Service", ["Serving", "Retired"], service)}{f.includes("status") && sel("status", "Status", ["Active", "Inactive"], status)}
      <select name="view" defaultValue={view} aria-label="View" className="input"><option value="grid">Grid view</option><option value="list">List view</option></select>
      <button className="btn">Apply</button>
    </form>
    <p className="mb-3 text-muted">{hits.length} member(s)</p>
    {!hits.length ? <Empty text="No members match these filters." /> : <ul className={view === "list" ? "space-y-2" : "grid gap-3 sm:grid-cols-2 xl:grid-cols-4"}>{hits.slice((page - 1) * size, page * size).map((m) => (
      <li key={m.id} className="card flex items-center gap-3">{f.includes("photo") && <Avatar name={m.name} src={m.photoId && `/api/files/${m.photoId}`} />}
        <div className="min-w-0">{linkBase ? <Link className="link" href={`${linkBase}/${m.id}`}>{m.name}</Link> : <p className="font-bold">{m.name}</p>}
          <p className="text-sm text-muted">{[f.includes("rank") && m.rank, f.includes("societyNo") && m.societyNo, f.includes("unit") && m.unit].filter(Boolean).join(" · ")}</p>
          {f.includes("status") && <Badge value={m.status} label={`${m.status} · ${m.service}`} />}</div></li>))}</ul>}
    {pages > 1 && <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-2">{page > 1 ? <Link className="btn-2" href={url(page - 1)}>Previous</Link> : <span />}<span>Page {page} of {pages}</span>{page < pages ? <Link className="btn-2" href={url(page + 1)}>Next</Link> : <span />}</nav>}
  </>);
}
