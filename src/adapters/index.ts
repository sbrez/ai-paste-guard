import { chatgptAdapter } from './chatgpt';
import { claudeAdapter } from './claude';
import { geminiAdapter } from './gemini';
import type { SiteAdapter } from './types';

const ADAPTERS_BY_HOST: Readonly<Record<string, SiteAdapter>> = {
  'claude.ai': claudeAdapter,
  'chatgpt.com': chatgptAdapter,
  'gemini.google.com': geminiAdapter,
};

/**
 * Where the content script runs: exactly the sites that have an adapter, so the two lists
 * cannot drift apart. tests/manifest checks the result against an explicit allowlist.
 */
export const CONTENT_SCRIPT_MATCHES = Object.keys(ADAPTERS_BY_HOST).map(
  (host) => `https://${host}/*`,
);

export function adapterForHost(hostname: string): SiteAdapter | undefined {
  return ADAPTERS_BY_HOST[hostname];
}
