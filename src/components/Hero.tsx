import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getT } from "@/lib/i18n";
import { HeroWord } from "@/components/HeroWord";
import { PhotoSequence, HomeVideo, type Slide } from "@/components/HomeStage";
import type { HomeMedia, HomePhoto } from "@/data/home";

const WORDS = ["Society.", "Finances.", "Benefits.", "Future."];

/** The homepage opening, also used for the administrator's preview. The navy shade lies only where the words are. */
export async function Hero({ media, body, src = (p) => `/api/home-media/${p.id}` }: { media: HomeMedia; body?: string; src?: (p: HomePhoto) => string }) {
  const { t } = await getT();
  const shows = media.mode === "video" && (media.mp4 || media.webm) ? "video" : media.mode === "photos" && media.photos.length ? "photos" : media.poster ? "poster" : "none";
  const slides: Slide[] = media.photos.map((p) => ({ ...p, src: src(p) }));
  const stage = shows === "video" ? <HomeVideo mp4={media.mp4} webm={media.webm} poster={media.poster} pause={t("Pause video")} play={t("Play video")} />
    : shows === "photos" ? <PhotoSequence slides={slides} seconds={media.seconds} pause={t("Pause photographs")} play={t("Play photographs")} />
    // eslint-disable-next-line @next/next/no-img-element
    : shows === "poster" ? <img src={media.poster} alt="" className="size-full object-cover" /> : null;
  return (
    <section className={`hero on-dark ${stage ? "hero-with-media" : ""}`} data-testid="home-hero" data-media={shows}>
      {stage && <div className="hero-media">{stage}<div aria-hidden className="hero-shade" /></div>}
      <div className="hero-words wrap">
        <div className="max-w-[34rem] xl:max-w-[42rem]">
          <p className="eyebrow mb-3 flex items-center gap-2 !text-white/85 max-[359px]:hidden"><span aria-hidden className="h-3.5 w-1 shrink-0 rounded bg-crimson" />{t("City Police Co-operative Credit Society Ltd., Hyderabad")}</p>
          <HeroWord lead={t("Your")} words={WORDS.map((w) => t(w))} tail={t("Always Within Reach.")} pause={t("Pause animation")} play={t("Play animation")} />
          <p className="max-w-xl text-sm text-white/90 sm:text-lg">{body ?? t("Access your savings, loans, membership and welfare services through one convenient digital platform.")}</p>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:gap-3">
            <Link className="btn !bg-white !px-3 !text-navy hover:!bg-pale sm:!px-5" href="/member/login">{t("Access My Account")}<ArrowRight size={18} aria-hidden className="max-[420px]:hidden" /></Link>
            <Link className="btn-2 !border-white/50 !bg-transparent !px-3 !text-white hover:!bg-white/10 sm:!px-5" href="/#services">{t("Explore Services")}</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
