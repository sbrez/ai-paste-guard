import { selectorAdapter } from './selectorAdapter';

// chatgpt.com composer: a ProseMirror contenteditable with id "prompt-textarea". Before the
// editor hydrates, and in some variants, a plain <textarea> with the same id/name is used
// instead; the page observer in guard/mount.ts switches over when the editor appears.
export const chatgptAdapter = selectorAdapter('chatgpt', [
  'div#prompt-textarea[contenteditable="true"]',
  'form div.ProseMirror[contenteditable="true"]',
  'div.ProseMirror[contenteditable="true"]',
  'textarea#prompt-textarea',
  'textarea[name="prompt-textarea"]',
]);
