import { describe, expect, it } from 'vitest';
import { DETECTORS, scan } from '../../src/detectors';
import { DETECTOR_IDS, type DetectorId } from '../../src/detectors/types';
import {
  base64UrlJson,
  fakeToken,
  filler,
  groupBy4,
  makeIban,
  withCfCheckChar,
  withLuhn,
} from '../helpers/synthetic';

const CF = withCfCheckChar('RSSMRA85T10A562');
const IBAN = groupBy4(makeIban('IT', 'X0542811101000000123456'));
const VAT = withLuhn('1234567001');
const CARD = '4111 1111 1111 1111';
const AWS = fakeToken('AKIA', 'IOSFODNN7EXAMPLE');
const JWT = `${base64UrlJson({ alg: 'HS256' })}.${base64UrlJson({ sub: 'x' })}.${filler(20)}`;

const SAMPLE = [
  `Ciao, sono Mario (CF ${CF}), scrivimi a mario.rossi@example.com`,
  `o chiama il 333 123 4567. IBAN: ${IBAN}, P.IVA ${VAT}.`,
  `Carta ${CARD}, chiave ${AWS}, token ${JWT}`,
].join('\n');

const ids = (text: string, enabled?: ReadonlySet<DetectorId>) =>
  scan(text, enabled ? { enabled } : {}).map((m) => m.detectorId);

function expectWellFormed(text: string): void {
  const matches = scan(text);
  matches.forEach((m, i) => {
    expect(text.slice(m.start, m.end)).toBe(m.value);
    const previous = matches[i - 1];
    if (previous) expect(m.start).toBeGreaterThanOrEqual(previous.end);
  });
}

describe('detector registry', () => {
  it('registers every detector once, in priority order', () => {
    expect(DETECTORS.map((d) => d.id)).toEqual([...DETECTOR_IDS]);
  });
});

describe('scan', () => {
  it('returns nothing for empty or harmless text', () => {
    expect(scan('')).toEqual([]);
    expect(scan('Riassumi questo articolo in tre punti, grazie. Costa 3000 euro.')).toEqual([]);
  });

  it('finds every kind of data in a realistic prompt, sorted by position', () => {
    expect(ids(SAMPLE)).toEqual([
      'codiceFiscale',
      'email',
      'phone',
      'iban',
      'partitaIva',
      'creditCard',
      'awsAccessKey',
      'jwt',
    ]);
    expectWellFormed(SAMPLE);
  });

  it('keeps only enabled detectors', () => {
    expect(ids(SAMPLE, new Set<DetectorId>(['email', 'iban']))).toEqual(['email', 'iban']);
    expect(ids(SAMPLE, new Set<DetectorId>())).toEqual([]);
  });

  describe('overlap resolution', () => {
    it('prefers the card over a phone-shaped fragment of it', () => {
      expect(ids('Amex 3782 822463 10005')).toEqual(['creditCard']);
    });

    it('prefers the email over digits inside it', () => {
      expect(ids('3331234567@example.com')).toEqual(['email']);
    });

    it('prefers the private key block over tokens inside it', () => {
      const block = `${fakeToken('-----BEGIN ', 'PRIVATE KEY', '-----')}\n${AWS}\n${fakeToken('-----END ', 'PRIVATE KEY', '-----')}`;
      expect(ids(block)).toEqual(['privateKey']);
    });

    it('never returns overlapping matches', () => {
      expectWellFormed(`${SAMPLE} ${SAMPLE}`);
      expectWellFormed(`${CARD}${CARD} ${IBAN}${IBAN} 333 123 4567 333 123 4567`);
    });
  });

  it('scans 10k characters in under 5 ms (median of 21 runs)', () => {
    const text = (SAMPLE + '\nTesto normale senza dati sensibili, solo parole. ')
      .repeat(40)
      .slice(0, 10_000);
    scan(text); // warm-up (regex compilation, JIT)
    const timings: number[] = [];
    for (let i = 0; i < 21; i++) {
      const start = performance.now();
      scan(text);
      timings.push(performance.now() - start);
    }
    timings.sort((a, b) => a - b);
    expect(timings[10]).toBeLessThan(5);
  });

  // Pathological inputs: a regex with catastrophic backtracking would take seconds here.
  it.each([
    ['long local part without domain', `${'a.'.repeat(25_000)}@`],
    ['long digit run', '1 '.repeat(25_000)],
    ['long uppercase run', 'A'.repeat(50_000)],
    [
      'many unterminated key headers',
      `${fakeToken('-----BEGIN ', 'PRIVATE KEY', '-----')}\n`.repeat(1_000),
    ],
    ['many JWT-like fragments', 'eyJ.eyJ.'.repeat(10_000)],
    ['long token-like run', `sk-proj-${'-'.repeat(50_000)}`],
  ])('stays fast on adversarial input: %s', (_, text) => {
    const start = performance.now();
    scan(text);
    expect(performance.now() - start).toBeLessThan(200);
  });
});
