import { claudeAdapter } from './claude';
import type { SiteAdapter } from './types';

const ADAPTERS_BY_HOST: Readonly<Record<string, SiteAdapter>> = {
  'claude.ai': claudeAdapter,
};

export function adapterForHost(hostname: string): SiteAdapter | undefined {
  return ADAPTERS_BY_HOST[hostname];
}
