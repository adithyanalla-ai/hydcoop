export const ROLES = ["member", "staff", "accounts", "manager", "committee", "content", "sysadmin"] as const;
export type Role = (typeof ROLES)[number];
export type Permission =
  | "members.read" | "members.financial" | "requests.verify" | "requests.approve" | "loans.process" | "loans.approve"
  | "demand.read" | "import.stage" | "import.approve" | "correspondence" | "tasks" | "reports"
  | "management.view" | "audit.read" | "access.manage" | "content.edit" | "content.publish";

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  member: [],
  staff: ["members.read", "members.financial", "requests.verify", "loans.process", "demand.read", "correspondence", "tasks"],
  accounts: ["members.read", "members.financial", "loans.process", "demand.read", "import.stage", "reports", "tasks"],
  manager: ["members.read", "members.financial", "requests.approve", "loans.approve", "demand.read", "import.approve", "reports", "management.view", "audit.read", "tasks", "content.publish"],
  committee: ["management.view", "reports"],
  content: ["content.edit"],
  sysadmin: ["access.manage", "audit.read"],
};
export const can = (role: Role, p: Permission) => ROLE_PERMISSIONS[role].includes(p);
