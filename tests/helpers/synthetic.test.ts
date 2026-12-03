import { describe, expect, it } from 'vitest';
import { groupBy4, makeIban, withCfCheckChar, withLuhn } from './synthetic';

// Pins the generators to independently published examples, so the detector tests built
// on top of them are trustworthy.
describe('synthetic data generators', () => {
  it('computes the codice fiscale check character (Wikipedia example)', () => {
    // https://it.wikipedia.org/wiki/Codice_fiscale — fictional "Mario Rossi"
    expect(withCfCheckChar('RSSMRA85T10A562')).toBe('RSSMRA85T10A562S');
  });

  it('computes IBAN check digits (ECBS / Wikipedia examples)', () => {
    // https://en.wikipedia.org/wiki/International_Bank_Account_Number
    expect(makeIban('GB', 'WEST12345698765432')).toBe('GB82WEST12345698765432');
    expect(makeIban('DE', '370400440532013000')).toBe('DE89370400440532013000');
    expect(makeIban('IT', 'X0542811101000000123456')).toBe('IT60X0542811101000000123456');
  });

  it('computes Luhn check digits (payment-processor test cards)', () => {
    expect(withLuhn('411111111111111')).toBe('4111111111111111');
    expect(withLuhn('555555555555444')).toBe('5555555555554444');
    expect(withLuhn('37828224631000')).toBe('378282246310005');
  });

  it('groups by 4', () => {
    expect(groupBy4('IT60X0542811101000000123456')).toBe('IT60 X054 2811 1010 0000 0123 456');
  });
});
