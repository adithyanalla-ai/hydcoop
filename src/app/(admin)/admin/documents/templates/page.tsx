import { T } from "@/components/T";
import { requireAdmin } from "@/lib/session";
import { rpc } from "@/data/rpc";
import { PageHead } from "@/components/ui";
import { ActionForm, Submit } from "@/components/client";
import { saveTemplate } from "@/app/actions/documents";
import type { TemplateField } from "@/lib/ocr/fields";

export default async function Page() {
  const me = await requireAdmin("documents.read", "settings.manage");
  const rows = await rpc<{ category: string; title: string; fields: TemplateField[] }[]>("digi_templates");
  const can = me.perms.includes("settings.manage");
  return <div className="space-y-4"><PageHead title="Form templates" intro="One line per field: key | label on screen | labels printed on the form (comma separated) | date, mobile, percent or code | required. Match these to the Society's actual forms." />
    {rows.map((t) => <details key={t.category} className="card"><summary className="min-h-11 cursor-pointer font-bold">{t.title}</summary>
      <ActionForm action={saveTemplate}><input type="hidden" name="category" value={t.category} />
        <textarea name="fields" aria-label={`Fields of ${t.title}`} className="input min-h-64 font-mono text-sm" readOnly={!can}
          defaultValue={t.fields.map((f) => [f.key, f.label, (f.aliases ?? []).join(", "), f.type ?? "", f.required ? "required" : ""].join(" | ")).join("\n")} />
        {can ? <Submit className="btn-2"><T s="Save template" /></Submit> : <p className="text-sm text-muted"><T s="The system administrator changes templates." /></p>}</ActionForm></details>)}
  </div>;
}
