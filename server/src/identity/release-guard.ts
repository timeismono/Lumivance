/**
 * Production fail-closed checks for Identity 3.1.
 * Dev/test may use FileCapture; release must not.
 */

export type ReleaseMode = 'development' | 'test' | 'production';

export function resolveReleaseMode(): ReleaseMode {
  const explicit = (process.env.LUMIVANCE_RELEASE_MODE || '').toLowerCase();
  if (explicit === 'production' || explicit === 'prod') return 'production';
  if (explicit === 'test') return 'test';
  if (explicit === 'development' || explicit === 'dev') return 'development';
  const node = (process.env.NODE_ENV || 'development').toLowerCase();
  if (node === 'production') return 'production';
  if (node === 'test') return 'test';
  return 'development';
}

export function assertIdentityProductionSafe() {
  const mode = resolveReleaseMode();
  if (mode !== 'production') return { mode, ok: true as const };

  const errors: string[] = [];
  const pepper = process.env.IDENTITY_PEPPER || '';
  if (!pepper || pepper === 'lumivance-dev-pepper-change-me' || pepper.length < 24) {
    errors.push('IDENTITY_PEPPER must be a strong non-default secret in production');
  }
  const email = (process.env.EMAIL_PROVIDER || 'file').toLowerCase();
  if (email === 'file' || email === 'file-capture' || email === 'mailpit') {
    errors.push('EMAIL_PROVIDER=file/mailpit is forbidden in production (use smtp or approved provider)');
  }
  if (email === 'smtp') {
    const host = (process.env.SMTP_HOST || '').toLowerCase();
    if (!host || host === '127.0.0.1' || host === 'localhost') {
      errors.push('SMTP_HOST must be a real mail host in production (not localhost)');
    }
  }
  if (process.env.ALLOW_INSECURE_OTP === '1' || process.env.OTP_FIXED_CODE) {
    errors.push('Test OTP overrides are forbidden in production');
  }
  if (!process.env.DATABASE_URL) {
    errors.push('DATABASE_URL required in production');
  }
  // Account+password identities currently persist to a local file store
  // (server/data/identity) so they work while Postgres is down locally.
  // That is not a public-production credential store: fail closed until
  // a DB-backed password store exists and is explicitly selected.
  // IdentityService unconditionally instantiates PasswordAccountStore (file).
  // An environment label cannot prove a DB-backed implementation exists.
  errors.push(
    'Password accounts use a local file store; production requires an implemented DB-backed password store (not yet implemented; LUMIVANCE_PASSWORD_STORE_MODE=db does not bypass this guard)',
  );
  if (errors.length) {
    throw new Error(
      `IDENTITY_RELEASE_GATE_FAILED:\n- ${errors.join('\n- ')}\nNO_GO_PUBLIC remains in force until resolved.`,
    );
  }
  return { mode, ok: true as const };
}

export function isFileCaptureAllowed(): boolean {
  return resolveReleaseMode() !== 'production';
}
