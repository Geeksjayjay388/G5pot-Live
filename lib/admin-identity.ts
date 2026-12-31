export const ADMIN_USERNAME_DOMAIN = "admin.g5potlive.local";

const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Normalizes an admin login identifier or new admin username/email.
 * Accepts either a real email or a simple username (mapped to @admin.g5potlive.local).
 */
export function resolveAdminIdentity(raw: string): {
  email: string;
  username: string;
  isUsernameAlias: boolean;
} | null {
  const clean = raw.trim().toLowerCase();
  if (!clean) return null;

  if (clean.includes("@")) {
    if (!EMAIL_RE.test(clean)) return null;
    const isAlias = clean.endsWith(`@${ADMIN_USERNAME_DOMAIN}`);
    return {
      email: clean,
      username: isAlias ? clean.split("@")[0] : clean,
      isUsernameAlias: isAlias,
    };
  }

  if (!USERNAME_RE.test(clean)) return null;
  return {
    email: `${clean}@${ADMIN_USERNAME_DOMAIN}`,
    username: clean,
    isUsernameAlias: true,
  };
}
