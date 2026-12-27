import type { Metadata } from "next";
import { getT } from "@/lib/i18n";
import { published, publicExtras } from "@/data/public";
import { Empty } from "@/components/ui";
import { PageShell } from "@/components/public";
import { Gallery } from "@/components/Gallery";
export const metadata: Metadata = { title: "Photo Gallery" };
export default async function Page() {
  const { t } = await getT();
  const photos = [...(await published("activity")).filter((a) => a.imageId).map((a) => ({ src: `/api/files/${a.imageId}`, alt: a.title })),
    ...(await publicExtras()).photos.map((p) => ({ src: `/api/files/${p.fileId}`, alt: p.alt }))];
  return <PageShell title={t("Photo Gallery")} intro={t("Approved photographs from society events.")}>{photos.length ? <Gallery photos={photos} /> : <Empty text={t("Nothing is published at present.")} />}</PageShell>;
}
