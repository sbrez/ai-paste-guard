import { describe, expect, it } from 'vitest';
import { iban } from '../../src/detectors/iban';
import { breakLastChar, groupBy4, makeIban } from '../helpers/synthetic';

// Synthetic IBANs: invented BBANs with computed check digits.
const IT = makeIban('IT', 'X0542811101000000123456'); // 27 chars
const DE = makeIban('DE', '370400440532013000'); // 22 chars
const ES = makeIban('ES', '21000418450200051332'); // 24 chars, a multiple of 4
const NL = makeIban('NL', 'ABNA0417164300'); // 18 chars, letters in the BBAN

const find = (text: string) => iban.find(text);
const values = (text: string) => find(text).map((m) => m.value);

describe('iban', () => {
  it('has the expected id and label key', () => {
    expect(iban.id).toBe('iban');
    expect(iban.label).toBe('detector_iban');
  });

  it.each([IT, DE, ES, NL])('detects compact %s', (value) => {
    expect(find(value)).toEqual([{ detectorId: 'iban', start: 0, end: value.length, value }]);
  });

  it.each([IT, DE, ES, NL])('detects %s printed in groups of 4', (value) => {
    expect(values(groupBy4(value))).toEqual([groupBy4(value)]);
  });

  it('reports the exact position inside a sentence', () => {
    const grouped = groupBy4(IT);
    const text = `Bonifico su ${grouped}. Grazie!`;
    const [match] = find(text);
    expect(match && text.slice(match.start, match.end)).toBe(grouped);
  });

  it('stops at the country length when a word follows a full group', () => {
    const grouped = groupBy4(ES); // ends with a complete 4-char group
    expect(values(`${grouped} CASA mia`)).toEqual([grouped]);
  });

  it('accepts lowercase input', () => {
    expect(values(`iban ${IT.toLowerCase()}`)).toEqual([IT.toLowerCase()]);
  });

  it('finds several IBANs', () => {
    expect(values(`${IT} oppure ${groupBy4(DE)}`)).toEqual([IT, groupBy4(DE)]);
  });

  it('rejects wrong check digits', () => {
    expect(find(breakLastChar(IT))).toEqual([]);
    expect(find(IT.replace(/^IT\d\d/, 'IT00'))).toEqual([]);
  });

  it('rejects unknown countries and wrong lengths', () => {
    expect(find(makeIban('XX', 'X0542811101000000123456'))).toEqual([]);
    expect(find(makeIban('IT', 'X054281110100000012345'))).toEqual([]); // 26 chars
    expect(find(makeIban('DE', '3704004405320130001'))).toEqual([]); // 23 chars
  });

  it('rejects an Italian IBAN whose BBAN has the wrong structure', () => {
    // Valid mod-97, but the CIN (first BBAN char) must be a letter.
    expect(find(makeIban('IT', '10542811101000000123456'))).toEqual([]);
  });

  it('ignores IBANs glued to other letters or digits', () => {
    expect(find(`A${IT}`)).toEqual([]);
    expect(find(`${IT}7`)).toEqual([]);
  });
});
