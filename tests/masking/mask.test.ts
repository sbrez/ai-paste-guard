import { describe, expect, it } from 'vitest';
import { scan, type Match } from '../../src/detectors';
import { mask, PLACEHOLDER_LABELS } from '../../src/masking';
import { DETECTOR_IDS } from '../../src/detectors/types';
import { fakeToken, groupBy4, makeIban, withCfCheckChar } from '../helpers/synthetic';

const IBAN_A = groupBy4(makeIban('IT', 'X0542811101000000123456'));
const IBAN_B = makeIban('DE', '370400440532013000');
const CF = withCfCheckChar('RSSMRA85T10A562');
const EMAIL = 'mario.rossi@example.com';

const maskText = (text: string, previous?: ReadonlyMap<string, string>) =>
  mask(text, scan(text), previous);

describe('mask', () => {
  it('defines a placeholder label for every detector', () => {
    expect(Object.keys(PLACEHOLDER_LABELS).sort()).toEqual([...DETECTOR_IDS].sort());
  });

  it('replaces each match with a numbered placeholder and returns the mapping', () => {
    const result = maskText(`IBAN ${IBAN_A}, CF ${CF}, mail ${EMAIL}.`);
    expect(result.text).toBe('IBAN [IBAN_1], CF [CODICE_FISCALE_1], mail [EMAIL_1].');
    expect([...result.mapping]).toEqual([
      ['[IBAN_1]', IBAN_A],
      ['[CODICE_FISCALE_1]', CF],
      ['[EMAIL_1]', EMAIL],
    ]);
  });

  it('numbers placeholders per type and reuses them for repeated values', () => {
    const result = maskText(`${IBAN_A} poi ${IBAN_B} e di nuovo ${IBAN_A}`);
    expect(result.text).toBe('[IBAN_1] poi [IBAN_2] e di nuovo [IBAN_1]');
    expect(result.mapping.size).toBe(2);
  });

  it('continues from a previous mapping without reusing its numbers', () => {
    const first = maskText(`primo ${IBAN_A}`);
    const second = maskText(`secondo ${IBAN_B} e ancora ${IBAN_A}`, first.mapping);
    expect(second.text).toBe('secondo [IBAN_2] e ancora [IBAN_1]');
    expect([...second.mapping]).toEqual([
      ['[IBAN_1]', IBAN_A],
      ['[IBAN_2]', IBAN_B],
    ]);
  });

  it('replaces multi-line blocks such as private keys', () => {
    const block = `${fakeToken('-----BEGIN ', 'PRIVATE KEY', '-----')}\nQUJD\n${fakeToken('-----END ', 'PRIVATE KEY', '-----')}`;
    expect(maskText(`chiave:\n${block}\nok?`).text).toBe('chiave:\n[PRIVATE_KEY_1]\nok?');
  });

  it('produces text in which nothing is detected any more', () => {
    const text = `CF ${CF}, IBAN ${IBAN_A}, tel 333 123 4567, ${EMAIL}`;
    expect(scan(maskText(text).text)).toEqual([]);
  });

  it('returns the text unchanged when there is nothing to mask', () => {
    const result = mask('niente da nascondere', []);
    expect(result.text).toBe('niente da nascondere');
    expect(result.mapping.size).toBe(0);
  });

  it('accepts matches in any order and does not mutate its inputs', () => {
    const text = `${EMAIL} ${CF}`;
    const matches = scan(text).reverse();
    const snapshot = structuredClone(matches);
    const previous = new Map<string, string>();
    expect(mask(text, matches, previous).text).toBe('[EMAIL_1] [CODICE_FISCALE_1]');
    expect(matches).toEqual(snapshot);
    expect(previous.size).toBe(0);
  });

  it('rejects matches that do not describe the text', () => {
    const text = `mail ${EMAIL}`;
    const [match] = scan(text) as [Match];
    expect(() => mask(text, [{ ...match, start: match.start + 1 }])).toThrow(/does not match/);
    expect(() => mask(text, [{ ...match, end: text.length + 5 }])).toThrow(/out of bounds/);
    expect(() => mask(text, [match, match])).toThrow(/overlap/);
  });
});
