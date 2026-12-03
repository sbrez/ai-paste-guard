/**
 * Generators for SYNTHETIC test data. Check characters are computed here so tests never
 * need real personal data. Deliberately written differently from the production code
 * (lookup objects, BigInt, reversed loops) so a shared bug cannot make both agree;
 * `synthetic.test.ts` also pins them to published reference examples.
 */

// Codice fiscale: value of each character in odd (1st, 3rd, …) positions.
// prettier-ignore
const CF_ODD: Record<string, number> = {
  '0': 1, '1': 0, '2': 5, '3': 7, '4': 9, '5': 13, '6': 15, '7': 17, '8': 19, '9': 21,
  A: 1, B: 0, C: 5, D: 7, E: 9, F: 13, G: 15, H: 17, I: 19, J: 21, K: 2, L: 4, M: 18,
  N: 20, O: 11, P: 3, Q: 6, R: 8, S: 12, T: 14, U: 16, V: 10, W: 22, X: 25, Y: 24, Z: 23,
};

function cfEvenValue(ch: string): number {
  return /\d/.test(ch) ? Number(ch) : ch.charCodeAt(0) - 65;
}

/** Appends the check character to the first 15 characters of a codice fiscale. */
export function withCfCheckChar(first15: string): string {
  if (first15.length !== 15) throw new Error('expected 15 characters');
  let sum = 0;
  Array.from(first15).forEach((ch, i) => {
    const odd = CF_ODD[ch];
    if (odd === undefined) throw new Error(`invalid character ${ch}`);
    sum += i % 2 === 0 ? odd : cfEvenValue(ch);
  });
  return first15 + String.fromCharCode(65 + (sum % 26));
}

/** Builds an IBAN with correct check digits from a country code and BBAN. */
export function makeIban(country: string, bban: string): string {
  const rearranged = `${bban}${country}00`
    .split('')
    .map((ch) => (/[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch))
    .join('');
  const check = 98n - (BigInt(rearranged) % 97n);
  return `${country}${check.toString().padStart(2, '0')}${bban}`;
}

/** Luhn check digit for a numeric payload (used by cards and partita IVA). */
export function luhnCheckDigit(payload: string): string {
  let sum = 0;
  for (let i = payload.length - 1, double = true; i >= 0; i--, double = !double) {
    let d = Number(payload[i]);
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return String((10 - (sum % 10)) % 10);
}

export function withLuhn(payload: string): string {
  return payload + luhnCheckDigit(payload);
}

/** Changes the last character so the checksum no longer holds. */
export function breakLastChar(value: string): string {
  const last = value.at(-1) ?? '';
  const replacement = /\d/.test(last) ? String((Number(last) + 1) % 10) : last === 'A' ? 'B' : 'A';
  return value.slice(0, -1) + replacement;
}

/** Groups a compact string in blocks of 4 separated by spaces (as IBANs are printed). */
export function groupBy4(value: string): string {
  return value.replace(/(.{4})(?=.)/g, '$1 ');
}

/**
 * Builds an obviously fake token at runtime from parts, so the literal never appears in
 * the source and secret scanners (e.g. GitHub push protection) are not triggered.
 */
export function fakeToken(...parts: string[]): string {
  return parts.join('');
}

/** Deterministic filler of the given length from the given alphabet. */
export function filler(length: number, alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ0123456789'): string {
  let out = '';
  for (let i = 0; i < length; i++) out += alphabet.charAt((i * 7 + 3) % alphabet.length);
  return out;
}

/** Base64url-encodes a JSON value (for building synthetic JWTs). */
export function base64UrlJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}
