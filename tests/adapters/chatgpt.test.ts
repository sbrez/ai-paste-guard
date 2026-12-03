// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { chatgptAdapter } from '../../src/adapters/chatgpt';

beforeEach(() => {
  document.body.innerHTML = '';
});

// Simplified snapshots of the chatgpt.com composer (ProseMirror).
describe('chatgptAdapter', () => {
  it('finds the ProseMirror composer by its id, not the hidden fallback textarea', () => {
    document.body.innerHTML = `
      <form>
        <textarea name="prompt-textarea" style="display: none"></textarea>
        <div contenteditable="true" translate="no" class="ProseMirror" id="prompt-textarea">
          <p>ciao</p>
        </div>
      </form>`;
    expect(chatgptAdapter.findInput(document)?.tagName).toBe('DIV');
  });

  it('falls back to a ProseMirror editor inside the form', () => {
    document.body.innerHTML = `<form><div contenteditable="true" class="ProseMirror" id="x"></div></form>`;
    expect(chatgptAdapter.findInput(document)?.id).toBe('x');
  });

  it('uses the plain textarea when the rich editor is not there', () => {
    document.body.innerHTML = `<form><textarea id="prompt-textarea"></textarea></form>`;
    expect(chatgptAdapter.findInput(document)?.tagName).toBe('TEXTAREA');
  });

  it('returns null when the composer is not mounted', () => {
    document.body.innerHTML = `<div class="ProseMirror" contenteditable="false"></div>`;
    expect(chatgptAdapter.findInput(document)).toBeNull();
  });
});
