import { requireStaff } from "@/lib/session";
import { PageHead } from "@/components/ui";
export default async function Page() {
  await requireStaff("reports");
  return <><PageHead title="Reports" intro="Exports are recorded in the audit history." /><ul className="grid gap-3 sm:grid-cols-3">{[["Demand and recovery", "recovery"], ["Service requests", "requests"], ["Import exceptions", "failed-imports"]].map(([l, k]) => <li key={k} className="card"><h2 className="mb-3 font-bold">{l}</h2><a className="btn-2" href={`/api/export/${k}`}>Download CSV</a></li>)}</ul></>;
}
