export const AuthPolicy = {
  otpTtlMs: 10 * 60 * 1000,
  otpMaxAttempts: 5,
  otpResendCooldownMs: 60 * 1000,
  otpMaxPerEmailWindow: 5,
  otpEmailWindowMs: 15 * 60 * 1000,
  otpMaxPerIpHour: 30,
  accessTtlMs: 60 * 60 * 1000, // 1h
  guestAccessTtlMs: 7 * 24 * 60 * 60 * 1000,
  refreshTtlMs: 30 * 24 * 60 * 60 * 1000, // 30d
  passwordMaxFailedLogins: 5,
  passwordLockMs: 15 * 60 * 1000,
  passwordRegisterMaxPerIpHour: 10,
  passwordLoginMaxPerIpHour: 60,
  providersEnabled: {
    guest: true,
    emailOtp: true,
    password: true,
    phoneOtp: false,
    passkey: false,
    googleOAuth: false,
    wechatOAuth: false,
    biometricUnlock: true, // local device unlock only — not server auth
    mfa: false,
  },
} as const;
