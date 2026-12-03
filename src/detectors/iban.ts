import type { Detector, Match } from './types';
import { ALNUM_BEFORE } from './utils';

// IBAN lengths for SEPA countries, from the SWIFT IBAN Registry:
// https://www.swift.com/standards/data-standards/iban-international-bank-account-number
// prettier-ignore
const LENGTH_BY_COUNTRY: Readonly<Record<string, number>> = {
  AD: 24, AT: 20, BE: 16, BG: 22, CH: 21, CY: 28, CZ: 24, DE: 22, DK: 18, EE: 20,
  ES: 24, FI: 18, FR: 27, GB: 22, GI: 23, GR: 27, HR: 21, HU: 28, IE: 22, IS: 26,
  IT: 27, LI: 21, LT: 20, LU: 20, LV: 21, MC: 27, MT: 31, NL: 18, NO: 15, PL: 28,
  PT: 25, RO: 24, SE: 24, SI: 19, SK: 24, SM: 27, VA: 22,
};

/** Italian and San Marino BBAN: CIN letter, ABI (5 digits), CAB (5 digits), account (12). */
const IT_BBAN = /^[A-Z]\d{10}[A-Z0-9]{12}$/;

// Either compact, or printed in groups of 4 separated by single spaces. The candidate may
// run past the real end (e.g. a following 4-letter word looks like a group), so it is
// trimmed to the country's length in `find`.
const PATTERN = new RegExp(
  `${ALNUM_BEFORE}[A-Z]{2}\\d{2}(?:[A-Z0-9]{11,30}|(?: [A-Z0-9]{4}){2,8}(?: [A-Z0-9]{1,3})?)`,
  'gi',
);

const isAlnum = (ch: string): boolean => /^[A-Za-z0-9]$/.test(ch);

/** ISO 13616 / ISO 7064 mod 97-10. https://en.wikipedia.org/wiki/International_Bank_Account_Number#Validating_the_IBAN */
function hasValidChecksum(compact: string): boolean {
  const rearranged = compact.slice(4) + compact.slice(0, 4);
  let remainder = 0;
  for (const ch of rearranged) {
    // Letters count as two digits (A = 10 … Z = 35); fold them in one at a time.
    const value = parseInt(ch, 36);
    remainder = value < 10 ? (remainder * 10 + value) % 97 : (remainder * 100 + value) % 97;
  }
  return remainder === 1;
}

function isValid(compact: string): boolean {
  const country = compact.slice(0, 2);
  if (LENGTH_BY_COUNTRY[country] !== compact.length) return false;
  if ((country === 'IT' || country === 'SM') && !IT_BBAN.test(compact.slice(4))) return false;
  return hasValidChecksum(compact);
}

/** End index (exclusive) after `length` alphanumeric characters starting at `start`. */
function endAfterAlnum(text: string, start: number, length: number): number | undefined {
  let count = 0;
  for (let i = start; i < text.length; i++) {
    if (isAlnum(text.charAt(i))) count++;
    if (count === length) return i + 1;
  }
  return undefined;
}

function find(text: string): Match[] {
  const matches: Match[] = [];
  const pattern = new RegExp(PATTERN);
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(text)) !== null) {
    const start = m.index;
    const length = LENGTH_BY_COUNTRY[m[0].slice(0, 2).toUpperCase()];
    const end = length === undefined ? undefined : endAfterAlnum(text, start, length);
    const value = end === undefined ? '' : text.slice(start, end);
    if (
      end !== undefined &&
      end <= start + m[0].length &&
      !isAlnum(text.charAt(end)) &&
      isValid(value.replace(/ /g, '').toUpperCase())
    ) {
      matches.push({ detectorId: 'iban', start, end, value });
      pattern.lastIndex = end;
    } else {
      pattern.lastIndex = start + 1;
    }
  }
  return matches;
}

export const iban: Detector = { id: 'iban', label: 'detector_iban', find };
