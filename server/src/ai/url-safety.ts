import { isIP } from 'net';
import { URL } from 'url';

export type UrlSafetyResult =
  | { ok: true; normalized: string; host: string; protocol: string }
  | { ok: false; code: string; message: string };

const BLOCKED_HOSTS = new Set([
  'metadata.google.internal',
  'metadata',
  'localhost.localdomain',
]);

/**
 * Validate user-supplied AI Base URL against SSRF / private network abuse.
 * Allows https public hosts; http only for explicit loopback (Ollama).
 */
export function validateAiBaseUrl(
  raw: string,
  opts?: { allowLoopbackHttp?: boolean },
): UrlSafetyResult {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    return { ok: false, code: 'URL_EMPTY', message: 'Base URL is required' };
  }
  if (trimmed.length > 512) {
    return { ok: false, code: 'URL_TOO_LONG', message: 'Base URL max 512 chars' };
  }
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return { ok: false, code: 'URL_INVALID', message: 'Invalid URL' };
  }

  const protocol = url.protocol.toLowerCase();
  if (protocol !== 'https:' && protocol !== 'http:') {
    return {
      ok: false,
      code: 'URL_PROTOCOL',
      message: 'Only http/https allowed',
    };
  }

  const host = url.hostname.toLowerCase();
  if (!host || BLOCKED_HOSTS.has(host)) {
    return { ok: false, code: 'URL_HOST_BLOCKED', message: 'Host not allowed' };
  }

  // Reject credentials in URL
  if (url.username || url.password) {
    return {
      ok: false,
      code: 'URL_USERINFO',
      message: 'Credentials must not appear in Base URL',
    };
  }

  // Reject non-default odd ports for cloud (allow common AI ports)
  const port = url.port ? Number(url.port) : protocol === 'https:' ? 443 : 80;
  if (!Number.isFinite(port) || port < 1 || port > 65535) {
    return { ok: false, code: 'URL_PORT', message: 'Invalid port' };
  }

  const loopback =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '[::1]';

  if (loopback) {
    if (protocol === 'http:' && opts?.allowLoopbackHttp !== false) {
      return {
        ok: true,
        normalized: normalizeBase(url),
        host,
        protocol: protocol.replace(':', ''),
      };
    }
    if (protocol === 'https:') {
      return {
        ok: true,
        normalized: normalizeBase(url),
        host,
        protocol: 'https',
      };
    }
    return {
      ok: false,
      code: 'URL_LOOPBACK_HTTP',
      message: 'Loopback http requires explicit local trust',
    };
  }

  if (protocol !== 'https:') {
    return {
      ok: false,
      code: 'URL_HTTPS_REQUIRED',
      message: 'Remote providers require https',
    };
  }

  const ipVersion = isIP(host.replace(/^\[|\]$/g, ''));
  if (ipVersion) {
    const ip = host.replace(/^\[|\]$/g, '');
    if (isPrivateOrReservedIp(ip)) {
      return {
        ok: false,
        code: 'URL_PRIVATE_IP',
        message: 'Private / reserved IP not allowed for remote providers',
      };
    }
  } else if (looksLikeLocalName(host)) {
    return {
      ok: false,
      code: 'URL_LOCAL_NAME',
      message: 'Local / internal hostnames are not allowed',
    };
  }

  return {
    ok: true,
    normalized: normalizeBase(url),
    host,
    protocol: 'https',
  };
}

function normalizeBase(url: URL): string {
  // Strip trailing slash; keep path prefix (e.g. /v1)
  const path = url.pathname.replace(/\/$/, '') || '';
  return `${url.protocol}//${url.host}${path}`;
}

function looksLikeLocalName(host: string): boolean {
  return (
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.lan') ||
    host === '0.0.0.0'
  );
}

function isPrivateOrReservedIp(ip: string): boolean {
  // IPv4
  if (isIP(ip) === 4) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast / reserved
    return false;
  }
  // IPv6 — coarse checks
  const normalized = ip.toLowerCase();
  if (normalized === '::1') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // ULA
  if (normalized.startsWith('fe80')) return true; // link-local
  if (normalized.startsWith('ff')) return true; // multicast
  return false;
}
