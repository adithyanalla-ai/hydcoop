import Link from "next/link";
import { PRESETS, type Period } from "@/lib/period";
import { fmtDate } from "@/lib/rules";
import { getT } from "@/lib/i18n";

export async function PeriodFilter({ p, action, extra }: { p: Period; action: string; extra?: Record<string, string> }) {
  const { t } = await getT();
  return (
    <form method="get" action={action} className="filters card grid grid-cols-2 items-end gap-2 !p-3 sm:flex sm:flex-wrap" aria-label="Reporting period">
      {Object.entries(extra ?? {}).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
      <label className="col-span-2 block min-w-0"><span className="label">{t("Period")}</span><select name="range" className="input !w-full sm:!w-auto" defaultValue={p.range}>{PRESETS.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}</select></label>
      <label className="col-span-2 block min-w-0 min-[400px]:col-span-1"><span className="label">{t("From")}</span><input className="input !w-full sm:!w-40" type="date" name="from" defaultValue={p.from} /></label>
      <label className="col-span-2 block min-w-0 min-[400px]:col-span-1"><span className="label">{t("To")}</span><input className="input !w-full sm:!w-40" type="date" name="to" defaultValue={p.to} /></label>
      <button className="btn">{t("Apply")}</button><Link className="btn-2" href={`${action}?range=fy`}>{t("Reset")}</Link>
      <p className="col-span-2 basis-full text-sm text-muted">{t("Showing")}: {p.range === "all" ? t("All time") : fmtDate(p.from)} – {fmtDate(p.to)}. {t("Choose “Custom range” to use the From and To dates.")}</p>
    </form>
  );
}
