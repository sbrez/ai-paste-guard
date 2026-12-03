import { defineContentScript } from 'wxt/utils/define-content-script';
import { adapterForHost } from '../adapters';
import { mountGuard } from '../guard/mount';
import '../ui/highlight.css';
import { warnOnce } from '../utils/log';

export default defineContentScript({
  matches: ['https://claude.ai/*'],
  runAt: 'document_idle',
  // highlight.css goes in the manifest: it must apply to the page itself, and manifest
  // CSS is not subject to the page's Content Security Policy.
  cssInjectionMode: 'manifest',
  main(ctx) {
    const adapter = adapterForHost(location.hostname);
    if (!adapter) return;
    try {
      mountGuard(ctx, adapter);
    } catch (error) {
      // Never break the page: one warning, then stay out of the way.
      warnOnce('mount', `Disabled on this page: ${String(error)}`);
    }
  },
});
