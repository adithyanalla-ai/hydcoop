import { requireStaff } from "@/lib/session";
import { PageHead } from "@/components/ui";
import { ContentEditor } from "@/components/ContentEditor";
export default async function Page() { await requireStaff("content.edit"); return <><PageHead title="New content" /><ContentEditor /></>; }
