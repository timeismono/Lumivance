import { validateAiBaseUrl } from './url-safety';

describe('validateAiBaseUrl', () => {
  it('accepts https public host', () => {
    const r = validateAiBaseUrl('https://token.love-study.cn/v1');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.normalized).toBe('https://token.love-study.cn/v1');
  });

  it('rejects private ip', () => {
    const r = validateAiBaseUrl('https://192.168.1.10/v1');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe('URL_PRIVATE_IP');
  });

  it('allows loopback http for ollama', () => {
    const r = validateAiBaseUrl('http://127.0.0.1:11434', {
      allowLoopbackHttp: true,
    });
    expect(r.ok).toBe(true);
  });

  it('rejects http remote', () => {
    const r = validateAiBaseUrl('http://example.com/v1');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe('URL_HTTPS_REQUIRED');
  });

  it('rejects userinfo in url', () => {
    const r = validateAiBaseUrl('https://user:pass@example.com/v1');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe('URL_USERINFO');
  });
});
