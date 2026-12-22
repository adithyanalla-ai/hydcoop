import { requireAdmin } from "@/lib/session";
import { PageHead } from "@/components/ui";
import { ContentEditor } from "@/components/ContentEditor";
export default async function Page() { await requireAdmin("content.edit"); return <><PageHead title="New item" intro="Saved as a draft." /><ContentEditor /></>; }
