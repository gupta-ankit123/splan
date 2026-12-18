import { randomBytes } from 'node:crypto';

/**
 * UUIDv7 — time-ordered UUIDs (RFC 9562). Monotonic-ish by creation time, so
 * they are index-friendly and sortable. Generated app-side (see docs/02).
 */
export function uuidv7(): string {
  const ts = Date.now();
  const bytes = randomBytes(16);

  // 48-bit big-endian timestamp (ms)
  bytes[0] = (ts / 2 ** 40) & 0xff;
  bytes[1] = (ts / 2 ** 32) & 0xff;
  bytes[2] = (ts / 2 ** 24) & 0xff;
  bytes[3] = (ts / 2 ** 16) & 0xff;
  bytes[4] = (ts / 2 ** 8) & 0xff;
  bytes[5] = ts & 0xff;

  // version 7
  bytes[6] = (bytes[6]! & 0x0f) | 0x70;
  // variant 10xx
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;

  const hex = Buffer.from(bytes).toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
