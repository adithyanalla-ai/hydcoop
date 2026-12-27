import { T } from "@/components/T";
import { notFound } from "next/navigation";
import { myRecords, grievanceSetup } from "@/data/member";
import { rpc } from "@/data/rpc";
import { PageHead } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { GrievanceView } from "@/components/grievance-view";
import { replyGrievance } from "@/app/actions/member";
import type { Grievance } from "@/data/types";

export default async function Page({ params }: { params: Promise<{ ref: string }> }) {
  const data = await myRecords();
  const { ref } = await params;
  // Own requests only, even for someone who also holds administrator roles.
  if (!data.grievances.some((x) => x.ref === ref)) notFound();
  const g = await rpc<Grievance | null>("grievance_detail", { p_ref: ref });
  if (!g) notFound();
  const closed = (await grievanceSetup()).statuses.find((s) => s.code === g.status)?.closed;
  return <div className="space-y-4"><PageHead title={g.subject} intro={g.ref} />
    <GrievanceView g={{ ...g, messages: g.messages.filter((m) => !m.internal) }} />
    {!closed && <ActionForm action={replyGrievance} className="card space-y-3"><input type="hidden" name="ref" value={g.ref} />
      <h2 className="font-bold"><T s={g.status === "Additional Information Required" ? "Send the information asked for" : "Add information"} /></h2>
      <div><label className="label" htmlFor="body"><T s="Message" /></label><textarea id="body" name="body" className="input min-h-24" required minLength={3} maxLength={2000} /></div>
      <div><label className="label" htmlFor="files"><T s="More documents (optional)" /></label><input id="files" type="file" name="files" multiple className="input" accept="image/jpeg,image/png,image/webp,application/pdf" /></div>
      <Submit><T s="Send" /></Submit></ActionForm>}
  </div>;
}
