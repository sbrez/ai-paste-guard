import type { Highlighter } from '../guard/promptGuard';
import { warnOnce } from '../utils/log';

const HIGHLIGHT_NAME = 'ai-paste-guard';

/**
 * Highlights with the CSS Custom Highlight API: rich editors re-render or reject foreign
 * nodes such as <mark>, while a Highlight never touches their DOM.
 * Without support (Chrome < 105, Firefox < 140) the banner alone still warns the user.
 */
export function createHighlighter(): Highlighter {
  if (typeof CSS === 'undefined' || !('highlights' in CSS) || typeof Highlight !== 'function') {
    warnOnce('no-highlight-api', 'CSS Custom Highlight API not available; highlighting disabled.');
    return { show: () => undefined, clear: () => undefined };
  }
  return {
    show(ranges) {
      CSS.highlights.set(HIGHLIGHT_NAME, new Highlight(...ranges));
    },
    clear() {
      CSS.highlights.delete(HIGHLIGHT_NAME);
    },
  };
}
