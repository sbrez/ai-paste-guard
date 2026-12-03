// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { claudeAdapter } from '../../src/adapters/claude';

beforeEach(() => {
  document.body.innerHTML = '';
});

// Simplified snapshots of the claude.ai composer (Tiptap/ProseMirror).
describe('claudeAdapter', () => {
  it('finds the composer by its test id', () => {
    document.body.innerHTML = `
      <div class="ProseMirror" contenteditable="true" id="other"></div>
      <fieldset><div contenteditable="true" class="tiptap ProseMirror" data-testid="chat-input"
        role="textbox" id="composer"><p>ciao</p></div></fieldset>`;
    expect(claudeAdapter.findInput(document)?.id).toBe('composer');
  });

  it('falls back to a ProseMirror editor inside the composer form', () => {
    document.body.innerHTML = `
      <fieldset><div contenteditable="true" class="ProseMirror" id="composer"></div></fieldset>`;
    expect(claudeAdapter.findInput(document)?.id).toBe('composer');
  });

  it('ignores read-only editors', () => {
    document.body.innerHTML = `<div class="ProseMirror" contenteditable="false"></div>`;
    expect(claudeAdapter.findInput(document)).toBeNull();
  });

  it('returns null when the composer is not mounted', () => {
    expect(claudeAdapter.findInput(document)).toBeNull();
  });
});
