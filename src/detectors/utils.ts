import type { DetectorId, Match } from './types';

/** Not preceded / not followed by an ASCII letter or digit. */
export const ALNUM_BEFORE = '(?<![A-Za-z0-9])';
export const ALNUM_AFTER = '(?![A-Za-z0-9])';

/**
 * Runs a global regex over `text` and keeps the candidates accepted by `validate`.
 * `String.prototype.matchAll` clones the regex, so callers can share a module-level
 * pattern without leaking `lastIndex` state between calls.
 */
export function findMatches(
  text: string,
  pattern: RegExp,
  detectorId: DetectorId,
  validate: (value: string) => boolean = () => true,
): Match[] {
  if (!pattern.global) throw new Error(`Pattern for ${detectorId} must be global`);
  const matches: Match[] = [];
  for (const m of text.matchAll(pattern)) {
    const value = m[0];
    if (validate(value)) {
      matches.push({ detectorId, start: m.index, end: m.index + value.length, value });
    }
  }
  return matches;
}

/** Keeps only ASCII digits. */
export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

/** Luhn mod-10 check over a string of digits. https://en.wikipedia.org/wiki/Luhn_algorithm */
export function isLuhnValid(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return digits.length > 0 && sum % 10 === 0;
}
