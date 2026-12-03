import { defineContentScript } from 'wxt/utils/define-content-script';

// Phase 1 placeholder: proves the content script is injected on claude.ai.
// Replaced by the real observer/scan pipeline in Phase 3.
export default defineContentScript({
  matches: ['https://claude.ai/*'],
  runAt: 'document_idle',
  main() {
    console.info('[AI Paste Guard] content script loaded');
  },
});
