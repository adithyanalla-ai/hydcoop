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
