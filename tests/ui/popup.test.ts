// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DETECTOR_IDS, type DetectorId } from '../../src/detectors';
import { DEFAULT_SETTINGS, EMPTY_COUNTERS, type Counters, type Settings } from '../../src/settings';
import { DETECTOR_GROUPS, renderPopup, type PopupStore } from '../../src/ui/popup';

// Keys instead of translations: assertions stay independent of the copy.
vi.mock('../../src/ui/i18n', () => ({ t: (key: string) => key }));

/** In-memory store that notifies watchers like storage.onChanged does. */
class FakeStore implements PopupStore {
  settings: Settings = DEFAULT_SETTINGS;
  counters: Counters = EMPTY_COUNTERS;
  failWrites = false;
  private settingsWatchers = new Set<(s: Settings) => void>();
  private counterWatchers = new Set<(c: Counters) => void>();

  getSettings = (): Promise<Settings> => Promise.resolve(this.settings);
  getCounters = (): Promise<Counters> => Promise.resolve(this.counters);
  setPaused = (paused: boolean): Promise<void> => this.writeSettings({ ...this.settings, paused });
  setDetectorEnabled = (id: DetectorId, enabled: boolean): Promise<void> => {
    const others = this.settings.disabledDetectors.filter((d) => d !== id);
    return this.writeSettings({
      ...this.settings,
      disabledDetectors: enabled ? others : [...others, id],
    });
  };
  resetCounters = (): Promise<void> => {
    this.emitCounters(EMPTY_COUNTERS);
    return Promise.resolve();
  };
  watchSettings = (cb: (s: Settings) => void): (() => void) => {
    this.settingsWatchers.add(cb);
    return () => this.settingsWatchers.delete(cb);
  };
  watchCounters = (cb: (c: Counters) => void): (() => void) => {
    this.counterWatchers.add(cb);
    return () => this.counterWatchers.delete(cb);
  };

  emitCounters(counters: Counters): void {
    this.counters = counters;
    for (const cb of this.counterWatchers) cb(counters);
  }

  private writeSettings(settings: Settings): Promise<void> {
    if (this.failWrites) return Promise.reject(new Error('quota'));
    this.settings = settings;
    for (const cb of this.settingsWatchers) cb(settings);
    return Promise.resolve();
  }
}

let store: FakeStore;
let root: HTMLElement;

function $<T extends Element>(selector: string, type: abstract new () => T): T {
  const found = root.querySelector(selector);
  if (!(found instanceof type)) throw new Error(`missing ${selector}`);
  return found;
}
const input = (selector: string): HTMLInputElement => $(selector, HTMLInputElement);
const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const click = async (selector: string): Promise<void> => {
  $(selector, HTMLElement).click();
  await tick();
};

beforeEach(() => {
  store = new FakeStore();
  root = document.createElement('main');
  document.body.replaceChildren(root);
});

describe('DETECTOR_GROUPS', () => {
  it('lists every detector exactly once', () => {
    const grouped: string[] = DETECTOR_GROUPS.flatMap((g) => g.ids);
    expect(grouped.sort()).toEqual([...DETECTOR_IDS].sort());
  });
});

describe('renderPopup', () => {
  it('shows protection on and every detector enabled by default', async () => {
    await renderPopup(root, store);
    expect(input('#paused').checked).toBe(true);
    expect(input('#paused').getAttribute('role')).toBe('switch');
    expect($('.status', HTMLElement).textContent).toBe('popup_status_active');
    for (const id of DETECTOR_IDS) expect(input(`#detector-${id}`).checked).toBe(true);
    // Every switch has a visible, associated label.
    for (const input of root.querySelectorAll('input')) {
      expect(root.querySelector(`label[for="${input.id}"]`)?.textContent).toBeTruthy();
    }
  });

  it('pauses: stores it, greys out the detectors and swaps the icon', async () => {
    await renderPopup(root, store);
    await click('#paused');
    expect(store.settings.paused).toBe(true);
    expect($('.status', HTMLElement).textContent).toBe('popup_status_paused');
    expect(input('#detector-email').disabled).toBe(true);
    expect($('header img', HTMLImageElement).src).toContain('/icons/paused/');

    await click('#paused');
    expect(store.settings.paused).toBe(false);
    expect(input('#detector-email').disabled).toBe(false);
  });

  it('toggles a single detector', async () => {
    await renderPopup(root, store);
    await click('#detector-phone');
    expect(store.settings.disabledDetectors).toEqual(['phone']);
    await click('#detector-phone');
    expect(store.settings.disabledDetectors).toEqual([]);
  });

  it('reverts a switch when saving fails', async () => {
    await renderPopup(root, store);
    store.failWrites = true;
    await click('#detector-email');
    await tick();
    expect(input('#detector-email').checked).toBe(true);
  });

  it('shows counters, sorted, and updates them live', async () => {
    store.counters = { masks: 2, byDetector: { email: 1, iban: 3 } };
    await renderPopup(root, store);
    const values = (): (string | null)[] =>
      [...root.querySelectorAll('.stats dd')].map((d) => d.textContent);
    expect(values()).toEqual(['2', '4']);
    expect([...root.querySelectorAll('.breakdown li')].map((li) => li.textContent)).toEqual([
      'detector_iban3',
      'detector_email1',
    ]);
    expect($('p.muted', HTMLElement).hidden).toBe(true);

    store.emitCounters({ masks: 3, byDetector: { email: 2, iban: 3 } });
    expect(values()).toEqual(['3', '5']);
  });

  it('resets counters and shows the empty state', async () => {
    store.counters = { masks: 1, byDetector: { phone: 1 } };
    await renderPopup(root, store);
    await click('button');
    expect(store.counters).toEqual(EMPTY_COUNTERS);
    expect($('p.muted', HTMLElement).hidden).toBe(false);
    expect($('button', HTMLButtonElement).disabled).toBe(true);
  });

  it('reflects settings changed elsewhere and stops watching when disposed', async () => {
    const dispose = await renderPopup(root, store);
    await store.setDetectorEnabled('iban', false);
    expect(input('#detector-iban').checked).toBe(false);
    dispose();
    await store.setDetectorEnabled('iban', true);
    expect(input('#detector-iban').checked).toBe(false);
  });
});
