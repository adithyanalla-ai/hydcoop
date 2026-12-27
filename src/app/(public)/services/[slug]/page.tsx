import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { getT } from "@/lib/i18n";
import { hasBackend } from "@/lib/config";
import { SERVICE_INFO } from "@/lib/service-info";
import { GLOSSARY } from "@/lib/glossary";
import { PageShell } from "@/components/public";
import { Term } from "@/components/Term";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  return { title: SERVICE_INFO[(await params).slug]?.title };
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const s = SERVICE_INFO[(await params).slug];
  if (!s) notFound();
  const { t, lang } = await getT();
  return (
    <PageShell title={t(s.title)} intro={t(s.intro)}>
      <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
        <section aria-labelledby="what">
          <h2 id="what" className="title-section font-bold">{t("What you can do")}</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">{s.points.map((p) => <li key={p} className="flex gap-3 py-3"><Check size={18} aria-hidden className="mt-0.5 shrink-0 text-green" />{t(p)}</li>)}</ul>
          <div className="mt-5 rounded-xl bg-cloud p-4">
            <p>{hasBackend ? t("Sign in to use this service.") : t("Online access is not open yet. Please contact the Society office.")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {hasBackend && <Link className="btn" href={s.member}>{t("Access My Account")}</Link>}
              <Link className={hasBackend ? "btn-2" : "btn"} href="/contact">{t("Contact Society Office")}</Link>
              <Link className="btn-2" href="/services">{t("All services")}</Link>
            </div>
          </div>
        </section>
        {s.terms.length > 0 && <section aria-labelledby="terms">
          <h2 id="terms" className="title-section font-bold">{t("Terms used here")}</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">{s.terms.map((id) => <li key={id} className="flex items-center justify-between gap-3 py-2.5 font-semibold">{GLOSSARY[id][lang].name}<Term id={id} lang={lang} /></li>)}</ul>
        </section>}
      </div>
    </PageShell>
  );
}
