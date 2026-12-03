import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DETECTORS } from '../src/detectors';

type Messages = Record<string, { message: string }>;

const LOCALES = ['en', 'it'] as const;
const load = (locale: string): Messages =>
  JSON.parse(
    readFileSync(new URL(`../public/_locales/${locale}/messages.json`, import.meta.url), 'utf8'),
  ) as Messages;
const messages = Object.fromEntries(LOCALES.map((l) => [l, load(l)]));

describe('i18n', () => {
  it('has the same keys in every locale', () => {
    expect(Object.keys(messages.it ?? {}).sort()).toEqual(Object.keys(messages.en ?? {}).sort());
  });

  it.each(LOCALES)('has a non-empty label for every detector in "%s"', (locale) => {
    for (const detector of DETECTORS) {
      expect(messages[locale]?.[detector.label]?.message, detector.label).toBeTruthy();
    }
  });
});
