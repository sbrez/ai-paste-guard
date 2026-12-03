import { defineConfig } from 'wxt';

const ICONS = Object.fromEntries([16, 32, 48, 128].map((s) => [s, `/icons/active/${s}.png`]));

// Permissions are deliberately minimal (see CLAUDE.md, "Non-negotiable principles").
// Site access comes only from the content script `matches`; there is no
// `host_permissions` entry and no network access. The background script only keeps the
// toolbar icon in sync with the pause switch (src/entrypoints/background.ts).
// tests/manifest/manifest.test.ts fails if this ever widens.
export default defineConfig({
  srcDir: 'src',
  publicDir: 'public',
  // Explicit imports keep every dependency visible in the source.
  imports: false,
  // WXT defaults Firefox to MV2; we target MV3 everywhere.
  manifestVersion: 3,
  // Vite's modulepreload polyfill adds a `fetch()` to HTML pages (the popup). Our targets
  // support modulepreload natively, and the bundle test bans network APIs outright.
  vite: () => ({ build: { modulePreload: { polyfill: false } } }),
  manifest: ({ browser }) => ({
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    homepage_url: 'https://github.com/sbrez/ai-paste-guard',
    permissions: ['storage'],
    // Explicit because the paused variants also live in public/icons/.
    icons: ICONS,
    action: { default_icon: ICONS },
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: {
          // Permanent once published on addons.mozilla.org: never change it.
          id: 'ai-paste-guard@sbrez.github.io',
          // 140 = current ESR: CSS Custom Highlight API and built-in
          // data-consent (`data_collection_permissions`) are both available.
          strict_min_version: '140.0',
          data_collection_permissions: { required: ['none'] },
        },
        // Android got `data_collection_permissions` in 142 (desktop in 140).
        gecko_android: { strict_min_version: '142.0' },
      },
    }),
  }),
});
