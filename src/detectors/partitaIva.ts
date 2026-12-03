import type { Detector, Match } from './types';
import { ALNUM_AFTER, ALNUM_BEFORE, isLuhnValid } from './utils';

// Structure (DPR 633/1972, art. 35): 7-digit "matricola", 3-digit provincial office code,
// check digit computed with the Luhn algorithm. https://it.wikipedia.org/wiki/Partita_IVA
//
// About 1 in 10 random 11-digit numbers passes the check digit, so a valid checksum alone
// is not enough: we also require an "IT" prefix or a keyword shortly before the number.
// "IT" is case-sensitive on purpose: the English word "it" must not count.
const PATTERN = new RegExp(`${ALNUM_BEFORE}(?:IT ?)?\\d{11}${ALNUM_AFTER}`, 'g');

const KEYWORD_BEFORE = /(?:\bpartita\s+iva|\bp\.?\s?iva|\bvat)\b[^0-9]*$/i;
const KEYWORD_WINDOW = 25;

function hasValidStructure(digits: string): boolean {
  if (digits.startsWith('0000000')) return false;
  const office = Number(digits.slice(7, 10));
  const validOffice = (office >= 1 && office <= 100) || [120, 121, 888, 999].includes(office);
  return validOffice && isLuhnValid(digits);
}

function hasKeywordBefore(text: string, start: number): boolean {
  return KEYWORD_BEFORE.test(text.slice(Math.max(0, start - KEYWORD_WINDOW), start));
}

function find(text: string): Match[] {
  const matches: Match[] = [];
  for (const m of text.matchAll(PATTERN)) {
    const value = m[0];
    const hasPrefix = value.startsWith('IT');
    if (hasValidStructure(value.slice(-11)) && (hasPrefix || hasKeywordBefore(text, m.index))) {
      matches.push({
        detectorId: 'partitaIva',
        start: m.index,
        end: m.index + value.length,
        value,
      });
    }
  }
  return matches;
}

export const partitaIva: Detector = { id: 'partitaIva', label: 'detector_partitaIva', find };
