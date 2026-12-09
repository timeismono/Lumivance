import type { EmailProvider } from './email.provider';
import { FileCaptureEmailProvider } from './file-capture.email.provider';
import { SmtpEmailProvider } from './smtp.email.provider';
import { isFileCaptureAllowed, resolveReleaseMode } from '../release-guard';

/**
 * EMAIL_PROVIDER=file|smtp
 * Production: file/mailpit forbidden (see release-guard).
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
  if (!isFileCaptureAllowed()) {
    throw new Error(
      `EMAIL_PROVIDER=${mode} not allowed in ${resolveReleaseMode()} — configure SMTP/provider`,
    );
  }
  return new FileCaptureEmailProvider();
}
