import { T } from "@/components/T";
import Image from "next/image";
import QRCode from "qrcode";
import Link from "next/link";
import { myRecords } from "@/data/member";
import { showsFictional } from "@/data/public";
import { fileUrl } from "@/components/records";
import { getT } from "@/lib/i18n";
import { verifyUrl } from "@/lib/idcard";
import { Avatar, PageHead } from "@/components/ui";
import { fmtDate } from "@/lib/rules";
export default async function Page() {
  const m = (await myRecords()).member!;
  const { t } = await getT();
  const url = verifyUrl(m.id);
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 320 });
  return <><PageHead title={t("Digital Member ID")} intro="Scanning the code shows only name, society number and membership status." />
    <div className="max-w-xl overflow-hidden rounded-3xl border border-gold bg-cloud shadow-lg">
      <div className="border-b border-gold/40 bg-white p-4"><Image src="/brand/logo-full.png" alt="City Police Co-op. Credit Society Ltd, Hyderabad" width={280} height={60} className="h-auto w-full max-w-[280px]" /></div>
      <div className="flex flex-col gap-4 p-5 min-[480px]:flex-row"><Avatar name={m.name} src={fileUrl(m.photoId)} className="h-32 w-28 text-3xl" />
        <dl className="min-w-0 flex-1"><dt className="sr-only"><T s="Name" /></dt><dd className="text-xl font-bold">{m.name}</dd>{[["Society number", m.societyNo], ["Police rank", m.rank], ["General number", m.generalNo], ["Membership status", m.status], ["Issued", fmtDate(new Date().toISOString())]].map(([k, v]) => <div key={k} className="flex flex-wrap gap-x-2"><dt className="text-muted">{t(k)}:</dt><dd className="money font-semibold">{v}</dd></div>)}</dl>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt="Verification QR code" className="size-28 rounded-lg" /></div>
      {(await showsFictional()) && <p className="bg-navy px-4 py-2 text-center text-sm text-white"><T s="Demonstration card. Not a valid identity document." /></p>}
    </div>
    <div className="mt-4 flex flex-wrap gap-2"><a className="btn" href="/api/id-card"><T s="Download PDF" /></a><Link className="btn-2" href={new URL(url).pathname}><T s="Preview verification page" /></Link></div></>;
}
