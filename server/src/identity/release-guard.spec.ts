import {
  assertIdentityProductionSafe,
  isFileCaptureAllowed,
  resolveReleaseMode,
} from './release-guard';

describe('identity release-guard', () => {
  const env = { ...process.env };

  afterEach(() => {
    process.env = { ...env };
  });

  it('defaults to development and allows FileCapture', () => {
    delete process.env.LUMIVANCE_RELEASE_MODE;
    process.env.NODE_ENV = 'development';
    expect(resolveReleaseMode()).toBe('development');
    expect(isFileCaptureAllowed()).toBe(true);
    expect(() => assertIdentityProductionSafe()).not.toThrow();
  });

  it('fails closed in production without strong pepper / SMTP', () => {
    process.env.LUMIVANCE_RELEASE_MODE = 'production';
    process.env.NODE_ENV = 'production';
    delete process.env.IDENTITY_PEPPER;
    process.env.EMAIL_PROVIDER = 'file';
    process.env.DATABASE_URL = 'postgres://x';
    expect(() => assertIdentityProductionSafe()).toThrow(/IDENTITY_RELEASE_GATE_FAILED/);
    expect(isFileCaptureAllowed()).toBe(false);
  });

  it('rejects fixed OTP overrides in production', () => {
    process.env.LUMIVANCE_RELEASE_MODE = 'production';
    process.env.IDENTITY_PEPPER = 'production-pepper-value-32chars!!';
    process.env.EMAIL_PROVIDER = 'smtp';
    process.env.SMTP_HOST = 'smtp.example.com';
    process.env.DATABASE_URL = 'postgres://x';
    process.env.OTP_FIXED_CODE = '000000';
    expect(() => assertIdentityProductionSafe()).toThrow(/Test OTP/);
  });

  it('fails closed in production while password accounts use the local file store', () => {
    process.env.LUMIVANCE_RELEASE_MODE = 'production';
    process.env.IDENTITY_PEPPER = 'production-pepper-value-32chars!!';
    process.env.EMAIL_PROVIDER = 'smtp';
    process.env.SMTP_HOST = 'smtp.example.com';
    process.env.DATABASE_URL = 'postgres://localhost/lumivance';
    delete process.env.OTP_FIXED_CODE;
    delete process.env.ALLOW_INSECURE_OTP;
    delete process.env.LUMIVANCE_PASSWORD_STORE_MODE;
    expect(() => assertIdentityProductionSafe()).toThrow(/local file store/);
  });

  it('rejects a DB mode label while the actual password store is still file backed', () => {
    process.env.LUMIVANCE_RELEASE_MODE = 'production';
    process.env.IDENTITY_PEPPER = 'production-pepper-value-32chars!!';
    process.env.EMAIL_PROVIDER = 'smtp';
    process.env.SMTP_HOST = 'smtp.example.com';
    process.env.DATABASE_URL = 'postgres://x';
    delete process.env.OTP_FIXED_CODE;
    delete process.env.ALLOW_INSECURE_OTP;
    process.env.LUMIVANCE_PASSWORD_STORE_MODE = 'db';
    expect(() => assertIdentityProductionSafe()).toThrow(/does not bypass this guard/);
  });
});
