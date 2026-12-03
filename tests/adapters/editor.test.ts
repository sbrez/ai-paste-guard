// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { readEditor, replaceInEditor } from '../../src/adapters/editor';

function editable(html: string): HTMLElement {
  const el = document.createElement('div');
  el.contentEditable = 'true';
  el.innerHTML = html;
  document.body.append(el);
  return el;
}

function textarea(value: string): HTMLTextAreaElement {
  const el = document.createElement('textarea');
  el.value = value;
  document.body.append(el);
  return el;
}

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('readEditor (contenteditable)', () => {
  it('joins paragraphs with a newline', () => {
    expect(readEditor(editable('<p>uno</p><p>due</p><p>tre</p>')).text).toBe('uno\ndue\ntre');
  });

  it('turns hard breaks into newlines but ignores trailing breaks', () => {
    const el = editable('<p>uno<br>due<br class="ProseMirror-trailingBreak"></p><p>tre<br></p>');
    expect(readEditor(el).text).toBe('uno\ndue\ntre');
  });

  it('keeps empty paragraphs as blank lines', () => {
    const el = editable('<p>uno</p><p><br class="ProseMirror-trailingBreak"></p><p>due</p>');
    expect(readEditor(el).text).toBe('uno\n\ndue');
  });

  it('reads text across inline formatting', () => {
    expect(readEditor(editable('<p>IBAN <strong>IT60</strong> X054</p>')).text).toBe(
      'IBAN IT60 X054',
    );
  });

  it('returns an empty string for an empty editor', () => {
    expect(readEditor(editable('<p><br class="ProseMirror-trailingBreak"></p>')).text).toBe('');
  });

  it('maps text offsets back to DOM ranges, across formatting', () => {
    const el = editable('<p>ciao</p><p>IBAN <strong>IT60</strong> X054 fine</p>');
    const model = readEditor(el);
    const start = model.text.indexOf('IT60');
    const end = start + 'IT60 X054'.length;
    const range = model.rangeFor(start, end);
    expect(range?.toString()).toBe('IT60 X054');
  });

  it('maps a range that spans several paragraphs', () => {
    const el = editable('<p>-----BEGIN</p><p>QUJD</p><p>-----END</p>');
    const model = readEditor(el);
    const range = model.rangeFor(0, model.text.length);
    expect(range?.startContainer.textContent).toBe('-----BEGIN');
    expect(range?.endContainer.textContent).toBe('-----END');
    expect(range?.endOffset).toBe('-----END'.length);
  });

  it('returns null for offsets outside the text', () => {
    expect(readEditor(editable('<p>ciao</p>')).rangeFor(2, 99)).toBeNull();
  });
});

describe('readEditor (textarea)', () => {
  it('reads the value and has no DOM ranges', () => {
    const model = readEditor(textarea('riga 1\nriga 2'));
    expect(model.text).toBe('riga 1\nriga 2');
    expect(model.rangeFor(0, 4)).toBeNull();
  });
});

describe('replaceInEditor (textarea)', () => {
  it('replaces from the end so earlier offsets stay valid, and fires input events', async () => {
    const el = textarea('mail a@example.com e b@example.com');
    let inputs = 0;
    el.addEventListener('input', () => inputs++);
    const ok = await replaceInEditor(el, [
      { start: 5, end: 18, value: 'a@example.com', replacement: '[EMAIL_1]' },
      { start: 21, end: 34, value: 'b@example.com', replacement: '[EMAIL_2]' },
    ]);
    expect(ok).toBe(true);
    expect(el.value).toBe('mail [EMAIL_1] e [EMAIL_2]');
    expect(inputs).toBe(2);
  });

  it('refuses to write when the text changed in the meantime', async () => {
    const el = textarea('mail x@example.com');
    const ok = await replaceInEditor(el, [
      { start: 5, end: 18, value: 'a@example.com', replacement: '[EMAIL_1]' },
    ]);
    expect(ok).toBe(false);
    expect(el.value).toBe('mail x@example.com');
  });
});
