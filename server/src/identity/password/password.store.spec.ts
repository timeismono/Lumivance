import { mkdtempSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import {
  PasswordAccountStore,
  PasswordStoreError,
  hashPassword,
  validateAccount,
  validatePassword,
  verifyPassword,
} from './password.store';

describe('PasswordAccountStore (local file, no Postgres)', () => {
  let dir: string;
  let file: string;
  let store: PasswordAccountStore;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'lumivance-pw-'));
    file = join(dir, 'password-accounts.json');
    store = new PasswordAccountStore(file);
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('validates account and password rules', () => {
    expect(validateAccount('ab')).toBe('ACCOUNT_INVALID');
    expect(validateAccount('has space')).toBe('ACCOUNT_INVALID');
    expect(validateAccount('中文账号')).toBe('ACCOUNT_INVALID');
    expect(validateAccount('Tianci_01')).toBeNull();
    expect(validatePassword('short1')).toBe('PASSWORD_WEAK');
    expect(validatePassword('onlyletters')).toBe('PASSWORD_WEAK');
    expect(validatePassword('12345678')).toBe('PASSWORD_WEAK');
    expect(validatePassword('password123')).toBe('PASSWORD_WEAK');
    expect(validatePassword('Lumi2026life')).toBeNull();
  });

  it('hashes with scrypt and never stores plaintext', () => {
    const hash = hashPassword('Lumi2026life');
    expect(hash.startsWith('scrypt$16384$8$1$')).toBe(true);
    expect(verifyPassword('Lumi2026life', hash)).toBe(true);
    expect(verifyPassword('Lumi2026lifE', hash)).toBe(false);

    store.register({ account: 'tianci', password: 'Lumi2026life' });
    const raw = readFileSync(file, 'utf8');
    expect(raw).not.toContain('Lumi2026life');
    expect(raw).toContain('scrypt$');
  });

  it('registers, rejects duplicates case-insensitively, and logs in', () => {
    const bundle = store.register({
      account: 'Tianci_01',
      password: 'Lumi2026life',
    });
    expect(bundle.kind).toBe('registered');
    expect(bundle.isNewUser).toBe(true);

    expect(() =>
      store.register({ account: 'tianci_01', password: 'Other2026pass' }),
    ).toThrow(expect.objectContaining({ code: 'ACCOUNT_TAKEN' }));

    const login = store.login({
      account: 'TIANCI_01',
      password: 'Lumi2026life',
    });
    expect(login.userId).toBe(bundle.userId);
    expect(login.spaceId).toBe(bundle.spaceId);
    expect(store.resolveAccessToken(login.accessToken)?.account).toBe(
      'Tianci_01',
    );
  });

  it('uses one generic error for wrong password and unknown account', () => {
    store.register({ account: 'tianci', password: 'Lumi2026life' });
    const wrong = () =>
      store.login({ account: 'tianci', password: 'Wrong2026' });
    const unknown = () =>
      store.login({ account: 'nobody', password: 'Wrong2026' });
    expect(wrong).toThrow(
      expect.objectContaining({
        code: 'INVALID_CREDENTIALS',
        message: '账号或密码不正确',
      }),
    );
    expect(unknown).toThrow(
      expect.objectContaining({
        code: 'INVALID_CREDENTIALS',
        message: '账号或密码不正确',
      }),
    );
  });

  it('locks the account after repeated failures', () => {
    store.register({ account: 'tianci', password: 'Lumi2026life' });
    for (let i = 0; i < 5; i += 1) {
      expect(() =>
        store.login({ account: 'tianci', password: 'Wrong2026' }),
      ).toThrow(PasswordStoreError);
    }
    expect(() =>
      store.login({ account: 'tianci', password: 'Lumi2026life' }),
    ).toThrow(expect.objectContaining({ code: 'ACCOUNT_LOCKED' }));
  });

  it('rotates refresh tokens and revokes on logout', () => {
    const bundle = store.register({
      account: 'tianci',
      password: 'Lumi2026life',
    });
    const rotated = store.rotateRefresh(bundle.refreshToken);
    expect(rotated).not.toBeNull();
    expect(store.resolveAccessToken(bundle.accessToken)).toBeNull();
    expect(store.resolveAccessToken(rotated!.accessToken)).not.toBeNull();
    expect(store.revokeAccessToken(rotated!.accessToken)).toBe(true);
    expect(store.resolveAccessToken(rotated!.accessToken)).toBeNull();
  });

  it('persists across store instances (server restart)', () => {
    store.register({ account: 'tianci', password: 'Lumi2026life' });
    const reopened = new PasswordAccountStore(file);
    const login = reopened.login({
      account: 'tianci',
      password: 'Lumi2026life',
    });
    expect(login.kind).toBe('registered');
  });
});
