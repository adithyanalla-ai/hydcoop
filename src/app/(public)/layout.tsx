import { Header, Footer } from "@/components/Header";
import { Ticker } from "@/components/Ticker";
import { announcements, announcementHref, loc } from "@/data/public";
import { getT } from "@/lib/i18n";
export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const { t, lang } = await getT();
  const notices = (await announcements().catch(() => [])).map((n) => ({ id: n.id, title: loc(n, lang).title, href: announcementHref(n), date: n.date }));
  return <><Header />{notices.length > 0 && <Ticker items={notices} label={t("Announcements")} pause={t("Pause")} play={t("Play")} />}<main id="main">{children}</main><Footer /></>;
}
