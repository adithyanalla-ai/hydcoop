import Link from "next/link";
import { BadgeCheck, Landmark, Download, UserPen, Users, HeartHandshake, GraduationCap, CreditCard, LifeBuoy, Clock } from "lucide-react";
import { requireMember } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { db } from "@/data/store";
import { acct, loansOf, demandsOf, demandTotal, demandPending, requestsOf, applicationsOf } from "@/data/queries";
import { Avatar, Badge, Facts, SectionHead, Progress, Empty } from "@/components/ui";
import { Counter } from "@/components/client";
import { DemandBreakdown } from "@/components/DemandBreakdown";
import { formatINR, sum } from "@/lib/money";
import { age, duration, fmtDate, fmtMonth } from "@/lib/rules";
import { published } from "@/data/public";

export const metadata = { title: "Dashboard" };
export default async function Dashboard() {
  const { member: m } = await requireMember();
  const { t } = await getT();
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(now));
  const loans = loansOf(m.id).filter((l) => !l.closed);
  const demand = demandsOf(m.id)[0];
  const open = [
    ...applicationsOf(m.id).filter((a) => !["Closed", "Rejected", "Disbursed"].includes(a.stage)).map((a) => ({ ref: a.ref, title: `Loan application · ${formatINR(a.amount)}`, status: a.stage as string, href: `/member/loans/applications/${a.ref}`, last: a.history.at(-1)!.at })),
    ...requestsOf(m.id).filter((r) => !["Resolved", "Rejected", "Approved"].includes(r.status)).map((r) => ({ ref: r.ref, title: r.category, status: r.status as string, href: `/member/services/${r.ref}`, last: r.history.at(-1)!.at })),
  ];
  const pendingChange = requestsOf(m.id).some((r) => r.change && ["Submitted", "Verified"].includes(r.status));
  const nominees = m.nominees.filter((n) => n.active);
  const balances: [string, number, string?][] = [["Share capital", acct(m, "share")], ["Regular thrift", acct(m, "thrift")], ["Voluntary thrift", acct(m, "voluntary")], ["MBF contributions", acct(m, "mbf"), "Welfare contribution, not a withdrawable saving"]];
  const owed: [string, number][] = [["Loan outstanding principal", sum(loans.map((l) => l.outstanding))], ["Loan interest due", sum(loans.map((l) => l.interestDue))], ["MBF dues", m.mbfDue]];
  const quick = [["Apply for Loan", "/member/loans/apply", Landmark], ["Download Statement", "/member/statements", Download], ["Update Member Details", "/member/services/new?category=Member%20profile%20correction", UserPen], ["Update Nominee Details", "/member/nominees", Users],
    ["Welfare Application", "/member/services/new?category=Welfare%20assistance", HeartHandshake], ["Scholarship Application", "/member/services/new?category=Scholarship%20application", GraduationCap], ["Digital Member ID", "/member/id-card", CreditCard], ["Contact Helpdesk", "/member/help", LifeBuoy]] as const;
  const notices = db().content.filter((c) => c.type === "notice" && c.state === "Published").sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold sm:text-3xl">{t(hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening")}, {m.name.split(" ")[0]}</h1>
          <p className="flex items-center gap-1.5 text-sm text-muted"><Clock size={15} aria-hidden />{t("Financial data as of")} {fmtDate(db().settings.dataAsOf)}</p></div>
        <Badge value={pendingChange ? "Pending" : "Verified"} label={t(pendingChange ? "Update pending verification" : "Records verified")} />
      </header>

      <section aria-label="Member identity" className="overflow-hidden rounded-3xl bg-deep text-ivory">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:p-7">
          <Avatar name={m.name} src={m.photoId && `/api/files/${m.photoId}`} className="size-28 text-3xl" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><h2 className="text-2xl font-bold">{m.name}</h2>{m.bank.verified && <span className="inline-flex items-center gap-1 text-sm text-gold"><BadgeCheck size={16} aria-hidden />{t("Verified")}</span>}</div>
            <p className="text-ivory/80">{m.rank} · {m.posting === "—" ? t("Retired") : m.posting}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[["Society number", m.societyNo], ["General number", m.generalNo], ["Employee ID", m.employeeId], ["Membership status", `${t(m.status)} · ${t(m.service)}`]].map(([k, v]) => <div key={k}><dt className="text-sm text-gold">{t(k)}</dt><dd className="money font-bold">{v}</dd></div>)}
            </dl>
          </div>
          <Link href="/member/profile" className="btn-2 self-start !border-gold/50 !bg-transparent !text-ivory hover:!bg-white/10">{t("View profile")}</Link>
        </div>
      </section>

      <section><SectionHead title={t("Financial overview")} />
        <h3 className="eyebrow mb-2">{t("Your balances")}</h3>
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-4">
          {balances.map(([k, v, note], i) => <Link key={k} href={`/member/savings/${["share", "thrift", "voluntary", "mbf"][i]}`} className="card border-t-4 !border-t-society hover:shadow-md"><p className="text-muted">{t(k)}</p><p className="text-2xl font-extrabold"><Counter paise={v} /></p>{note && <p className="text-xs text-muted">{t(note)}</p>}</Link>)}
        </div>
        <h3 className="eyebrow mb-2 mt-4">{t("What you owe")}</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          {owed.map(([k, v]) => <div key={k} className="card border-t-4 !border-t-bronze !bg-ivory"><p className="text-muted">{t(k)}</p><p className="text-2xl font-extrabold text-bronze-ink"><Counter paise={v} /></p></div>)}
        </div>
      </section>

      <section><SectionHead title={t("Active loans")} href="/member/loans" link={t("View all")} />
        {!loans.length ? <Empty text="You have no active loans." /> : <div className="grid gap-4 xl:grid-cols-2">{loans.map((l) => (
          <article key={l.id} className="card">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2"><div><h3 className="text-lg font-bold">{l.scheme}</h3><p className="text-sm text-muted">{l.ref}</p></div><p className="sm:text-right"><span className="text-sm text-muted">{t("Outstanding principal")}</span><br /><span className="money text-2xl font-extrabold text-bronze-ink">{formatINR(l.outstanding)}</span></p></div>
            <div className="mb-1 flex justify-between text-sm"><span>{t("Repayment progress")}</span><span className="money font-bold">{l.progress}%</span></div><Progress value={l.progress} label={`${l.scheme} repayment`} />
            <div className="mt-4"><Facts cols="sm:grid-cols-4" items={[[t("Sanctioned amount"), formatINR(l.amount)], [t("Monthly EMI"), formatINR(l.emi)], [t("Interest rate"), `${l.rateBps / 100}%`], [t("Completed instalments"), l.paid], [t("Remaining instalments"), l.remaining], [t("Latest recovery"), l.repayments.length ? fmtMonth(l.repayments.at(-1)!.month) : "—"], [t("Expected completion"), fmtDate(l.closure)]]} /></div>
            <Link className="btn-2 mt-4" href={`/member/loans/${l.id}`}>{t("View Loan Details")}</Link>
          </article>))}</div>}
      </section>

      <section><SectionHead title={t("Monthly Deductions")} href="/member/deductions" link={t("View all")} />
        {demand ? <div className="card"><p className="mb-3 font-semibold">{fmtMonth(demand.month)}</p>
          <DemandBreakdown demand={demand} t={t} total={demandTotal(demand)} pending={demandPending(demand)} /></div> : <Empty text="No monthly demand is being raised for this membership." />}
      </section>

      <section><SectionHead title={t("Nominee information")} href="/member/nominees" link={t("Manage nominees")} />
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{nominees.map((n) => (
          <li key={n.id} className="card flex gap-4"><Avatar name={n.name} src={n.photoId && `/api/files/${n.photoId}`} className="h-20 w-16 text-lg" />
            <div className="min-w-0"><h3 className="font-bold">{n.name}</h3><p className="text-sm text-muted">{n.relation}</p><p className="money text-lg font-extrabold text-society">{n.share}%</p><Badge value={n.verified ? "Verified" : "Pending"} label={t(n.verified ? "Verified" : "Not verified")} /></div></li>))}</ul>
      </section>

      <section><SectionHead title={t("Applications and requests")} href="/member/services" link={t("View all")} />
        {!open.length ? <Empty text="You have no pending applications." /> : <ul className="space-y-2">{open.map((o) => (
          <li key={o.ref}><Link href={o.href} className="card flex flex-wrap items-center justify-between gap-2 hover:border-society"><div><p className="font-bold">{o.title}</p><p className="text-sm text-muted">{o.ref} · updated {fmtDate(o.last)}</p></div><Badge value={o.status} label={t(o.status)} /></Link></li>))}</ul>}
      </section>

      <section><SectionHead title={t("Quick services")} />
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">{quick.map(([l, h, I]) => <li key={l}><Link href={h} className="card flex h-full min-h-28 flex-col justify-between gap-3 !p-4 hover:border-society"><I aria-hidden className="text-society" /><span className="font-bold leading-snug">{t(l)}</span></Link></li>)}</ul>
      </section>

      <section><SectionHead title={t("Announcements")} href="/member/announcements" link={t("View all")} />
        <ul className="card divide-y divide-line !py-1">{notices.map((n) => <li key={n.id} className="py-3"><Link className="font-semibold hover:text-society" href="/member/announcements">{n.title}</Link><p className="text-sm text-muted">{fmtDate(n.date)} · {n.category}</p></li>)}</ul>
        <p className="mt-3 text-sm text-muted">{published("faq").length} help articles are available under <Link className="font-semibold text-society underline" href="/member/help">{t("Help and Support")}</Link>.</p>
      </section>

      <section><SectionHead title={t("Membership and service")} />
        <div className="card"><Facts items={[[t("Admission date"), fmtDate(m.joinedSociety)], [t("Membership duration"), duration(m.joinedSociety, now)], [t("Police service joining date"), fmtDate(m.joinedService)], [t("Date of birth"), fmtDate(m.dob)], [t("Age"), age(m.dob, now)], [t("Retirement date"), fmtDate(m.retirement)], [t("Remaining service"), m.service === "Retired" ? t("Retired") : duration(now.toISOString(), new Date(m.retirement))], [t("Present posting"), m.posting]]} /></div>
      </section>
    </div>
  );
}
