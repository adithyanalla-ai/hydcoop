import type { Metadata } from "next";
import { getT } from "@/lib/i18n";
import { DIRECTORY } from "@/lib/services";
import { ServiceTiles } from "@/components/ServiceTiles";
import { PageHead } from "@/components/ui";
import { hasBackend } from "@/lib/config";

export const metadata: Metadata = { title: "All services" };
export default async function Page() {
  const { t } = await getT();
  return (
    <div className="wrap section">
      <PageHead title={t("All services")} intro={t(hasBackend ? "Every Society service in one place. Some need you to sign in." : "Every Society service in one place.")} />
      <div className="space-y-6">
        {DIRECTORY.map(([group, items]) => <section key={group}><h2 className="mb-3 text-lg font-bold">{t(group)}</h2><ServiceTiles items={items} t={t} className="grid grid-cols-[repeat(auto-fill,minmax(min(9.5rem,100%),1fr))] gap-2.5 lg:grid-cols-4" /></section>)}
      </div>
    </div>
  );
}
