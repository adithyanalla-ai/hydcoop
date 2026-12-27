import { T } from "@/components/T";
import { ActionForm, Submit } from "./client";
import { Field } from "./ui";
import { proposeNomination } from "@/app/actions/admin";
import type { Member } from "@/data/types";

/** The whole nomination is proposed as one new version, so shares always add up and history is preserved. */
export function NomineeEditor({ member, max }: { member: Member; max: number }) {
  const current = member.nominees.filter((n) => n.active);
  const rows = Array.from({ length: max }, (_, i) => current[i]);
  return (
    <ActionForm action={proposeNomination} className="card space-y-4">
      <input type="hidden" name="member" value={member.id} /><input type="hidden" name="count" value={max} />
      <h2 className="text-lg font-bold"><T s="Add, change or replace nominees" /></h2>
      <p className="text-muted"><T s="Leave a row blank to drop that nominee. Shares must total 100%. A guardian is required for a minor." /></p>
      {rows.map((n, i) => (
        <details key={i} open={!!n || i === current.length} className="rounded-xl border border-line p-3">
          <summary className="min-h-11 cursor-pointer py-2 font-bold"><T s="Nominee" />{" "}{i + 1}{n ? `: ${n.name}` : ""}</summary>
          <input type="hidden" name={`n${i}.photoId`} defaultValue={n?.photoId ?? ""} /><input type="hidden" name={`n${i}.documentId`} defaultValue={n?.documentId ?? ""} />
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Name" name={`n${i}.name`} defaultValue={n?.name} /><Field label="Relationship" name={`n${i}.relation`} defaultValue={n?.relation} /><Field label="Date of birth" name={`n${i}.dob`} type="date" defaultValue={n?.dob} />
            <Field label="Share (%)" name={`n${i}.share`} type="number" min={1} max={100} defaultValue={n?.share} /><Field label="Guardian (if minor)" name={`n${i}.guardian`} defaultValue={n?.guardian ?? ""} /><Field label="Phone" name={`n${i}.phone`} defaultValue={n?.phone} />
            <Field label="Address" name={`n${i}.address`} defaultValue={n?.address} /><Field label="Photograph" name={`n${i}.photo`} type="file" accept="image/jpeg,image/png,image/webp" /><Field label="Supporting document" name={`n${i}.document`} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" />
          </div>
        </details>
      ))}
      <Field label="Reason and request reference" name="reason" required minLength={5} />
      <Submit><T s="Propose nomination" /></Submit>
    </ActionForm>
  );
}
