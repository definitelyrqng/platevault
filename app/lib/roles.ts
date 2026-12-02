/** The names members see for each role. The database values (SUPERADMIN, ADMIN, MOD, USER) stay as they are. */
export const ROLE_LABELS: Record<string, string> = {
  SUPERADMIN: "Founder",
  ADMIN: "Administrator",
  MOD: "Moderator",
  USER: "Member",
};

export const roleLabel = (role: string) => ROLE_LABELS[role] ?? ROLE_LABELS.USER;
