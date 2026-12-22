import Link from "next/link";
import { getT } from "@/lib/i18n";
import { myRecords } from "@/data/member";
import { Badge, PageHead, Table } from "@/components/ui";
import { fmtDate } from "@/lib/rules";

export const metadata = { title: "Grievances & Requests" };
export default async function Page() {
  const data = await myRecords();
  const { t } = await getT();
  return <div className="space-y-4">
    <PageHead art="grievances" title={t("Grievances & Requests")} intro="Ask for a correction, raise a grievance or make a request, and follow it here."><Link className="btn" href="/member/grievances/new">{t("New request")}</Link></PageHead>
    <Table head={["Reference", "Category", "Submitted", "Status", "Latest update", "Remarks", "Resolved on"]} empty="You have not raised any request."
      rows={data.grievances.map((g) => [<Link key="l" className="link" href={`/member/grievances/${g.ref}`}>{g.ref}</Link>, t(g.category), fmtDate(g.submitted), <Badge key="s" value={g.status} label={t(g.status)} />, fmtDate(g.updated), g.remark || "—", g.resolved ? fmtDate(g.resolved) : "—"])} />
  </div>;
}
