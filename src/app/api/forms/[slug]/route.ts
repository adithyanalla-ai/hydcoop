import { isLaunchPresentation } from "@/lib/presentation";
import { FORMS } from "@/data/forms";
import { tablePdf, pdfResponse } from "@/lib/pdf";
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug; const f = FORMS.find((x) => x.slug === slug);
  if (!f || isLaunchPresentation()) return new Response("Not found", { status: 404 });
  return pdfResponse(await tablePdf(f.title, ["Sample template - replace with the official form."], ["Field", "Entry"], f.fields.map((x) => [x, ""]), "Signature of member: ______________        Date: ______________"), `${f.slug}-form.pdf`);
}
