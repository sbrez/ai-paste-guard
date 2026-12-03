import type { BannerState, BannerView, DetectorCount } from '../guard/promptGuard';
import bannerCss from './banner.css?inline';
import { t } from './i18n';

export interface BannerHandlers {
  readonly onMask: () => void;
  readonly onDismiss: () => void;
  readonly onClose: () => void;
}

const GAP_PX = 8;
const MAX_WIDTH_PX = 720;
const SVG_NS = 'http://www.w3.org/2000/svg';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: { className?: string; text?: string } = {},
  ...children: Node[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (props.className) node.className = props.className;
  if (props.text !== undefined) node.textContent = props.text;
  node.append(...children);
  return node;
}

function button(label: string, onClick: () => void, primary = false): HTMLButtonElement {
  const b = el('button', { className: primary ? 'primary' : '', text: label });
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

function shieldIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('fill', 'currentColor');
  path.setAttribute(
    'd',
    'M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5l-8-3Zm-1 6h2v6h-2V8Zm0 8h2v2h-2v-2Z',
  );
  svg.append(path);
  return svg;
}

function chips(counts: readonly DetectorCount[]): HTMLUListElement {
  return el(
    'ul',
    { className: 'chips' },
    ...counts.map(({ detectorId, count }) =>
      el('li', {
        text: count > 1 ? `${t(`detector_${detectorId}`)} ×${count}` : t(`detector_${detectorId}`),
      }),
    ),
  );
}

async function copyText(text: string, field: HTMLTextAreaElement, trigger: HTMLButtonElement) {
  try {
    await navigator.clipboard.writeText(text);
    trigger.textContent = t('banner_copied');
  } catch {
    // Clipboard API refused (e.g. page not focused): select the text for a manual copy.
    field.focus();
    field.select();
  }
}

function content(state: BannerState, handlers: BannerHandlers): HTMLElement | null {
  switch (state.kind) {
    case 'hidden':
      return null;
    case 'found':
      return el(
        'div',
        { className: 'card' },
        shieldIcon(),
        el(
          'div',
          { className: 'body' },
          el('p', { className: 'title', text: t('banner_found_title') }),
          chips(state.counts),
          el('p', { className: 'note', text: t('banner_local_note') }),
        ),
        el(
          'div',
          { className: 'actions' },
          button(t('banner_mask'), handlers.onMask, true),
          button(t('banner_dismiss'), handlers.onDismiss),
        ),
      );
    case 'masked':
      return el(
        'div',
        { className: 'card' },
        shieldIcon(),
        el(
          'div',
          { className: 'body' },
          el('p', { className: 'title', text: t('banner_masked_title', String(state.count)) }),
          el('p', { className: 'text', text: t('banner_masked_text') }),
        ),
        el('div', { className: 'actions' }, button(t('banner_close'), handlers.onClose)),
      );
    case 'failed': {
      const field = el('textarea');
      field.readOnly = true;
      field.value = state.maskedText;
      field.setAttribute('aria-label', t('banner_failed_field'));
      const copy = button(
        t('banner_copy'),
        () => void copyText(state.maskedText, field, copy),
        true,
      );
      return el(
        'div',
        { className: 'card' },
        shieldIcon(),
        el(
          'div',
          { className: 'body' },
          el('p', { className: 'title', text: t('banner_failed_title') }),
          el('p', { className: 'text', text: t('banner_failed_text') }),
          field,
        ),
        el('div', { className: 'actions' }, copy, button(t('banner_close'), handlers.onClose)),
      );
    }
  }
}

/** Places the banner just above the prompt input (or at the bottom if it is off-screen). */
function position(host: HTMLElement, anchor: DOMRect | undefined): void {
  const width = Math.min(
    anchor?.width ?? MAX_WIDTH_PX,
    MAX_WIDTH_PX,
    window.innerWidth - 2 * GAP_PX,
  );
  const left = anchor ? anchor.left + (anchor.width - width) / 2 : (window.innerWidth - width) / 2;
  const top = anchor && anchor.top > 0 ? anchor.top : window.innerHeight;
  // Set through the CSSOM, which page CSPs do not restrict (unlike style attributes in HTML).
  Object.assign(host.style, {
    position: 'fixed',
    zIndex: '2147483647',
    left: `${Math.max(GAP_PX, left)}px`,
    bottom: `${window.innerHeight - top + GAP_PX}px`,
    width: `${width}px`,
  });
}

/** Keystrokes typed in the banner must not reach the site's keyboard shortcuts. */
const ISOLATED_EVENTS = ['keydown', 'keyup', 'keypress'] as const;

/**
 * In-page banner, isolated in a Shadow DOM so the site's CSS cannot restyle it.
 *
 * The root is `open`: the banner never shows detected values (only their types), and the
 * page already has the prompt text, so `closed` would protect nothing while making the
 * banner unreachable for end-to-end tests.
 *
 * Built by hand rather than with WXT's `createShadowRootUi`, which bundles `fetch` calls
 * we never use: this way the shipped code contains no network API at all (checked by
 * tests/manifest/manifest.test.ts).
 */
export function createBanner(handlers: BannerHandlers): BannerView {
  // A hyphenated (custom element) name is required for attachShadow on a non-standard tag.
  const host = document.createElement('ai-paste-guard-banner');
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  // `all: initial` stops inherited page styles (font, color, …) from leaking in.
  style.textContent = `:host { all: initial; }\n${bannerCss}`;
  const container = document.createElement('div');
  shadow.append(style, container);
  for (const type of ISOLATED_EVENTS) {
    shadow.addEventListener(type, (event) => {
      event.stopPropagation();
    });
  }
  // Not the `hidden` attribute: `:host { all: initial }` would override its UA style.
  const setVisible = (visible: boolean): void => {
    host.style.display = visible ? 'block' : 'none';
  };
  setVisible(false);
  document.body.append(host);

  return {
    render(state, anchor) {
      const card = content(state, handlers);
      setVisible(card !== null);
      if (!card) {
        container.replaceChildren();
        return;
      }
      card.dataset.kind = state.kind;
      // Polite live region: screen readers announce changes without interrupting typing.
      card.setAttribute('role', 'status');
      card.setAttribute('aria-live', 'polite');
      container.replaceChildren(card);
      position(host, anchor);
    },
    destroy() {
      host.remove();
    },
  };
}
