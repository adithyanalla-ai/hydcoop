import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { ShortcutCard } from "@/components/Art";
import type { ArtName } from "@/lib/assets";
import { getT } from "@/lib/i18n";
import { myRecords, grievanceSetup } from "@/data/member";
import { rpc } from "@/data/rpc";
import type { HistoryRow } from "@/data/types";
import { acct, demandTotal, demandPending } from "@/data/queries";
import { published, loc } from "@/data/public";
import { Avatar, Badge, Facts, SectionHead, Progress, Empty } from "@/components/ui";
import { AsOf, CorrectionLink, show, fileUrl, UNAVAILABLE } from "@/components/records";
import { Counter } from "@/components/client";
import { DemandBreakdown } from "@/components/DemandBreakdown";
import { formatINR, sum } from "@/lib/money";
import { duration, fmtDate, fmtMonth } from "@/lib/rules";

export const metadata = { title: "Dashboard" };
export default async function Dashboard() {
  const data = await myRecords();
  const recent = (await rpc<HistoryRow[]>("member_history").catch(() => [])).slice(0, 6);
  const m = data.member!;
  const { t, lang } = await getT();
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(now));
  const loans = data.loans.filter((l) => !l.closed);
  const demand = data.demands[0];
  const closed = new Set((await grievanceSetup()).statuses.filter((s) => s.closed).map((s) => s.code));
  const open = data.grievances.filter((g) => !closed.has(g.status));
  const nominees = m.nominees.filter((n) => n.active);
  const balances: [string, string, number | null, string?][] = [["Share capital", "share", acct(m, "share")], ["Regular thrift", "thrift", acct(m, "thrift")], ["Voluntary thrift", "voluntary", acct(m, "voluntary")], ["MBF balance", "mbf", acct(m, "mbf"), "Welfare contribution, not a withdrawable saving"]];
  const owed: [string, number][] = [["Outstanding principal", sum(loans.map((l) => l.outstanding))], ["Interest due", sum(loans.map((l) => l.interestDue))], ["Monthly EMI", sum(loans.map((l) => l.emi))], ["MBF dues", m.mbfDue]];
  const notices = [...(await published("notice", true))].slice(0, 3);
  const quick: [string, string, ArtName][] = [["Apply for Loan", "/member/loans/apply", "loans"], ["Download Statement", "/member/statements", "statements"], ["My Nominees", "/member/nominees", "nominees"],
    ["Savings & Shares", "/member/accounts", "savings"], ["Monthly Deductions", "/member/deductions", "deductions"], ["Surety Details", "/member/sureties", "surety"], ["Grievances & Requests", "/member/grievances", "grievances"],
    ["Digital Member ID", "/member/id-card", "digital"], ["Welfare and Scholarships", "/member/welfare", "welfare"], ["Retirement and settlement", "/member/retirement", "retirement"], ["Forms and Downloads", "/downloads", "documents"], ["Member Helpdesk", "/contact", "helpdesk"]];
  const retired = m.service === "Retired";

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold sm:text-3xl">{t(hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening")}, {m.name.split(" ")[0]}</h1><AsOf date={data.asOf} /></div>
        {open.length > 0 && <Link href="/member/grievances"><Badge value="Pending" label={`${open.length} ${t("open request(s)")}`} /></Link>}
      </header>

      <section aria-label="Member identity" className="overflow-hidden rounded-3xl bg-deep text-ivory">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:p-7">
          <Avatar name={m.name} src={fileUrl(m.photoId)} className="size-28 text-3xl" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-3"><h2 className="text-2xl font-bold">{m.name}</h2>{m.bank?.verified && <span className="inline-flex items-center gap-1 text-sm text-gold"><BadgeCheck size={16} aria-hidden />{t("Verified")}</span>}</div>
            <p className="text-ivory/80">{m.rank || UNAVAILABLE} · {retired ? t("Retired") : m.posting || UNAVAILABLE}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[["Society number", m.societyNo], ["Employee Code", m.employeeId], ["General number", m.generalNo], ["Membership status", `${t(m.status)} · ${t(m.service)}`]].map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-sm text-gold">{t(k)}</dt><dd className="money break-words font-bold">{v || UNAVAILABLE}</dd></div>)}
            </dl>
          </div>
          <Link href="/member/profile" className="btn-2 self-start !border-gold/50 !bg-transparent !text-ivory hover:!bg-white/10">{t("View profile")}</Link>
        </div>
      </section>

      <section><SectionHead title={t("Financial overview")} />
        <h3 className="eyebrow mb-2">{t("Your balances")}</h3>
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-4">
          {balances.map(([k, key, v, note]) => <Link key={key} href={`/member/accounts/${key}`} className="card border-t-4 !border-t-society hover:shadow-md"><p className="text-muted">{t(k)}</p>
            <p className="text-2xl font-extrabold">{v === null ? <span className="text-lg text-muted">{t(UNAVAILABLE)}</span> : <Counter paise={v} />}</p>{note && <p className="text-xs text-muted">{t(note)}</p>}</Link>)}
        </div>
        <h3 className="eyebrow mb-2 mt-4">{t("What you owe")}</h3>
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-4">
          {owed.map(([k, v]) => <div key={k} className="card border-t-4 !border-t-bronze !bg-ivory"><p className="text-muted">{t(k)}</p><p className="text-2xl font-extrabold text-bronze-ink"><Counter paise={v} /></p></div>)}
        </div>
      </section>

      <section><SectionHead title={t("Active loans")} href="/member/loans" link={t("View all")} />
        {!loans.length ? <Empty text="You have no active loans." /> : <div className="grid gap-4 xl:grid-cols-2">{loans.map((l) => (
          <article key={l.id} className="card">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2"><div><h3 className="text-lg font-bold">{l.scheme}</h3><p className="text-sm text-muted">{l.ref}</p></div><p className="sm:text-right"><span className="text-sm text-muted">{t("Outstanding principal")}</span><br /><span className="money text-2xl font-extrabold text-bronze-ink">{formatINR(l.outstanding)}</span></p></div>
            <div className="mb-1 flex justify-between text-sm"><span>{t("Repayment progress")}</span><span className="money font-bold">{l.progress}%</span></div><Progress value={l.progress} label={`${l.scheme} repayment`} />
            <details className="mt-3"><summary className="min-h-11 cursor-pointer py-2 font-semibold text-society">{t("Loan details")}</summary>
              <Facts cols="sm:grid-cols-4" items={[[t("Sanctioned amount"), formatINR(l.amount)], [t("Monthly EMI"), formatINR(l.emi)], [t("Interest rate"), `${l.rateBps / 100}%`], [t("Interest due"), formatINR(l.interestDue)], [t("Completed instalments"), l.paid], [t("Remaining instalments"), l.remaining], [t("Latest recovery"), show(l.repayments.length ? fmtMonth(l.repayments.at(-1)!.month) : null)], [t("Expected completion"), fmtDate(l.closure)]]} /></details>
            <Link className="btn-2 mt-2" href={`/member/loans/${l.id}`}>{t("View Loan Details")}</Link>
          </article>))}</div>}
      </section>

      <section><SectionHead title={t("Monthly demand and latest recovery")} href="/member/deductions" link={t("View all")} />
        {demand ? <div className="card"><p className="mb-3 font-semibold">{fmtMonth(demand.month)}</p><DemandBreakdown demand={demand} t={t} total={demandTotal(demand)} pending={demandPending(demand)} /></div>
          : <Empty text={m.demandStopped ? "No monthly demand is being raised for this membership." : "No monthly demand record is available yet."} />}
      </section>

      <section><SectionHead title={t("Recent transactions")} href="/member/transactions" link={t("View all")} />
        {!recent.length ? <Empty text="No transactions recorded yet." /> : <ul className="card divide-y divide-line !py-1">{recent.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><div className="min-w-0"><p className="font-semibold">{r.source} · {r.account}</p><p className="text-sm text-muted">{fmtDate(r.date)} · {r.id}</p></div>
            <p className="money font-bold">{formatINR(r.amount)} <span className="text-sm font-normal text-muted">{r.type}</span></p></li>))}</ul>}
      </section>

      <section><SectionHead title={t("Nominee information")} href="/member/nominees" link={t("View all")} />
        {!nominees.length ? <Empty text="No nominee is recorded." /> : <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{nominees.map((n) => (
          <li key={n.id} className="card flex gap-4"><Avatar name={n.name} src={fileUrl(n.photoId)} className="h-20 w-16 text-lg" />
            <div className="min-w-0"><h3 className="font-bold">{n.name}</h3><p className="text-sm text-muted">{n.relation}</p><p className="money text-lg font-extrabold text-society">{n.share}%</p><Badge value={n.verified ? "Verified" : "Pending"} label={t(n.verified ? "Verified" : "Not verified")} /></div></li>))}</ul>}
      </section>

      <section><SectionHead title={t("Quick services")} />
        <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-4">{quick.map(([l, h, art]) => <li key={l}><ShortcutCard art={art} title={t(l)} href={h} /></li>)}</ul>
      </section>

      <section><SectionHead title={t("Pending grievances and requests")} href="/member/grievances" link={t("View all")} />
        {!open.length ? <Empty text="You have no pending requests." /> : <ul className="space-y-2">{open.map((g) => (
          <li key={g.ref}><Link href={`/member/grievances/${g.ref}`} className="card flex flex-wrap items-center justify-between gap-2 hover:border-society"><div><p className="font-bold">{g.subject}</p><p className="text-sm text-muted">{g.ref} · {t(g.category)} · {t("updated")} {fmtDate(g.updated)}</p></div><Badge value={g.status} label={t(g.status)} /></Link></li>))}</ul>}
      </section>

      <section><SectionHead title={t("Announcements")} href="/notices" link={t("View all")} />
        {!notices.length ? <Empty text="No announcements." /> : <ul className="card divide-y divide-line !py-1">{notices.map((n) => <li key={n.id} className="py-3"><Link className="font-semibold hover:text-society" href={`/notices/${n.id}`}>{loc(n, lang).title}</Link><p className="text-sm text-muted">{fmtDate(n.date)} · {n.category}</p></li>)}</ul>}
      </section>

      <details className="card"><summary className="min-h-8 cursor-pointer text-lg font-bold">{t("Membership and service")}</summary>
        <div className="mt-3"><Facts items={[[t("Joining date"), show(m.joinedService && fmtDate(m.joinedService))], [t("Admission date"), show(m.joinedSociety && fmtDate(m.joinedSociety))], [t("Date of birth"), show(m.dob && fmtDate(m.dob))], [t("Retirement date"), show(m.retirement && fmtDate(m.retirement))],
          [t("Remaining service"), retired ? t("Retired") : show(m.retirement && duration(now.toISOString(), new Date(m.retirement)))], [t("Unit / posting"), show([m.unit, m.posting].filter((x) => x && x !== "—").join(" · "))], [t("Rank"), show(m.rank)]]} />
          <div className="mt-4"><CorrectionLink category="Rank or Posting Correction" /></div></div>
      </details>
    </div>
  );
}
