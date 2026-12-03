import { selectorAdapter } from './selectorAdapter';

// gemini.google.com composer: a Quill editor (div.ql-editor) inside the <rich-textarea>
// Angular component. Quill keeps its own document model in sync with the DOM through a
// MutationObserver, which is why masking is verified against the editor afterwards.
export const geminiAdapter = selectorAdapter('gemini', [
  'rich-textarea div.ql-editor[contenteditable="true"]',
  'div.ql-editor[contenteditable="true"][role="textbox"]',
  'div.ql-editor[contenteditable="true"]',
]);
