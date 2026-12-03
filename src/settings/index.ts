import { browser } from 'wxt/browser';
import { DETECTOR_IDS, type DetectorId, type Match } from '../detectors';

/**
 * What the user chose in the popup. Lives in `storage.local` only: `storage.sync` would
 * upload it to the browser vendor (CLAUDE.md, principle 1; enforced by ESLint).
 */
export interface Settings {
  /** The global switch: when paused, prompts are not scanned at all. */
  readonly paused: boolean;
  /** Stored as the *disabled* list so that a detector added in a later version starts on. */
  readonly disabledDetectors: readonly DetectorId[];
}

/**
 * Anonymous usage counters. Counts only: no values, no sites, no timestamps
 * (CLAUDE.md, principle 3).
 */
export interface Counters {
  /** Verified clicks on "Mask". */
  readonly masks: number;
  /** Items masked, per detector. */
  readonly byDetector: Readonly<Partial<Record<DetectorId, number>>>;
}

export const DEFAULT_SETTINGS: Settings = { paused: false, disabledDetectors: [] };
export const EMPTY_COUNTERS: Counters = { masks: 0, byDetector: {} };

const SETTINGS_KEY = 'settings';
const COUNTERS_KEY = 'counters';

const KNOWN_IDS: ReadonlySet<string> = new Set(DETECTOR_IDS);

function isDetectorId(value: unknown): value is DetectorId {
  return typeof value === 'string' && KNOWN_IDS.has(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

// Storage can hold data from an older version or be edited by hand in DevTools: anything
// unexpected falls back to the defaults instead of breaking the page.
export function parseSettings(raw: unknown): Settings {
  if (!isRecord(raw)) return DEFAULT_SETTINGS;
  const disabled = Array.isArray(raw.disabledDetectors)
    ? [...new Set(raw.disabledDetectors.filter(isDetectorId))]
    : [];
  return { paused: raw.paused === true, disabledDetectors: disabled };
}

export function parseCounters(raw: unknown): Counters {
  if (!isRecord(raw)) return EMPTY_COUNTERS;
  const byDetector: Partial<Record<DetectorId, number>> = {};
  if (isRecord(raw.byDetector)) {
    for (const [id, count] of Object.entries(raw.byDetector)) {
      if (isDetectorId(id) && isCount(count) && count > 0) byDetector[id] = count;
    }
  }
  return { masks: isCount(raw.masks) ? raw.masks : 0, byDetector };
}

export function enabledDetectors(settings: Settings): ReadonlySet<DetectorId> {
  const disabled = new Set(settings.disabledDetectors);
  return new Set(DETECTOR_IDS.filter((id) => !disabled.has(id)));
}

async function read<T>(key: string, parse: (raw: unknown) => T): Promise<T> {
  const stored: Record<string, unknown> = await browser.storage.local.get(key);
  return parse(stored[key]);
}

// Read-modify-write is not atomic in `storage`; chaining updates keeps one page (popup or
// tab) from losing its own writes. Two tabs masking in the same millisecond could still
// lose a count, which is acceptable for anonymous statistics.
let queue: Promise<unknown> = Promise.resolve();

function update<T>(
  key: string,
  parse: (raw: unknown) => T,
  change: (value: T) => T,
): Promise<void> {
  const next = queue.then(async () => {
    const value = change(await read(key, parse));
    await browser.storage.local.set({ [key]: value });
  });
  queue = next.catch(() => undefined);
  return next;
}

function watch<T>(
  key: string,
  parse: (raw: unknown) => T,
  callback: (value: T) => void,
): () => void {
  const listener = (changes: Record<string, { newValue?: unknown }>, area: string): void => {
    const change = changes[key];
    if (area === 'local' && change) callback(parse(change.newValue));
  };
  browser.storage.onChanged.addListener(listener);
  return () => {
    browser.storage.onChanged.removeListener(listener);
  };
}

export const getSettings = (): Promise<Settings> => read(SETTINGS_KEY, parseSettings);

/** Calls `callback` whenever the settings change, from any page. Returns an unsubscribe. */
export const watchSettings = (callback: (settings: Settings) => void): (() => void) =>
  watch(SETTINGS_KEY, parseSettings, callback);

export const setPaused = (paused: boolean): Promise<void> =>
  update(SETTINGS_KEY, parseSettings, (s) => ({ ...s, paused }));

export const setDetectorEnabled = (id: DetectorId, enabled: boolean): Promise<void> =>
  update(SETTINGS_KEY, parseSettings, (s) => {
    const others = s.disabledDetectors.filter((d) => d !== id);
    return { ...s, disabledDetectors: enabled ? others : [...others, id] };
  });

export const getCounters = (): Promise<Counters> => read(COUNTERS_KEY, parseCounters);

export const watchCounters = (callback: (counters: Counters) => void): (() => void) =>
  watch(COUNTERS_KEY, parseCounters, callback);

/** Takes the matches only to count them by type; their values are not stored. */
export function recordMasked(matches: readonly Match[]): Promise<void> {
  if (matches.length === 0) return Promise.resolve();
  return update(COUNTERS_KEY, parseCounters, (c) => {
    const byDetector = { ...c.byDetector };
    for (const { detectorId } of matches) {
      byDetector[detectorId] = (byDetector[detectorId] ?? 0) + 1;
    }
    return { masks: c.masks + 1, byDetector };
  });
}

export const resetCounters = (): Promise<void> =>
  update(COUNTERS_KEY, parseCounters, () => EMPTY_COUNTERS);
