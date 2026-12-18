import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { ValidationError } from '../shared/errors.js';

/**
 * SSRF defence for user-supplied URLs (FR-3.8, docs/09). Scheme allowlist +
 * resolve the host and reject any private/loopback/link-local address,
 * including the cloud metadata IP.
 */

function ipToParts(ip: string): number[] {
  return ip.split('.').map((n) => parseInt(n, 10));
}

export function isPrivateIpv4(ip: string): boolean {
  const [a, b] = ipToParts(ip);
  if (a === undefined || b === undefined) return true;
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // loopback
  if (a === 0) return true;
  if (a === 169 && b === 254) return true; // link-local incl. 169.254.169.254
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16/12
  if (a === 192 && b === 168) return true; // 192.168/16
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64/10
  return false;
}

export function isPrivateIpv6(ip: string): boolean {
  const l = ip.toLowerCase();
  return l === '::1' || l.startsWith('fc') || l.startsWith('fd') || l.startsWith('fe80') || l === '::';
}

export function isPrivateIp(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) return isPrivateIpv4(ip);
  if (v === 6) return isPrivateIpv6(ip);
  return true; // not an IP literal → treat conservatively
}

/** Throws ValidationError if the URL is unsafe to fetch. */
export async function assertUrlSafe(rawUrl: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new ValidationError('Invalid URL');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ValidationError('Only http(s) URLs are allowed');
  }

  const host = url.hostname;
  // Direct IP literal in the URL.
  if (isIP(host)) {
    if (isPrivateIp(host)) throw new ValidationError('URL resolves to a private address');
    return url;
  }

  // Resolve the hostname and check every address.
  let addresses: { address: string }[];
  try {
    addresses = await lookup(host, { all: true });
  } catch {
    throw new ValidationError(`Could not resolve host ${host}`);
  }
  if (addresses.length === 0) throw new ValidationError(`Host ${host} did not resolve`);
  for (const a of addresses) {
    if (isPrivateIp(a.address)) {
      throw new ValidationError('URL resolves to a private address');
    }
  }
  return url;
}
