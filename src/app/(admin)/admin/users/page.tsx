import { T } from "@/components/T";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { PageHead } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { saveRoles } from "@/app/actions/admin";

const ROLES: [string, string][] = [["staff", "Operations: members, nominees, requests"], ["accounts", "Accounts: financial records, imports, reports"], ["manager", "Approving authority"], ["content", "Website content editor"], ["committee", "Reports only"], ["sysadmin", "Users, settings and audit"]];
export default async function Page() {
  await requireAdmin("users.manage");
  const users = await rpc<{ id: string; name: string; login: string | null; self: boolean; roles: string[] }[]>("admin_users");
  return <div className="space-y-4"><PageHead title="User Management" intro="Administrator permissions come from these roles. New administrator accounts are created with the server-side script described in the documentation." />
    {users.map((u) => <ActionForm key={u.id} action={saveRoles} className="card space-y-2"><input type="hidden" name="user" value={u.id} /><h2 className="font-bold">{u.name}{u.login ? <span className="text-muted"> · {u.login}</span> : null}</h2>
      <fieldset disabled={u.self} className="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-3"><legend className="sr-only"><T s="Roles for" />{" "}{u.name}</legend>{ROLES.map(([r, l]) => <label key={r} className="flex min-h-11 items-center gap-2"><input type="checkbox" name="role" value={r} defaultChecked={u.roles.includes(r)} className="size-5 accent-blue" />{l}</label>)}</fieldset>
      {u.self ? <p className="text-sm text-muted"><T s="You cannot change your own roles." /></p> : <Submit className="btn-2"><T s="Save roles" /></Submit>}</ActionForm>)}</div>;
}
