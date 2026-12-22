/** ENTIRELY FICTIONAL demonstration data. No real person, member or official of the Society. */
import type { Store, Member, Loan, Demand, Nominee, Account, AccountKey } from "./types";
import { rupees } from "@/lib/money";
import { computeEmi } from "@/lib/emi";

const AS_OF = "2026-11-30";
const month = (back: number) => new Date(Date.UTC(2026, 10 - back, 1)).toISOString().slice(0, 7);

function account(key: AccountKey, opening: number, monthly: number, i: number): Account {
  const txns = Array.from({ length: monthly ? 12 : 0 }, (_, k) => {
    const m = month(11 - k);
    return { id: `${i}-${key}-${k}`, date: `${m}-05`, label: "Monthly contribution (salary recovery)", kind: "contribution" as const, amount: rupees(monthly) };
  });
  if (key === "voluntary" && monthly) txns.push({ id: `${i}-w`, date: "2026-08-18", label: "Withdrawal (approved)", kind: "withdrawal" as never, amount: rupees(5000) });
  return { key, opening: rupees(opening), txns, updated: AS_OF };
}

const nom = (id: string, name: string, relation: string, dob: string, share: number, guardian?: string): Nominee => ({
  id, name, relation, dob, share, guardian, phone: "90000 00000", address: "Demo address, Hyderabad",
  nominatedOn: "2021-04-12", verified: true, active: true, documents: ["Nomination form (demo)"],
});

const seedMembers: [string, string, string, string, string, string, "Serving" | "Retired", "Active" | "Inactive", number][] = [
  // name, relative, rank, unit, dob, joinedService, service, status, scale
  ["Ravi Teja Demo", "Narsimha Demo", "Head Constable", "Central Zone (demo)", "1984-06-14", "2006-02-01", "Serving", "Active", 10],
  ["Lakshmi Devi Demo", "Srinivas Demo", "Sub-Inspector", "Traffic (demo)", "1990-01-22", "2014-07-15", "Serving", "Active", 8],
  ["Mohammed Irfan Demo", "Yousuf Demo", "Police Constable", "City Armed Reserve (demo)", "1995-09-03", "2018-03-12", "Serving", "Active", 5],
  ["Venkateswara Rao Demo", "Ramaiah Demo", "Inspector", "Retired", "1962-03-30", "1985-08-19", "Retired", "Active", 14],
  ["Anitha Kumari Demo", "Prakash Demo", "Assistant Sub-Inspector", "North Zone (demo)", "1968-05-11", "1992-11-02", "Serving", "Active", 11],
  ["Joseph Anand Demo", "Samuel Demo", "Constable Driver", "Retired", "1960-12-08", "1983-01-10", "Retired", "Inactive", 3],
];

export function demoStore(): Store {
  const members: Member[] = seedMembers.map(([name, rel, rank, unit, dob, js, service, status, scale], i) => {
    const retired = service === "Retired";
    const retirement = new Date(Date.UTC(Number(dob.slice(0, 4)) + 61, Number(dob.slice(5, 7)), 0)).toISOString().slice(0, 10);
    return {
      id: `m${i + 1}`, glId: `DEMO-GL-${1000 + i}`, societyNo: `DEMO-${String(i + 1).padStart(4, "0")}`, employeeId: `EMP-D${5200 + i}`, generalNo: `GN-D${700 + i}`,
      name, relativeName: rel, gender: i === 1 || i === 4 ? "Female" : "Male", dob, mobile: `900000000${i + 1}`, email: `member${i + 1}@example.test`,
      address: "H.No. 0-0-000, Demo Colony, Hyderabad (fictional)", rank, unit, posting: retired ? "—" : unit,
      joinedSociety: new Date(Date.parse(js) + 200 * 864e5).toISOString().slice(0, 10), joinedService: js, retirement, service, status,
      bank: { name: "Demo Bank", last4: String(4100 + i), ifsc: "DEMO0000001", verified: true }, photoHistory: [],
      accounts: [
        account("share", scale * 2000, retired ? 0 : 500, i), account("thrift", scale * 6000, retired ? 0 : 1500, i),
        account("voluntary", scale * 1500, i % 2 === 0 && !retired ? 1000 : 0, i), account("mbf", scale * 800, retired ? 0 : 100, i),
      ],
      mbfDue: i === 2 ? rupees(200) : 0, demandStopped: retired,
      nominees: i === 0 ? [nom("n1", "Sunitha Demo", "Spouse", "1988-02-17", 60), nom("n2", "Aarav Demo", "Son", "2014-10-05", 40, "Sunitha Demo")]
        : i === 1 ? [nom("n3", "Srinivas Demo", "Father", "1962-04-09", 100)]
        : [nom(`n${10 + i}`, `Nominee ${i + 1} Demo`, "Spouse", "1975-01-15", 100)],
      history: [{ date: js, text: "Joined police service" }, { date: new Date(Date.parse(js) + 200 * 864e5).toISOString().slice(0, 10), text: "Admitted as member (demo)" }],
      documents: [{ name: "Membership application", category: "Membership", verified: true }, { name: "Identity record", category: "Identity", verified: true }, { name: "Service certificate", category: "Service", verified: true }, { name: "Bank passbook copy", category: "Banking", verified: i !== 2 }],
    };
  });

  const schemes = [
    { slug: "sample-long-term", name: "Sample Long-Term Loan", rateBps: 1000, maxMonths: 120, maxAmount: rupees(1000000), eligibility: "Sample rule for demonstration only. Actual eligibility will be published by the Society.", documents: ["Latest salary slip", "Identity proof", "Surety consent"], suretyCount: 2 },
    { slug: "sample-short-term", name: "Sample Short-Term Loan", rateBps: 900, maxMonths: 24, maxAmount: rupees(100000), eligibility: "Sample rule for demonstration only. Actual eligibility will be published by the Society.", documents: ["Latest salary slip"], suretyCount: 1 },
  ];

  const L = (id: string, memberId: string, scheme: number, amount: number, months: number, paid: number, disbursed: string, sureties: string[], closed = false): Loan => ({
    id, ref: `DEMO-LN-${id.toUpperCase()}`, memberId, scheme: schemes[scheme].name, applied: disbursed, sanctioned: disbursed, disbursed,
    amount: rupees(amount), rateBps: schemes[scheme].rateBps, months, paid, interestDue: 0, closed, sureties,
  });
  const loans: Loan[] = [
    L("l1", "m1", 0, 600000, 84, 26, "2024-09-10", ["m2", "m5"]), L("l2", "m1", 1, 60000, 20, 8, "2026-03-04", ["m3"]),
    L("l3", "m1", 1, 40000, 12, 12, "2022-01-08", [], true), L("l4", "m2", 0, 300000, 60, 14, "2025-09-02", ["m1", "m5"]),
    L("l5", "m3", 1, 50000, 24, 5, "2026-06-20", ["m1"]), L("l6", "m5", 0, 450000, 72, 50, "2022-09-15", ["m2", "m4"]),
  ];

  const demands: Demand[] = [];
  for (const m of members.filter((x) => !x.demandStopped)) {
    const active = loans.filter((l) => l.memberId === m.id && !l.closed);
    for (let back = 5; back >= 0; back--) {
      const rows = active.map((l) => computeEmi(l.amount, l.rateBps, l.months).schedule[Math.max(0, l.paid - 1 - back)]).filter(Boolean);
      const monthly = (k: AccountKey) => m.accounts.find((a) => a.key === k)!.txns.find((t) => t.date.startsWith(month(back)) && t.kind === "contribution")?.amount ?? 0;
      const lines = { share: monthly("share"), entrance: 0, thrift: monthly("thrift"), voluntary: monthly("voluntary"), mbf: monthly("mbf"),
        principal: rows.reduce((a, r) => a + r.principal, 0), interest: rows.reduce((a, r) => a + r.interest, 0), surety: 0, other: 0 };
      const total = Object.values(lines).reduce((a, b) => a + b, 0);
      demands.push({ memberId: m.id, month: month(back), generated: `${month(back)}-01`, lines, instalmentNo: active[0] ? active[0].paid - back : 0,
        suretyInward: 0, recovered: back === 0 && m.id === "m3" ? total - rupees(1000) : total, adjustments: 0 });
    }
  }

  const c = (id: string, type: Store["content"][number]["type"], title: string, titleTe: string, body: string, category: string, date: string, extra: Partial<Store["content"][number]> = {}) =>
    ({ id, type, title, titleTe, body, category, date, state: "Published" as const, audience: "public" as const, author: "u-content", ...extra });

  const content: Store["content"] = [
    c("nt1", "notice", "Sample notice: General Body Meeting", "నమూనా ప్రకటన: సర్వసభ్య సమావేశం", "This is demonstration text. The date, venue and agenda will be published by the Society after approval.", "Meeting notice", "2026-12-10", { pinned: true, priority: true }),
    c("nt2", "notice", "Sample circular: Update your nomination details", "నమూనా సర్క్యులర్: నామినీ వివరాలను నవీకరించండి", "Demonstration circular asking members to review nominee records in the member portal.", "Circular", "2026-11-28"),
    c("nt3", "notice", "Sample notice: Scholarship applications", "నమూనా ప్రకటన: ఉపకార వేతన దరఖాస్తులు", "Demonstration text. Eligibility, dates and benefit amounts are not yet approved for publication.", "Scholarship notice", "2026-11-15", { audience: "members" }),
    c("ac1", "activity", "Sample event: Retirement felicitation", "నమూనా కార్యక్రమం: పదవీ విరమణ సన్మానం", "Placeholder for an approved account of a society function, with photographs supplied by the Society.", "Retirement functions", "2026-10-31"),
    c("ac2", "activity", "Sample event: Scholarship distribution", "నమూనా కార్యక్రమం: ఉపకార వేతన పంపిణీ", "Placeholder for an approved account of a society function.", "Scholarship distribution", "2026-08-15"),
    c("ac3", "activity", "Sample event: Annual General Meeting", "నమూనా కార్యక్రమం: వార్షిక సర్వసభ్య సమావేశం", "Placeholder for an approved account of the meeting.", "Annual general meetings", "2026-06-28"),
    ...["Annual report", "Audit summary", "Society bylaws", "Financial disclosure", "Meeting resolution", "Society policy"].map((t, i) =>
      c(`dc${i}`, "document", `${t} (placeholder)`, "", "The approved document will be attached here by an authorised administrator.", t, "2026-04-01")),
    c("fq1", "faq", "How do I activate my member account?", "నా సభ్యుని ఖాతాను ఎలా యాక్టివేట్ చేయాలి?", "Choose Activate account, enter your society number, date of birth and the last four digits of your registered mobile number, then verify the one-time code.", "Account", "2026-11-01"),
    c("fq2", "faq", "My details are wrong. How do I correct them?", "నా వివరాలు తప్పుగా ఉన్నాయి. ఎలా సరిచేయాలి?", "Sign in and raise a correction request under Services. Approved records change only after staff verification and a second officer's approval.", "Records", "2026-11-01"),
    c("fq3", "faq", "Is the EMI calculator an official sanction?", "EMI కాలిక్యులేటర్ అధికారిక మంజూరా?", "No. It gives an indicative figure only. Sanction, rate and terms are decided under the Society's approved rules.", "Loans", "2026-11-01"),
    c("wf1", "welfare", "Member Benefit Fund assistance", "సభ్యుల సంక్షేమ నిధి సహాయం", "Scheme details, eligibility and benefit amounts await approval by the Society.", "Member benefit fund", "2026-11-01"),
    c("wf2", "welfare", "Educational scholarships", "విద్యా ఉపకార వేతనాలు", "Eligibility, documents and application dates await approval by the Society.", "Scholarship", "2026-11-01"),
    c("wf3", "welfare", "Family assistance", "కుటుంబ సహాయం", "Programme details await approval by the Society.", "Family assistance", "2026-11-01"),
    ...["President", "Vice-President", "Secretary", "Treasurer"].map((p, i) =>
      c(`ld-${i}`, "leader", "Name to be supplied", "పేరు అందవలసి ఉంది", "Biography will be added once approved.", "Office bearer", "2026-01-01", { order: i, meta: { designation: p, tenure: "Tenure to be supplied", department: "", responsibilities: "Approved responsibilities to be supplied." } })),
    ...[1, 2, 3, 4].map((n) => c(`dr-${n}`, "leader", "Name to be supplied", "పేరు అందవలసి ఉంది", "Biography will be added once approved.", "Director", "2026-01-01", { order: 10 + n, meta: { designation: "Director", tenure: "Tenure to be supplied", department: "", responsibilities: "Approved responsibilities to be supplied." } })),
    c("ld-f", "leader", "Former office bearer — name to be supplied", "", "Archive entry placeholder.", "Former", "2020-01-01", { order: 50, meta: { designation: "Former President", tenure: "Tenure to be supplied", department: "", responsibilities: "—" } }),
  ];

  return {
    members, schemes, loans, demands, content, files: [], audit: [],
    applications: [{ id: "a1", ref: "DEMO-APP-0001", memberId: "m1", scheme: schemes[1].name, amount: rupees(75000), months: 24, purpose: "Children's education", sureties: ["DEMO-0002"], files: [], stage: "Under document verification",
      history: [{ stage: "Submitted", at: "2026-11-20", by: "Member" }, { stage: "Under document verification", at: "2026-11-22", by: "Staff (demo)" }] },
      { id: "a2", ref: "DEMO-APP-0002", memberId: "m2", scheme: schemes[0].name, amount: rupees(200000), months: 48, purpose: "House repair", sureties: ["DEMO-0001", "DEMO-0005"], files: [], stage: "Pending approval",
      history: [{ stage: "Submitted", at: "2026-11-02", by: "Member" }, { stage: "Pending approval", at: "2026-11-25", by: "Staff (demo)" }] }],
    requests: [
      { id: "r1", ref: "DEMO-SR-0001", memberId: "m1", category: "Scholarship application", details: "Demo scholarship application.", files: [], submitted: "2026-11-18", status: "Verified", verifiedBy: "u-staff", history: [{ status: "Submitted", at: "2026-11-18", by: "Member", remark: "Received" }, { status: "Verified", at: "2026-11-21", by: "Staff (demo)", remark: "Documents checked" }] },
      { id: "r2", ref: "DEMO-SR-0002", memberId: "m1", category: "Financial statement request", details: "Statement for FY 2025-26.", files: [], submitted: "2026-09-02", status: "Resolved", resolution: "Statement made available under Statements.", history: [{ status: "Resolved", at: "2026-09-04", by: "Staff (demo)", remark: "Available" }] },
      { id: "r3", ref: "DEMO-SR-0003", memberId: "m2", category: "Welfare assistance", details: "Demo welfare application.", files: [], submitted: "2026-10-10", status: "Rejected", resolution: "Demo outcome: incomplete documents.", history: [{ status: "Rejected", at: "2026-10-15", by: "Manager (demo)", remark: "Incomplete documents" }] },
    ],
    staff: [
      { id: "u-staff", name: "Staff (demo)", role: "staff", login: "staff" }, { id: "u-acc", name: "Accounts Officer (demo)", role: "accounts", login: "accounts" },
      { id: "u-mgr", name: "Manager (demo)", role: "manager", login: "manager" }, { id: "u-com", name: "Committee (demo)", role: "committee", login: "committee" },
      { id: "u-content", name: "Content Admin (demo)", role: "content", login: "content" }, { id: "u-sys", name: "System Admin (demo)", role: "sysadmin", login: "admin" },
    ],
    notifications: [{ id: "nf1", memberId: "m1", at: "2026-12-01", title: "Your latest monthly deduction statement is available", href: "/member/deductions", read: false }, { id: "nf2", memberId: "m1", at: "2026-11-22", title: "Your loan application moved to document verification", href: "/member/loans", read: false }],
    correspondence: [{ id: "c1", dir: "Inward", ref: "IN-D-001", party: "Demo Unit Office", subject: "Salary recovery schedule", date: "2026-12-02" }, { id: "c2", dir: "Outward", ref: "OUT-D-001", party: "Demo Unit Office", subject: "Monthly demand list", date: "2026-12-01" }],
    tasks: [{ id: "t1", title: "Reconcile November recoveries", assignee: "Accounts Officer (demo)", due: "2026-12-24", done: false }, { id: "t2", title: "Verify pending nominee documents", assignee: "Staff (demo)", due: "2026-12-28", done: false }],
    imports: [], activated: ["m1", "m2", "m4", "m5", "m6"],
    settings: { maxNominees: 4, directoryRoles: ["staff", "accounts", "manager"], directoryMembers: false, directoryFields: ["photo", "rank", "societyNo", "unit", "status"], dataAsOf: AS_OF },
  };
}
