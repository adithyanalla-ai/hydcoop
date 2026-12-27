import Link from "next/link";
import { BadgeCheck, CalendarMinus, Download, FileText, HeartHandshake, IdCard, Landmark, LifeBuoy, MessagesSquare, PiggyBank, ShieldCheck, Sunset, UsersRound } from "lucide-react";
import { ServiceTiles } from "@/components/ServiceTiles";
import type { Service } from "@/lib/services";
import { Term } from "@/components/Term";
import type { TermId } from "@/lib/glossary";
import { getT } from "@/lib/i18n";
import { myRecords, mySureties, grievanceSetup } from "@/data/member";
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
  const sureties = (await mySureties()).filter((x) => x.status === "Active").length;
  const { t, lang } = await getT();
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(now));
  const loans = data.loans.filter((l) => !l.closed);
  const demand = data.demands[0];
  const closed = new Set((await grievanceSetup()).statuses.filter((s) => s.closed).map((s) => s.code));
  const open = data.grievances.filter((g) => !closed.has(g.status));
  const nominees = m.nominees.filter((n) => n.active);
  const balances: [string, string, number | null, TermId, string?][] = [["Share capital", "share", acct(m, "share"), "shareCapital"], ["Regular thrift", "thrift", acct(m, "thrift"), "regularThrift"], ["Voluntary thrift", "voluntary", acct(m, "voluntary"), "voluntaryThrift"], ["MBF balance", "mbf", acct(m, "mbf"), "mbf", "Welfare contribution, not a withdrawable saving"]];
  const savings = (acct(m, "thrift") ?? 0) + (acct(m, "voluntary") ?? 0);
  const notices = [...(await published("notice", true))].slice(0, 3);
  const quick: Service[] = [["Apply for Loan", "/member/loans/apply", Landmark], ["Download Statement", "/member/statements", FileText], ["My Nominees", "/member/nominees", UsersRound],
    ["Savings & Shares", "/member/accounts", PiggyBank], ["Monthly Deductions", "/member/deductions", CalendarMinus], ["Surety Details", "/member/sureties", ShieldCheck], ["Grievances & Requests", "/member/grievances", MessagesSquare],
    ["Digital Member ID", "/member/id-card", IdCard], ["Welfare and Scholarships", "/member/welfare", HeartHandshake], ["Retirement and settlement", "/member/retirement", Sunset], ["Benefit claims", "/member/claims", HeartHandshake], ["Forms and Downloads", "/downloads", Download], ["Member Helpdesk", "/contact", LifeBuoy]]
    .map(([label, href, icon]) => ({ label, href, icon }) as Service);
  const retired = m.service === "Retired";

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="title-portal font-bold">{t(hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening")}, {m.name.split(" ")[0]}</h1><AsOf date={data.asOf} /></div>
        {open.length > 0 && <Link href="/member/grievances"><Badge value="Pending" label={`${open.length} ${t("open request(s)")}`} /></Link>}
      </header>

      <section aria-label="Member identity" className="on-dark overflow-hidden rounded-3xl bg-navy text-white">
        <div className="flex flex-wrap items-start gap-4 p-4 sm:p-5">
          <Avatar name={m.name} src={fileUrl(m.photoId)} className="size-20 text-2xl sm:size-24" />
          <div className="min-w-0 flex-1 basis-56">
            <div className="flex flex-wrap items-center gap-x-3"><h2 className="text-xl font-bold sm:text-2xl">{m.name}</h2>{m.bank?.verified && <span className="inline-flex items-center gap-1 text-sm text-[#E6C98F]"><BadgeCheck size={16} aria-hidden />{t("Verified")}</span>}</div>
            <p className="text-white/80">{m.rank || UNAVAILABLE} · {retired ? t("Retired") : m.posting || UNAVAILABLE}</p>
          </div>
          <Link href="/member/profile" className="btn-2 !border-gold/50 !bg-transparent !text-white hover:!bg-white/10">{t("View profile")}</Link>
          <dl className="grid w-full grid-cols-2 gap-x-4 gap-y-2 border-t border-white/15 pt-3 sm:grid-cols-4">
            {[["Society number", m.societyNo], ["Employee Code", m.employeeId], ["General number", m.generalNo], ["Membership status", `${t(m.status)} · ${t(m.service)}`]].map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-sm text-[#E6C98F]">{t(k)}</dt><dd className="money break-words font-semibold">{v || UNAVAILABLE}</dd></div>)}
          </dl>
        </div>
        <details className="border-t border-white/15 px-4 sm:px-5"><summary className="min-h-11 cursor-pointer py-2.5 font-semibold text-[#E6C98F]">{t("Membership and service")}</summary>
          <div className="mb-4 rounded-2xl bg-white p-4 text-ink"><Facts items={[[t("Joining date"), show(m.joinedService && fmtDate(m.joinedService))], [t("Admission date"), show(m.joinedSociety && fmtDate(m.joinedSociety))], [t("Date of birth"), show(m.dob && fmtDate(m.dob))], [t("Retirement date"), show(m.retirement && fmtDate(m.retirement))],
            [t("Remaining service"), retired ? t("Retired") : show(m.retirement && duration(now.toISOString(), new Date(m.retirement)))], [t("Unit / posting"), show([m.unit, m.posting].filter((x) => x && x !== "—").join(" · "))], [t("Rank"), show(m.rank)]]} />
            <div className="mt-3"><CorrectionLink category="Rank or Posting Correction" /></div></div>
        </details>
      </section>

      <section><SectionHead title={t("Financial overview")} />
        <div className="mb-2 flex flex-wrap justify-between gap-2"><h3 className="eyebrow">{t("Your balances")}</h3><p className="text-sm text-muted">{t("Thrift savings in total")} <Term id="totalSavings" lang={lang} />: <strong className="money text-ink">{formatINR(savings)}</strong></p></div>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {balances.map(([k, key, v, term, note]) => <div key={key} className="card-navy art-card relative !p-3 sm:!p-4" data-testid="balance"><p className="text-sm text-white/80">{t(k)} <span className="[&>button]:text-white [&>button:hover]:bg-white/15"><Term id={term} lang={lang} /></span></p>
            <Link href={`/member/accounts/${key}`} aria-label={`${t(k)}: ${v === null ? t(UNAVAILABLE) : formatINR(v)}`} className="text-xl font-bold after:absolute after:inset-0 after:rounded-xl sm:text-3xl">{v === null ? <span className="text-base text-white/80">{t(UNAVAILABLE)}</span> : <Counter paise={v} />}</Link>{note && <p className="text-xs text-white/75">{t(note)}{key === "mbf" && m.mbfDue > 0 ? ` · ${t("MBF dues")} ${formatINR(m.mbfDue)}` : ""}</p>}</div>)}
        </div>
        <h3 className="eyebrow mb-2 mt-4">{t("What you owe")}</h3>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {([["Outstanding principal", formatINR(sum(loans.map((l) => l.outstanding))), "/member/loans", "outstandingLoan"], ["Interest due", formatINR(sum(loans.map((l) => l.interestDue))), "/member/loans", "interestDue"],
            ["Latest monthly deduction", demand ? formatINR(demandTotal(demand)) : t(UNAVAILABLE), "/member/deductions", "deductions"], ["Surety obligations", String(sureties), "/member/sureties", "surety"]] as const).map(([k, v, href, term]) =>
            <div key={k} className="card art-card relative !p-3 sm:!p-4"><p className="text-sm text-muted">{t(k)} <Term id={term} lang={lang} /></p><Link href={href} aria-label={`${t(k)}: ${v}`} className="money text-xl font-bold text-navy after:absolute after:inset-0 after:rounded-xl sm:text-3xl">{v}</Link></div>)}
        </div>
      </section>

      <section><SectionHead title={t("Active loans")} href="/member/loans" link={t("View all")} />
        {!loans.length ? <Empty text="You have no active loans." /> : <div className="grid gap-4 xl:grid-cols-2">{loans.map((l) => (
          <article key={l.id} className="card">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2"><div><h3 className="text-lg font-bold">{l.scheme}</h3><p className="text-sm text-muted">{l.ref}</p></div><p className="sm:text-right"><span className="text-sm text-muted">{t("Outstanding principal")}</span><br /><span className="money text-2xl font-bold text-navy">{formatINR(l.outstanding)}</span></p></div>
            <div className="mb-1 flex justify-between text-sm"><span>{t("Repayment progress")}</span><span className="money font-bold">{l.progress}%</span></div><Progress value={l.progress} label={`${l.scheme} repayment`} />
            <div className="mt-3"><Facts cols="sm:grid-cols-4" items={[[<>{t("Sanctioned amount")} <Term id="sanctionAmount" lang={lang} /></>, formatINR(l.amount)], [t("Disbursement date"), fmtDate(l.disbursed)], [<>{t("Interest rate")} <Term id="interestRate" lang={lang} /></>, `${l.rateBps / 100}%`], [<>{t("Monthly EMI")} <Term id="emi" lang={lang} /></>, formatINR(l.emi)], [t("Completed instalments"), l.paid], [t("Remaining instalments"), l.remaining], [t("Latest recovery"), show(l.repayments.length ? fmtMonth(l.repayments.at(-1)!.month) : null)], [t("Expected completion"), fmtDate(l.closure)]]} /></div>
            <Link className="btn-2 mt-3" href={`/member/loans/${l.id}`}>{t("View Loan Details")}</Link>
          </article>))}</div>}
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-2">
      <section><SectionHead title={t("Monthly demand and latest recovery")} href="/member/deductions" link={t("View all")} />
        {demand ? <div className="card"><p className="mb-3 font-semibold">{fmtMonth(demand.month)}</p><DemandBreakdown demand={demand} t={t} total={demandTotal(demand)} pending={demandPending(demand)} /></div>
          : <Empty text={m.demandStopped ? "No monthly demand is being raised for this membership." : "No monthly demand record is available yet."} />}
      </section>

      <section><SectionHead title={t("Recent transactions")} href="/member/transactions" link={t("View all")} />
        {!recent.length ? <Empty text="No transactions recorded yet." /> : <ul className="card divide-y divide-line !py-1">{recent.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><div className="min-w-0"><p className="font-semibold">{r.source} · {r.account}</p><p className="text-sm text-muted">{fmtDate(r.date)} · {r.id}</p></div>
            <p className="money font-bold">{formatINR(r.amount)} <span className="text-sm font-normal text-muted">{r.type}</span></p></li>))}</ul>}
      </section>
      </div>

      <section><SectionHead title={t("Nominee information")} term={<Term id="nominee" lang={lang} />} href="/member/nominees" link={t("View all")} />
        {!nominees.length ? <Empty text="No nominee is recorded." /> : <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{nominees.map((n) => (
          <li key={n.id} className="card flex gap-4"><Avatar name={n.name} src={fileUrl(n.photoId)} className="h-20 w-16 text-lg" />
            <div className="min-w-0"><h3 className="font-bold">{n.name}</h3><p className="text-sm text-muted">{n.relation}</p><p className="money text-lg font-bold text-blue">{n.share}%</p><Badge value={n.verified ? "Verified" : "Pending"} label={t(n.verified ? "Verified" : "Not verified")} /></div></li>))}</ul>}
      </section>

      <section><SectionHead title={t("Quick services")} />
        <ServiceTiles items={quick} t={t} className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 xl:grid-cols-4" />
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-2">
      <section><SectionHead title={t("Pending grievances and requests")} href="/member/grievances" link={t("View all")} />
        {!open.length ? <Empty text="You have no pending requests." /> : <ul className="space-y-2">{open.map((g) => (
          <li key={g.ref}><Link href={`/member/grievances/${g.ref}`} className="card flex flex-wrap items-center justify-between gap-2 hover:border-blue"><div><p className="font-bold">{g.subject}</p><p className="text-sm text-muted">{g.ref} · {t(g.category)} · {t("updated")} {fmtDate(g.updated)}</p></div><Badge value={g.status} label={t(g.status)} /></Link></li>))}</ul>}
      </section>

      <section><SectionHead title={t("Announcements")} href="/notices" link={t("View all")} />
        {!notices.length ? <Empty text="No announcements." /> : <ul className="card divide-y divide-line !py-1">{notices.map((n) => <li key={n.id} className="py-3"><Link className="font-semibold hover:text-blue" href={`/notices/${n.id}`}>{loc(n, lang).title}</Link><p className="text-sm text-muted">{fmtDate(n.date)} · {n.category}</p></li>)}</ul>}
      </section>
      </div>

      <section className="card flex flex-col gap-3 !bg-cloud sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3"><span className="tile-icon"><LifeBuoy size={20} aria-hidden /></span><h2 className="text-lg font-bold">{t("Member assistance")}</h2></div>
        <div className="flex flex-col gap-2 sm:flex-row"><Link className="btn" href="/member/grievances/new?category=General%20Grievance">{t("Raise a Grievance")}</Link><Link className="btn-2" href="/member/statements">{t("Download Statement")}</Link><Link className="btn-2" href="/contact">{t("Contact Helpdesk")}</Link></div>
      </section>
    </div>
  );
}
