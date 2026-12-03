import { describe, expect, it } from 'vitest';
import { adapterForHost, CONTENT_SCRIPT_MATCHES } from '../../src/adapters';

describe('adapter registry', () => {
  it.each([
    ['claude.ai', 'claude'],
    ['chatgpt.com', 'chatgpt'],
    ['gemini.google.com', 'gemini'],
  ])('maps %s to the %s adapter', (host, id) => {
    expect(adapterForHost(host)?.id).toBe(id);
  });

  it('has no adapter for other hosts, including look-alike subdomains', () => {
    expect(adapterForHost('example.com')).toBeUndefined();
    expect(adapterForHost('evil.claude.ai')).toBeUndefined();
    expect(adapterForHost('chatgpt.com.evil.example')).toBeUndefined();
  });

  it('runs the content script exactly on the sites that have an adapter', () => {
    expect(CONTENT_SCRIPT_MATCHES).toEqual([
      'https://claude.ai/*',
      'https://chatgpt.com/*',
      'https://gemini.google.com/*',
    ]);
  });
});
