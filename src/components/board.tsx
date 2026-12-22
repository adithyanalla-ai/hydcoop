import { getT } from "@/lib/i18n";
import { fmtDate } from "@/lib/rules";
import type { BoardMember } from "@/data/types";
import { PhotoSlot } from "./public";
import { Empty } from "./ui";

/** Featured profiles (Director and Secretary) form the first row as equal, larger portraits; order is set by administrators. */
export async function BoardGrid({ members, detail }: { members: BoardMember[]; detail?: boolean }) {
  const { t, lang } = await getT();
  if (!members.length) return <Empty text="Approved profiles will appear here." />;
  const sorted = [...members].sort((a, b) => a.order - b.order);
  const lead = sorted.filter((m) => m.featured), rest = sorted.filter((m) => !m.featured);
  const card = (m: BoardMember, big: boolean) => {
    const name = (lang === "te" && m.nameTe) || m.name;
    return (
      <li key={m.id} data-testid={big ? "board-lead" : "board-member"} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white transition hover:border-gold hover:shadow-md">
        <PhotoSlot id={m.photoId ?? undefined} alt={name} />
        <div className={`flex-1 border-t-4 border-gold ${big ? "p-5" : "p-3 sm:p-4"}`}>
          <p className="eyebrow">{t(m.designation)}</p>
          <h3 className={`mt-1 font-bold ${big ? "text-2xl" : "text-base sm:text-lg"}`}>{name}</h3>
          {m.policeDesignation && <p className="text-sm text-muted">{m.policeDesignation}</p>}
          {(m.tenureStart || m.tenureEnd) && <p className="text-sm text-muted">{m.tenureStart ? fmtDate(m.tenureStart) : "—"} – {m.tenureEnd ? fmtDate(m.tenureEnd) : t("present")}</p>}
          {detail && (m.biography || m.responsibilities) && <details className="mt-2"><summary className="min-h-11 cursor-pointer py-2 font-semibold text-society">{t("View profile")}</summary>
            {m.biography && <p className="whitespace-pre-line">{m.biography}</p>}
            {m.responsibilities && <><h4 className="mt-2 font-bold">{t("Responsibilities")}</h4><p className="whitespace-pre-line">{m.responsibilities}</p></>}</details>}
        </div>
      </li>
    );
  };
  return (
    <div className="space-y-5">
      {lead.length > 0 && <ul className="mx-auto grid max-w-3xl items-stretch gap-5 sm:grid-cols-2">{lead.map((m) => card(m, true))}</ul>}
      {rest.length > 0 && <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">{rest.map((m) => card(m, false))}</ul>}
    </div>
  );
}
