import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import type { PromptInput, SiteAdapter } from '../adapters/types';
import type { Match } from '../detectors';
import { enabledDetectors, type Settings } from '../settings';
import { createBanner } from '../ui/banner';
import { createHighlighter } from '../ui/highlight';
import { warnOnce } from '../utils/log';
import { PromptGuard } from './promptGuard';

/** How often, at most, to look for a (re)mounted prompt input while the page mutates. */
const LOOKUP_INTERVAL_MS = 250;

export interface MountOptions {
  readonly settings: Settings;
  /** Called after a verified mask (anonymous counters). */
  readonly onMasked?: (matches: readonly Match[]) => void;
}

export interface MountedGuard {
  /** Applies settings changed in the popup: pause/resume and enabled detectors. */
  apply(settings: Settings): void;
}

/**
 * Keeps a PromptGuard attached to the site's prompt input. AI chats are SPAs: the input is
 * re-created when switching conversations, so a MutationObserver looks for it again.
 * While paused, no guard is attached at all: nothing is scanned, highlighted or shown.
 */
export function mountGuard(
  ctx: ContentScriptContext,
  adapter: SiteAdapter,
  options: MountOptions,
): MountedGuard {
  let settings = options.settings;
  let guard: PromptGuard | undefined;
  let input: PromptInput | null = null;

  const highlighter = createHighlighter();
  const banner = createBanner({
    onMask: () => void guard?.maskNow(),
    onDismiss: () => guard?.dismiss(),
    onClose: () => guard?.close(),
  });

  /** Returns whether an input is currently attached. */
  const attach = (): boolean => {
    const found = settings.paused ? null : adapter.findInput(document);
    if (found === input) return input !== null;
    guard?.stop();
    guard = undefined;
    input = found;
    if (input) {
      guard = new PromptGuard(
        input,
        { banner, highlighter },
        {
          enabled: enabledDetectors(settings),
          ...(options.onMasked && { onMasked: options.onMasked }),
        },
      );
      guard.start();
    }
    return input !== null;
  };

  let lookupPending = false;
  const scheduleLookup = (): void => {
    if (lookupPending) return;
    lookupPending = true;
    ctx.setTimeout(() => {
      lookupPending = false;
      try {
        attach();
      } catch (error) {
        warnOnce('attach', `Could not attach to the prompt input: ${String(error)}`);
      }
    }, LOOKUP_INTERVAL_MS);
  };

  const observer = new MutationObserver(scheduleLookup);
  observer.observe(document.body, { childList: true, subtree: true });
  if (!attach() && !settings.paused) {
    warnOnce(`no-input-${adapter.id}`, `Prompt input not found yet on ${adapter.id}.`);
  }

  ctx.onInvalidated(() => {
    observer.disconnect();
    guard?.stop();
    highlighter.clear();
    banner.destroy();
  });

  return {
    apply(next) {
      const pausedChanged = next.paused !== settings.paused;
      settings = next;
      if (pausedChanged) attach();
      else guard?.setEnabled(enabledDetectors(next));
    },
  };
}
