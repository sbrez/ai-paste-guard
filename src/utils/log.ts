const warned = new Set<string>();

/**
 * Logs a warning once per key. Adapters must fail silently in the page (CLAUDE.md):
 * one console line helps debugging without spamming the site's console.
 */
export function warnOnce(key: string, message: string): void {
  if (warned.has(key)) return;
  warned.add(key);
  console.warn(`[AI Paste Guard] ${message}`);
}
