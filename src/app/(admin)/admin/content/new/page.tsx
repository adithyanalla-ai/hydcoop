import { requireAdmin } from "@/lib/session";
import { PageHead } from "@/components/ui";
import { ContentEditor } from "@/components/ContentEditor";
export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string; category?: string }> }) {
  await requireAdmin("content.edit");
  const preset = await searchParams;
  return <><PageHead title="New item" intro="Saved as a draft." /><ContentEditor preset={preset} /></>;
}
