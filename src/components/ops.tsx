import { LayoutDashboard, Users, CheckSquare, Landmark, ClipboardList, CalendarMinus, Upload, Mail, ListTodo, FileBarChart, PieChart, History, KeyRound, FileEdit, Contact } from "lucide-react";
import { requireStaff } from "@/lib/session";
import { can, type Permission } from "@/lib/permissions";
import { db } from "@/data/store";
import { PortalShell } from "./portal";

const ITEMS: [string, string, typeof Users, Permission | "directory", boolean?][] = [
  ["/staff", "Operations", LayoutDashboard, "members.read", true], ["/management", "Management", PieChart, "management.view", true], ["/staff/members", "Members", Users, "members.read"],
  ["/staff/requests", "Verification and approvals", CheckSquare, "members.financial"], ["/staff/loans", "Loan processing", Landmark, "members.financial"], ["/staff/demand", "Demand and recovery", CalendarMinus, "demand.read"],
  ["/staff/imports", "Smart CBS imports", Upload, "members.financial"], ["/staff/correspondence", "Correspondence", Mail, "correspondence"], ["/staff/tasks", "Tasks", ListTodo, "tasks"], ["/staff/reports", "Reports", FileBarChart, "reports"],
  ["/staff/directory", "Directory", Contact, "directory"], ["/cms", "Website content", FileEdit, "content.edit", true], ["/cms", "Publication approvals", ClipboardList, "content.publish", true],
  ["/management/audit", "Audit history", History, "audit.read"], ["/management/access", "Access control", KeyRound, "access.manage"],
];
export async function OpsShell({ children }: { children: React.ReactNode }) {
  const { user } = await requireStaff();
  const items = ITEMS.filter(([href, , , p]) => (p === "directory" ? db().settings.directoryRoles.includes(user.role) : can(user.role, p)) && !(href === "/cms" && p === "content.publish" && can(user.role, "content.edit")))
    .map(([href, label, Icon, , exact]) => ({ href, label, icon: <Icon size={20} />, exact }));
  return <PortalShell items={items} who={`${user.name} · ${user.role}`} signOut="Sign out">{children}</PortalShell>;
}
