// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { readEditor } from '../../src/adapters/editor';
import { geminiAdapter } from '../../src/adapters/gemini';

beforeEach(() => {
  document.body.innerHTML = '';
});

const composer = (content: string): string => `
  <rich-textarea>
    <div class="ql-editor textarea new-input-ui" contenteditable="true" role="textbox"
      aria-multiline="true" id="composer">${content}</div>
  </rich-textarea>`;

// Simplified snapshots of the gemini.google.com composer (Quill).
describe('geminiAdapter', () => {
  it('finds the Quill editor inside rich-textarea', () => {
    document.body.innerHTML = `<div class="ql-editor" contenteditable="true" id="other"></div>${composer('<p><br></p>')}`;
    expect(geminiAdapter.findInput(document)?.id).toBe('composer');
  });

  it('falls back to any editable Quill editor', () => {
    document.body.innerHTML = `<div class="ql-editor" contenteditable="true" id="x"></div>`;
    expect(geminiAdapter.findInput(document)?.id).toBe('x');
  });

  it('returns null when the composer is not mounted', () => {
    document.body.innerHTML = `<div class="ql-editor" contenteditable="false"></div>`;
    expect(geminiAdapter.findInput(document)).toBeNull();
  });
});

describe('reading a Quill editor', () => {
  it('reads paragraphs and keeps blank lines (<p><br></p>)', () => {
    document.body.innerHTML = composer('<p>Hello</p><p><br></p><p>IBAN <strong>here</strong></p>');
    const input = geminiAdapter.findInput(document);
    if (!input) throw new Error('composer not found');
    expect(readEditor(input).text).toBe('Hello\n\nIBAN here');
  });

  it('reads an empty editor as empty text', () => {
    document.body.innerHTML = composer('<p><br></p>');
    const input = geminiAdapter.findInput(document);
    if (!input) throw new Error('composer not found');
    expect(readEditor(input).text).toBe('');
  });
});
