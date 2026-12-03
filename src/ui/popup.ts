import { DETECTOR_IDS, type DetectorId } from '../detectors';
import type { Counters, Settings } from '../settings';
import { el } from './dom';
import { t } from './i18n';

/** Popup sections. Every detector must appear in exactly one group (tested). */
export const DETECTOR_GROUPS = [
  { title: 'popup_group_personal', ids: ['codiceFiscale', 'email', 'phone'] },
  { title: 'popup_group_financial', ids: ['iban', 'creditCard', 'partitaIva'] },
  {
    title: 'popup_group_secrets',
    ids: ['privateKey', 'jwt', 'anthropicApiKey', 'openaiApiKey', 'githubToken', 'awsAccessKey'],
  },
] as const satisfies readonly { title: string; ids: readonly DetectorId[] }[];

/** What the popup needs from src/settings; injectable for tests. */
export interface PopupStore {
  getSettings(): Promise<Settings>;
  getCounters(): Promise<Counters>;
  setPaused(paused: boolean): Promise<void>;
  setDetectorEnabled(id: DetectorId, enabled: boolean): Promise<void>;
  resetCounters(): Promise<void>;
  watchSettings(callback: (settings: Settings) => void): () => void;
  watchCounters(callback: (counters: Counters) => void): () => void;
}

/** A native checkbox shown as a switch: keyboard and screen-reader support come for free. */
function toggle(id: string, label: string, onChange: (checked: boolean) => void) {
  const input = el('input', { className: 'switch' });
  input.type = 'checkbox';
  input.id = id;
  input.setAttribute('role', 'switch');
  input.addEventListener('change', () => {
    onChange(input.checked);
  });
  const text = el('label', { text: label });
  text.htmlFor = id;
  return { input, row: el('div', { className: 'toggle' }, text, input) };
}

/**
 * Builds the popup into `root` and keeps it in sync with storage, so it also reflects
 * changes made elsewhere (e.g. a mask in a tab while the popup is open).
 * Returns a function that stops watching.
 */
export async function renderPopup(root: HTMLElement, store: PopupStore): Promise<() => void> {
  // A failed write leaves storage unchanged: re-read it so the UI never shows a state
  // that is not actually in effect.
  const resync = (): void => {
    store.getSettings().then(applySettings, () => undefined);
  };

  const power = toggle('paused', t('popup_protection'), (on) => {
    store.setPaused(!on).catch(resync);
  });
  const status = el('p', { className: 'status' });
  status.setAttribute('aria-live', 'polite');

  const detectorInputs = new Map<DetectorId, HTMLInputElement>();
  const groups = DETECTOR_GROUPS.map((group) => {
    const fieldset = el('fieldset', {}, el('legend', { text: t(group.title) }));
    for (const id of group.ids) {
      const { input, row } = toggle(`detector-${id}`, t(`detector_${id}`), (on) => {
        store.setDetectorEnabled(id, on).catch(resync);
      });
      detectorInputs.set(id, input);
      fieldset.append(row);
    }
    return fieldset;
  });

  const masks = el('dd');
  const items = el('dd');
  const breakdown = el('ul', { className: 'breakdown' });
  const empty = el('p', { className: 'muted', text: t('popup_stats_empty') });
  const reset = el('button', { text: t('popup_reset') });
  reset.type = 'button';
  reset.addEventListener('click', () => {
    store.resetCounters().catch(() => undefined);
  });

  const logo = el('img');
  logo.alt = '';
  logo.width = logo.height = 24;

  root.replaceChildren(
    el('header', {}, logo, el('h1', { text: t('extName') })),
    el('section', { className: 'power' }, power.row, status),
    el('section', {}, el('h2', { text: t('popup_detectors_title') }), ...groups),
    el(
      'section',
      {},
      el('h2', { text: t('popup_stats_title') }),
      el(
        'dl',
        { className: 'stats' },
        el('div', {}, el('dt', { text: t('popup_stats_masks') }), masks),
        el('div', {}, el('dt', { text: t('popup_stats_items') }), items),
      ),
      breakdown,
      empty,
      reset,
    ),
    el('footer', { className: 'muted', text: t('popup_privacy_note') }),
  );

  function applySettings(settings: Settings): void {
    power.input.checked = !settings.paused;
    status.textContent = t(settings.paused ? 'popup_status_paused' : 'popup_status_active');
    root.classList.toggle('paused', settings.paused);
    logo.src = `/icons/${settings.paused ? 'paused' : 'active'}/48.png`;
    const disabled = new Set(settings.disabledDetectors);
    for (const [id, input] of detectorInputs) {
      input.checked = !disabled.has(id);
      input.disabled = settings.paused;
    }
  }

  function applyCounters(counters: Counters): void {
    const perDetector = DETECTOR_IDS.map((id) => [id, counters.byDetector[id] ?? 0] as const)
      .filter(([, n]) => n > 0)
      .sort((a, b) => b[1] - a[1]);
    masks.textContent = String(counters.masks);
    items.textContent = String(perDetector.reduce((sum, [, n]) => sum + n, 0));
    breakdown.replaceChildren(
      ...perDetector.map(([id, n]) =>
        el(
          'li',
          {},
          el('span', { text: t(`detector_${id}`) }),
          el('span', { className: 'count', text: String(n) }),
        ),
      ),
    );
    empty.hidden = perDetector.length > 0;
    breakdown.hidden = perDetector.length === 0;
    reset.disabled = counters.masks === 0 && perDetector.length === 0;
  }

  const [settings, counters] = await Promise.all([store.getSettings(), store.getCounters()]);
  applySettings(settings);
  applyCounters(counters);

  const unwatchSettings = store.watchSettings(applySettings);
  const unwatchCounters = store.watchCounters(applyCounters);
  return () => {
    unwatchSettings();
    unwatchCounters();
  };
}
