export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const SKIPPED_REASON_LABEL: Record<string, string> = {
  invalid_email: "invalid email",
  duplicate: "duplicate in list",
  already_member: "already a member",
  email_domain_not_allowed: "domain not allowed",
};

export function parseEmails(raw: string): string[] {
  const tokens = raw.split(/[\s,;]+/).map((t) => t.trim().toLowerCase()).filter(Boolean);
  return [...new Set(tokens)];
}
