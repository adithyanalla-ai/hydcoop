import Link from "next/link";
import { requireMember, hasStepUp } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { CATEGORIES } from "@/data/categories";
import { Area, Field, PageHead } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { submitService } from "@/app/actions/member";
export default async function Page({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { session } = await requireMember();
  const { t } = await getT();
  const requested = (await searchParams).category;
  const category = CATEGORIES.find((x) => x === requested) ?? "General grievance";
  if (category === "Bank details update" && !hasStepUp(session)) return <><PageHead title={category} intro="Bank details are sensitive. Verify your identity again first." /><Link className="btn" href="/member/verify">Verify now</Link></>;
  return <><PageHead title={t(category)} intro="Your approved records change only after verification and approval." />
    <ActionForm action={submitService} className="card max-w-2xl space-y-4">
      <input type="hidden" name="category" value={category} />
      {category === "Address correction" && <Field label="New address" name="address" required />}
      {category === "Mobile number update" && <Field label="New mobile number" name="mobile" inputMode="numeric" pattern="\d{10}" required />}
      {category === "Bank details update" && <><Field label="Bank name" name="bank" required /><Field label="IFSC" name="ifsc" required /><Field label="Account number" name="account" inputMode="numeric" autoComplete="off" hint="Only the last four digits are kept." required /></>}
      <Area label={t("Details")} name="details" required minLength={5} maxLength={1000} />
      <Field label={t("Supporting documents")} name="files" type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" hint="PDF or image, 4 MB each, up to 3 files." />
      <Submit>{t("Submit request")}</Submit>
    </ActionForm></>;
}
