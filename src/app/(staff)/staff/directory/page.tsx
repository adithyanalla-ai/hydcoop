import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/session";
import { db } from "@/data/store";
import { PageHead } from "@/components/ui";
import { Directory } from "@/components/Directory";
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { user } = await requireStaff();
  if (!db().settings.directoryRoles.includes(user.role)) notFound();
  return <><PageHead title="Members Directory" /><Directory params={await searchParams} /></>;
}
