// Renders assets/icon.svg to the PNG icons the manifest and the toolbar need (Chrome does
// not accept SVG there). Output is committed; run `pnpm icons` after editing the SVG.
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const ROOT = join(import.meta.dirname, '..');
const SIZES = [16, 32, 48, 128] as const;
// Paused = the same icon in grayscale, so the state is readable at a glance; the toolbar
// tooltip also says it in words (see src/ui/actionIcon.ts).
const VARIANTS = { active: 'none', paused: 'grayscale(1)' } as const;

const svg = await readFile(join(ROOT, 'assets', 'icon.svg'), 'utf8');
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const [variant, filter] of Object.entries(VARIANTS)) {
    const dir = join(ROOT, 'public', 'icons', variant);
    await mkdir(dir, { recursive: true });
    for (const size of SIZES) {
      await page.setContent(
        `<style>body{margin:0}div{width:${size}px;height:${size}px;filter:${filter}}` +
          `svg{display:block;width:100%;height:100%}</style><div>${svg}</div>`,
      );
      await page
        .locator('div')
        .screenshot({ path: join(dir, `${size}.png`), omitBackground: true });
    }
  }
} finally {
  await browser.close();
}
