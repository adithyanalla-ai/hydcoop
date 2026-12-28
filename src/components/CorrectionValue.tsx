import { fmtDate } from "@/lib/rules";
import { fileUrl } from "./records";
import { Avatar } from "./ui";

/** One current or proposed value: a date is written out, a photograph is shown. */
export function CorrectionValue({ field, value, name }: { field: string; value: string | null; name: string }) {
  if (!value) return <>—</>;
  if (field === "photo") return <Avatar name={name} src={fileUrl(value)} className="h-24 w-20 text-xl" />;
  return <span className="break-words">{/^\d{4}-\d{2}-\d{2}$/.test(value) ? fmtDate(value) : value}</span>;
}
