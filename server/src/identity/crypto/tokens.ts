import { createHash, randomBytes, timingSafeEqual } from 'crypto';

const PEPPER = () => process.env.IDENTITY_PEPPER || 'lumivance-dev-pepper-change-me';

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('hex');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(`${PEPPER()}:${token}`).digest('hex');
}

export function generateOtpCode(): string {
  // 6-digit, crypto-strong; avoid modulo bias via rejection sampling.
  for (;;) {
    const n = randomBytes(4).readUInt32BE(0);
    if (n < 4_294_967_296 - (4_294_967_296 % 1_000_000)) {
      return String(n % 1_000_000).padStart(6, '0');
    }
  }
}

export function hashOtpCode(code: string, challengeId: string): string {
  return createHash('sha256')
    .update(`${PEPPER()}:otp:${challengeId}:${code}`)
    .digest('hex');
}

export function safeEqualHex(a: string, b: string): boolean {
  try {
    const ba = Buffer.from(a, 'hex');
    const bb = Buffer.from(b, 'hex');
    if (ba.length !== bb.length) return false;
    return timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}
