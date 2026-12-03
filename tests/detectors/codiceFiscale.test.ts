import { describe, expect, it } from 'vitest';
import { codiceFiscale } from '../../src/detectors/codiceFiscale';
import { breakLastChar, withCfCheckChar } from '../helpers/synthetic';

// All values are synthetic: built from invented names/dates with a computed check char.
const MALE = withCfCheckChar('RSSMRA85T10A562'); // RSSMRA85T10A562S
const FEMALE = withCfCheckChar('BNCLRA90A41F205'); // day + 40
const OMOCODE_ONE = withCfCheckChar('RSSMRA85T10A56N'); // last digit 2 -> N
const OMOCODE_ALL = withCfCheckChar('RSSMRAURTMLARSN'); // every digit substituted

const find = (text: string) => codiceFiscale.find(text);

describe('codiceFiscale', () => {
  it('has the expected id and label key', () => {
    expect(codiceFiscale.id).toBe('codiceFiscale');
    expect(codiceFiscale.label).toBe('detector_codiceFiscale');
  });

  it.each([
    ['male', MALE],
    ['female (day + 40)', FEMALE],
    ['omocodia on one digit', OMOCODE_ONE],
    ['omocodia on every digit', OMOCODE_ALL],
  ])('detects a valid code: %s', (_, cf) => {
    expect(find(cf)).toEqual([{ detectorId: 'codiceFiscale', start: 0, end: 16, value: cf }]);
  });

  it('detects a code inside a sentence and reports its exact position', () => {
    const text = `Il mio codice fiscale è ${MALE}, grazie.`;
    const [match] = find(text);
    expect(match?.value).toBe(MALE);
    expect(text.slice(match?.start, match?.end)).toBe(MALE);
  });

  it('accepts lowercase input and keeps the original text as value', () => {
    expect(find(`cf: ${MALE.toLowerCase()}`)[0]?.value).toBe(MALE.toLowerCase());
  });

  it('finds several codes in the same text', () => {
    expect(find(`${MALE} e ${FEMALE}`).map((m) => m.value)).toEqual([MALE, FEMALE]);
  });

  it('rejects a wrong check character', () => {
    expect(find(breakLastChar(MALE))).toEqual([]);
  });

  it.each([
    ['day 00', 'RSSMRA85T00A562'],
    ['day 32', 'RSSMRA85T32A562'],
    ['day 40', 'RSSMRA85T40A562'],
    ['day 72', 'RSSMRA85T72A562'],
    ['invalid month letter F', 'RSSMRA85F10A562'],
  ])('rejects an impossible birth date even with a correct check char: %s', (_, first15) => {
    expect(find(withCfCheckChar(first15))).toEqual([]);
  });

  it('ignores codes glued to other letters or digits', () => {
    expect(find(`X${MALE}`)).toEqual([]);
    expect(find(`${MALE}9`)).toEqual([]);
  });

  it('ignores near misses: too short, wrong shape', () => {
    expect(find(MALE.slice(0, 15))).toEqual([]);
    expect(find('RSSMRA85T10A5623')).toEqual([]); // digit where the check letter goes
    expect(find('ABCDEFGHIJKLMNOP')).toEqual([]);
  });
});
