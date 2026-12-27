import { Users, Landmark, PiggyBank, FileText, CalendarMinus, UsersRound, HeartHandshake, Sunset, MessagesSquare, PieChart, GraduationCap, ShieldCheck, Scale, Megaphone, LifeBuoy, LogIn, IdCard, Download, type LucideIcon } from "lucide-react";

export interface Service { label: string; href: string; icon: LucideIcon }
const s = (label: string, href: string, icon: LucideIcon): Service => ({ label, href, icon });

/** The nine services shown on the homepage. */
export const QUICK: Service[] = [
  s("Membership", "/membership", Users), s("Loans", "/loan-schemes", Landmark), s("Savings and Thrift", "/savings", PiggyBank),
  s("Financial Statements", "/member/statements", FileText), s("Monthly Deductions", "/member/deductions", CalendarMinus), s("Nominee Services", "/member/nominees", UsersRound),
  s("Member Welfare", "/welfare", HeartHandshake), s("Retirement Services", "/member/retirement", Sunset), s("Grievances and Requests", "/member/grievances", MessagesSquare),
];
/** Every service, grouped. No route is dropped from the directory. */
export const DIRECTORY: [string, Service[]][] = [
  ["Membership", [QUICK[0], s("Apply for Membership", "/membership/apply", Users), QUICK[5], QUICK[7]]],
  ["Loans and Savings", [QUICK[1], s("Surety Details", "/member/sureties", ShieldCheck), QUICK[2], s("Share Capital", "/member/accounts/share", PieChart), QUICK[4], QUICK[3]]],
  ["Welfare", [QUICK[6], s("Scholarships", "/welfare#scholarships", GraduationCap)]],
  ["Governance and information", [s("Transparency and Governance", "/transparency", Scale), s("Notices and Circulars", "/notices", Megaphone), s("Forms and Downloads", "/downloads", Download)]],
  ["Member assistance", [QUICK[8], s("Member Helpdesk", "/contact", LifeBuoy), s("Member Login", "/member/login", LogIn), s("Digital Society Services", "/member/id-card", IdCard)]],
];
