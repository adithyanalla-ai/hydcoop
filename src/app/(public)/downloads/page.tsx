import type { Metadata } from "next";
import { Download } from "lucide-react";
import { getT } from "@/lib/i18n";
import { PageHead } from "@/components/ui";
import { Prose, Placeholder } from "@/components/public";
import { FORMS } from "@/data/forms";
export const metadata: Metadata = { title: "Forms and Downloads" };
export default async function Page() {
  const { t } = await getT();
  return <Prose><PageHead art="documents" title={t("Forms and Downloads")} /><div className="mb-4"><Placeholder>These are sample blank templates. Replace them with the Society&apos;s official forms before launch.</Placeholder></div>
    <ul className="grid gap-3 md:grid-cols-2">{FORMS.map((f) => <li key={f.slug} className="card flex flex-wrap items-center justify-between gap-3"><h2 className="font-bold">{f.title}</h2><a className="btn-2" href={`/api/forms/${f.slug}`}><Download size={18} aria-hidden />PDF</a></li>)}</ul></Prose>;
}
