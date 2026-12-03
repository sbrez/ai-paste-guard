import { describe, expect, it } from 'vitest';
import { phone } from '../../src/detectors/phone';

// Foreign numbers use ranges reserved for fiction (Ofcom 020 7946 0xxx, NANP 555-01xx);
// Italian ones are invented.
const find = (text: string) => phone.find(text);
const values = (text: string) => find(text).map((m) => m.value);

describe('phone', () => {
  it('has the expected id and label key', () => {
    expect(phone.id).toBe('phone');
    expect(phone.label).toBe('detector_phone');
  });

  it.each([
    '333 123 4567',
    '3331234567',
    '333-123-4567',
    '333.123.4567',
    '+39 333 1234567',
    '+393331234567',
    '0039 333 1234567',
  ])('detects the Italian mobile number %s', (value) => {
    expect(find(value)).toEqual([{ detectorId: 'phone', start: 0, end: value.length, value }]);
  });

  it.each(['02 1234567', '06-12345678', '0471/123456', '(02) 12345678', '+39 02 1234567'])(
    'detects the Italian landline number %s',
    (value) => {
      expect(values(value)).toEqual([value]);
    },
  );

  it.each(['+44 20 7946 0958', '+1 (415) 555-0100', '+33 1 23 45 67 89'])(
    'detects the international number %s',
    (value) => {
      expect(values(value)).toEqual([value]);
    },
  );

  it('reports the exact position inside a sentence', () => {
    const text = 'Chiamami al 333 123 4567, dopo le 18.';
    const [match] = find(text);
    expect(match && text.slice(match.start, match.end)).toBe('333 123 4567');
  });

  it('finds several numbers', () => {
    expect(values('casa 02 1234567, cell +39 333 1234567')).toEqual([
      '02 1234567',
      '+39 333 1234567',
    ]);
  });

  it.each([
    ['landline without separator (too ambiguous)', '0212345678'],
    ['foreign number without +', '4420 7946 0958'],
    ['+39 with an invalid national prefix', '+39 123 4567890'],
    ['too few digits', '+44 1234'],
    ['too many digits', '+1 2345 6789 0123 4567'],
    ['short mobile', '333 12345'],
    ['postcode', '20121 Milano'],
    ['amount', '3000 euro'],
    ['date', '15/03/2024'],
  ])('ignores %s', (_, text) => {
    expect(find(text)).toEqual([]);
  });

  it('ignores numbers glued to letters or digits', () => {
    expect(find('abc3331234567')).toEqual([]);
    expect(find('3331234567xyz')).toEqual([]);
    expect(find('93331234567')).toEqual([]);
  });
});
