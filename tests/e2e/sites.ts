/**
 * The fixture pages, one per supported site. Each is served *at the real site's origin*
 * (see server.ts), so the production manifest and content script run exactly as shipped.
 */
export const SITES = {
  claude: { origin: 'https://claude.ai', path: '/new', html: 'claude.html', editor: 'ProseMirror' },
  chatgpt: {
    origin: 'https://chatgpt.com',
    path: '/',
    html: 'chatgpt.html',
    editor: 'ProseMirror',
  },
  gemini: {
    origin: 'https://gemini.google.com',
    path: '/app',
    html: 'gemini.html',
    editor: 'Quill',
  },
} as const;

export type SiteName = keyof typeof SITES;

export const SITE_NAMES = Object.keys(SITES) as SiteName[];

export const siteUrl = (site: SiteName): string => SITES[site].origin + SITES[site].path;
