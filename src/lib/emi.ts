import type { Paise } from "./money";

export interface EmiResult {
  emi: Paise; totalPrincipal: Paise; totalInterest: Paise; totalRepayment: Paise;
  schedule: { n: number; principal: Paise; interest: Paise; balance: Paise }[];
}

const divCeil = (a: bigint, b: bigint) => (a + b - 1n) / b;
const divHalfUp = (a: bigint, b: bigint) => (a * 2n + b) / (b * 2n);

/**
 * Reducing-balance EMI in exact BigInt arithmetic.
 * rateBps is the annual rate in basis points (1200 = 12%). Monthly rate = rateBps / 120000.
 * EMI is rounded UP to the next rupee, monthly interest half-up to the paisa,
 * and the final instalment absorbs the difference.
 */
export function computeEmi(principal: Paise, rateBps: number, months: number): EmiResult {
  if (!Number.isInteger(principal) || principal <= 0) throw new RangeError("principal");
  if (!Number.isInteger(rateBps) || rateBps < 0 || rateBps > 4000) throw new RangeError("rate");
  if (!Number.isInteger(months) || months < 1 || months > 360) throw new RangeError("months");
  const P = BigInt(principal), R = BigInt(rateBps), D = 120000n, n = BigInt(months);
  let raw: bigint;
  if (R === 0n) raw = divCeil(P, n);
  else {
    const a = (D + R) ** n, b = D ** n;
    raw = divCeil(P * R * a, D * (a - b));
  }
  const emi = divCeil(raw, 100n) * 100n;
  let bal = P, totalInterest = 0n;
  const schedule: EmiResult["schedule"] = [];
  for (let i = 1; i <= months && bal > 0n; i++) {
    const interest = divHalfUp(bal * R, D);
    let pr = emi - interest;
    if (i === months || pr > bal) pr = bal;
    bal -= pr;
    totalInterest += interest;
    schedule.push({ n: i, principal: Number(pr), interest: Number(interest), balance: Number(bal) });
  }
  return { emi: Number(emi), totalPrincipal: principal, totalInterest: Number(totalInterest), totalRepayment: principal + Number(totalInterest), schedule };
}
