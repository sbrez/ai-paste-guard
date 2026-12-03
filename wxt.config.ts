import { defineConfig } from 'wxt';

// Permissions are deliberately minimal (see CLAUDE.md, "Non-negotiable principles").
// Site access comes only from the content script `matches`; there is no
// `host_permissions` entry, no background script and no network access.
// tests/manifest/manifest.test.ts fails if this ever widens.
export default defineConfig({
  srcDir: 'src',
  publicDir: 'public',
  // Explicit imports keep every dependency visible in the source.
  imports: false,
  // WXT defaults Firefox to MV2; we target MV3 everywhere.
  manifestVersion: 3,
  manifest: ({ browser }) => ({
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    permissions: ['storage'],
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: {
          id: 'ai-paste-guard@example.org',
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
