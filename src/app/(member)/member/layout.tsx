import type { Metadata } from "next";
import { LayoutDashboard, UserRound, Users, Landmark, PiggyBank, CalendarMinus, ShieldCheck, ClipboardList, HeartHandshake, FileText, Megaphone, LifeBuoy, Settings, Wallet, Grid2x2, BadgeCheck, Hourglass, Contact } from "lucide-react";
import { requireMember } from "@/lib/session";
import { getT } from "@/lib/i18n";
import { db } from "@/data/store";
import { PortalShell, type NavItem } from "@/components/portal";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const { member } = await requireMember();
  const { t } = await getT();
  const n = (href: string, label: string, Icon: typeof Users, exact?: boolean): NavItem => ({ href, label: t(label), icon: <Icon size={20} />, exact });
  const items = [n("/member", "Dashboard", LayoutDashboard, true), n("/member/profile", "My Profile", UserRound), n("/member/nominees", "My Nominees", Users), n("/member/loans", "My Loans", Landmark), n("/member/savings", "My Savings", PiggyBank),
    n("/member/deductions", "Monthly Deductions", CalendarMinus), n("/member/surety", "Surety Details", ShieldCheck), n("/member/services", "Applications", ClipboardList), n("/member/welfare", "Welfare and Scholarships", HeartHandshake),
    n("/member/statements", "Statements", FileText), n("/member/id-card", "Digital Member ID", BadgeCheck), n("/member/retirement", "Retirement and settlement", Hourglass),
    ...(db().settings.directoryMembers ? [n("/member/directory", "Members Directory", Contact)] : []),
    n("/member/announcements", "Announcements", Megaphone), n("/member/help", "Help and Support", LifeBuoy), n("/member/settings", "Settings", Settings)];
  const bottom = [n("/member", "Home", LayoutDashboard, true), n("/member/savings", "Accounts", Wallet), n("/member/loans", "Loans", Landmark), n("/member/services", "Services", Grid2x2), n("/member/profile", "Profile", UserRound)];
  return <PortalShell items={items} bottom={bottom} who={member.name} signOut={t("Sign out")} unread={db().notifications.filter((x) => x.memberId === member.id && !x.read).length}>{children}</PortalShell>;
}
