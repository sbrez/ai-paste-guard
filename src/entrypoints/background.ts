import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import { getSettings, watchSettings } from '../settings';
import { showProtectionState } from '../ui/actionIcon';
import { warnOnce } from '../utils/log';

/**
 * Only job: keep the toolbar icon in sync with the pause switch. The browser forgets icons
 * set at runtime when it restarts or the extension reloads, and neither the popup (closed
 * by then) nor content scripts (no `action` API) can restore it, hence a background script.
 * It needs no extra permission and does no messaging or network.
 */
export default defineBackground(() => {
  const show = (paused: boolean): void => {
    showProtectionState(browser.action, paused).catch((error: unknown) => {
      warnOnce('action-icon', `Could not update the toolbar icon: ${String(error)}`);
    });
  };
  const sync = (): void => {
    getSettings().then(
      (s) => {
        show(s.paused);
      },
      (error: unknown) => {
        warnOnce('settings-read', `Could not read settings: ${String(error)}`);
      },
    );
  };

  // Listeners are registered synchronously so the browser can wake the worker for them.
  browser.runtime.onStartup.addListener(sync);
  browser.runtime.onInstalled.addListener(sync);
  watchSettings((s) => {
    show(s.paused);
  });
  sync();
});
