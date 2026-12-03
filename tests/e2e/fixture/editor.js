// A real ProseMirror editor, the engine behind Tiptap (claude.ai) and ChatGPT's composer.
// "Send" records what the *editor state* holds (not the DOM), which is what a chat app
// would actually send to its server.
import { schema } from 'prosemirror-schema-basic';
import { EditorState } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';

const view = new EditorView(document.querySelector('#editor'), {
  state: EditorState.create({ schema }),
  attributes: { 'data-testid': 'chat-input', role: 'textbox', 'aria-label': 'Prompt' },
});

/** @type {string[]} */
const sent = [];
Object.assign(window, { __sent: sent });
document.querySelector('#send').addEventListener('click', () => {
  const { doc } = view.state;
  sent.push(doc.textBetween(0, doc.content.size, '\n', '\n'));
  view.dispatch(view.state.tr.delete(0, doc.content.size));
});
