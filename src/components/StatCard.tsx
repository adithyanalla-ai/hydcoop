import Link from "next/link";
export function Stat({ label, value, href }: { label: string; value: React.ReactNode; href?: string }) {
  const body = <><p className="text-muted">{label}</p><p className="money text-2xl font-extrabold">{value}</p></>;
  return href ? <Link href={href} className="card block hover:border-society">{body}</Link> : <div className="card">{body}</div>;
}
