// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DetectorId, Match } from '../../src/detectors';
import {
  PromptGuard,
  type BannerState,
  type BannerView,
  type Highlighter,
} from '../../src/guard/promptGuard';
import { groupBy4, makeIban } from '../helpers/synthetic';

const IBAN = groupBy4(makeIban('IT', 'X0542811101000000123456'));
const IBAN_2 = makeIban('DE', '370400440532013000');
const EMAIL = 'mario.rossi@example.com';

class FakeBanner implements BannerView {
  states: BannerState[] = [];
  get last(): BannerState | undefined {
    return this.states.at(-1);
  }
  render(state: BannerState): void {
    this.states.push(state);
  }
  destroy(): void {
    this.states.push({ kind: 'hidden' });
  }
}

class FakeHighlighter implements Highlighter {
  ranges: Range[] = [];
  show(ranges: Range[]): void {
    this.ranges = ranges;
  }
  clear(): void {
    this.ranges = [];
  }
}

let banner: FakeBanner;
let highlighter: FakeHighlighter;
let guard: PromptGuard | undefined;

function setup(
  input: HTMLElement,
  options: { enabled?: ReadonlySet<DetectorId>; onMasked?: (m: readonly Match[]) => void } = {},
  replace?: () => Promise<boolean>,
): PromptGuard {
  guard = new PromptGuard(
    input,
    { banner, highlighter, ...(replace && { replace }) },
    {
      debounceMs: 10,
      maskedNoticeMs: 50,
      ...options,
    },
  );
  guard.start();
  return guard;
}

function textarea(value = ''): HTMLTextAreaElement {
  const el = document.createElement('textarea');
  el.value = value;
  document.body.append(el);
  return el;
}

function type(el: HTMLTextAreaElement, value: string): void {
  el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

beforeEach(() => {
  document.body.innerHTML = '';
  banner = new FakeBanner();
  highlighter = new FakeHighlighter();
});

afterEach(() => {
  guard?.stop();
  guard = undefined;
});

describe('PromptGuard', () => {
  it('reports sensitive data after the user stops typing', async () => {
    const el = textarea();
    setup(el);
    type(el, `IBAN ${IBAN} e mail ${EMAIL}, IBAN ${IBAN_2}`);
    await vi.waitFor(() => {
      expect(banner.last).toEqual({
        kind: 'found',
        counts: [
          { detectorId: 'iban', count: 2 },
          { detectorId: 'email', count: 1 },
        ],
      });
    });
  });

  it('stays hidden for harmless text and hides again when data is removed', async () => {
    const el = textarea();
    setup(el);
    type(el, `mail ${EMAIL}`);
    await vi.waitFor(() => {
      expect(banner.last?.kind).toBe('found');
    });
    type(el, 'nessun dato');
    await vi.waitFor(() => {
      expect(banner.last).toEqual({ kind: 'hidden' });
    });
  });

  it('scans existing text on start', () => {
    setup(textarea(`mail ${EMAIL}`));
    expect(banner.last?.kind).toBe('found');
  });

  it('scans right away on paste, without waiting for the debounce', async () => {
    const el = textarea();
    guard = new PromptGuard(el, { banner, highlighter }, { debounceMs: 60_000 });
    guard.start();
    el.value = `mail ${EMAIL}`;
    el.dispatchEvent(new Event('paste', { bubbles: true }));
    await vi.waitFor(
      () => {
        expect(banner.last?.kind).toBe('found');
      },
      { timeout: 200 },
    );
  });

  it('runs only the enabled detectors', async () => {
    const el = textarea();
    setup(el, { enabled: new Set<DetectorId>(['iban']) });
    type(el, `mail ${EMAIL}`);
    await new Promise((r) => setTimeout(r, 30));
    expect(banner.states.every((s) => s.kind === 'hidden')).toBe(true);
  });

  it('applies changed detector settings right away', () => {
    const el = textarea(`IBAN ${IBAN}, mail ${EMAIL}`);
    const g = setup(el);
    expect(banner.last).toEqual({
      kind: 'found',
      counts: [
        { detectorId: 'iban', count: 1 },
        { detectorId: 'email', count: 1 },
      ],
    });

    g.setEnabled(new Set<DetectorId>(['iban']));
    expect(banner.last).toEqual({ kind: 'found', counts: [{ detectorId: 'iban', count: 1 }] });

    g.setEnabled(new Set<DetectorId>());
    expect(banner.last).toEqual({ kind: 'hidden' });
  });

  it('masks the prompt, confirms it, then hides the notice', async () => {
    const el = textarea();
    const onMasked = vi.fn();
    const g = setup(el, { onMasked });
    type(el, `IBAN ${IBAN}, mail ${EMAIL}`);
    await vi.waitFor(() => {
      expect(banner.last?.kind).toBe('found');
    });

    await g.maskNow();

    expect(el.value).toBe('IBAN [IBAN_1], mail [EMAIL_1]');
    expect(banner.states).toContainEqual({ kind: 'masked', count: 2 });
    expect(onMasked).toHaveBeenCalledWith([
      expect.objectContaining({ detectorId: 'iban' }),
      expect.objectContaining({ detectorId: 'email' }),
    ]);
    await vi.waitFor(() => {
      expect(banner.last).toEqual({ kind: 'hidden' });
    });
  });

  it('continues placeholder numbering across masks in the same page', async () => {
    const el = textarea();
    const g = setup(el);
    type(el, `IBAN ${IBAN}`);
    await g.maskNow();
    type(el, `${el.value} e ${IBAN_2}`);
    await g.maskNow();
    expect(el.value).toBe('IBAN [IBAN_1] e [IBAN_2]');
  });

  it('offers the masked text to copy when writing into the editor fails', async () => {
    const el = textarea();
    const g = setup(el, {}, () => Promise.resolve(false));
    type(el, `mail ${EMAIL}`);
    await g.maskNow();
    expect(banner.last).toEqual({ kind: 'failed', maskedText: 'mail [EMAIL_1]' });
    expect(el.value).toBe(`mail ${EMAIL}`);
  });

  it('treats a write that reports success but leaves other text as a failure', async () => {
    const el = textarea();
    const g = setup(el, {}, () => {
      el.value = 'qualcosa di diverso';
      return Promise.resolve(true);
    });
    type(el, `mail ${EMAIL}`);
    await g.maskNow();
    expect(banner.last).toEqual({ kind: 'failed', maskedText: 'mail [EMAIL_1]' });
  });

  it('ignores dismissed values but reports new ones', async () => {
    const el = textarea();
    const g = setup(el);
    type(el, `mail ${EMAIL}`);
    await vi.waitFor(() => {
      expect(banner.last?.kind).toBe('found');
    });
    g.dismiss();
    expect(banner.last).toEqual({ kind: 'hidden' });
    type(el, `mail ${EMAIL} e IBAN ${IBAN}`);
    await vi.waitFor(() => {
      expect(banner.last).toEqual({ kind: 'found', counts: [{ detectorId: 'iban', count: 1 }] });
    });
  });

  it('highlights matches in a contenteditable editor', async () => {
    const el = document.createElement('div');
    el.contentEditable = 'true';
    el.innerHTML = '<p>niente</p>';
    document.body.append(el);
    setup(el);
    el.innerHTML = `<p>mail ${EMAIL}</p><p>IBAN ${IBAN}</p>`;
    await vi.waitFor(() => {
      expect(highlighter.ranges.map((r) => r.toString())).toEqual([EMAIL, IBAN]);
    });
  });

  it('cleans up on stop', async () => {
    const el = textarea();
    const g = setup(el);
    type(el, `mail ${EMAIL}`);
    await vi.waitFor(() => {
      expect(banner.last?.kind).toBe('found');
    });
    g.stop();
    expect(banner.last).toEqual({ kind: 'hidden' });
    expect(highlighter.ranges).toEqual([]);
    type(el, `mail ${EMAIL}!`);
    await new Promise((r) => setTimeout(r, 30));
    expect(banner.last).toEqual({ kind: 'hidden' });
  });
});
