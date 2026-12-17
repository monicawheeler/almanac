import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export const hash = (value) => createHash('sha256').update(value).digest('hex');
export const newToken = () => randomBytes(32).toString('base64url');

export const matches = (value, expectedHash) =>
  timingSafeEqual(Buffer.from(hash(value), 'hex'), Buffer.from(expectedHash, 'hex'));

// No 0, 1, I or O, so the code is easy to copy by hand.
const ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

/** 24 characters (120 bits), in groups of four. */
export function newRecoveryCode() {
  const characters = Array.from(randomBytes(24), (byte) => ALPHABET[byte % 32]).join('');
  return characters.match(/.{4}/g).join('-');
}

/** Ignores case, spaces and dashes, so a typed code still matches. */
export const normalizeCode = (code) => String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
