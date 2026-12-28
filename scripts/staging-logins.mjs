// Sets the sign-ins used to test the FICTIONAL staging project: resets one demonstration member and one existing
// officer, and creates (or resets) a test Accounts and a test Manager officer. Run it yourself.
//   node scripts/staging-logins.mjs <your officer email>
// The secret key and every password are typed at hidden prompts. None is printed, stored or logged.
// It works on the staging project only and changes sign-ins, never member or financial records.
import { createClient } from "@supabase/supabase-js";
import { createInterface } from "node:readline";

const URL_ = "https://oqfrclrytvyhytireiry.supabase.co", MEMBER_CODE = "EMP-D5200";
const stop = (m) => { console.error(m); process.exit(1); };
const email = (process.argv[2] ?? "").toLowerCase();
if (!/^[^@+\s]+@[^@\s]+$/.test(email)) stop("Usage: node scripts/staging-logins.mjs <your existing officer email, without +>");
if (!process.stdin.isTTY) stop("Run this in an ordinary terminal window, so that typing can be hidden.");

const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
let prompt = "";
rl._writeToOutput = (s) => { if (s.includes(prompt)) process.stdout.write(prompt); };
const hidden = (question) => new Promise((resolve) => { prompt = question; rl.question(question, (a) => { process.stdout.write("\n"); resolve(a.trim()); }); });
async function newPassword(label) {
  for (;;) {
    const a = await hidden(`New password for ${label} (12+ characters): `);
    if (a.length < 12) console.log("Too short. Use at least 12 characters.");
    else if (a !== (await hidden("Type it again: "))) console.log("The two did not match.");
    else return a;
  }
}

const key = await hidden("Staging secret key (sb_secret_…): ");
if (!key) stop("No key was typed. Nothing was changed.");
const sb = createClient(URL_, key, { auth: { persistSession: false, autoRefreshToken: false } });
const ok = async (q) => { const { data, error } = await q; if (error) stop(`Stopped: ${error.message}`); return data; };

const flag = await ok(sb.from("app_settings").select("value").eq("key", "fictional_data").maybeSingle());
const real = await sb.from("members").select("id", { count: "exact", head: true }).not("society_no", "like", "DEMO-%");
if (flag?.value !== true || real.error || real.count !== 0) stop("This database is not confirmed as fictional. Nothing was changed.");

const users = [];
for (let page = 1; ; page++) {
  const batch = (await ok(sb.auth.admin.listUsers({ page, perPage: 200 }))).users;
  users.push(...batch);
  if (batch.length < 200) break;
}
const byEmail = (e) => users.find((u) => u.email?.toLowerCase() === e);
const officer = byEmail(email);
if (!officer) stop("No sign-in exists for that email. Nothing was changed.");
const service = await ok(sb.from("member_service_details").select("member_id").eq("employee_id", MEMBER_CODE).maybeSingle());
const link = service && (await ok(sb.from("member_account_links").select("user_id").eq("member_id", service.member_id).maybeSingle()));
if (!link) stop(`The demonstration member ${MEMBER_CODE} has no sign-in. Nothing was changed.`);

const [local, domain] = email.split("@");
const tests = [["accounts", "Test Accounts"], ["manager", "Test Manager"]].map(([role, name]) => ({ role, name, email: `${local}+${role}@${domain}` }));
const rolesOf = async (id) => (await ok(sb.from("user_roles").select("role").eq("user_id", id))).map((r) => r.role);
// An existing test address is reused only if it holds exactly its one role.
for (const t of tests) {
  const u = byEmail(t.email);
  if (u && (await rolesOf(u.id)).join() !== t.role) stop(`${t.email} already exists with other roles. Nothing was changed.`);
}

const set = async (id, password, label) => { await ok(sb.auth.admin.updateUserById(id, { password })); console.log(`Password set: ${label}`); };
await set(officer.id, await newPassword(`your officer account (${email})`), email);
await set(link.user_id, await newPassword(`the demonstration member ${MEMBER_CODE}`), MEMBER_CODE);
for (const t of tests) {
  const password = await newPassword(`${t.name} (${t.email})`);
  const existing = byEmail(t.email);
  if (existing) { await set(existing.id, password, t.email); continue; }
  const id = (await ok(sb.auth.admin.createUser({ email: t.email, password, email_confirm: true }))).user.id;
  const undo = async (error) => { await sb.auth.admin.deleteUser(id); stop(`${t.name} was not created: ${error.message}`); };
  const profile = await sb.from("user_profiles").insert({ id, display_name: t.name });
  if (profile.error) await undo(profile.error);
  const granted = await sb.from("user_roles").insert({ user_id: id, role: t.role });
  if (granted.error) await undo(granted.error);
  console.log(`Created: ${t.email} (${t.role})`);
}
rl.close();
console.log("Done. No password was saved anywhere by this script.");
