import { can, type Role } from "./permissions";
export interface FileMeta { public: boolean; ownerMemberId?: string; uploadedBy: string }
/** Single rule for every private photograph and document. */
export function canReadFile(f: FileMeta, s: { uid: string; role: Role } | null): boolean {
  if (f.public) return true;
  if (!s) return false;
  if (s.role === "member") return f.ownerMemberId === s.uid;
  if (f.ownerMemberId) return can(s.role, "members.financial");
  return can(s.role, "content.edit") || can(s.role, "content.publish") || f.uploadedBy === s.uid;
}
