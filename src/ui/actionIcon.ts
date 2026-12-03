import { t } from './i18n';

/** Paths of the toolbar icons rendered from assets/icon.svg (`pnpm icons`). */
export function iconPaths(variant: 'active' | 'paused'): Record<number, string> {
  return Object.fromEntries([16, 32, 48, 128].map((s) => [s, `/icons/${variant}/${s}.png`]));
}

/** The subset of `browser.action` used here; injectable for tests. */
export interface ActionApi {
  setIcon(details: { path: Record<number, string> }): Promise<void>;
  setTitle(details: { title: string }): Promise<void>;
}

/**
 * Shows on the toolbar whether protection is on: colored icon when active, grayscale when
 * paused. The tooltip says the same in words, so the state does not rely on color alone.
 */
export async function showProtectionState(action: ActionApi, paused: boolean): Promise<void> {
  await Promise.all([
    action.setIcon({ path: iconPaths(paused ? 'paused' : 'active') }),
    action.setTitle({ title: t(paused ? 'action_title_paused' : 'action_title_active') }),
  ]);
}
