import { T } from "@/components/T";
import { Area, Field, Select } from "./ui";
export function PersonalFields() {
  return <><Field label="Full name" name="name" required maxLength={80} /><Field label="Father's or spouse's name" name="relativeName" maxLength={80} />
    <Field label="Date of birth" name="dob" type="date" required /><Select label="Gender" name="gender" options={[["", "Prefer not to say"], "Female", "Male", "Other"]} /></>;
}
export function EmploymentFields() {
  return <><Field label="Employee Code" name="employeeId" required /><Field label="General number" name="generalNo" />
    <Field label="Rank" name="rank" /><Field label="Unit" name="unit" /><Field label="Police joining date" name="joined" type="date" /></>;
}
export function ContactFields() {
  return <><Field label="Mobile (10 digits)" name="mobile" inputMode="numeric" pattern="\d{10}" required /><Field label="E-mail (optional)" name="email" type="email" />
    <div className="md:col-span-2"><Area label="Residential address" name="address" required maxLength={300} /></div></>;
}
export function ApplicantFields() {
  return <div className="grid gap-4 md:grid-cols-2"><PersonalFields /><EmploymentFields /><ContactFields /></div>;
}
/** Up to four nominees. Recorded on the application only; nomination itself follows membership. */
export function NomineeFields() {
  const row = (i: number) => <fieldset key={i} className="grid gap-4 md:grid-cols-2"><legend className="mb-2 font-bold"><T s="Nominee" />{" "}{i}</legend>
    <Field label={`Nominee ${i} name`} name={`nominee${i}Name`} maxLength={80} /><Field label={`Nominee ${i} relationship`} name={`nominee${i}Relation`} maxLength={40} />
    <Field label={`Nominee ${i} date of birth`} name={`nominee${i}Dob`} type="date" /><Field label={`Nominee ${i} share (%)`} name={`nominee${i}Share`} type="number" min={1} max={100} /></fieldset>;
  return <div className="space-y-4"><p className="text-sm text-muted"><T s="Optional. If you give shares, they must add up to 100." /></p>{row(1)}
    <details><summary className="link cursor-pointer"><T s="Add more nominees" /></summary><div className="mt-3 space-y-4">{[2, 3, 4].map(row)}</div></details></div>;
}
