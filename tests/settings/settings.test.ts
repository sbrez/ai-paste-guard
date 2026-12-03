import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import type { Match } from '../../src/detectors';
import {
  DEFAULT_SETTINGS,
  EMPTY_COUNTERS,
  enabledDetectors,
  getCounters,
  getSettings,
  parseCounters,
  parseSettings,
  recordMasked,
  resetCounters,
  setDetectorEnabled,
  setPaused,
  watchCounters,
  watchSettings,
} from '../../src/settings';

vi.mock('wxt/browser', () => ({ browser: fakeBrowser }));

const match = (detectorId: Match['detectorId'], value: string): Match => ({
  detectorId,
  start: 0,
  end: value.length,
  value,
});

beforeEach(() => {
  fakeBrowser.reset();
});

describe('parseSettings', () => {
  it('falls back to defaults for missing or malformed data', () => {
    expect(parseSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('nope')).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ paused: 'yes', disabledDetectors: 'email' })).toEqual(DEFAULT_SETTINGS);
  });

  it('keeps only known detector ids, once each', () => {
    expect(
      parseSettings({ paused: true, disabledDetectors: ['email', 'removedDetector', 'email', 3] }),
    ).toEqual({ paused: true, disabledDetectors: ['email'] });
  });
});

describe('parseCounters', () => {
  it('falls back to zero for missing or malformed data', () => {
    expect(parseCounters(undefined)).toEqual(EMPTY_COUNTERS);
    expect(parseCounters({ masks: -1, byDetector: [] })).toEqual(EMPTY_COUNTERS);
    expect(parseCounters({ masks: 1.5, byDetector: null })).toEqual(EMPTY_COUNTERS);
  });

  it('keeps only positive integer counts for known detectors', () => {
    expect(
      parseCounters({ masks: 2, byDetector: { iban: 3, email: -1, phone: 'x', removed: 4 } }),
    ).toEqual({ masks: 2, byDetector: { iban: 3 } });
  });
});

describe('settings storage', () => {
  it('starts with every detector enabled and protection on', async () => {
    const settings = await getSettings();
    expect(settings).toEqual(DEFAULT_SETTINGS);
    expect(enabledDetectors(settings).size).toBe(12);
  });

  it('persists toggles in storage.local only', async () => {
    await setDetectorEnabled('email', false);
    await setDetectorEnabled('phone', false);
    await setDetectorEnabled('email', true);
    await setPaused(true);

    const settings = await getSettings();
    expect(settings).toEqual({ paused: true, disabledDetectors: ['phone'] });
    expect(enabledDetectors(settings).has('phone')).toBe(false);
    expect(enabledDetectors(settings).has('email')).toBe(true);
    expect(await fakeBrowser.storage.sync.get()).toEqual({});
  });

  it('notifies watchers with parsed settings until unsubscribed', async () => {
    const seen: unknown[] = [];
    const unwatch = watchSettings((s) => seen.push(s));
    await setPaused(true);
    unwatch();
    await setPaused(false);
    expect(seen).toEqual([{ paused: true, disabledDetectors: [] }]);
  });
});

describe('counters', () => {
  it('counts masking actions and items per detector, never the values', async () => {
    await recordMasked([match('iban', 'IT60X0542811101000000123456'), match('email', 'a@b.it')]);
    await recordMasked([match('iban', 'DE89370400440532013000')]);

    expect(await getCounters()).toEqual({ masks: 2, byDetector: { iban: 2, email: 1 } });
    const raw = JSON.stringify(await fakeBrowser.storage.local.get());
    expect(raw).not.toContain('IT60');
    expect(raw).not.toContain('a@b.it');
  });

  it('serializes concurrent updates from the same page', async () => {
    await Promise.all([
      recordMasked([match('email', 'a@b.it')]),
      recordMasked([match('email', 'c@d.it')]),
    ]);
    expect(await getCounters()).toEqual({ masks: 2, byDetector: { email: 2 } });
  });

  it('resets and notifies watchers', async () => {
    await recordMasked([match('phone', '3331234567')]);
    const seen: unknown[] = [];
    const unwatch = watchCounters((c) => seen.push(c));
    await resetCounters();
    unwatch();
    expect(await getCounters()).toEqual(EMPTY_COUNTERS);
    expect(seen).toEqual([EMPTY_COUNTERS]);
  });

  it('does nothing for an empty mask', async () => {
    await recordMasked([]);
    expect(await fakeBrowser.storage.local.get()).toEqual({});
  });
});
