export const PASSWORD_RULE = "8–72 characters with an uppercase letter, a lowercase letter, a number and a symbol.";

/** Same rule as signup and password reset (72 is bcrypt's limit). */
export function isStrongPassword(p: string) {
  return p.length >= 8 && p.length <= 72 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /[0-9]/.test(p) && /[^A-Za-z0-9]/.test(p);
}
