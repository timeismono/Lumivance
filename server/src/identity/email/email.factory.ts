import type { EmailProvider } from './email.provider';
import { FileCaptureEmailProvider } from './file-capture.email.provider';
import { SmtpEmailProvider } from './smtp.email.provider';

/**
 * EMAIL_PROVIDER=file|smtp (default: file for safety without Mailpit).
 * SMTP_* for Mailpit: host 127.0.0.1 port 1025.
 */
export function createEmailProvider(): EmailProvider {
  const mode = (process.env.EMAIL_PROVIDER || 'file').toLowerCase();
  if (mode === 'smtp') {
    return new SmtpEmailProvider({
      host: process.env.SMTP_HOST || '127.0.0.1',
      port: Number(process.env.SMTP_PORT || 1025),
      from: process.env.SMTP_FROM || 'Lumivance <noreply@lumivance.local>',
      user: process.env.SMTP_USER || undefined,
      pass: process.env.SMTP_PASS || undefined,
    });
  }
  return new FileCaptureEmailProvider();
}
