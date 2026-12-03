import { defineContentScript } from 'wxt/utils/define-content-script';
import { adapterForHost, CONTENT_SCRIPT_MATCHES } from '../adapters';
import { mountGuard } from '../guard/mount';
import { getSettings, recordMasked, watchSettings } from '../settings';
import '../ui/highlight.css';
import { warnOnce } from '../utils/log';

export default defineContentScript({
  matches: CONTENT_SCRIPT_MATCHES,
  runAt: 'document_idle',
  // highlight.css goes in the manifest: it must apply to the page itself, and manifest
  // CSS is not subject to the page's Content Security Policy.
  cssInjectionMode: 'manifest',
  async main(ctx) {
    const adapter = adapterForHost(location.hostname);
    if (!adapter) return;
    try {
      const mounted = mountGuard(ctx, adapter, {
        settings: await getSettings(),
        onMasked: (matches) => {
          recordMasked(matches).catch((error: unknown) => {
            warnOnce('counters', `Could not update counters: ${String(error)}`);
          });
        },
      });
      ctx.onInvalidated(
        watchSettings((settings) => {
          mounted.apply(settings);
        }),
      );
    } catch (error) {
      // Never break the page: one warning, then stay out of the way.
      warnOnce('mount', `Disabled on this page: ${String(error)}`);
    }
  },
});
