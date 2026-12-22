import "server-only";
import { isDemo } from "@/lib/config";
import { demoStore } from "./demo";
import type { Store } from "./types";

export class DataUnavailableError extends Error {
  constructor() { super("Member data source is not configured."); }
}

const g = globalThis as { __cpccs?: Store };

/** Demo store only. Production never receives demonstration figures: it throws instead. */
export function db(): Store {
  if (!isDemo) throw new DataUnavailableError();
  return (g.__cpccs ??= demoStore());
}
/** Public content is allowed to be empty in production, never substituted with demo content. */
export const publicContent = () => (isDemo ? db().content : []);

export const uid = (p: string) => `${p}-${crypto.randomUUID().slice(0, 8)}`;
export const today = () => new Date().toISOString().slice(0, 10);
export function audit(actor: string, action: string, target: string) {
  db().audit.unshift({ id: uid("au"), at: new Date().toISOString(), actor, action, target });
}
export function notify(memberId: string, title: string, href: string) {
  db().notifications.unshift({ id: uid("nf"), memberId, at: today(), title, href, read: false });
}
