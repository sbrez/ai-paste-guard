// A real Quill editor, the engine behind Gemini's composer (loaded as the UMD build, which
// defines `window.Quill`). Quill keeps its own document model, synced from the DOM by a
// MutationObserver: "Send" records that model (`getText()`), which is what Gemini sends.

const { Quill } = /** @type {{ Quill: typeof import('quill').default }} */ (
  /** @type {unknown} */ (window)
);

const quill = new Quill('#editor', { formats: ['bold', 'italic'] });
quill.root.setAttribute('role', 'textbox');
quill.root.setAttribute('aria-label', 'Prompt');

/** @type {string[]} */
const sent = [];
Object.assign(window, { __sent: sent });
document.querySelector('#send')?.addEventListener('click', () => {
  // Quill always ends its text with a newline.
  sent.push(quill.getText().replace(/\n$/, ''));
  quill.setText('');
});
