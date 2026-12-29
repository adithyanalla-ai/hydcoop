import "server-only";
import type { PGlite } from "@electric-sql/pglite";
import { createHash } from "node:crypto";
import { demoData, AS_OF } from "./demo";
import { hashPassword } from "@/lib/identity";
import { computeEmi } from "@/lib/emi";

/** Stable ids so demo links survive a restart. */
export const demoId = (key: string) => createHash("md5").update(key).digest("hex").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
export const DEMO_ADMINS = [
  ["staff", "Operations Officer (demo)", "staff"], ["accounts", "Accounts Officer (demo)", "accounts"], ["manager", "Manager (demo)", "manager"],
  ["content", "Content Admin (demo)", "content"], ["committee", "Committee (demo)", "committee"], ["admin", "System Admin (demo)", "sysadmin"],
] as const;

export async function seedDemo(db: PGlite) {
  const d = demoData();
  const q = (sql: string, v: unknown[]) => db.query(sql, v);
  await q("update app_settings set value = 'true' where key = 'online_applications'", []);
  const ins = (table: string, row: Record<string, unknown>) => q(`insert into ${table}(${Object.keys(row).join(",")}) values (${Object.keys(row).map((_, i) => `$${i + 1}`)})`, Object.values(row));
  await db.exec("create schema demo; create table demo.passwords (user_id uuid primary key, hash text not null)");
  // Demonstration passwords are deliberately predictable: Password@<employee code or username>. Never done for real accounts.
  const user = async (id: string, name: string, phone: string | null, login: string | null, code: string) => {
    await ins("auth.users", { id, phone, email: login ? `${login}@demo.invalid` : `${id}@demo.invalid` });
    await ins("demo.passwords", { user_id: id, hash: hashPassword(`Password@${code}`) });
    await ins("user_profiles", { id, display_name: name, login });
  };
  for (const [login, name, role] of DEMO_ADMINS) {
    await user(demoId(login), name, null, login, login);
    await ins("user_roles", { user_id: demoId(login), role });
  }
  for (const s of d.schemes) await ins("loan_schemes", { slug: s.slug, name: s.name, annual_rate_bps: s.rateBps, max_months: s.maxMonths, max_amount_paise: s.maxAmount, eligibility: s.eligibility, required_documents: s.documents, surety_count: s.suretyCount, active: true });

  for (const m of d.members) {
    const id = demoId(m.id);
    await ins("members", { id, gl_id: m.glId, society_no: m.societyNo, full_name: m.name, relative_name: m.relativeName, gender: m.gender, date_of_birth: m.dob, mobile: m.mobile, email: m.email, address: m.address, admission_date: m.joinedSociety, status: m.status, mbf_due_paise: m.mbfDue, demand_stopped: m.demandStopped });
    await ins("member_service_details", { member_id: id, employee_id: m.employeeId, general_no: m.generalNo, rank: m.rank, unit: m.unit, posting: m.posting, joined_service: m.joinedService, retirement_date: m.retirement, service_status: m.service });
    await ins("member_bank_accounts", { member_id: id, bank_name: m.bank.name, account_last4: m.bank.last4, ifsc: m.bank.ifsc, verified: true });
    for (const a of m.accounts) {
      const account_id = demoId(`${m.id}-${a.key}`);
      await ins("financial_accounts", { id: account_id, member_id: id, account_type: a.key, opening_paise: a.opening });
      for (const t of a.txns) await ins("ledger_entries", { account_id, member_id: id, entry_date: t.date, kind: t.label.startsWith("Withdrawal") ? "withdrawal" : "contribution", amount_paise: t.amount, narration: t.label });
    }
    const version = demoId(`${m.id}-v1`);
    await ins("nomination_versions", { id: version, member_id: id, version: 1, effective_from: "2021-04-12", requested_by: demoId("staff") });
    for (const n of m.nominees) await ins("nominees", { id: demoId(n.id), version_id: version, member_id: id, full_name: n.name, relationship: n.relation, date_of_birth: n.dob, phone: n.phone, address: n.address, share_percent: n.share, guardian_name: n.guardian ?? null });
    await q("update nomination_versions set approved_by = $1, active = true where id = $2", [demoId("manager"), version]);
    for (const doc of m.documents) await ins("member_documents", { member_id: id, category: doc.category, title: doc.name, storage_path: `demo/${m.id}/${doc.name}`, verified_by: doc.verified ? demoId("staff") : null });
  }
  // m3 still has to replace its temporary password; m6 is suspended. Both let those rules be tried.
  for (const m of d.members) {
    const uid = demoId(`user-${m.id}`);
    await user(uid, m.name, `91${m.mobile}`, null, m.employeeId);
    await ins("user_roles", { user_id: uid, role: "member" });
    await ins("member_account_links", { member_id: demoId(m.id), user_id: uid });
    await ins("member_logins", { member_id: demoId(m.id), user_id: uid, must_change: m.id === "m3", status: m.id === "m6" ? "suspended" : "active",
      temp_expires_at: m.id === "m3" ? "2099-01-01" : null, provisioned_by: demoId("staff") });
  }
  for (const l of d.loans) {
    const schedule = computeEmi(l.amount, l.rateBps, l.months).schedule.slice(0, l.paid);
    const principal = schedule.reduce((a, r) => a + r.principal, 0);
    await q(`insert into loan_accounts(id, reference, member_id, scheme_id, sanctioned_on, disbursed_on, sanctioned_paise, rate_bps, months, outstanding_principal_paise, paid_instalments, closed_on)
      values ($1,$2,$3,(select id from loan_schemes where name = $4),$5,$5,$6,$7,$8,$9,$10,$11)`,
      [demoId(l.id), l.ref, demoId(l.memberId), l.scheme, l.disbursed, l.amount, l.rateBps, l.months, l.closed ? 0 : l.amount - principal, l.paid, l.closed ? "2023-01-08" : null]);
    for (const r of schedule) {
      const day = new Date(l.disbursed); day.setUTCDate(5); day.setUTCMonth(day.getUTCMonth() + r.n);
      await ins("loan_transactions", { loan_id: demoId(l.id), member_id: demoId(l.memberId), txn_date: day.toISOString().slice(0, 10), principal_paise: r.principal, interest_paise: r.interest });
    }
    for (const s of l.sureties) await ins("sureties", { loan_id: demoId(l.id), guarantor_member_id: demoId(s), start_date: l.disbursed });
  }
  for (const x of d.demands) {
    const id = demoId(`${x.memberId}-${x.month}`), member_id = demoId(x.memberId), L = x.lines;
    await ins("monthly_demands", { id, member_id, demand_month: `${x.month}-01`, generated_on: `${x.month}-01`, share_paise: L.share, thrift_paise: L.thrift, voluntary_paise: L.voluntary, mbf_paise: L.mbf, loan_principal_paise: L.principal, loan_interest_paise: L.interest, instalment_no: x.instalmentNo });
    await ins("recovery_transactions", { demand_id: id, member_id, recovered_on: `${x.month}-28`, amount_paise: x.recovered });
  }
  for (const c of d.content) {
    const id = demoId(c.id);
    await ins("content_items", { id, type: c.type, title: c.title, body: c.body, category: c.category, publish_date: c.date, audience: c.audience, pinned: !!c.pinned, priority: !!c.priority, author: demoId("content"), approved_by: demoId("manager"), state: "Published" });
    if (c.titleTe) await ins("content_translations", { content_id: id, language: "te", title: c.titleTe, body: "", approved: true });
  }
  // Only the two positions the Society has named. No other posts, names or committee strength are invented.
  for (const [i, designation] of ["Director", "Secretary"].entries())
    await ins("office_bearer_profiles", { id: demoId(`board-${designation}`), full_name: "Name to be supplied", full_name_te: "పేరు అందవలసి ఉంది", designation, featured: true, tier: 1, sort_order: i + 1, author: demoId("content"), approved_by: demoId("manager"), state: "Published" });

  // Fictional examples that show the whole directory layout. They say so in their names.
  for (const [n, [designation, tier, former]] of ([["Chairman", 2, false], ["Vice-Chairman", 2, false], ["Treasurer", 2, false], ["Director", 3, false], ["Director", 3, false], ["Committee Member", 4, false], ["Committee Member", 4, false], ["Secretary", 1, true]] as const).entries())
    await ins("office_bearer_profiles", { id: demoId(`board-example-${n}`), full_name: `Fictional ${designation} ${n + 1}`, designation, tier, former, featured: tier === 1, sort_order: n + 10,
      tenure_start: former ? "2020-04-01" : null, tenure_end: former ? "2023-03-31" : null, author: demoId("content"), approved_by: demoId("manager"), state: "Published" });

  // Sample grievances and loan applications, created through the same functions the site uses.
  const as = async (uid: string, sql: string, v: unknown[]) => db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
    return tx.query<{ r: string }>(sql, v);
  });
  const submit = async (member: string, category: string, subject: string, details: string, change: object | null = null) =>
    (await as(demoId(`user-${member}`), "select grievance_submit($1,$2,$3,null,$4::jsonb) r", [category, subject, details, change && JSON.stringify(change)])).rows[0].r;
  await submit("m1", "Welfare or Scholarship Request", "Scholarship enquiry", "Demo request about an educational scholarship.");
  const second = await submit("m2", "Address Correction", "Correct my address", "Demo request to correct the recorded address.", { field: "address", value: "H.No. 1-2-3, New Demo Colony, Hyderabad (fictional)" });
  await as(demoId("staff"), "select grievance_act($1,'review','Documents are being checked.') r", [second]);
  const apply = (member: string, scheme: string, amount: number, months: number, purpose: string, sureties: string[]) =>
    as(demoId(`user-${member}`), "select loan_apply($1,$2,$3,$4,$5::jsonb) r", [scheme, amount, months, purpose, JSON.stringify(sureties)]);
  await apply("m1", "sample-short-term", 7500000, 24, "Children's education", ["DEMO-0002"]);
  await apply("m2", "sample-long-term", 20000000, 48, "House repair", ["DEMO-0001", "DEMO-0005"]);
  await q("insert into tasks(title, assignee, due_on) values ('Reconcile November recoveries', $1, '2026-12-24'), ('Verify pending nominee documents', $2, '2026-12-28')", [demoId("accounts"), demoId("staff")]);
  await q("insert into notifications(member_id, title, href) values ($1, 'Your latest monthly deduction statement is available', '/member/deductions')", [demoId("m1")]);
  await q("insert into integration_status(system, mode, last_success, data_as_of) values ('Smart CBS: demonstration seed', 'seed', now(), $1)", [AS_OF]);
}
