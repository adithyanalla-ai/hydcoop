import { getT } from "@/lib/i18n";
import { announcements, announcementHref, loc } from "@/data/public";
import { Ticker } from "./Ticker";

/** The scrolling announcements strip. Nothing at all is drawn when no announcement is live. */
export async function AnnouncementBar({ members }: { members?: boolean }) {
  const { t, lang } = await getT();
  const items = (await announcements(members).catch(() => [])).map((n) => ({ id: n.id, title: loc(n, lang).title, detail: loc(n, lang).body, href: announcementHref(n), date: n.meta?.start || n.date }));
  return items.length ? <Ticker items={items} label={t("Announcements")} pause={t("Pause")} play={t("Play")} close={t("Close")} open={t("Open notice")} /> : null;
}
