import { describe, expect, it } from 'vitest';
import { partitaIva } from '../../src/detectors/partitaIva';
import { breakLastChar, withLuhn } from '../helpers/synthetic';

// Synthetic VAT numbers: invented 7-digit "matricola" + office code + computed check digit.
const VAT = withLuhn('1234567001'); // office 001
const VAT_OFFICE_120 = withLuhn('7654321120');

const find = (text: string) => partitaIva.find(text);
const values = (text: string) => find(text).map((m) => m.value);

describe('partitaIva', () => {
  it('has the expected id and label key', () => {
    expect(partitaIva.id).toBe('partitaIva');
    expect(partitaIva.label).toBe('detector_partitaIva');
  });

  it.each([
    ['P.IVA', `P.IVA ${VAT}`],
    ['P. IVA with colon', `P. IVA: ${VAT}`],
    ['piva lowercase', `piva ${VAT}`],
    ['Partita IVA with "n."', `Partita IVA n. ${VAT}`],
    ['VAT number', `VAT number: ${VAT}`],
  ])('detects the number after a keyword: %s', (_, text) => {
    const [match] = find(text);
    expect(match).toEqual({
      detectorId: 'partitaIva',
      start: text.length - VAT.length,
      end: text.length,
      value: VAT,
    });
  });

  it('detects the IT-prefixed form and includes the prefix', () => {
    expect(values(`fornitore IT${VAT_OFFICE_120} srl`)).toEqual([`IT${VAT_OFFICE_120}`]);
    expect(values(`fornitore IT ${VAT}`)).toEqual([`IT ${VAT}`]);
  });

  it('ignores a bare 11-digit number without context', () => {
    expect(find(`ordine numero ${VAT}`)).toEqual([]);
    expect(find(VAT)).toEqual([]);
  });

  it('ignores a keyword that is too far away', () => {
    expect(find(`P.IVA: vedi sotto, il numero del documento è ${VAT}`)).toEqual([]);
  });

  it('rejects a wrong check digit', () => {
    expect(find(`P.IVA ${breakLastChar(VAT)}`)).toEqual([]);
  });

  it.each([
    ['office 000', withLuhn('1234567000')],
    ['office 101', withLuhn('1234567101')],
    ['matricola all zeros', withLuhn('0000000001')],
  ])('rejects an invalid structure with a valid check digit: %s', (_, value) => {
    expect(find(`P.IVA ${value}`)).toEqual([]);
  });

  it('ignores numbers glued to other digits or letters', () => {
    expect(find(`P.IVA ${VAT}5`)).toEqual([]);
    expect(find(`P.IVA 9${VAT}`)).toEqual([]);
    expect(find(`P.IVA ${VAT}abc`)).toEqual([]);
  });
});
