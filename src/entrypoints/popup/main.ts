import { browser } from 'wxt/browser';
import * as settingsStore from '../../settings';
import { renderPopup } from '../../ui/popup';
import { warnOnce } from '../../utils/log';

document.documentElement.lang = browser.i18n.getUILanguage();
const app = document.getElementById('app');
if (app) {
  renderPopup(app, settingsStore).catch((error: unknown) => {
    warnOnce('popup', `Could not load settings: ${String(error)}`);
  });
}
