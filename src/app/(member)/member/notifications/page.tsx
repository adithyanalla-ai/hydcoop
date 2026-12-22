import Link from "next/link";
import { requireMember } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { db } from "@/data/store";
import { Empty, PageHead } from "@/components/ui";
import { markRead } from "@/app/actions/member";
import { fmtDate } from "@/lib/rules";
export default async function Page() {
  const { member } = await requireMember();
  const { t } = await getT();
  const items = db().notifications.filter((n) => n.memberId === member.id);
  return <><PageHead title={t("Notifications")} intro="In-app only. SMS, email and WhatsApp are switched off."><form action={markRead}><button className="btn-2">Mark all as read</button></form></PageHead>
    {items.length ? <ul className="space-y-2">{items.map((n) => <li key={n.id}><Link href={n.href} className={`card block !py-3 ${n.read ? "" : "border-l-4 !border-l-bronze"}`}><p className="font-semibold">{n.title}</p><p className="text-sm text-muted">{fmtDate(n.at)}{n.read ? "" : " · New"}</p></Link></li>)}</ul> : <Empty text="No notifications." />}</>;
}
