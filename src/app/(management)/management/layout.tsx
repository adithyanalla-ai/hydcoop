import type { Metadata } from "next";
import { OpsShell } from "@/components/ops";
export const metadata: Metadata = { robots: { index: false, follow: false } };
export default function Layout({ children }: { children: React.ReactNode }) { return <OpsShell>{children}</OpsShell>; }
