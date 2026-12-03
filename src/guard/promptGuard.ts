import { readEditor, replaceInEditor, type Replacement } from '../adapters/editor';
import type { PromptInput } from '../adapters/types';
import { scan, type DetectorId, type Match } from '../detectors';
import { mask, type MaskMapping } from '../masking';
import { debounce, type Debounced } from '../utils/debounce';
import { warnOnce } from '../utils/log';

export interface DetectorCount {
  readonly detectorId: DetectorId;
  readonly count: number;
}

export type BannerState =
  | { readonly kind: 'hidden' }
  | { readonly kind: 'found'; readonly counts: readonly DetectorCount[] }
  | { readonly kind: 'masked'; readonly count: number }
  | { readonly kind: 'failed'; readonly maskedText: string };

export interface BannerView {
  /** `anchor` is the prompt input's position, so the banner can sit next to it. */
  render(state: BannerState, anchor?: DOMRect): void;
  destroy(): void;
}

export interface Highlighter {
  show(ranges: Range[]): void;
  clear(): void;
}

export interface GuardDependencies {
  readonly banner: BannerView;
  readonly highlighter: Highlighter;
  /** Writes into the editor; injectable for tests. */
  readonly replace?: (input: PromptInput, replacements: readonly Replacement[]) => Promise<boolean>;
}

export interface GuardOptions {
  readonly debounceMs?: number;
  /** How long the "masked" confirmation stays visible. */
  readonly maskedNoticeMs?: number;
  readonly enabled?: ReadonlySet<DetectorId>;
  /** Called after a verified mask; receives the matches (for anonymous counters only). */
  readonly onMasked?: (matches: readonly Match[]) => void;
}

const DEFAULT_DEBOUNCE_MS = 300;
const DEFAULT_MASKED_NOTICE_MS = 4000;

function countByDetector(matches: readonly Match[]): DetectorCount[] {
  const counts = new Map<DetectorId, number>();
  for (const m of matches) counts.set(m.detectorId, (counts.get(m.detectorId) ?? 0) + 1);
  return [...counts].map(([detectorId, count]) => ({ detectorId, count }));
}

/**
 * Watches one prompt input: scans it as the user types, highlights what it finds, and
 * masks it on request. Detected values and the placeholder mapping live only in this
 * object's memory (CLAUDE.md, principle 3).
 */
export class PromptGuard {
  private readonly scanSoon: Debounced;
  private readonly observer: MutationObserver;
  private readonly dismissed = new Set<string>();
  private mapping: MaskMapping = new Map();
  private state: BannerState = { kind: 'hidden' };
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;
  private busy = false;
  private running = false;
  private enabled: ReadonlySet<DetectorId> | undefined;

  constructor(
    private readonly input: PromptInput,
    private readonly deps: GuardDependencies,
    private readonly options: GuardOptions = {},
  ) {
    this.enabled = options.enabled;
    this.scanSoon = debounce(() => {
      this.scanNow();
    }, options.debounceMs ?? DEFAULT_DEBOUNCE_MS);
    // Mutations catch every change, including ones the editor makes itself (e.g. clearing
    // the prompt after sending); `input` covers textareas, whose typing does not mutate the DOM.
    this.observer = new MutationObserver(this.onChange);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.observer.observe(this.input, { childList: true, characterData: true, subtree: true });
    this.input.addEventListener('input', this.onChange);
    this.input.addEventListener('paste', this.onPaste);
    this.scanNow();
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    this.observer.disconnect();
    this.input.removeEventListener('input', this.onChange);
    this.input.removeEventListener('paste', this.onPaste);
    this.scanSoon.cancel();
    clearTimeout(this.noticeTimer);
    this.deps.highlighter.clear();
    this.setState({ kind: 'hidden' });
  }

  /** Applies new detector settings (from the popup) to the prompt already on screen. */
  setEnabled(enabled: ReadonlySet<DetectorId>): void {
    this.enabled = enabled;
    if (this.running) this.scanNow();
  }

  /** "Ignore": stop reporting the values currently shown. Kept in memory only. */
  dismiss(): void {
    for (const m of this.visibleMatches()) this.dismissed.add(m.value);
    this.setState({ kind: 'hidden' });
    this.scanNow();
  }

  /** Closes a sticky notice (masked / failed). */
  close(): void {
    clearTimeout(this.noticeTimer);
    this.setState({ kind: 'hidden' });
    this.scanNow();
  }

  async maskNow(): Promise<void> {
    if (!this.running || this.busy) return;
    const { text } = readEditor(this.input);
    const matches = this.visibleMatches(text);
    if (matches.length === 0) return;

    const result = mask(text, matches, this.mapping);
    const placeholderByValue = new Map([...result.mapping].map(([p, v]) => [v, p]));
    const replacements = matches.map((m) => ({
      ...m,
      replacement: placeholderByValue.get(m.value) ?? '',
    }));
    // Keep numbering consistent even if writing fails and the user copies the text.
    this.mapping = result.mapping;

    this.busy = true;
    const written = await (this.deps.replace ?? replaceInEditor)(this.input, replacements).catch(
      () => false,
    );
    this.busy = false;
    // stop() may have run while we were writing (e.g. the user switched conversation).
    if (!this.isRunning()) return;

    // Trust the editor's content, not the return value: what is there is what gets sent.
    if (written && readEditor(this.input).text === result.text) {
      this.options.onMasked?.(matches);
      this.showMaskedNotice(matches.length);
    } else {
      warnOnce('mask-failed', 'Could not write the masked text into the editor.');
      this.setState({ kind: 'failed', maskedText: result.text });
    }
    this.deps.highlighter.clear();
    this.scanSoon();
  }

  /** A method, not a property read, so TypeScript does not narrow it across `await`. */
  private isRunning(): boolean {
    return this.running;
  }

  private readonly onChange = (): void => {
    if (!this.busy) this.scanSoon();
  };

  private readonly onPaste = (): void => {
    // The pasted text lands after this event; scan on the next task, skipping the debounce
    // so a quick paste-and-send still gets a warning.
    setTimeout(() => {
      if (this.running && !this.busy) {
        this.scanSoon.cancel();
        this.scanNow();
      }
    }, 0);
  };

  private visibleMatches(text = readEditor(this.input).text): Match[] {
    const enabled = this.enabled;
    return scan(text, enabled ? { enabled } : {}).filter((m) => !this.dismissed.has(m.value));
  }

  private scanNow(): void {
    if (!this.running || this.busy) return;
    const model = readEditor(this.input);
    const matches = this.visibleMatches(model.text);

    const ranges = matches
      .map((m) => model.rangeFor(m.start, m.end))
      .filter((r): r is Range => r !== null);
    if (ranges.length > 0) this.deps.highlighter.show(ranges);
    else this.deps.highlighter.clear();

    if (matches.length > 0) {
      // A failed mask keeps its instructions on screen until the user deals with it.
      if (this.state.kind !== 'failed') {
        clearTimeout(this.noticeTimer);
        this.setState({ kind: 'found', counts: countByDetector(matches) });
      }
    } else if (this.state.kind !== 'masked') {
      this.setState({ kind: 'hidden' });
    }
  }

  private showMaskedNotice(count: number): void {
    this.setState({ kind: 'masked', count });
    clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(() => {
      if (this.state.kind === 'masked') this.setState({ kind: 'hidden' });
      this.scanNow();
    }, this.options.maskedNoticeMs ?? DEFAULT_MASKED_NOTICE_MS);
  }

  private setState(state: BannerState): void {
    const unchanged = JSON.stringify(state) === JSON.stringify(this.state);
    this.state = state;
    if (unchanged && state.kind === 'hidden') return;
    this.deps.banner.render(state, this.input.getBoundingClientRect());
  }
}
