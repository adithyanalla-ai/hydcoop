import { notFound } from "next/navigation";
import { requireMember } from "@/lib/session";
import { db } from "@/data/store";
import { PageHead } from "@/components/ui";
import { Directory } from "@/components/Directory";
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireMember();
  if (!db().settings.directoryMembers) notFound();
  return <><PageHead title="Members Directory" intro="Only the attributes approved by the Society are shown." /><Directory params={await searchParams} /></>;
}
