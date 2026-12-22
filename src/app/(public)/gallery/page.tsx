import type { Metadata } from "next";
import { getT } from "@/lib/i18n";
import { published } from "@/data/public";
import { PageHead } from "@/components/ui";
import { Prose, Placeholder } from "@/components/public";
import { Gallery } from "@/components/Gallery";
export const metadata: Metadata = { title: "Photo Gallery" };
export default async function Page() {
  const { t } = await getT();
  const photos = (await published("activity")).filter((a) => a.imageId).map((a) => ({ src: `/api/files/${a.imageId}`, alt: a.title }));
  return <Prose><PageHead title={t("Photo Gallery")} intro="Approved photographs from society events." />{photos.length ? <Gallery photos={photos} /> : <Placeholder>Photographs uploaded and published through the content administration portal appear here.</Placeholder>}</Prose>;
}
