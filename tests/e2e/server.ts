import { readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BrowserContext } from '@playwright/test';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FIXTURE_DIR = join(ROOT, 'tests', 'e2e', 'fixture');

/** The page is served *as* claude.ai so the content script runs exactly as shipped. */
export const FIXTURE_ORIGIN = 'https://claude.ai';
export const FIXTURE_URL = `${FIXTURE_ORIGIN}/new`;

// ESM entry of each package used by the fixture. With pnpm, transitive dependencies
// (orderedmap) live next to the package that needs them.
function esmEntries(): Record<string, string> {
  const pkg = (name: string, from = ROOT) => realpathSync(join(from, 'node_modules', name));
  const model = pkg('prosemirror-model');
  const dirs: Record<string, string> = {
    'prosemirror-model': model,
    'prosemirror-state': pkg('prosemirror-state'),
    'prosemirror-view': pkg('prosemirror-view'),
    'prosemirror-transform': pkg('prosemirror-transform'),
    'prosemirror-schema-basic': pkg('prosemirror-schema-basic'),
    orderedmap: join(model, '..', 'orderedmap'),
  };
  return Object.fromEntries(
    Object.entries(dirs).map(([name, dir]) => {
      const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
        module?: string;
      };
      return [name, join(dir, manifest.module ?? 'dist/index.js')];
    }),
  );
}

/**
 * Answers every request with local files and records anything else, so a test can assert
 * that neither the page nor the extension tried to reach the network.
 */
export async function serveFixture(context: BrowserContext): Promise<{ unexpected: string[] }> {
  const modules = esmEntries();
  const importMap = JSON.stringify({
    imports: Object.fromEntries(
      Object.keys(modules).map((m) => [m, `/__fixture__/modules/${m}.js`]),
    ),
  });
  const unexpected: string[] = [];

  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    // The extension's own packaged files (popup scripts and styles): read from disk by the
    // browser, not network traffic.
    if (url.protocol === 'chrome-extension:') return route.continue();
    if (url.origin !== FIXTURE_ORIGIN) {
      unexpected.push(url.href);
      await route.abort();
      return;
    }
    const js = (body: string) => route.fulfill({ contentType: 'text/javascript', body });
    if (url.pathname.startsWith('/__fixture__/modules/')) {
      const name = url.pathname.slice('/__fixture__/modules/'.length, -'.js'.length);
      const file = modules[name];
      if (file) return js(readFileSync(file, 'utf8'));
    } else if (url.pathname === '/__fixture__/editor.js') {
      return js(readFileSync(join(FIXTURE_DIR, 'editor.js'), 'utf8'));
    } else if (url.pathname === '/new') {
      const html = readFileSync(join(FIXTURE_DIR, 'index.html'), 'utf8');
      return route.fulfill({
        contentType: 'text/html',
        body: html.replace('__IMPORT_MAP__', importMap),
      });
    }
    unexpected.push(url.href);
    return route.fulfill({ status: 404, body: '' });
  });

  return { unexpected };
}
