import type { Metadata } from "next";
import { LayoutDashboard, Users, UsersRound, Wallet, Landmark, CalendarMinus, MessagesSquare, Contact, FileEdit, Upload, FileBarChart, KeyRound, History, Settings, Mail, UserCheck, Lock, ShieldCheck, ClipboardCheck, ScanLine, Images, ArrowLeftRight, PieChart, PiggyBank, Coins, HeartHandshake } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { PortalShell, type NavItem } from "@/components/portal";

export const metadata: Metadata = { robots: { index: false, follow: false } };
/** One Admin Dashboard. Each section appears only for officers who hold its permission. */
import { getT } from "@/lib/i18n";
const ITEMS: [string, string, string, typeof Users, string[]][] = [
  ["", "/admin/dashboard", "Overview", LayoutDashboard, []],
  ["Membership", "/admin/members", "Members", Users, ["members.read"]], ["Membership", "/admin/applications", "Membership Applications", ClipboardCheck, ["members.read"]], ["Membership", "/admin/documents", "Document Digitisation", ScanLine, ["documents.read"]],
  ["Membership", "/admin/accounts", "Member Accounts", UserCheck, ["accounts.manage"]], ["Membership", "/admin/nominees", "Nominees", UsersRound, ["nominees.write", "nominees.approve"]],
  ["Financial", "/admin/loans", "Loans", Landmark, ["loans.process", "loans.approve"]], ["Financial", "/admin/recoveries", "Recoveries", CalendarMinus, ["financial.read"]], ["Financial", "/admin/dashboard/transactions", "Transactions", ArrowLeftRight, ["financial.read"]],
  ["Financial", "/admin/dashboard/bal_share", "Shares", PieChart, ["financial.read"]], ["Financial", "/admin/dashboard/bal_thrift", "Thrift", PiggyBank, ["financial.read"]], ["Financial", "/admin/dashboard/bal_voluntary", "Voluntary thrift", Coins, ["financial.read"]], ["Financial", "/admin/dashboard/bal_mbf", "MBF", HeartHandshake, ["financial.read"]],
  ["Financial", "/admin/financial-records", "Financial Records", Wallet, ["financial.read"]],
  ["Operations", "/admin/grievances", "Grievances & Requests", MessagesSquare, ["grievances.manage"]], ["Operations", "/admin/correspondence", "Inward & Outward", Mail, ["correspondence"]], ["Operations", "/admin/imports", "Data Imports", Upload, ["imports.stage", "imports.approve"]],
  ["Reports", "/admin/reports", "Reports", FileBarChart, ["reports"]],
  ["Website", "/admin/board", "Board Management", Contact, ["content.edit", "content.publish"]], ["Website", "/admin/committees", "Committee History", History, ["content.edit", "content.publish"]], ["Website", "/admin/content", "Website Management", FileEdit, ["content.edit", "content.publish"]], ["Website", "/admin/home-media", "Homepage Media", Images, ["content.edit", "content.publish"]],
  ["System", "/admin/users", "User Management", KeyRound, ["users.manage"]], ["System", "/admin/audit-logs", "Audit Logs", History, ["audit.read"]], ["System", "/admin/settings", "Settings", Settings, ["settings.manage"]],
  ["System", "/admin/password", "My password", Lock, []], ["System", "/admin/mfa", "Two-step sign-in", ShieldCheck, []],
];
export default async function Layout({ children }: { children: React.ReactNode }) {
  const { t } = await getT();
  const me = await requireAdmin();
  const items: NavItem[] = ITEMS.filter(([, , , , p]) => !p.length || p.some((x) => me.perms.includes(x))).map(([group, href, label, Icon]) => ({ group: group && t(group), href, label: t(label), icon: <Icon size={20} />, exact: href === "/admin/dashboard" }));
  return <PortalShell items={items} who={`${me.name} · ${me.roles.join(", ")}`} signOut="Sign out">{children}</PortalShell>;
}
