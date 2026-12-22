import { requireMember } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { db, today } from "@/data/store";
import { Badge, PageHead } from "@/components/ui";
import { fmtDate } from "@/lib/rules";
export default async function Page() {
  await requireMember();
  const { t, lang } = await getT();
  const items = db().content.filter((c) => c.type === "notice" && c.state === "Published" && (!c.expires || c.expires >= today())).sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.date.localeCompare(a.date));
  return <><PageHead title={t("Announcements")} /><ul className="space-y-3">{items.map((n) => <li key={n.id} className="card"><div className="flex flex-wrap gap-2 text-sm text-muted">{n.priority && <Badge value="Priority" />}<span>{fmtDate(n.date)} · {n.category}</span></div><h2 className="mt-1 text-lg font-bold">{lang === "te" && n.titleTe ? n.titleTe : n.title}</h2><p className="whitespace-pre-line">{lang === "te" && n.bodyTe ? n.bodyTe : n.body}</p>{n.attachmentId && <a className="link" href={`/api/files/${n.attachmentId}`}>Download attachment</a>}</li>)}</ul></>;
}
