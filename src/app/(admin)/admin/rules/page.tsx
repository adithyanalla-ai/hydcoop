import { T } from "@/components/T";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { PageHead, Table, Field, Select, Area, Badge } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { proposeRule, decideRule } from "@/app/actions/finance";
import { RULE_DOMAINS, today } from "@/lib/finance";
import { formatINR } from "@/lib/money";

interface Rule { id: string; domain: string; value: { max_paise?: number; method?: string; allow?: string; stages?: { above_paise: string; by: string }[] }; note: string; from: string; status: string; test: boolean; mine: boolean }

export default async function Page() {
  const me = await requireAdmin("rules.propose", "rules.approve");
  const rules = await rpc<Rule[]>("rule_list");
  const show = (r: Rule) => r.value.stages ? r.value.stages.map((x) => `Above ${formatINR(Number(x.above_paise))}: one more approval by ${x.by === "committee" ? "a committee member" : "an approving officer"}`).join("; ") : r.value.max_paise ? `Up to ${formatINR(r.value.max_paise)}` : r.value.method ? r.value.method.replace("_", " ") : r.value.allow ? "Allowed" : "Recorded for reference";
  const missing = RULE_DOMAINS.filter(([d]) => !rules.some((r) => r.domain === d && r.status === "Approved" && !r.test));
  return (
    <div className="space-y-6">
      <PageHead title="Rules and approval limits" intro="A rule takes effect only after a second officer approves it. Where no rule is approved, nothing is calculated and no limit is applied." />
      {me.perms.includes("rules.propose") && <details className="card"><summary className="min-h-11 cursor-pointer font-bold"><T s="Propose a rule" /></summary>
        <ActionForm action={proposeRule} className="mt-4 grid gap-3 sm:grid-cols-2">
          <Select label="Subject" name="domain" options={RULE_DOMAINS} /><Field label="Effective from" name="from" type="date" defaultValue={today()} required />
          <Field label="Limit in rupees" name="max" inputMode="decimal" hint="For approval limits only" />
          <Select label="Repayment method" name="method" options={[["", "Not applicable"], ["equal_principal", "Equal principal"], ["reducing_balance", "Reducing balance (equal instalments)"]]} />
          <fieldset className="grid gap-3 sm:col-span-2 sm:grid-cols-2"><legend className="label"><T s="Additional approval stages (only for “Additional approval stages”)" /></legend>
            <p className="text-sm text-muted sm:col-span-2"><T s="Each stage adds one approval, by a different officer, before the final posting approval." /></p>
            {[1, 2, 3, 4].map((i) => <div key={i} className="grid grid-cols-2 gap-2"><Field label={`Stage ${i}: above (₹)`} name={`above${i}`} inputMode="decimal" /><Select label={`Stage ${i}: approved by`} name={`by${i}`} options={[["", "Not used"], ["officer", "Approving officer"], ["committee", "Committee member"]]} /></div>)}</fieldset>
          <div className="sm:col-span-2"><Area label="Source of this rule (resolution, bye-law or a note that it is for testing)" name="note" rows={3} required /></div>
          <div><Submit><T s="Propose" /></Submit></div></ActionForm></details>}
      <Table head={["Subject", "Rule", "From", "Source", "Basis", "Status", "Action"]} empty="No rules have been entered."
        rows={rules.map((r) => [RULE_DOMAINS.find(([d]) => d === r.domain)?.[1] ?? r.domain, show(r), r.from, r.note, r.test ? "Test only" : "Official", <Badge key="s" value={r.status} />,
          me.perms.includes("rules.approve") && r.status !== "Retired" ? <ActionForm key="a" action={decideRule} className="space-y-2"><input type="hidden" name="id" value={r.id} />
            {r.status === "Draft" && !r.mine && <><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="official" />{" "}<T s="Confirmed by the Society" /></label><Submit name="decision" value="approve"><T s="Approve" /></Submit></>}
            <Submit className="btn-2" name="decision" value="retire"><T s="Retire" /></Submit></ActionForm> : ""])} />
      <section className="card"><h2 className="mb-2 font-bold">Still awaiting the Society&apos;s confirmation</h2><p className="text-muted">{missing.map(([, l]) => l).join("; ") || "Every subject has an official rule."}</p></section>
    </div>
  );
}
