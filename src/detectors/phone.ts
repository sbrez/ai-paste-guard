import type { Detector } from './types';
import { digitsOnly, findMatches } from './utils';

// Conservative on purpose: bare digit runs are everywhere (amounts, order numbers, dates),
// so only shapes that are clearly phone numbers are accepted.
//   - international: must start with "+"; 8–15 digits in total (ITU-T E.164)
//   - Italian with "0039" prefix
//   - Italian landline: area code in parentheses, or followed by a separator
//   - Italian mobile: 3[1-9]x followed by 6–7 digits (9–10 in total)
// Numbering plan: https://en.wikipedia.org/wiki/Telephone_numbers_in_Italy
const SEP = '[ .-]';
const INTERNATIONAL = `\\+[1-9]\\d{0,3}(?:${SEP}?\\(\\d{1,4}\\))?(?:${SEP}?\\d){5,13}`;
const ITALIAN_0039 = `0039${SEP}?[03]\\d(?:${SEP}?\\d){4,9}`;
const LANDLINE_PARENS = `\\(0\\d{1,3}\\)${SEP}?\\d{4,8}`;
const LANDLINE = `0\\d{1,3}[ ./-]\\d{4,8}`;
const MOBILE = `3[1-9]\\d(?:${SEP}?\\d){6,7}`;

// Not inside a word, a date (15/03/2024) or a decimal; and neither preceded nor followed
// by another digit group, which would mean we only matched part of a longer sequence.
const BEFORE = '(?<![A-Za-z0-9+/.,-])(?<!\\d[ ./-])';
const AFTER = '(?![A-Za-z0-9]|[ ./-]\\d)';

const PATTERN = new RegExp(
  `${BEFORE}(?:${INTERNATIONAL}|${ITALIAN_0039}|${LANDLINE_PARENS}|${LANDLINE}|${MOBILE})${AFTER}`,
  'g',
);

const E164_MIN_DIGITS = 8;
const E164_MAX_DIGITS = 15;

function isValid(value: string): boolean {
  if (!value.startsWith('+')) return true; // Italian shapes are fully constrained by the pattern
  const digits = digitsOnly(value);
  if (digits.length < E164_MIN_DIGITS || digits.length > E164_MAX_DIGITS) return false;
  // Italian national numbers start with 0 (landline) or 3 (mobile).
  return !digits.startsWith('39') || /^39[03]/.test(digits);
}

export const phone: Detector = {
  id: 'phone',
  label: 'detector_phone',
  find: (text) => findMatches(text, PATTERN, 'phone', isValid),
};
