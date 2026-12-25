import type { Metadata } from "next";
import { LayoutDashboard, Users, UsersRound, Wallet, Landmark, CalendarMinus, MessagesSquare, Contact, FileEdit, Upload, FileBarChart, KeyRound, History, Settings, Mail, UserCheck, Lock, ShieldCheck, ClipboardCheck, ScanLine, Images } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { PortalShell, type NavItem } from "@/components/portal";

export const metadata: Metadata = { robots: { index: false, follow: false } };
/** One Admin Dashboard. Each section appears only for officers who hold its permission. */
const ITEMS: [string, string, typeof Users, string[]][] = [
  ["/admin/dashboard", "Overview", LayoutDashboard, []], ["/admin/members", "Members", Users, ["members.read"]], ["/admin/applications", "Membership Applications", ClipboardCheck, ["members.read"]], ["/admin/documents", "Document Digitisation", ScanLine, ["documents.read"]], ["/admin/accounts", "Member Accounts", UserCheck, ["accounts.manage"]], ["/admin/nominees", "Nominees", UsersRound, ["nominees.write", "nominees.approve"]],
  ["/admin/financial-records", "Financial Records", Wallet, ["financial.read"]], ["/admin/loans", "Loans", Landmark, ["loans.process", "loans.approve"]], ["/admin/recoveries", "Recoveries", CalendarMinus, ["financial.read"]],
  ["/admin/grievances", "Grievances & Requests", MessagesSquare, ["grievances.manage"]], ["/admin/board", "Board Management", Contact, ["content.edit", "content.publish"]], ["/admin/committees", "Committee History", History, ["content.edit", "content.publish"]], ["/admin/content", "Website Management", FileEdit, ["content.edit", "content.publish"]],
  ["/admin/home-media", "Homepage Media", Images, ["content.edit", "content.publish"]],
  ["/admin/imports", "Data Imports", Upload, ["imports.stage", "imports.approve"]], ["/admin/reports", "Reports", FileBarChart, ["reports"]], ["/admin/correspondence", "Inward & Outward", Mail, ["correspondence"]],
  ["/admin/users", "User Management", KeyRound, ["users.manage"]], ["/admin/audit-logs", "Audit Logs", History, ["audit.read"]], ["/admin/settings", "Settings", Settings, ["settings.manage"]],
  ["/admin/password", "My password", Lock, []], ["/admin/mfa", "Two-step sign-in", ShieldCheck, []],
];
export default async function Layout({ children }: { children: React.ReactNode }) {
  const me = await requireAdmin();
  const items: NavItem[] = ITEMS.filter(([, , , p]) => !p.length || p.some((x) => me.perms.includes(x))).map(([href, label, Icon]) => ({ href, label, icon: <Icon size={20} /> }));
  return <PortalShell items={items} who={`${me.name} · ${me.roles.join(", ")}`} signOut="Sign out">{children}</PortalShell>;
}
