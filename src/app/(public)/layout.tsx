import { Header, Footer } from "@/components/Header";
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <><Header /><main id="main">{children}</main><Footer /></>;
}
