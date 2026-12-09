import { createConnection } from 'net';
import type { EmailMessage, EmailProvider } from './email.provider';

/**
 * Minimal SMTP client (AUTH optional) for Mailpit / local relays.
 * Not a full MIME stack — enough for OTP text/html bodies.
 */
export class SmtpEmailProvider implements EmailProvider {
  readonly name = 'smtp';

  constructor(
    private readonly opts: {
      host: string;
      port: number;
      from: string;
      user?: string;
      pass?: string;
    },
  ) {}

  async send(message: EmailMessage) {
    const boundary = `lv_${Date.now()}`;
    const body = [
      `From: ${this.opts.from}`,
      `To: ${message.to}`,
      `Subject: ${message.subject}`,
      'MIME-Version: 1.0',
      message.html
        ? `Content-Type: multipart/alternative; boundary="${boundary}"`
        : 'Content-Type: text/plain; charset=utf-8',
      '',
      message.html
        ? [
            `--${boundary}`,
            'Content-Type: text/plain; charset=utf-8',
            '',
            message.text,
            `--${boundary}`,
            'Content-Type: text/html; charset=utf-8',
            '',
            message.html,
            `--${boundary}--`,
            '',
          ].join('\r\n')
        : message.text,
    ].join('\r\n');

    await smtpSend({
      host: this.opts.host,
      port: this.opts.port,
      from: this.opts.from,
      to: message.to,
      data: body,
      user: this.opts.user,
      pass: this.opts.pass,
    });
    return { ok: true as const };
  }
}

function smtpSend(input: {
  host: string;
  port: number;
  from: string;
  to: string;
  data: string;
  user?: string;
  pass?: string;
}): Promise<void> {
  return new Promise((resolve, reject) => {
    const socket = createConnection({ host: input.host, port: input.port });
    let buf = '';
    const queue: string[] = [];
    const fail = (err: Error) => {
      socket.destroy();
      reject(err);
    };
    const write = (line: string) => {
      queue.push(line);
      flush();
    };
    let expect = 220;
    let step:
      | 'greet'
      | 'ehlo'
      | 'mail'
      | 'rcpt'
      | 'data'
      | 'body'
      | 'quit'
      | 'done' = 'greet';

    const flush = () => {
      while (queue.length) {
        const line = queue.shift()!;
        socket.write(line.endsWith('\r\n') ? line : line + '\r\n');
      }
    };

    const onLine = (line: string) => {
      const code = Number(line.slice(0, 3));
      if (Number.isNaN(code)) return;
      if (code >= 400) {
        fail(new Error(`SMTP ${code}: ${line}`));
        return;
      }
      if (step === 'greet' && code === 220) {
        step = 'ehlo';
        write('EHLO lumivance.local');
        expect = 250;
        return;
      }
      if (step === 'ehlo' && code === 250) {
        // Multi-line EHLO — wait until last 250 space
        if (line.startsWith('250-')) return;
        step = 'mail';
        write(`MAIL FROM:<${input.from}>`);
        return;
      }
      if (step === 'mail' && code === 250) {
        step = 'rcpt';
        write(`RCPT TO:<${input.to}>`);
        return;
      }
      if (step === 'rcpt' && (code === 250 || code === 251)) {
        step = 'data';
        write('DATA');
        return;
      }
      if (step === 'data' && code === 354) {
        step = 'body';
        write(input.data.replace(/\n\./g, '\n..'));
        write('.');
        return;
      }
      if (step === 'body' && code === 250) {
        step = 'quit';
        write('QUIT');
        return;
      }
      if (step === 'quit' && (code === 221 || code === 250)) {
        step = 'done';
        socket.end();
        resolve();
      }
    };

    socket.setEncoding('utf8');
    socket.on('data', (chunk: string) => {
      buf += chunk;
      let idx;
      while ((idx = buf.indexOf('\r\n')) >= 0) {
        const line = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        onLine(line);
      }
    });
    socket.on('error', fail);
    socket.on('timeout', () => fail(new Error('SMTP timeout')));
    socket.setTimeout(10_000);
    void expect;
  });
}
