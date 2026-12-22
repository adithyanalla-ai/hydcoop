// Creates one administrator account. Run by the person who holds the service-role key, on their own machine.
// The key and the password are read from the environment or typed at the prompt; neither is stored or printed.
//   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/create-admin.mjs person@example.org "Full Name" manager[,staff]
import { createClient } from "@supabase/supabase-js";
import { createInterface } from "node:readline";

const ROLES = ["staff", "accounts", "manager", "committee", "content", "sysadmin"];
const [email, name, roleList] = process.argv.slice(2);
const roles = (roleList ?? "").split(",").filter(Boolean);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const stop = (msg) => { console.error(msg); process.exit(1); };
if (!url || !key) stop("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in this shell.");
if (!email?.includes("@") || !name || !roles.length || !roles.every((r) => ROLES.includes(r))) stop(`Usage: node scripts/create-admin.mjs <email> "<full name>" <${ROLES.join("|")}>[,...]`);

function hidden(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl.question(question, (a) => { rl.close(); process.stdout.write("\n"); resolve(a); });
    rl._writeToOutput = (s) => { if (s.includes(question)) process.stdout.write(question); };
  });
}
const password = process.env.ADMIN_PASSWORD || (await hidden("Temporary password (12+ characters, not shown): "));
if (password.length < 12) stop("The password must have at least 12 characters.");

const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const { data, error } = await sb.auth.admin.createUser({ email, password, email_confirm: true });
if (error) stop(`Could not create the sign-in: ${error.message}`);
const id = data.user.id;
const fail = async (e) => { await sb.auth.admin.deleteUser(id); stop(`Nothing was created: ${e.message}`); };
const profile = await sb.from("user_profiles").insert({ id, display_name: name });
if (profile.error) await fail(profile.error);
const granted = await sb.from("user_roles").insert(roles.map((role) => ({ user_id: id, role })));
if (granted.error) await fail(granted.error);
console.log(`Created ${email} with: ${roles.join(", ")}`);
