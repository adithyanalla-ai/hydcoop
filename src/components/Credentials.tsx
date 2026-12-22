"use client";
import { useActionState } from "react";
import { Download } from "lucide-react";
import type { Issued } from "@/app/actions/accounts";

/** Shows newly issued temporary passwords once, with a CSV copy made in the browser. */
export function IssueForm({ id, action, children }: { id?: string; action: (s: Issued, f: FormData) => Promise<Issued>; children: React.ReactNode }) {
  const [state, run] = useActionState(action, {});
  function download() {
    const csv = ["Name,Employee code,Temporary password", ...state.issued!.map((i) => [i.name, i.code, i.password].map((v) => `"${v.replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`).join(","))].join("\r\n");
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })), download: "temporary-passwords.csv" });
    a.click(); URL.revokeObjectURL(a.href);
  }
  return (
    <div className="space-y-3">
      {state.error && <p role="alert" className="rounded-xl bg-[#fdeceb] p-3 font-semibold text-[#9b1c14]">{state.error}</p>}
      {!!state.failed?.length && <ul role="alert" className="rounded-xl bg-[#fdeceb] p-3 text-[#9b1c14]">{state.failed.map((x) => <li key={x}>{x}</li>)}</ul>}
      {!!state.issued?.length && (
        <div role="status" className="rounded-2xl border border-bronze bg-ivory p-4" data-testid="issued">
          <p className="font-bold">Temporary passwords: shown only now</p>
          <p className="text-sm">Hand each one to the verified member privately. It expires in 72 hours and must be replaced at first sign-in.</p>
          <ul className="my-2 space-y-1">{state.issued.map((i) => <li key={i.code} className="break-all">{i.name} · <strong>{i.code}</strong> · <code className="font-bold" data-testid={`temp-${i.code}`}>{i.password}</code></li>)}</ul>
          <button type="button" className="btn-2" onClick={download}><Download size={18} aria-hidden />Download list</button>
        </div>
      )}
      <form id={id} action={run} className="space-y-3">{children}</form>
    </div>
  );
}
