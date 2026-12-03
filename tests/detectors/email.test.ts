import { describe, expect, it } from 'vitest';
import { email } from '../../src/detectors/email';

// Only RFC 2606 reserved domains (example.com / example.org) are used.
const find = (text: string) => email.find(text);
const values = (text: string) => find(text).map((m) => m.value);

describe('email', () => {
  it('has the expected id and label key', () => {
    expect(email.id).toBe('email');
    expect(email.label).toBe('detector_email');
  });

  it.each([
    'mario.rossi@example.com',
    'm.rossi+ai@example.org',
    'MARIO_ROSSI@EXAMPLE.COM',
    'user%tag@mail.sub.example.com',
    'a-b@example-mail.example.com',
  ])('detects %s', (value) => {
    expect(find(value)).toEqual([{ detectorId: 'email', start: 0, end: value.length, value }]);
  });

  it('excludes surrounding punctuation', () => {
    expect(values('Scrivi a mario.rossi@example.com.')).toEqual(['mario.rossi@example.com']);
    expect(values('<mario@example.org>, (luca@example.com)')).toEqual([
      'mario@example.org',
      'luca@example.com',
    ]);
  });

  it('reports the exact position inside a sentence', () => {
    const text = 'Contatto: anna@example.com grazie';
    const [match] = find(text);
    expect(match && text.slice(match.start, match.end)).toBe('anna@example.com');
  });

  it.each([
    ['missing local part', '@example.com'],
    ['missing domain', 'mario@'],
    ['no top-level domain', 'mario@localhost'],
    ['one-letter TLD', 'mario@example.c'],
    ['digit in TLD', 'mario@example.c0m'],
    ['double dot in local part', 'mario..rossi@example.com'],
    ['leading dot in local part', '.mario@example.com'],
    ['label starting with a hyphen', 'mario@-example.com'],
  ])('rejects %s', (_, value) => {
    expect(values(value)).toEqual([]);
  });

  it('rejects a local part longer than 64 characters', () => {
    expect(find(`${'a'.repeat(65)}@example.com`)).toEqual([]);
  });
});
