// A real ProseMirror editor, the engine behind Tiptap (claude.ai) and ChatGPT's composer.
// Site-specific attributes come from `data-attrs` on #editor. "Send" records what the
// *editor state* holds (not the DOM), which is what a chat app would send to its server.
import { schema } from 'prosemirror-schema-basic';
import { EditorState } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';

const host = /** @type {HTMLElement} */ (document.querySelector('#editor'));
/** @type {unknown} */
const parsed = JSON.parse(host.dataset.attrs ?? '{}');
const siteAttrs = /** @type {Record<string, string>} */ (parsed);

const view = new EditorView(host, {
  state: EditorState.create({ schema }),
  attributes: { role: 'textbox', 'aria-label': 'Prompt', ...siteAttrs },
});

/** @type {string[]} */
const sent = [];
Object.assign(window, { __sent: sent });
document.querySelector('#send')?.addEventListener('click', () => {
  const { doc } = view.state;
  sent.push(doc.textBetween(0, doc.content.size, '\n', '\n'));
  view.dispatch(view.state.tr.delete(0, doc.content.size));
});
