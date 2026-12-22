"use client";
import { useActionState } from "react";
import { mfaStep, type MfaState } from "@/app/actions/mfa";

export function MfaForm() {
  const [state, run, pending] = useActionState<MfaState, FormData>(mfaStep, {});
  return <div className="space-y-3">
    {state.error && <p role="alert" className="font-semibold text-[#9b1c14]">{state.error}</p>}
    {!state.factorId ? <form action={run}><button className="btn w-full" disabled={pending}>{pending ? "Please wait…" : "Continue"}</button></form>
      : <form action={run} className="space-y-3"><input type="hidden" name="factorId" value={state.factorId} />
        {state.qr && <><p>Scan this with an authenticator app, then enter the code it shows.</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={state.qr} alt="Authenticator setup code" width={200} height={200} className="mx-auto" /><p className="break-all text-sm text-muted">Or type this key: {state.secret}</p></>}
        <label className="label" htmlFor="code">6 digit code</label><input id="code" name="code" className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required />
        <button className="btn w-full" disabled={pending}>{pending ? "Checking…" : "Verify"}</button></form>}
  </div>;
}
