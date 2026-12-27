import { T } from "@/components/T";
import { rpc } from "@/data/rpc";
import { Badge, Field } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { proposeRecordUpdate, decideRecordUpdate } from "@/app/actions/finance";

interface Change { field: string; from: string | null; to: string }
interface Match {
  candidates: { id: string; name: string; societyNo: string; matchedOn: string[]; nameDiffers: boolean; current: Record<string, string | null> }[];
  changes: { id: string; member: string; status: string; changes: Change[]; mine: boolean; reason: string | null }[];
  duplicates: string[];
}
type Read = Record<string, { value: string; confidence?: number | null }>;

export async function RecordMatch({ docRef, memberNo, fields, extracted, labels, canPropose, canDecide }: { docRef: string; memberNo: string; fields: Record<string, string>; extracted: Read; labels: Record<string, string>; canPropose: boolean; canDecide: boolean }) {
  const m = await rpc<Match>("record_match", { p_ref: docRef, p_member_no: memberNo });
  const confidence = (k: string) => extracted[k] ? (extracted[k].value !== fields[k] ? "Corrected by officer" : extracted[k].confidence != null ? `${extracted[k].confidence}%` : "Not stated") : "Typed by officer";
  return (
    <section className="card space-y-4" data-testid="record-match">
      <h2 className="text-lg font-bold"><T s="Matching member records" /></h2>
      {m.duplicates.length > 0 && <p role="alert" className="font-semibold text-crimson"><T s="The same file is also attached to" />{" "}{m.duplicates.join(", ")}.</p>}
      <form className="flex flex-wrap items-end gap-2"><Field label="Look up a membership number" name="member" defaultValue={memberNo} /><button className="btn-2"><T s="Find" /></button></form>
      {!m.candidates.length && <p className="text-muted"><T s="No record matches by membership number, Employee Code, general number or reference. For a new person, record a membership application." /></p>}
      {m.candidates.length > 1 && <p role="alert" className="font-semibold"><T s="More than one record matches. Check the identity before choosing." /></p>}
      {m.candidates.map((c) => {
        const keys = Object.keys(c.current).filter((k) => fields[k]);
        return (
          <div key={c.id} className="space-y-2 border-t border-line pt-3">
            <h3 className="font-bold">{c.name} ({c.societyNo})</h3>
            <p className="text-sm text-muted"><T s="Matched on" />{" "}{c.matchedOn.join(", ") || "the member already linked to this document"}{c.nameDiffers ? ". The name on the document differs." : ""}</p>
            <ActionForm action={proposeRecordUpdate} className="space-y-2">
              <input type="hidden" name="ref" value={docRef} /><input type="hidden" name="memberId" value={c.id} />
              <div className="overflow-x-auto"><table className="w-full min-w-[32rem] text-left text-sm">
                <thead><tr><th className="py-1"><T s="Field" /></th><th><T s="Current record" /></th><th><T s="On document" /></th><th><T s="Confidence" /></th><th><T s="Update" /></th></tr></thead>
                <tbody>{keys.map((k) => { const same = (c.current[k] ?? "") === fields[k]; return (
                  <tr key={k} className="border-t border-line"><th scope="row" className="py-2 pr-2 font-semibold">{labels[k] ?? k}</th><td>{c.current[k] ?? "blank"}</td><td>{fields[k]}</td><td>{confidence(k)}</td>
                    <td>{same ? "Same" : canPropose ? <input type="checkbox" name="field" value={k} aria-label={`Update ${labels[k] ?? k}`} className="size-5" /> : "Differs"}</td></tr>); })}</tbody>
              </table></div>
              {canPropose && keys.some((k) => (c.current[k] ?? "") !== fields[k]) && <Submit><T s="Send selected changes for approval" /></Submit>}
            </ActionForm>
          </div>
        );
      })}
      {m.changes.map((c) => (
        <div key={c.id} className="space-y-2 border-t border-line pt-3">
          <p className="flex flex-wrap items-center gap-2"><strong><T s="Proposed update for" />{" "}{c.member}</strong><Badge value={c.status} /></p>
          <ul className="text-sm">{c.changes.map((x) => <li key={x.field}>{labels[x.field] ?? x.field}: {x.from ?? "blank"} → {x.to}</li>)}</ul>
          {c.reason && <p className="text-sm text-muted">{c.reason}</p>}
          {c.status === "Proposed" && canDecide && !c.mine && <ActionForm action={decideRecordUpdate} className="space-y-2"><input type="hidden" name="id" value={c.id} /><Field label="Reason (to reject)" name="reason" />
            <div className="flex gap-2"><Submit name="decision" value="approve"><T s="Apply to the record" /></Submit><Submit className="btn-2" name="decision" value="reject"><T s="Reject update" /></Submit></div></ActionForm>}
        </div>
      ))}
    </section>
  );
}
