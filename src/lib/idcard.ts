import "server-only";
import { sign, verify } from "./token";
import { sessionSecret, siteUrl } from "./config";
export const verifyToken = (memberId: string) => sign({ m: memberId, p: "idcard" }, sessionSecret(), 30 * 86400);
export const verifyUrl = (memberId: string) => `${siteUrl()}/verify/${verifyToken(memberId)}`;
export function readVerifyToken(t: string) { const d = verify<{ m: string; p: string }>(t, sessionSecret()); return d?.p === "idcard" ? d.m : null; }
