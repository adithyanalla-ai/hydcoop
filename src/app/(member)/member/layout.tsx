import type { Metadata } from "next";
import { LayoutDashboard, UserRound, Users, Landmark, PiggyBank, CalendarMinus, ShieldCheck, FileText, MessagesSquare, Bell, Settings, Wallet, History } from "lucide-react";
import { requireMember } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { bundle } from "@/data/member";
import { PortalShell, type NavItem } from "@/components/portal";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const me = await requireMember();
  const { t } = await getT();
  const data = await bundle();
  const n = (href: string, label: string, Icon: typeof Users): NavItem => ({ href, label: t(label), icon: <Icon size={20} /> });
  const items = [n("/member/dashboard", "Dashboard", LayoutDashboard), n("/member/profile", "My Profile", UserRound), n("/member/nominees", "My Nominees", Users), n("/member/loans", "Loans", Landmark), n("/member/accounts", "Savings & Shares", PiggyBank),
    n("/member/deductions", "Monthly Deductions", CalendarMinus), n("/member/sureties", "Surety Details", ShieldCheck), n("/member/transactions", "Transaction History", History), n("/member/statements", "Statements", FileText), n("/member/grievances", "Grievances & Requests", MessagesSquare),
    n("/member/notifications", "Notifications", Bell), n("/member/settings", "Settings", Settings)];
  const bottom = [n("/member/dashboard", "Home", LayoutDashboard), n("/member/accounts", "Accounts", Wallet), n("/member/loans", "Loans", Landmark), n("/member/grievances", "Requests", MessagesSquare), n("/member/profile", "Profile", UserRound)];
  return <PortalShell items={items} bottom={bottom} who={me.name} signOut={t("Sign out")} unread={data.notifications.filter((x) => !x.read).length}>{children}</PortalShell>;
}
