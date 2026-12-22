import { requireStaff } from "@/lib/session";
import { db } from "@/data/store";
import { PageHead, Table } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { changeRole, saveAccess } from "@/app/actions/staff";
import { ROLES, ROLE_PERMISSIONS } from "@/lib/permissions";
export default async function Page() {
  await requireStaff("access.manage");
  const s = db().settings;
  const box = (name: string, label: string, on: boolean) => <label key={name} className="flex min-h-11 items-center gap-2"><input type="checkbox" name={name} defaultChecked={on} className="size-5 accent-society" />{label}</label>;
  return <div className="space-y-5"><PageHead title="Access control" />
    <ActionForm action={saveAccess} className="card space-y-3"><h2 className="font-bold">Members directory (restricted by default)</h2>
      {box("directoryMembers", "Allow signed-in members to use the directory", s.directoryMembers)}
      <fieldset><legend className="font-semibold">Personnel roles with access</legend><div className="flex flex-wrap gap-x-5">{ROLES.filter((r) => r !== "member").map((r) => box(`role.${r}`, r, s.directoryRoles.includes(r)))}</div></fieldset>
      <fieldset><legend className="font-semibold">Visible attributes (name is always shown)</legend><div className="flex flex-wrap gap-x-5">{(["photo", "rank", "societyNo", "unit", "status"] as const).map((k) => box(`field.${k}`, k, s.directoryFields.includes(k)))}</div></fieldset><Submit>Save</Submit></ActionForm>
    <h2 className="text-lg font-bold">Personnel</h2>
    {db().staff.map((u) => <ActionForm key={u.id} action={changeRole} className="card flex flex-wrap items-center gap-3 !py-3"><input type="hidden" name="id" value={u.id} /><span className="min-w-40 flex-1 font-semibold">{u.name}</span><select name="role" defaultValue={u.role} className="input max-w-44" aria-label={`Role for ${u.name}`}>{ROLES.filter((r) => r !== "member").map((r) => <option key={r}>{r}</option>)}</select><Submit className="btn-2">Update</Submit></ActionForm>)}
    <h2 className="text-lg font-bold">Role permissions</h2><Table head={["Role", "Permissions"]} rows={ROLES.map((r) => [r, ROLE_PERMISSIONS[r].join(", ") || "Own records only"])} /></div>;
}
