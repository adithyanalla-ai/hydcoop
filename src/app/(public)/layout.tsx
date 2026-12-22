import { Header, Footer } from "@/components/Header";
import { Ticker } from "@/components/Ticker";
import { published, loc } from "@/data/public";
import { getT } from "@/lib/i18n";
export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const { t, lang } = await getT();
  const notices = (await published("notice").catch(() => [])).filter((n) => n.priority).slice(0, 8).map((n) => ({ id: n.id, title: loc(n, lang).title }));
  return <><Header />{notices.length > 0 && <Ticker items={notices} label={t("Announcements")} pause={t("Pause")} play={t("Play")} />}<main id="main">{children}</main><Footer /></>;
}
