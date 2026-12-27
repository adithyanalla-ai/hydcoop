import { T } from "@/components/T";
import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { getT } from "@/lib/i18n";
import { PageShell, Placeholder } from "@/components/public";
import { FORMS } from "@/data/forms";
import { isLaunchPresentation } from "@/lib/presentation";
export const metadata: Metadata = { title: "Forms and Downloads" };
export default async function Page() {
  const { t } = await getT();
  // The bundled forms are blank samples, so the official presentation does not offer them.
  if (isLaunchPresentation()) return <PageShell title={t("Forms and Downloads")}><p className="max-w-3xl rounded-xl bg-cloud p-4">{t("Please collect application forms from the Society office.")}</p><p className="mt-4"><Link className="btn" href="/contact">{t("Contact Society Office")}</Link></p></PageShell>;
  return <PageShell title={t("Forms and Downloads")}><div className="mb-4"><Placeholder>These are sample blank templates. Replace them with the Society&apos;s official forms before launch.</Placeholder></div>
    <ul className="divide-y divide-line border-y border-line">{FORMS.map((f) => <li key={f.slug} className="flex flex-wrap items-center justify-between gap-3 py-3"><h2 className="font-semibold">{f.title}</h2><a className="btn-2" href={`/api/forms/${f.slug}`} aria-label={`PDF, ${f.title}`}><Download size={18} aria-hidden /><T s="PDF" /></a></li>)}</ul></PageShell>;
}
