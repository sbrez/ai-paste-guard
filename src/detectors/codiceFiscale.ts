import type { Detector } from './types';
import { ALNUM_AFTER, ALNUM_BEFORE, findMatches } from './utils';

// Structure and check character: DM 23/12/1976, summarised at
// https://it.wikipedia.org/wiki/Codice_fiscale#Generazione_del_codice_fiscale
//
// "Omocodia": when two people would get the same code, digits are replaced right to left
// by the letters below (0 -> L, 1 -> M, …), so every digit slot also accepts them.
const OMOCODE_LETTERS = 'LMNPQRSTUV';
const DIGIT = `[0-9${OMOCODE_LETTERS}]`;
const MONTH_LETTERS = 'ABCDEHLMPRST';

const PATTERN = new RegExp(
  `${ALNUM_BEFORE}[A-Z]{6}${DIGIT}{2}[${MONTH_LETTERS}]${DIGIT}{2}[A-Z]${DIGIT}{3}[A-Z]${ALNUM_AFTER}`,
  'gi',
);

/** Value of each character in odd (1st, 3rd, …) positions; even ones use 0–9 / A=0…Z=25. */
// prettier-ignore
const ODD_VALUES = [1, 0, 5, 7, 9, 13, 15, 17, 19, 21, 2, 4, 18, 20, 11, 3, 6, 8, 12, 14, 16, 10, 22, 25, 24, 23];

function charIndex(ch: string): number {
  const code = ch.charCodeAt(0);
  return code <= 57 ? code - 48 : code - 65; // '0'-'9' -> 0-9, 'A'-'Z' -> 0-25
}

function checkChar(first15: string): string {
  let sum = 0;
  for (let i = 0; i < 15; i++) {
    const index = charIndex(first15.charAt(i));
    sum += i % 2 === 0 ? (ODD_VALUES[index] ?? 0) : index;
  }
  return String.fromCharCode(65 + (sum % 26));
}

/** Day of birth with omocodia undone: 1–31 for men, 41–71 for women. */
function isValidDay(code: string): boolean {
  const digits = code
    .slice(9, 11)
    .replace(/[A-Z]/g, (letter) => String(OMOCODE_LETTERS.indexOf(letter)));
  const day = Number(digits);
  return (day >= 1 && day <= 31) || (day >= 41 && day <= 71);
}

function isValid(value: string): boolean {
  const code = value.toUpperCase();
  return isValidDay(code) && checkChar(code) === code.charAt(15);
}

export const codiceFiscale: Detector = {
  id: 'codiceFiscale',
  label: 'detector_codiceFiscale',
  find: (text) => findMatches(text, PATTERN, 'codiceFiscale', isValid),
};
