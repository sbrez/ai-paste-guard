import type { PromptInput, SiteAdapter } from './types';

// claude.ai composer: a Tiptap (ProseMirror) contenteditable. Ordered from most to least
// specific so that a DOM change degrades to a broader selector instead of breaking.
const SELECTORS = [
  'div[contenteditable="true"][data-testid="chat-input"]',
  'fieldset div.ProseMirror[contenteditable="true"]',
  'div.ProseMirror[contenteditable="true"]',
] as const;

export const claudeAdapter: SiteAdapter = {
  id: 'claude',
  findInput(root) {
    for (const selector of SELECTORS) {
      const el = root.querySelector<PromptInput>(selector);
      if (el) return el;
    }
    return null;
  },
};
