// Creates sign-ins and placeholder photographs for the FICTIONAL members loaded by supabase/seed/staging_demo.sql.
// Needs Node 22. Run it yourself. The server key is read from your shell; it is never printed or stored.
//   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/seed-staging-accounts.mjs <project-ref>
// Demo passwords are deliberately predictable (Password@<employee code>), so it refuses any database that is not
// marked as fictional or that holds a single non-demonstration member. Safe to run again.
import { createClient } from "@supabase/supabase-js";
import { createHash, randomUUID } from "node:crypto";
import { deflateSync, crc32 } from "node:zlib";

// Every demonstration member gets a sign-in. DEMO-0008 stays suspended so that refusal can be tested.
const SUSPENDED = "DEMO-0008";

const stop = (m) => { console.error(m); process.exit(1); };
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY, ref = process.argv[2];
if (!url || !key) stop("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in this shell.");
if (!ref || new URL(url).hostname !== `${ref}.supabase.co`) stop("Pass the staging project reference. It must match the project in NEXT_PUBLIC_SUPABASE_URL.");
const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const ok = async (q) => { const { data, error } = await q; if (error) stop(error.message); return data; };
const demoId = (k) => createHash("md5").update(k).digest("hex").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");

const flag = await ok(sb.from("app_settings").select("value").eq("key", "fictional_data").maybeSingle());
if (flag?.value !== true) stop("This database is not marked as demonstration data. Nothing was changed.");
const real = await sb.from("members").select("id", { count: "exact", head: true }).not("society_no", "like", "DEMO-%");
if (real.error || real.count !== 0) stop("This database holds members that are not demonstration members. Nothing was changed.");

/** A flat drawn silhouette, plainly not a photograph of anyone. */
function avatar(seed) {
  const W = 240, H = 300, hue = createHash("md5").update(seed).digest();
  const bg = [200 + (hue[0] % 40), 205 + (hue[1] % 35), 190 + (hue[2] % 40)], fg = [20 + (hue[3] % 30), 80 + (hue[4] % 40), 60 + (hue[5] % 30)];
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const head = (x - 120) ** 2 + (y - 112) ** 2 < 55 ** 2, body = ((x - 120) / 92) ** 2 + ((y - 300) / 120) ** 2 < 1, band = y > 276;
    raw.set(band ? [138, 90, 43] : head || body ? fg : bg, y * (W * 3 + 1) + 1 + x * 3);
  }
  const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(12 + data.length); out.writeUInt32BE(data.length, 0); b.copy(out, 4); out.writeUInt32BE(crc32(b), 8 + data.length); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

/** Stores a private file once, and returns its id. */
async function photo(bucket, memberId, label) {
  const path = `${memberId}/demo-${label}.png`, id = demoId(`file:${bucket}/${path}`), bytes = avatar(path);
  const up = await sb.storage.from(bucket).upload(path, bytes, { contentType: "image/png", upsert: true });
  if (up.error) stop(`Upload failed: ${up.error.message}`);
  await ok(sb.from("files").upsert({ id, bucket, path, name: `demo-${label}.png`, mime: "image/png", size: bytes.length, owner_member: memberId, uploaded_by: demoId("officer:staff") }, { onConflict: "id" }));
  return { id, path };
}

const members = await ok(sb.from("members").select("id, full_name, society_no").order("society_no"));
for (const member of members) {
  const societyNo = member.society_no, status = societyNo === SUSPENDED ? "suspended" : "active";
  const { employee_id: code } = await ok(sb.from("member_service_details").select("employee_id").eq("member_id", member.id).single());
  const password = `Password@${code}`;
  const link = await ok(sb.from("member_account_links").select("user_id").eq("member_id", member.id).maybeSingle());
  if (link) { const u = await sb.auth.admin.updateUserById(link.user_id, { password }); if (u.error) stop(u.error.message); }
  else {
    const made = await sb.auth.admin.createUser({ email: `${randomUUID()}@members.invalid`, password, email_confirm: true });
    if (made.error) stop(made.error.message);
    const id = made.data.user.id;
    await ok(sb.from("user_profiles").insert({ id, display_name: member.full_name }));
    await ok(sb.from("user_roles").insert({ user_id: id, role: "member" }));
    await ok(sb.from("member_account_links").insert({ member_id: member.id, user_id: id }));
    await ok(sb.from("member_logins").insert({ member_id: member.id, user_id: id, status, must_change: false, provisioned_by: demoId("officer:staff") }));
  }

  const own = await photo("member-photos", member.id, "member");
  const current = await ok(sb.from("member_photographs").select("id").eq("member_id", member.id).is("replaced_at", null));
  if (!current.length) await ok(sb.from("member_photographs").insert({ member_id: member.id, storage_path: own.path, approved: true, file_id: own.id }));
  const nominees = await ok(sb.from("nominees").select("id").eq("member_id", member.id));
  for (const [i, n] of nominees.entries()) {
    const p = await photo("nominee-photos", member.id, `nominee-${i + 1}`);
    await ok(sb.from("nominees").update({ photo_file: p.id }).eq("id", n.id));
  }
  console.log(`${code.padEnd(10)} ${societyNo}  ${status}`);
}
console.log(`\n${members.length} members have a sign-in and placeholder photographs.`);
console.log("Sign in with the Employee Code and Password@<Employee Code>. Administrators: npm run admin:create.");
