import { describe, expect, it } from 'vitest';
import { creditCard } from '../../src/detectors/creditCard';
import { breakLastChar, withLuhn } from '../helpers/synthetic';

// Public test numbers published by payment processors, or synthetic Luhn-completed ones.
const VISA = '4111111111111111';
const VISA_13 = withLuhn('422222222222');
const MASTERCARD = '5555555555554444';
const MASTERCARD_2_SERIES = withLuhn('222300000000000');
const AMEX = '378282246310005';
const DISCOVER = withLuhn('601111111111111');
const JCB = withLuhn('353011133330000');
const DINERS = withLuhn('3056930902590');
const UNIONPAY = withLuhn('620000000000000');

const find = (text: string) => creditCard.find(text);
const values = (text: string) => find(text).map((m) => m.value);

describe('creditCard', () => {
  it('has the expected id and label key', () => {
    expect(creditCard.id).toBe('creditCard');
    expect(creditCard.label).toBe('detector_creditCard');
  });

  it.each([
    ['Visa', VISA],
    ['Visa 13 digits', VISA_13],
    ['Mastercard', MASTERCARD],
    ['Mastercard 2-series', MASTERCARD_2_SERIES],
    ['Amex', AMEX],
    ['Discover', DISCOVER],
    ['JCB', JCB],
    ['Diners', DINERS],
    ['UnionPay', UNIONPAY],
  ])('detects %s', (_, value) => {
    expect(find(value)).toEqual([{ detectorId: 'creditCard', start: 0, end: value.length, value }]);
  });

  it.each([
    ['spaces', '4111 1111 1111 1111'],
    ['dashes', '4111-1111-1111-1111'],
    ['Amex 4-6-5', '3782 822463 10005'],
  ])('detects formatted numbers: %s', (_, value) => {
    expect(values(`carta ${value} ok`)).toEqual([value]);
  });

  it('reports the exact position inside a sentence', () => {
    const text = `Pagamento con ${MASTERCARD}, scadenza 12/29.`;
    const [match] = find(text);
    expect(match && text.slice(match.start, match.end)).toBe(MASTERCARD);
  });

  it('still finds the card when a CVV or year follows', () => {
    expect(values('4111 1111 1111 1111 123')).toEqual(['4111 1111 1111 1111']);
    expect(values(`${AMEX} 2029`)).toEqual([AMEX]);
  });

  it('finds several cards', () => {
    expect(values(`${VISA} e ${AMEX}`)).toEqual([VISA, AMEX]);
  });

  it('rejects numbers that fail the Luhn check', () => {
    expect(find(breakLastChar(VISA))).toEqual([]);
  });

  it('rejects Luhn-valid numbers with an unknown issuer prefix or length', () => {
    expect(find(withLuhn('999999999999999'))).toEqual([]);
    expect(find(withLuhn('123456789012345'))).toEqual([]);
    expect(find(withLuhn('41111111111111'))).toEqual([]); // Visa with 15 digits
    expect(find(withLuhn('37828224631000'.slice(0, 13)))).toEqual([]); // Amex with 14
  });

  it('rejects too short and too long sequences', () => {
    expect(find(withLuhn('41111111111'))).toEqual([]); // 12 digits
    expect(find(withLuhn('4111111111111111111'))).toEqual([]); // 20 digits
  });

  it('ignores numbers glued to letters or other digits', () => {
    expect(find(`A${VISA}`)).toEqual([]);
    expect(find(`${VISA}B`)).toEqual([]);
  });
});
