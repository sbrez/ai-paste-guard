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
