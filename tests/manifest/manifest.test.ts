import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { build } from 'wxt';
import type { Browser } from 'wxt/browser';

type Manifest = Browser.runtime.Manifest;

// Guards CLAUDE.md principle 2 (minimal permissions): any change to what the extension
// can access must be a deliberate edit to this list, reviewed in the same commit.
const ALLOWED_MATCHES = new Set([
  'https://claude.ai/*',
  'https://chatgpt.com/*',
  'https://gemini.google.com/*',
]);

const TARGETS = ['chrome', 'firefox'] as const;

let outDir: string;
const manifests = new Map<(typeof TARGETS)[number], Manifest>();
const bundles = new Map<(typeof TARGETS)[number], string>();

beforeAll(async () => {
  outDir = await mkdtemp(join(tmpdir(), 'ai-paste-guard-manifest-'));
  for (const browser of TARGETS) {
    const output = await build({ browser, outDir, logger: silentLogger() });
    manifests.set(browser, output.manifest);
    bundles.set(browser, await readJavaScript(join(outDir, `${browser}-mv3`)));
  }
}, 120_000);

afterAll(async () => {
  await rm(outDir, { recursive: true, force: true });
});

function getManifest(browser: (typeof TARGETS)[number]): Manifest {
  const manifest = manifests.get(browser);
  if (!manifest) throw new Error(`No manifest built for ${browser}`);
  return manifest;
}

describe.each(TARGETS)('%s manifest', (browser) => {
  it('is Manifest V3', () => {
    expect(getManifest(browser).manifest_version).toBe(3);
  });

  it('requests only the storage permission', () => {
    const manifest = getManifest(browser);
    expect(manifest.permissions).toEqual(['storage']);
    expect(manifest.optional_permissions).toBeUndefined();
  });

  it('declares no host permissions beyond content script matches', () => {
    const manifest = getManifest(browser);
    expect(manifest.host_permissions).toBeUndefined();
    expect(manifest.optional_host_permissions).toBeUndefined();
  });

  it('injects content scripts only on supported AI sites', () => {
    const matches = (getManifest(browser).content_scripts ?? []).flatMap((cs) => cs.matches ?? []);
    expect(new Set(matches)).toEqual(ALLOWED_MATCHES);
  });

  it('has no externally connectable pages, web-accessible resources or custom CSP', () => {
    const manifest = getManifest(browser);
    expect(manifest.externally_connectable).toBeUndefined();
    expect(manifest.web_accessible_resources).toBeUndefined();
    expect(manifest.content_security_policy).toBeUndefined();
  });

  it('has a popup and toolbar icons, with every icon file shipped', async () => {
    const manifest = getManifest(browser);
    // `action` is typed loosely in the manifest typings.
    const { action } = manifest as {
      action?: { default_popup?: string; default_icon?: Record<string, string> };
    };
    expect(action?.default_popup).toBe('popup.html');
    const icons = Object.values(action?.default_icon ?? {});
    expect(icons).toHaveLength(4);
    const shipped = (await readdir(join(outDir, `${browser}-mv3`), { recursive: true })).map(
      (f) => `/${f.split('\\').join('/')}`,
    );
    for (const size of [16, 32, 48, 128]) {
      expect(shipped).toContain(`/icons/active/${size}.png`);
      expect(shipped).toContain(`/icons/paused/${size}.png`);
    }
    for (const icon of icons) expect(shipped).toContain(icon);
  });

  it('uses localized name and description', () => {
    const manifest = getManifest(browser);
    expect(manifest.name).toBe('__MSG_extName__');
    expect(manifest.description).toBe('__MSG_extDescription__');
    expect(manifest.default_locale).toBe('en');
  });
});

// `browser_specific_settings` is untyped in the manifest typings.
interface BrowserSpecificSettings {
  gecko?: { id?: string; data_collection_permissions?: unknown };
}

function browserSpecificSettings(manifest: Manifest): BrowserSpecificSettings | undefined {
  return (manifest as { browser_specific_settings?: BrowserSpecificSettings })
    .browser_specific_settings;
}

describe('firefox-specific settings', () => {
  it('declares that no user data is collected', () => {
    const gecko = browserSpecificSettings(getManifest('firefox'))?.gecko;
    expect(gecko?.data_collection_permissions).toEqual({ required: ['none'] });
  });

  it('keeps the add-on ID it was published with on addons.mozilla.org', () => {
    expect(browserSpecificSettings(getManifest('firefox'))?.gecko?.id).toBe(
      'ai-paste-guard@sbrez.github.io',
    );
  });

  it('does not leak gecko settings into the chrome build', () => {
    expect(browserSpecificSettings(getManifest('chrome'))).toBeUndefined();
  });
});

async function readJavaScript(dir: string): Promise<string> {
  const entries = await readdir(dir, { recursive: true });
  const files = entries.filter((f) => f.endsWith('.js'));
  const sources = await Promise.all(files.map((f) => readFile(join(dir, f), 'utf8')));
  return sources.join('\n');
}

// Principle 1 (everything runs locally), checked on what actually ships rather than on
// our sources only: this also catches network code pulled in by dependencies.
describe.each(TARGETS)('%s bundle', (browser) => {
  it.each(['fetch(', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'sendBeacon', 'importScripts'])(
    'contains no "%s"',
    (api) => {
      const bundle = bundles.get(browser) ?? '';
      expect(bundle.length).toBeGreaterThan(0);
      expect(bundle).not.toContain(api);
    },
  );
});

function silentLogger() {
  const noop = (): void => undefined;
  return {
    debug: noop,
    log: noop,
    info: noop,
    warn: noop,
    error: noop,
    fatal: noop,
    success: noop,
    level: 0,
  };
}
