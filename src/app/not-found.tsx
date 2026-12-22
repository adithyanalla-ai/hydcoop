import Link from "next/link";
export default function NotFound() {
  return <main id="main" className="wrap grid min-h-[60vh] place-content-center gap-3 text-center"><h1 className="text-3xl font-bold">Page not found</h1><p className="text-muted">The page does not exist, or you do not have access to it.</p><Link className="btn" href="/">Go to home</Link></main>;
}
