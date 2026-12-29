import type { Metadata } from "next";
import { LayoutDashboard, UserRound, Users, Landmark, PiggyBank, CalendarMinus, ShieldCheck, FileText, MessagesSquare, Bell, Settings, Wallet, History, IdCard, PieChart, HeartHandshake, Sunset, ClipboardList, LifeBuoy } from "lucide-react";
import { requireMember } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { bundle } from "@/data/member";
import { PortalShell, type NavItem } from "@/components/portal";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const me = await requireMember();
  const { t } = await getT();
  const data = await bundle();
  const n = (href: string, label: string, Icon: typeof Users, group = "", exact = false): NavItem => ({ href, label: t(label), icon: <Icon size={20} />, group: group && t(group), exact });
  const items = [n("/member/dashboard", "Dashboard", LayoutDashboard, "Overview"), n("/member/profile", "My Profile", UserRound, "Overview"), n("/member/id-card", "Digital Member ID", IdCard, "Overview"),
    n("/member/accounts", "Savings & Shares", PiggyBank, "My finances", true), n("/member/accounts/share", "Share Capital", PieChart, "My finances"), n("/member/loans", "Loans", Landmark, "My finances"),
    n("/member/deductions", "Monthly Deductions", CalendarMinus, "My finances"), n("/member/transactions", "Transaction History", History, "My finances"), n("/member/statements", "Statements", FileText, "My finances"), n("/member/sureties", "Surety Details", ShieldCheck, "My finances"),
    n("/member/nominees", "My Nominees", Users, "Member services"), n("/member/welfare", "Welfare and Scholarships", HeartHandshake, "Member services"), n("/member/retirement", "Retirement and settlement", Sunset, "Member services"), n("/member/claims", "Benefit claims", Wallet, "Member services"),
    n("/member/loans/apply", "Apply for Loan", ClipboardList, "Support"), n("/member/grievances", "Grievances & Requests", MessagesSquare, "Support"), n("/member/notifications", "Notifications", Bell, "Support"), n("/contact", "Member Helpdesk", LifeBuoy, "Support"),
    n("/member/settings", "Settings", Settings, "Settings")];
  // Phones: four tabs and "More", which holds every other service.
  const bottom = [n("/member/dashboard", "Home", LayoutDashboard), n("/member/loans", "Loans", Landmark), n("/member/accounts", "Finances", Wallet), n("/member/profile", "Profile", UserRound)];
  return <PortalShell items={items} bottom={bottom} who={me.name} signOut={t("Sign out")} unread={data.notifications.filter((x) => !x.read).length}>{children}</PortalShell>;
}
