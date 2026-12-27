import { T } from "@/components/T";
import { myRecords } from "@/data/member";
import { getT } from "@/lib/i18n";
import { Empty, PageHead } from "@/components/ui";
import { markRead, openNotification } from "@/app/actions/member";
import { fmtDate } from "@/lib/rules";
export default async function Page() {
  const items = (await myRecords()).notifications;
  const { t } = await getT();
  return <><PageHead art="notices" title={t("Notifications")} intro="In-app only. SMS, email and WhatsApp are switched off."><form action={markRead}><button className="btn-2"><T s="Mark all as read" /></button></form></PageHead>
    {items.length ? <ul className="space-y-2">{items.map((n) => <li key={n.id}><form action={openNotification}><input type="hidden" name="id" value={n.id} /><input type="hidden" name="href" value={n.href} />
      <button className={`card block w-full !py-3 text-left ${n.read ? "" : "border-l-4 !border-l-bronze"}`}><span className="block font-semibold">{n.title}</span><span className="block text-sm text-muted">{fmtDate(n.at)}{n.read ? "" : " · New"}</span></button></form></li>)}</ul> : <Empty text="No notifications." />}</>;
}
