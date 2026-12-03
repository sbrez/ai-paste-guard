import type { Detector, Match } from './types';
import { ALNUM_AFTER, isLuhnValid } from './utils';

// Digits optionally separated by single spaces or dashes. Up to 24 digits are captured so
// that a trailing CVV or year ("4111 … 1111 123") can be trimmed off in `find`.
const PATTERN = new RegExp(`(?<![A-Za-z0-9-])\\d(?:[ -]?\\d){11,23}${ALNUM_AFTER}`, 'g');

const MIN_DIGITS = 13;
const MAX_DIGITS = 19;

interface Network {
  readonly prefix: RegExp;
  readonly lengths: readonly number[];
}

// Issuer identification number ranges, from the networks' public documentation, summarised at
// https://en.wikipedia.org/wiki/Payment_card_number#Issuer_identification_number_(IIN)
const NETWORKS: readonly Network[] = [
  { prefix: /^4/, lengths: [13, 16, 19] }, // Visa
  { prefix: /^(?:5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d\d|27[01]\d|2720)/, lengths: [16] }, // Mastercard
  { prefix: /^3[47]/, lengths: [15] }, // American Express
  { prefix: /^(?:6011|64[4-9]|65)/, lengths: [16, 17, 18, 19] }, // Discover
  { prefix: /^35(?:2[89]|[3-8]\d)/, lengths: [16, 17, 18, 19] }, // JCB
  { prefix: /^3(?:0[0-5]|[689])/, lengths: [14, 15, 16, 17, 18, 19] }, // Diners Club
  { prefix: /^62/, lengths: [16, 17, 18, 19] }, // UnionPay
  { prefix: /^(?:50|5[6-8]|6[37])/, lengths: [13, 14, 15, 16, 17, 18, 19] }, // Maestro
];

function isValidCard(digits: string): boolean {
  const known = NETWORKS.some((n) => n.lengths.includes(digits.length) && n.prefix.test(digits));
  return known && isLuhnValid(digits);
}

/**
 * Longest prefix of the candidate that is a valid card and ends at a separator (or at the
 * end), so "card + CVV" still yields the card without ever splitting a digit group.
 */
function longestValidPrefix(candidate: string): string | undefined {
  for (let i = candidate.length; i > 0; i--) {
    const atBoundary = i === candidate.length || /[ -]/.test(candidate.charAt(i));
    if (!atBoundary || /[ -]/.test(candidate.charAt(i - 1))) continue;
    const digits = candidate.slice(0, i).replace(/[ -]/g, '');
    if (digits.length < MIN_DIGITS) break;
    if (digits.length <= MAX_DIGITS && isValidCard(digits)) return candidate.slice(0, i);
  }
  return undefined;
}

function find(text: string): Match[] {
  const matches: Match[] = [];
  for (const m of text.matchAll(PATTERN)) {
    const value = longestValidPrefix(m[0]);
    if (value !== undefined) {
      matches.push({
        detectorId: 'creditCard',
        start: m.index,
        end: m.index + value.length,
        value,
      });
    }
  }
  return matches;
}

export const creditCard: Detector = { id: 'creditCard', label: 'detector_creditCard', find };
