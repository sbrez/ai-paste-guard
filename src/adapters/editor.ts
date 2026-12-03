import type { PromptInput } from './types';

/**
 * Plain-text view of a prompt input, plus a way back from text offsets to the DOM.
 *
 * Rich editors (ProseMirror/Tiptap, Quill, Lexical) render one element per paragraph and
 * add helper nodes such as trailing `<br>`s. Detectors work on plain text, so we build
 * the text ourselves and remember which text node each character came from: this is what
 * lets us highlight and replace a match without touching anything else.
 */
export interface EditorModel {
  readonly text: string;
  /** DOM range covering `[start, end)`; null for textareas or offsets outside the text. */
  rangeFor(start: number, end: number): Range | null;
}

export interface Replacement {
  readonly start: number;
  readonly end: number;
  /** Text expected at `[start, end)`; nothing is written if the prompt changed meanwhile. */
  readonly value: string;
  readonly replacement: string;
}

interface Segment {
  readonly node: Text;
  readonly start: number;
}

// prettier-ignore
const BLOCK_TAGS = new Set([
  'ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'DD', 'DIV', 'DL', 'DT', 'FIGCAPTION', 'FIGURE',
  'FOOTER', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HEADER', 'HR', 'LI', 'OL', 'P', 'PRE',
  'SECTION', 'TABLE', 'TR', 'UL',
]);
const SKIPPED_TAGS = new Set(['SCRIPT', 'STYLE', 'TEMPLATE']);

const isTextarea = (el: PromptInput): el is HTMLTextAreaElement => el.tagName === 'TEXTAREA';

/**
 * Editors keep a `<br>` at the end of a paragraph so that an empty line has height; it is
 * not part of the text (ProseMirror marks it with a class, others just leave it last).
 */
function isTrailingBreak(br: Element): boolean {
  if (br.classList.contains('ProseMirror-trailingBreak')) return true;
  for (let next = br.nextSibling; next; next = next.nextSibling) {
    if (next.nodeType === Node.ELEMENT_NODE || (next.textContent ?? '') !== '') return false;
  }
  return true;
}

function readContentEditable(root: HTMLElement): EditorModel {
  let text = '';
  const segments: Segment[] = [];
  // A newline is owed after a block ends, and paid only if more content follows. This
  // keeps empty paragraphs as blank lines without adding a newline at the very end.
  let newlineOwed = false;
  const payNewline = (): void => {
    if (newlineOwed) text += '\n';
    newlineOwed = false;
  };

  const visit = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) {
      const data = (node as Text).data;
      if (data === '') return;
      payNewline();
      segments.push({ node: node as Text, start: text.length });
      text += data;
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    if (SKIPPED_TAGS.has(el.tagName)) return;
    if (el.tagName === 'BR') {
      if (isTrailingBreak(el)) return;
      payNewline();
      text += '\n';
      return;
    }
    const isBlock = BLOCK_TAGS.has(el.tagName);
    if (isBlock) payNewline();
    el.childNodes.forEach(visit);
    if (isBlock) newlineOwed = true;
  };
  root.childNodes.forEach(visit);

  const rangeFor = (start: number, end: number): Range | null => {
    if (start < 0 || end > text.length || start >= end) return null;
    // Matches never start or end on a synthetic newline, so both ends fall inside text nodes.
    const first = segments.find((s) => s.start <= start && start < s.start + s.node.length);
    const last = segments.find((s) => s.start < end && end <= s.start + s.node.length);
    if (!first || !last) return null;
    const range = root.ownerDocument.createRange();
    range.setStart(first.node, start - first.start);
    range.setEnd(last.node, end - last.start);
    return range;
  };

  return { text, rangeFor };
}

export function readEditor(input: PromptInput): EditorModel {
  if (isTextarea(input)) return { text: input.value, rangeFor: () => null };
  return readContentEditable(input);
}

/** Lets the editor framework process DOM changes (ProseMirror syncs on mutation records). */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function execInsertText(doc: Document, text: string): boolean {
  try {
    // Deprecated but still the only API that edits through the browser's own editing
    // pipeline: it fires beforeinput/input and keeps native undo working.
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    return doc.execCommand('insertText', false, text);
  } catch {
    return false;
  }
}

function isReplaced(input: PromptInput, r: Replacement): boolean {
  return readEditor(input).text.slice(r.start, r.start + r.replacement.length) === r.replacement;
}

async function replaceInTextarea(input: HTMLTextAreaElement, r: Replacement): Promise<boolean> {
  input.focus({ preventScroll: true });
  input.setSelectionRange(r.start, r.end);
  execInsertText(input.ownerDocument, r.replacement);
  await settle();
  if (isReplaced(input, r)) return true;
  // Fallback: frameworks such as React read the value on `input`; setRangeText bypasses
  // their value setter, so the change is noticed.
  input.setRangeText(r.replacement, r.start, r.end, 'end');
  input.dispatchEvent(
    new InputEvent('input', {
      bubbles: true,
      inputType: 'insertReplacementText',
      data: r.replacement,
    }),
  );
  return isReplaced(input, r);
}

function selectRange(input: HTMLElement, r: Replacement): boolean {
  const range = readEditor(input).rangeFor(r.start, r.end);
  const selection = input.ownerDocument.getSelection();
  if (!range || !selection) return false;
  input.focus({ preventScroll: true });
  selection.removeAllRanges();
  selection.addRange(range);
  return true;
}

async function replaceInContentEditable(input: HTMLElement, r: Replacement): Promise<boolean> {
  const before = readEditor(input).text;
  if (!selectRange(input, r)) return false;
  execInsertText(input.ownerDocument, r.replacement);
  await settle();
  if (isReplaced(input, r)) return true;
  // Only retry if nothing changed: a half-applied edit must not be compounded.
  if (readEditor(input).text !== before || !selectRange(input, r)) return false;
  // Fallback: a synthetic paste, which rich editors handle through their own clipboard code.
  const clipboardData = new DataTransfer();
  clipboardData.setData('text/plain', r.replacement);
  input.dispatchEvent(
    new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }),
  );
  await settle();
  return isReplaced(input, r);
}

/**
 * Writes replacements into the prompt through the editor's own input handling, so the
 * site's state (not just the DOM) ends up with the new text. Applied from the last match
 * backwards so earlier offsets stay valid. Returns false as soon as one step fails or the
 * prompt no longer contains the expected value; the caller then verifies and falls back.
 */
export async function replaceInEditor(
  input: PromptInput,
  replacements: readonly Replacement[],
): Promise<boolean> {
  const fromLast = [...replacements].sort((a, b) => b.start - a.start);
  for (const r of fromLast) {
    if (readEditor(input).text.slice(r.start, r.end) !== r.value) return false;
    const ok = isTextarea(input)
      ? await replaceInTextarea(input, r)
      : await replaceInContentEditable(input, r);
    if (!ok) return false;
  }
  return true;
}
