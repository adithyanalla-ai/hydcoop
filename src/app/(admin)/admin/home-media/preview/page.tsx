import { T } from "@/components/T";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { homeMediaAdmin } from "@/data/home";
import { Hero } from "@/components/Hero";
import { PageHead } from "@/components/ui";

export const metadata: Metadata = { title: "Homepage preview" };
export default async function Page({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const me = await requireAdmin();
  if (!me.perms.includes("content.edit") && !me.perms.includes("content.publish")) notFound();
  const m = await homeMediaAdmin(), all = (await searchParams).show === "all";
  // "All" includes unpublished photographs, but never a sensitive one that has not been approved.
  const photos = m.photos.filter((p) => (all ? !p.sensitive || p.approved : p.shown));
  return <div className="space-y-3">
    <Link className="link" href="/admin/home-media"><T s="← Back to Homepage Media" /></Link>
    <PageHead title="Homepage preview" intro={all ? "Everything in the library, as it would look once published. Visitors cannot see this page." : "Published photographs only, as visitors see them."} />
    <p><Link className="btn-2" href={`/admin/home-media/preview${all ? "" : "?show=all"}`}>{all ? "Show published only" : "Include unpublished"}</Link></p>
    <div className="overflow-hidden rounded-2xl"><Hero media={{ ...m, photos }} src={(p) => `/api/files/${p.fileId}`} /></div>
  </div>;
}
