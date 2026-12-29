import { getT } from "@/lib/i18n";
import { fmtDate } from "@/lib/rules";
import type { BoardMember } from "@/data/types";
import { PhotoSlot } from "./public";
import { Empty } from "./ui";

export const TIERS: [number, string][] = [[1, "Director and Secretary"], [2, "Office bearers"], [3, "Directors"], [4, "Committee Members"], [5, "Other office bearers"]];

/** The first row is the top leadership, the second the other office bearers; everyone else is grouped below in equal
    portrait cards. Which positions exist, and their order, is entirely the administrators' choice. */
export async function BoardGrid({ members, detail }: { members: BoardMember[]; detail?: boolean }) {
  const { t, lang } = await getT();
  if (!members.length) return <Empty text="Approved profiles will appear here." />;
  const sorted = [...members].sort((a, b) => a.order - b.order);
  const tier = (m: BoardMember) => m.tier ?? (m.featured ? 1 : 3);
  const card = (m: BoardMember, big: boolean) => {
    const name = (lang === "te" && m.nameTe) || m.name;
    return (
      <li key={m.id} data-testid={big ? "board-lead" : "board-member"} className={`flex overflow-hidden rounded-2xl border border-line bg-white transition hover:border-blue hover:shadow-raised ${big ? "flex-row" : "flex-col"}`}>
        <div className={big ? "w-24 shrink-0 self-stretch min-[400px]:w-28 sm:w-36 [&>*]:h-full" : ""}><PhotoSlot id={m.photoId ?? undefined} alt={name} /></div>
        <div className={`min-w-0 flex-1 border-navy ${big ? "border-l-4 p-4 sm:p-5" : "border-t-4 p-3 sm:p-4"}`}>
          <p className="eyebrow">{t(m.designation)}</p>
          <h3 className={`mt-1 font-bold ${big ? "text-lg sm:text-xl" : "text-base sm:text-lg"}`}>{name}</h3>
          {(m.policeDesignation || m.unit) && <p className="text-sm text-muted">{[m.policeDesignation, m.unit].filter(Boolean).join(" · ")}</p>}
          {(m.tenureStart || m.tenureEnd) && <p className="text-sm text-muted">{m.tenureStart ? fmtDate(m.tenureStart) : "—"} – {m.tenureEnd ? fmtDate(m.tenureEnd) : t("present")}</p>}
          {detail && (m.biography || m.responsibilities) && <details className="mt-2"><summary className="min-h-11 cursor-pointer py-2 font-semibold text-blue">{t("View profile")}</summary>
            {m.biography && <p className="whitespace-pre-line">{m.biography}</p>}
            {m.responsibilities && <><h4 className="mt-2 font-bold">{t("Responsibilities")}</h4><p className="whitespace-pre-line">{m.responsibilities}</p></>}</details>}
        </div>
      </li>
    );
  };
  const lead = sorted.filter((m) => tier(m) === 1), second = sorted.filter((m) => tier(m) === 2);
  const grid = "grid grid-cols-1 min-[340px]:grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(9.5rem,14rem))] sm:justify-center sm:gap-4";
  return (
    <div className="space-y-5">
      {lead.length > 0 && <ul className="auto-grid mx-auto max-w-4xl items-stretch [--col:19rem]">{lead.map((m) => card(m, true))}</ul>}
      {second.length > 0 && <ul className={grid}>{second.map((m) => card(m, false))}</ul>}
      {TIERS.slice(2).map(([n, heading]) => {
        const group = sorted.filter((m) => tier(m) === n);
        return group.length > 0 && <section key={n} className="space-y-3"><h2 className="title-section text-center font-bold">{t(heading)}</h2><ul className={grid}>{group.map((m) => card(m, false))}</ul></section>;
      })}
    </div>
  );
}
