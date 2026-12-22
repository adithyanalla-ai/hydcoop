"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, uid, today, audit } from "@/data/store";
import { requireMember, hasStepUp } from "@/lib/session";
import { saveUpload } from "@/lib/files";
import { parsePaise } from "@/lib/money";
import { validateNominationShares } from "@/lib/rules";
import { rateLimit } from "@/lib/ratelimit";
import { CATEGORIES } from "@/data/categories";
import type { FormState } from "@/components/client";
import type { ServiceRequest } from "@/data/types";

const text = (max = 500) => z.string().trim().max(max);
async function files(f: FormData, owner: string, key = "files") {
  const ids: string[] = [];
  for (const file of f.getAll(key).slice(0, 3)) {
    const r = await saveUpload(file, "document", { ownerMemberId: owner, uploadedBy: owner });
    if (r && "error" in r) return r;
    if (r) ids.push(r.id);
  }
  return ids;
}
const nextRef = (prefix: string, n: number) => `${prefix}-${String(n + 1).padStart(4, "0")}`;

function createRequest(memberId: string, category: string, details: string, fileIds: string[], change?: ServiceRequest["change"]) {
  const ref = nextRef("DEMO-SR", db().requests.length);
  db().requests.unshift({ id: uid("r"), ref, memberId, category, details, files: fileIds, submitted: today(), status: "Submitted", change,
    history: [{ status: "Submitted", at: today(), by: "Member", remark: "Received" }] });
  audit(memberId, `Submitted ${category}`, ref);
  return ref;
}

export async function submitService(_: FormState, f: FormData): Promise<FormState> {
  const { session, member } = await requireMember();
  if (!rateLimit(`req:${member.id}`, 20, 3600_000)) return { error: "Request limit reached. Please try again later." };
  const p = z.object({ category: z.enum(CATEGORIES), details: text(1000).min(5, "Please describe your request in at least a few words.") }).safeParse(Object.fromEntries(f));
  if (!p.success) return { error: p.error.issues[0].message };
  const get = (k: string) => String(f.get(k) ?? "").trim().slice(0, 300);
  let change: ServiceRequest["change"];
  if (p.data.category === "Address correction") change = { kind: "address", data: { address: get("address") } };
  if (p.data.category === "Mobile number update") {
    if (!/^\d{10}$/.test(get("mobile"))) return { error: "Enter a 10 digit mobile number." };
    change = { kind: "mobile", data: { mobile: get("mobile") } };
  }
  if (p.data.category === "Bank details update") {
    if (!hasStepUp(session)) return { error: "Verify your identity again before changing bank details." };
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(get("ifsc")) || !/^\d{9,18}$/.test(get("account"))) return { error: "Check the IFSC (11 characters, capitals) and account number (9 to 18 digits)." };
    // Only the last four digits are retained; full account numbers are not stored by this platform.
    change = { kind: "bank", data: { name: get("bank"), ifsc: get("ifsc"), last4: get("account").slice(-4) } };
  }
  if (change && Object.values(change.data).some((v) => !v)) return { error: "Please fill in the new details." };
  const up = await files(f, member.id);
  if ("error" in up) return up;
  const ref = createRequest(member.id, p.data.category, p.data.details, up, change);
  redirect(`/member/services/${ref}`);
}

export async function submitPhoto(_: FormState, f: FormData): Promise<FormState> {
  const { member } = await requireMember();
  const r = await saveUpload(f.get("photo"), "image", { ownerMemberId: member.id, uploadedBy: member.id });
  if (!r) return { error: "Choose a photograph first." };
  if ("error" in r) return r;
  const ref = createRequest(member.id, "Photograph update", "New photograph submitted for verification.", [r.id], { kind: "photo", data: { photoId: r.id } });
  return { ok: `Submitted as ${ref}. Your current photograph stays until it is verified and approved.` };
}

export async function submitNominee(_: FormState, f: FormData): Promise<FormState> {
  const { member } = await requireMember();
  const p = z.object({
    target: text(40), name: text(80).min(2, "Enter the nominee's name."), relation: text(40).min(2, "Enter the relationship."),
    dob: z.iso.date("Enter the date of birth."), phone: z.string().regex(/^(\d{10})?$/, "Enter a 10 digit phone number or leave it blank."),
    address: text(300), share: z.coerce.number().int().min(1).max(100), guardian: text(80),
  }).safeParse(Object.fromEntries(f));
  if (!p.success) return { error: p.error.issues[0].message };
  const d = p.data;
  if (d.dob > today()) return { error: "Date of birth cannot be in the future." };
  const minor = new Date(d.dob).getTime() > Date.now() - 18 * 365.25 * 864e5;
  if (minor && !d.guardian) return { error: "A guardian is required for a nominee under 18." };
  const current = member.nominees.filter((n) => n.active);
  if (d.target && !current.some((n) => n.id === d.target)) return { error: "Unknown nominee." };
  // Other nominees can be rebalanced in the same request so the total stays 100.
  const others = current.filter((n) => n.id !== d.target).map((n) => ({ id: n.id, share: Number(f.get(`share_${n.id}`) ?? n.share), active: f.get("replaceAll") !== "on" }));
  const err = validateNominationShares([...others, { share: d.share, active: true }], db().settings.maxNominees);
  if (err) return { error: err };
  const up = await files(f, member.id);
  if ("error" in up) return up;
  const photo = await saveUpload(f.get("photo"), "image", { ownerMemberId: member.id, uploadedBy: member.id });
  if (photo && "error" in photo) return photo;
  const ref = createRequest(member.id, "Nominee addition or correction", `${d.target ? "Update" : "Add"} nominee ${d.name} at ${d.share}%.`, [...up, ...(photo ? [photo.id] : [])], {
    kind: "nominee", data: { target: d.target, name: d.name, relation: d.relation, dob: d.dob, phone: d.phone, address: d.address, guardian: d.guardian, share: String(d.share), photoId: photo?.id ?? "",
      others: JSON.stringify(others) },
  });
  return { ok: `Submitted as ${ref}. Approved records are unchanged until verification and approval.` };
}

export async function submitLoan(_: FormState, f: FormData): Promise<FormState> {
  const { member } = await requireMember();
  const scheme = db().schemes.find((s) => s.slug === f.get("scheme"));
  if (!scheme) return { error: "Select a loan scheme." };
  const amount = parsePaise(String(f.get("amount") ?? "")), months = Number(f.get("months"));
  const purpose = String(f.get("purpose") ?? "").trim().slice(0, 300);
  if (!amount || amount <= 0 || amount > scheme.maxAmount) return { error: `Enter an amount up to Rs. ${(scheme.maxAmount / 100).toLocaleString("en-IN")}.` };
  if (!Number.isInteger(months) || months < 1 || months > scheme.maxMonths) return { error: `Tenure must be 1 to ${scheme.maxMonths} months.` };
  if (purpose.length < 3) return { error: "State the purpose of the loan." };
  const sureties = [f.get("surety1"), f.get("surety2")].map((x) => String(x ?? "").trim().toUpperCase()).filter(Boolean);
  if (new Set(sureties).size !== sureties.length || sureties.length < scheme.suretyCount) return { error: `Enter ${scheme.suretyCount} different surety society number(s).` };
  // One generic message: the form must not reveal whether a given society number exists.
  if (sureties.some((s) => s === member.societyNo || !db().members.some((m) => m.societyNo === s && m.status === "Active"))) return { error: "A surety could not be accepted. Check the society numbers." };
  if (f.get("confirm") !== "on") return { error: "Please confirm that the details are correct." };
  const up = await files(f, member.id);
  if ("error" in up) return up;
  if (!up.length) return { error: "Upload at least one supporting document." };
  const ref = nextRef("DEMO-APP", db().applications.length);
  db().applications.unshift({ id: uid("a"), ref, memberId: member.id, scheme: scheme.name, amount, months, purpose, sureties, files: up, stage: "Submitted", history: [{ stage: "Submitted", at: today(), by: "Member" }] });
  audit(member.id, "Submitted loan application", ref);
  redirect(`/member/loans/applications/${ref}`);
}

export async function markRead() {
  const { member } = await requireMember();
  db().notifications.forEach((n) => { if (n.memberId === member.id) n.read = true; });
  revalidatePath("/member", "layout");
}
