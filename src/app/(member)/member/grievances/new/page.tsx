import { getT } from "@/lib/i18n";
import { myRecords, grievanceSetup } from "@/data/member";
import { PageHead } from "@/components/ui";
import { GrievanceForm } from "@/components/GrievanceForm";

export const metadata = { title: "New request" };
export default async function Page({ searchParams }: { searchParams: Promise<{ category?: string; related?: string }> }) {
  const data = await myRecords();
  const { t } = await getT();
  const sp = await searchParams;
  const { categories } = await grievanceSetup();
  return <><PageHead title={t("New request")} />
    <GrievanceForm key={`${sp.category}-${sp.related}`} categories={categories.filter((c) => c.active)} initial={sp.category} related={sp.related?.slice(0, 200)} nominees={data.member!.nominees.filter((n) => n.active).map((n) => ({ id: n.id, name: n.name }))} /></>;
}
