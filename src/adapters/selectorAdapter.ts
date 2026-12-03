import type { PromptInput, SiteAdapter } from './types';

/**
 * An adapter that finds the prompt input with a list of selectors, tried from most to least
 * specific: when a site changes its DOM, a broader selector still matches instead of the
 * extension silently stopping.
 */
export function selectorAdapter(id: SiteAdapter['id'], selectors: readonly string[]): SiteAdapter {
  return {
    id,
    findInput(root) {
      for (const selector of selectors) {
        const el = root.querySelector<PromptInput>(selector);
        if (el) return el;
      }
      return null;
    },
  };
}
