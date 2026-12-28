import { Header, Footer } from "@/components/Header";
import { AnnouncementBar } from "@/components/AnnouncementBar";
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <><Header /><AnnouncementBar /><main id="main">{children}</main><Footer /></>;
}
