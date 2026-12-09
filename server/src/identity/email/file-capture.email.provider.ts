import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { randomUUID } from 'crypto';
import type { EmailMessage, EmailProvider } from './email.provider';

/**
 * Local durable capture for OTP mail without external services.
 * Writes under server/.local/mail — gitignored.
 */
export class FileCaptureEmailProvider implements EmailProvider {
  readonly name = 'file-capture';

  constructor(private readonly dir = join(process.cwd(), '.local', 'mail')) {
    mkdirSync(this.dir, { recursive: true });
  }

  async send(message: EmailMessage) {
    const id = randomUUID();
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const file = join(this.dir, `${stamp}_${id}.json`);
    writeFileSync(
      file,
      JSON.stringify(
        {
          id,
          at: new Date().toISOString(),
          to: message.to,
          subject: message.subject,
          text: message.text,
          html: message.html,
        },
        null,
        2,
      ),
      'utf8',
    );
    return { ok: true as const, providerMessageId: id };
  }
}
