import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { PageHead, Empty, Field, Facts } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { T } from "@/components/T";
import { Term } from "@/components/Term";
import { getT } from "@/lib/i18n";
import { decideStage } from "@/app/actions/posting";
import { formatINR } from "@/lib/money";

interface Item { id: string; type: "voucher" | "journal"; reference: string; date: string; narration: string; total: number; lines: number; stage: number; of: number }

export default async function Page() {
  await requireAdmin("finance.endorse", "finance.approve");
  const items = await rpc<Item[]>("approval_queue"), { lang } = await getT();
  return (
    <div className="space-y-4">
      <PageHead title="Additional approvals" intro="Entries above an approval stage amount wait here before the final posting approval."><Term id="awaitingApproval" lang={lang} /></PageHead>
      {!items.length && <Empty text="Nothing is waiting for your approval stage." />}
      {items.map((i) => <article key={i.id} className="card space-y-3">
        <h2 className="font-bold">{i.reference} · {i.narration}</h2>
        <Facts items={[["Date", i.date], ["Total", formatINR(i.total)], ["Lines", i.lines], ["Approval", `${i.stage} of ${i.of}`]]} />
        <ActionForm action={decideStage} className="flex flex-wrap items-end gap-3"><input type="hidden" name="id" value={i.id} /><input type="hidden" name="type" value={i.type} />
          <Field label="Remark (required to reject)" name="reason" maxLength={200} /><Submit name="decision" value="approve"><T s="Approve" /></Submit><Submit className="btn-2" name="decision" value="reject"><T s="Reject" /></Submit></ActionForm>
      </article>)}
    </div>
  );
}
