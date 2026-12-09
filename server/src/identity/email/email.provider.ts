export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export interface EmailProvider {
  readonly name: string;
  send(message: EmailMessage): Promise<{ ok: true; providerMessageId?: string }>;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  const e = raw.trim();
  if (e.length < 5 || e.length > 254) return false;
  // Practical validation — not full RFC.
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
}
