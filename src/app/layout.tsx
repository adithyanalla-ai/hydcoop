import type { Metadata, Viewport } from "next";
import "./globals.css";
import { getLang } from "@/lib/i18n";
import { siteUrl } from "@/lib/config";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "City Police Co-operative Credit Society Ltd., Hyderabad", template: "%s | City Police Co-op. Credit Society" },
  description: "Savings, loans, welfare and member services of the City Police Co-operative Credit Society Ltd., Hyderabad.",
  icons: { icon: "/brand/icon-64.png", apple: "/brand/icon-192.png" },
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = { themeColor: "#132B50", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function Root({ children }: { children: React.ReactNode }) {
  return <html lang={await getLang()}><body><a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">Skip to content</a>{children}</body></html>;
}
