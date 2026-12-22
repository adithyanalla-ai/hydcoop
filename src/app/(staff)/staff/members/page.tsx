import { requireStaff } from "@/lib/session";
import { PageHead, Field, Select } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { Directory } from "@/components/Directory";
import { addMember } from "@/app/actions/staff";
import { can } from "@/lib/permissions";
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { user } = await requireStaff("members.read");
  return <div className="space-y-6"><PageHead title="Members" /><Directory params={await searchParams} linkBase="/staff/members" />
    {can(user.role, "requests.verify") && <details className="card"><summary className="min-h-8 cursor-pointer text-lg font-bold">New member record</summary>
      <ActionForm action={addMember} className="mt-4 space-y-4"><div className="grid gap-4 md:grid-cols-3">
        <Field label="Society number" name="societyNo" required /><Field label="Full name" name="name" required /><Select label="Gender" name="gender" options={["Male", "Female", "Other"]} />
        <Field label="Date of birth" name="dob" type="date" required /><Field label="Service joining date" name="joined" type="date" required /><Field label="Mobile" name="mobile" inputMode="numeric" required />
        <Field label="Employee ID" name="employeeId" /><Field label="General number" name="generalNo" /><Field label="Rank" name="rank" /><Field label="Unit" name="unit" />
      </div><Submit>Create record</Submit></ActionForm></details>}</div>;
}
