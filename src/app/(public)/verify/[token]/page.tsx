import { T } from "@/components/T";
import type { Metadata } from "next";
import { ShieldCheck, ShieldAlert } from "lucide-react";
import { readVerifyToken } from "@/lib/idcard";
import { rpc } from "@/data/rpc";
import { isDemo, hasBackend } from "@/lib/config";
import { Facts } from "@/components/ui";
export const metadata: Metadata = { title: "Card verification", robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const id = hasBackend ? readVerifyToken((await params).token) : null;
  const m = id ? await rpc<{ name: string; societyNo: string; status: string } | null>("verify_card", { p_member: id }) : null;
  return <div className="wrap grid justify-center py-10"><div className="card max-w-md">
    {m ? <><h1 className="mb-4 flex items-center gap-2 text-xl font-bold text-blue"><ShieldCheck aria-hidden /><T s="Membership record found" /></h1><Facts cols="" items={[["Name", m.name], ["Society number", m.societyNo], ["Membership status", m.status]]} /><p className="mt-4 text-sm text-muted">{isDemo ? "Demonstration record. " : ""}<T s="No other information is disclosed." /></p></>
      : <><h1 className="flex items-center gap-2 text-xl font-bold text-[#9b1c14]"><ShieldAlert aria-hidden /><T s="Could not verify" /></h1><p className="mt-2"><T s="This link is invalid or has expired." /></p></>}
  </div></div>;
}
