import { requireMember } from "@/lib/session";
import { requestStepUp, verifyStepUp } from "@/app/actions/auth";
import { PageHead } from "@/components/ui";
import { VerifyStep } from "@/components/OtpForms";
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string; limited?: string }> }) {
  await requireMember();
  const { c, limited } = await searchParams;
  return <div className="max-w-md"><PageHead title="Additional verification" intro="Required before changing bank details." />
    <div className="card">{limited && <p role="alert" className="mb-3 font-semibold text-[#9b1c14]">Too many codes requested. Wait 15 minutes.</p>}
      {c ? <VerifyStep challenge={c} purpose="stepup" back="/member/verify" action={verifyStepUp} /> : <form action={requestStepUp}><button className="btn w-full">Send one-time code</button></form>}</div></div>;
}
