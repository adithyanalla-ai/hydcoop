import type { Metadata } from "next";
import { LayoutDashboard, Users, UsersRound, Wallet, Landmark, CalendarMinus, MessagesSquare, Contact, FileEdit, Upload, FileBarChart, KeyRound, History, Settings, Mail, UserCheck, Lock, ShieldCheck, ClipboardCheck, ScanLine, Images, ArrowLeftRight, PieChart, PiggyBank, Coins, HeartHandshake, Megaphone, Info, Image as ImageIcon, UserPen } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { PortalShell, type NavItem } from "@/components/portal";

export const metadata: Metadata = { robots: { index: false, follow: false } };
/** One Admin Dashboard. Each section appears only for officers who hold its permission. */
import { getT } from "@/lib/i18n";
const ITEMS: [string, string, string, typeof Users, string[]][] = [
  ["Overview", "/admin/dashboard", "Management overview", LayoutDashboard, []],
  ["Overview", "/admin/posting", "Posting and approvals", ClipboardCheck, ["finance.prepare", "finance.approve"]],
  ["Overview", "/admin/approvals", "Additional approvals", ClipboardCheck, ["finance.endorse", "finance.approve"]],
  ["Membership", "/admin/members", "Members", Users, ["members.read"]],
  ["Membership", "/admin/applications", "Membership Applications", ClipboardCheck, ["members.read"]],
  ["Membership", "/admin/nominees", "Nominees", UsersRound, ["nominees.write", "nominees.approve"]],
  ["Membership", "/admin/sureties", "Sureties", ShieldCheck, ["loans.process", "loans.approve"]],
  ["Membership", "/admin/accounts", "Member Accounts", UserCheck, ["accounts.manage"]],
  ["Financial operations", "/admin/dashboard/bal_share", "Shares", PieChart, ["financial.read"]],
  ["Financial operations", "/admin/dashboard/bal_thrift", "Thrift", PiggyBank, ["financial.read"]],
  ["Financial operations", "/admin/dashboard/bal_voluntary", "Voluntary thrift", Coins, ["financial.read"]],
  ["Financial operations", "/admin/dashboard/bal_mbf", "MBF", HeartHandshake, ["financial.read"]],
  ["Financial operations", "/admin/loans", "Loans", Landmark, ["loans.process", "loans.approve"]],
  ["Financial operations", "/admin/recoveries", "Recoveries", CalendarMinus, ["financial.read"]],
  ["Financial operations", "/admin/dashboard/transactions", "Transactions", ArrowLeftRight, ["financial.read"]],
  ["Financial operations", "/admin/accounting", "Accounting", Wallet, ["finance.prepare", "finance.approve", "financial.read"]],
  ["Financial operations", "/admin/reconciliation", "Reconciliation", ArrowLeftRight, ["finance.prepare", "finance.approve", "financial.read"]],
  ["Financial operations", "/admin/imports", "Data Imports", Upload, ["imports.stage", "imports.approve"]],
  ["Financial operations", "/admin/financial-records", "Financial Records", Wallet, ["financial.read"]],
  ["Welfare and retirement", "/admin/claims", "Claims and settlements", HeartHandshake, ["claims.process", "claims.approve", "finance.prepare", "finance.approve"]],
  ["Document management", "/admin/documents", "Document Digitisation", ScanLine, ["documents.read", "documents.financial"]],
  ["Grievances", "/admin/corrections", "Member correction requests", UserPen, ["grievances.manage", "grievances.approve"]],
  ["Grievances", "/admin/grievances", "Grievances & Requests", MessagesSquare, ["grievances.manage"]],
  ["Grievances", "/admin/correspondence", "Inward & Outward", Mail, ["correspondence"]],
  ["Reports", "/admin/books", "Books and registers", FileBarChart, ["financial.read", "finance.prepare", "finance.approve"]],
  ["Reports", "/admin/reports", "Reports", FileBarChart, ["reports"]],
  ["Public website", "/admin/announcements", "Official announcements", Megaphone, ["content.edit", "content.publish"]],
  ["Public website", "/admin/about", "About the Society", Info, ["content.edit", "content.publish"]],
  ["Public website", "/admin/gallery", "Photo gallery and albums", ImageIcon, ["content.edit", "content.publish"]],
  ["Public website", "/admin/home-media", "Homepage Media", Images, ["content.edit", "content.publish"]],
  ["Public website", "/admin/board", "Board Management", Contact, ["content.edit", "content.publish"]],
  ["Public website", "/admin/committees", "Committee History", History, ["content.edit", "content.publish"]],
  ["Public website", "/admin/content", "Website Management", FileEdit, ["content.edit", "content.publish"]],
  ["Administration", "/admin/users", "User Management", KeyRound, ["users.manage"]],
  ["Administration", "/admin/audit-logs", "Audit Logs", History, ["audit.read"]],
  ["Administration", "/admin/rules", "Rules and limits", Settings, ["rules.propose", "rules.approve"]],
  ["Administration", "/admin/settings", "Settings", Settings, ["settings.manage"]],
  ["Administration", "/admin/password", "My password", Lock, []],
  ["Administration", "/admin/mfa", "Two-step sign-in", ShieldCheck, []],
];
export default async function Layout({ children }: { children: React.ReactNode }) {
  const { t } = await getT();
  const me = await requireAdmin();
  const items: NavItem[] = ITEMS.filter(([, , , , p]) => !p.length || p.some((x) => me.perms.includes(x))).map(([group, href, label, Icon]) => ({ group: group && t(group), href, label: t(label), icon: <Icon size={20} />, exact: href === "/admin/dashboard" }));
  return <PortalShell items={items} who={`${me.name} · ${me.roles.join(", ")}`} signOut="Sign out">{children}</PortalShell>;
}
