import { readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BrowserContext, Route } from '@playwright/test';
import { SITE_NAMES, SITES } from './sites';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FIXTURE_DIR = join(ROOT, 'tests', 'e2e', 'fixture');

const pkgDir = (name: string, from = ROOT): string =>
  realpathSync(join(from, 'node_modules', name));

// ESM entry of each package used by the ProseMirror fixture. With pnpm, transitive
// dependencies (orderedmap) live next to the package that needs them.
function esmEntries(): Record<string, string> {
  const model = pkgDir('prosemirror-model');
  const dirs: Record<string, string> = {
    'prosemirror-model': model,
    'prosemirror-state': pkgDir('prosemirror-state'),
    'prosemirror-view': pkgDir('prosemirror-view'),
    'prosemirror-transform': pkgDir('prosemirror-transform'),
    'prosemirror-schema-basic': pkgDir('prosemirror-schema-basic'),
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

/** Static files shared by all fixture pages, by URL path. */
function staticFiles(): Record<string, { file: string; type: string }> {
  const quill = join(pkgDir('quill'), 'dist');
  const js = 'text/javascript';
  const css = 'text/css';
  return {
    '/__fixture__/prosemirror.js': { file: join(FIXTURE_DIR, 'prosemirror.js'), type: js },
    '/__fixture__/quill.js': { file: join(FIXTURE_DIR, 'quill.js'), type: js },
    '/__fixture__/fixture.css': { file: join(FIXTURE_DIR, 'fixture.css'), type: css },
    // The UMD build bundles Quill's own dependencies and defines `window.Quill`.
    '/__fixture__/vendor/quill.js': { file: join(quill, 'quill.js'), type: js },
    '/__fixture__/vendor/quill.core.css': { file: join(quill, 'quill.core.css'), type: css },
  };
}

/**
 * Answers every request with local files and records anything else, so a test can assert
 * that neither the page nor the extension tried to reach the network. Each fixture page is
 * served at its real site's origin, which is what makes the content script run on it.
 */
export async function serveFixture(context: BrowserContext): Promise<{ unexpected: string[] }> {
  const modules = esmEntries();
  const files = staticFiles();
  const importMap = JSON.stringify({
    imports: Object.fromEntries(
      Object.keys(modules).map((m) => [m, `/__fixture__/modules/${m}.js`]),
    ),
  });
  const unexpected: string[] = [];
  const reject = async (route: Route, href: string): Promise<void> => {
    unexpected.push(href);
    await route.fulfill({ status: 404, body: '' });
  };

  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    // The extension's own packaged files (popup scripts and styles): read from disk by the
    // browser, not network traffic.
    if (url.protocol === 'chrome-extension:') return route.continue();

    const site = SITE_NAMES.find((name) => SITES[name].origin === url.origin);
    if (!site) return reject(route, url.href);

    if (url.pathname === SITES[site].path) {
      const html = readFileSync(join(FIXTURE_DIR, SITES[site].html), 'utf8');
      return route.fulfill({
        contentType: 'text/html',
        body: html.replace('__IMPORT_MAP__', importMap),
      });
    }
    const asset = files[url.pathname];
    if (asset) return route.fulfill({ contentType: asset.type, body: readFileSync(asset.file) });
    if (url.pathname.startsWith('/__fixture__/modules/')) {
      const name = url.pathname.slice('/__fixture__/modules/'.length, -'.js'.length);
      const file = modules[name];
      if (file) {
        return route.fulfill({ contentType: 'text/javascript', body: readFileSync(file) });
      }
    }
    return reject(route, url.href);
  });

  return { unexpected };
}
