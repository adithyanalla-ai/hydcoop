import { hasBackend } from "@/lib/config";
import { Unavailable } from "@/components/public";
import type { Metadata } from "next";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { Art } from "@/components/Art";

export const metadata: Metadata = { title: "Password recovery and account activation", robots: { index: false } };

export default async function Page() {
  if (!hasBackend) return <Unavailable title={(await getT()).t("Forgot Password")} />;
  const { t } = await getT();
  const block = (id: string, title: string, steps: string[]) => (
    <section id={id} className="card scroll-mt-28">
      <h2 className="mb-2 text-lg font-bold">{title}</h2>
      <ol className="list-decimal space-y-1 pl-5">{steps.map((s) => <li key={s}>{s}</li>)}</ol>
    </section>
  );
  return (
    <div className="wrap max-w-3xl space-y-4 py-8">
      <header className="flex items-center gap-4">
        <Art name="helpdesk" size={180} priority className="size-24 sm:size-44" />
        <div><h1 className="text-2xl font-bold sm:text-3xl">{t("Forgot Password")}</h1>
          <p className="mt-1 text-muted">{t("For your safety, passwords are reset only after the Society office has checked your identity.")}</p></div>
      </header>
      {block("recovery", t("Get a new password"), [
        t("Visit the Society office with your police identity card."),
        t("An authorised officer checks your identity and issues a temporary password."),
        t("Sign in with your employee code and the temporary password within 72 hours."),
        t("Choose your own password. The temporary one stops working at once."),
      ])}
      {block("activation", t("Account Activation"), [
        t("Ask the Society office to create access for your employee code."),
        t("Collect your temporary password after your identity is verified."),
        t("Sign in and set your own password before using your account."),
      ])}
      <p className="text-muted">{t("The Society will never ask for your password by phone or message.")}</p>
      <p className="flex flex-wrap gap-3"><Link className="btn" href="/member/login">{t("Back to sign in")}</Link><Link className="btn-2" href="/contact">{t("Contact Society Office")}</Link></p>
    </div>
  );
}
