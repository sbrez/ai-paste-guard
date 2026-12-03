import { selectorAdapter } from './selectorAdapter';

// claude.ai composer: a Tiptap (ProseMirror) contenteditable.
export const claudeAdapter = selectorAdapter('claude', [
  'div[contenteditable="true"][data-testid="chat-input"]',
  'fieldset div.ProseMirror[contenteditable="true"]',
  'div.ProseMirror[contenteditable="true"]',
]);
