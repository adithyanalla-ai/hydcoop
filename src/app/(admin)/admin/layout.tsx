import type { Metadata } from "next";
import { LayoutDashboard, Users, UsersRound, Wallet, Landmark, CalendarMinus, MessagesSquare, Contact, FileEdit, Upload, FileBarChart, KeyRound, History, Settings, Mail, UserCheck, Lock, ShieldCheck, ClipboardCheck, ScanLine, Images, ArrowLeftRight, PieChart, PiggyBank, Coins, HeartHandshake } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { PortalShell, type NavItem } from "@/components/portal";

export const metadata: Metadata = { robots: { index: false, follow: false } };
/** One Admin Dashboard. Each section appears only for officers who hold its permission. */
import { getT } from "@/lib/i18n";
const ITEMS: [string, string, string, typeof Users, string[]][] = [
  ["", "/admin/dashboard", "Overview", LayoutDashboard, []],
  ["Member management", "/admin/members", "Members", Users, ["members.read"]],
  ["Member management", "/admin/accounts", "Member Accounts", UserCheck, ["accounts.manage"]],
  ["Member management", "/admin/nominees", "Nominees", UsersRound, ["nominees.write", "nominees.approve"]],
  ["Membership applications", "/admin/applications", "Membership Applications", ClipboardCheck, ["members.read"]],
  ["Financial operations", "/admin/posting", "Posting and approvals", ClipboardCheck, ["finance.prepare", "finance.approve"]],
  ["Financial operations", "/admin/dashboard/transactions", "Transactions", ArrowLeftRight, ["financial.read"]],
  ["Financial operations", "/admin/dashboard/bal_share", "Shares", PieChart, ["financial.read"]],
  ["Financial operations", "/admin/dashboard/bal_thrift", "Thrift", PiggyBank, ["financial.read"]],
  ["Financial operations", "/admin/dashboard/bal_voluntary", "Voluntary thrift", Coins, ["financial.read"]],
  ["Financial operations", "/admin/dashboard/bal_mbf", "MBF", HeartHandshake, ["financial.read"]],
  ["Financial operations", "/admin/financial-records", "Financial Records", Wallet, ["financial.read"]],
  ["Loan management", "/admin/loans", "Loans", Landmark, ["loans.process", "loans.approve"]],
  ["Recovery and reconciliation", "/admin/recoveries", "Recoveries", CalendarMinus, ["financial.read"]],
  ["Recovery and reconciliation", "/admin/imports", "Data Imports", Upload, ["imports.stage", "imports.approve"]],
  ["Document digitisation", "/admin/documents", "Document Digitisation", ScanLine, ["documents.read"]],
  ["Grievances", "/admin/grievances", "Grievances & Requests", MessagesSquare, ["grievances.manage"]],
  ["Grievances", "/admin/correspondence", "Inward & Outward", Mail, ["correspondence"]],
  ["Reports", "/admin/reports", "Reports", FileBarChart, ["reports"]],
  ["Public website", "/admin/board", "Board Management", Contact, ["content.edit", "content.publish"]],
  ["Public website", "/admin/committees", "Committee History", History, ["content.edit", "content.publish"]],
  ["Public website", "/admin/content", "Website Management", FileEdit, ["content.edit", "content.publish"]],
  ["Public website", "/admin/home-media", "Homepage Media", Images, ["content.edit", "content.publish"]],
  ["Users and permissions", "/admin/users", "User Management", KeyRound, ["users.manage"]],
  ["Audit and settings", "/admin/audit-logs", "Audit Logs", History, ["audit.read"]],
  ["Audit and settings", "/admin/settings", "Settings", Settings, ["settings.manage"]],
  ["Audit and settings", "/admin/password", "My password", Lock, []],
  ["Audit and settings", "/admin/mfa", "Two-step sign-in", ShieldCheck, []],
];
export default async function Layout({ children }: { children: React.ReactNode }) {
  const { t } = await getT();
  const me = await requireAdmin();
  const items: NavItem[] = ITEMS.filter(([, , , , p]) => !p.length || p.some((x) => me.perms.includes(x))).map(([group, href, label, Icon]) => ({ group: group && t(group), href, label: t(label), icon: <Icon size={20} />, exact: href === "/admin/dashboard" }));
  return <PortalShell items={items} who={`${me.name} · ${me.roles.join(", ")}`} signOut="Sign out">{children}</PortalShell>;
}
