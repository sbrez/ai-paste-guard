# <img src="assets/icon.svg" alt="" width="36" align="top" /> AI Paste Guard

Browser extension (Chrome and Firefox, Manifest V3) that spots sensitive data in prompts
typed or pasted into AI chats (**Claude**, **ChatGPT**, **Gemini**) and replaces it with
placeholders such as `[IBAN_1]` before you send. **Everything runs locally**: no network
requests, no analytics, nothing detected is ever stored.

> [!IMPORTANT]
> **This is a demo / portfolio project, not a DLP product.** It reduces accidental leaks of
> common data types; it does not guarantee that no sensitive data reaches an AI service.
> See [Known limitations](#known-limitations).

![AI Paste Guard on claude.ai: a pasted prompt is highlighted, masked with one click and sent with placeholders only](docs/demo.gif)

**Install:** [Chrome Web Store](https://chromewebstore.google.com/detail/ai-paste-guard/omkepajpgjmadgenceaihnbobfjemeje) ·
[Firefox Add-ons](https://addons.mozilla.org/firefox/addon/ai-pasteguard/)

## Features

- **Detects 12 data types** as you type or paste: Italian personal and tax data, bank and
  card numbers, contact details and developer secrets (see the [table](#supported-data)).
- **Validates before warning.** Checksums and structure checks (mod-97, Luhn, check
  characters, JSON decoding) keep false positives low.
- **Highlights in place** with the CSS Custom Highlight API: the site's editor DOM is never
  modified just to show a warning.
- **Masks in one click** with numbered placeholders (`[EMAIL_1]`, `[EMAIL_2]`, …); the same
  value always gets the same placeholder. The change goes through the editor's normal input
  path, so the site's own undo (Ctrl+Z / ⌘Z) reverts it.
- **Verifies the result.** After masking, it reads the editor back. If the site's editor did
  not take the change, it says so and offers the masked text to copy, instead of reporting
  a success that did not happen.
- **Popup** with a global pause switch, per-detector switches and anonymous statistics. The
  toolbar icon is green when active and grey when paused.
- UI in **English and Italian**, light and dark themes, keyboard and screen-reader friendly.

<p align="center">
  <img src="docs/popup.png" alt="The popup: protection switch, per-detector switches and statistics" width="300" />
</p>

## Supported data

| Data                | Placeholder        | How it is recognized                                                                                                                                                          |
| ------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Codice fiscale (IT) | `[CODICE_FISCALE]` | 16-character structure incl. _omocodia_, valid month and day, [check character](https://it.wikipedia.org/wiki/Codice_fiscale)                                                 |
| Partita IVA (IT)    | `[PARTITA_IVA]`    | 11 digits with an `IT` prefix or a nearby keyword (_P.IVA_, _VAT_…), valid office code, Luhn check digit                                                                      |
| IBAN                | `[IBAN]`           | 37 SEPA countries with their exact length, compact or in groups of 4, [ISO 13616 mod-97](https://en.wikipedia.org/wiki/International_Bank_Account_Number#Validating_the_IBAN) |
| Payment card        | `[CREDIT_CARD]`    | Visa, Mastercard, Amex, Discover, JCB, Diners, UnionPay, Maestro: issuer prefix and length, [Luhn](https://en.wikipedia.org/wiki/Luhn_algorithm)                              |
| Email address       | `[EMAIL]`          | Pragmatic address syntax with RFC length limits                                                                                                                               |
| Phone number        | `[PHONE]`          | Italian mobile and landline numbers (optional `+39` / `0039`), international numbers with a leading `+`                                                                       |
| AWS access key      | `[AWS_KEY]`        | Access key ID prefixes (`AKIA`, `ASIA`, …) and length                                                                                                                         |
| GitHub token        | `[GITHUB_TOKEN]`   | Classic (`ghp_`, `gho_`, …) and fine-grained (`github_pat_`) token formats                                                                                                    |
| OpenAI API key      | `[OPENAI_KEY]`     | Project, service-account and admin key formats, and the legacy format                                                                                                         |
| Anthropic API key   | `[ANTHROPIC_KEY]`  | `sk-ant-` key format                                                                                                                                                          |
| JSON Web Token      | `[JWT]`            | Three base64url parts; header and payload must decode to JSON objects, the header with an `alg`                                                                               |
| Private key (PEM)   | `[PRIVATE_KEY]`    | `BEGIN … PRIVATE KEY` blocks (RSA, EC, OpenSSH, PKCS#8, …), including truncated pastes                                                                                        |

Placeholders are numbered per type (`[IBAN_1]`, `[IBAN_2]`, …). When two matches overlap,
the more specific type wins (for example a valid card number over the phone-number pattern
it also matches).
A test keeps `scan()` under 5 ms on a 10,000-character prompt, and adversarial inputs are
tested against regex backtracking blow-ups.

## How it works

```mermaid
flowchart LR
  A[Prompt input<br/>ProseMirror / Quill] -- "MutationObserver<br/>+ input / paste" --> B["scan(text)<br/>12 detectors"]
  B --> C[Highlight<br/>CSS Highlight API]
  B --> D[Banner<br/>Shadow DOM]
  D -- Mask --> E["mask(text)<br/>→ placeholders"]
  E -- "execCommand('insertText')<br/>or synthetic paste" --> A
  E --> F{Editor text ==<br/>masked text?}
  F -- yes --> G[“Masked” notice<br/>+ anonymous counters]
  F -- no --> H[“Could not mask”<br/>+ text to copy]
```

1. **Find the input.** AI chats are single-page apps that re-create their composer often. A
   per-site adapter (`src/adapters/`) holds the only site-specific code: a list of
   selectors, most specific first, so a DOM change degrades to a broader match. A
   `MutationObserver` re-attaches when the composer is re-mounted.
2. **Read and scan.** The editor's content is turned into plain text (paragraphs and line
   breaks preserved) with a map back to DOM ranges. Scanning is debounced while typing and
   immediate on paste. Detectors are pure functions: a pattern match first, then validation.
3. **Warn.** Matches are highlighted through `CSS.highlights` (no DOM changes) and summarized
   in a banner rendered in a Shadow DOM, so the page's styles cannot affect it.
4. **Mask.** Rich editors keep their own document model: changing their DOM directly would be
   undone or ignored. The extension selects each match and replaces it the way a user would,
   through `execCommand('insertText')`, falling back to a synthetic paste, from the last
   match to the first so earlier offsets stay valid. It then **reads the editor back**: what
   is there is what will be sent.

The settings popup and the background script only deal with switches, counters and the
toolbar icon; detection and masking happen entirely in the content script.

## Privacy model

See also the [privacy policy](PRIVACY.md).

**Nothing leaves the browser.** The extension makes no network requests at all, and this is
enforced, not just promised:

| Safeguard                                                                                                         | Where                             |
| ----------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Lint error on `fetch`, XHR, WebSocket, EventSource, `sendBeacon`, dynamic `import()` and `storage.sync` in `src/` | `eslint.config.js`                |
| The shipped JavaScript bundles are searched for network APIs                                                      | `tests/manifest/manifest.test.ts` |
| Every end-to-end test fails on any network request                                                                | `tests/e2e/fixtures.ts`           |
| Permissions are pinned: a change must edit the test                                                               | `tests/manifest/manifest.test.ts` |

The bundle check has already earned its place twice: it caught a `fetch()` that a UI helper
of the build framework pulled in (replaced by a hand-built Shadow DOM) and one in Vite's
`modulepreload` polyfill (turned off).

**Minimal permissions.**

| Permission                                                        | Why                                                      |
| ----------------------------------------------------------------- | -------------------------------------------------------- |
| `storage`                                                         | Settings and anonymous counters, in `storage.local` only |
| Content script on `claude.ai`, `chatgpt.com`, `gemini.google.com` | Read the prompt input and write the masked text          |

No `host_permissions`, `<all_urls>`, `tabs`, `scripting` or `webRequest`. The background
script has a single job: restoring the toolbar icon (green or grey) after a browser restart.
On Firefox, the manifest declares that no data is collected (`data_collection_permissions`).

**What is stored, and what is not.**

| Stored (`storage.local`)                                    | Never stored                                                           |
| ----------------------------------------------------------- | ---------------------------------------------------------------------- |
| Pause switch and which detectors are off                    | Detected values                                                        |
| How many times _Mask_ was used, and how many items per type | The placeholder ↔ value mapping (memory only, discarded with the page) |
|                                                             | Sites, prompts, timestamps                                             |

## Installation (from source)

Requirements: Node.js 22.18 or later and pnpm (`corepack enable`).

```bash
pnpm install
pnpm build            # Chrome → .output/chrome-mv3
pnpm build:firefox    # Firefox → .output/firefox-mv3
```

- **Chrome / Edge:** open `chrome://extensions`, enable _Developer mode_, _Load unpacked_ and
  pick `.output/chrome-mv3`.
- **Firefox (140+):** open `about:debugging#/runtime/this-firefox`, _Load Temporary
  Add-on…_ and pick `.output/firefox-mv3/manifest.json`.

To try it safely, paste this synthetic prompt (only fake or published sample values):

```
Hi, I'm Mario Rossi, codice fiscale RSSMRA85T10A562S.
My IBAN is IT60 X054 2811 1010 0000 0123 456, email mario.rossi@example.com,
card 4111 1111 1111 1111. Can you write a short cover letter for me?
```

## Development

```bash
pnpm dev              # dev build with Chrome and live reload (pnpm dev:firefox for Firefox)
pnpm typecheck        # tsc --noEmit, strict
pnpm lint             # ESLint (type-aware, strict) + Prettier
pnpm test             # unit tests (Vitest)
pnpm test:e2e         # end-to-end tests (Playwright)
pnpm icons            # re-render public/icons/ from assets/icon.svg
pnpm zip              # store-ready zip (pnpm zip:firefox)
```

Stack: TypeScript (strict, no `any`), [WXT](https://wxt.dev), Vite, vanilla DOM for all UI
(no framework), Vitest + jsdom, Playwright.

```
src/
  detectors/     pure functions, no DOM: one file per data type + scan() registry
  masking/       mask(text, matches) → { text, mapping }
  adapters/      the only site-specific code: selectors + reading/writing rich editors
  guard/         PromptGuard: observe → scan → highlight/banner → mask → verify
  settings/      typed storage.local access (settings, counters)
  ui/            banner, highlight, popup, toolbar icon, i18n
  entrypoints/   content script, popup, background (WXT)
tests/           unit tests mirror src/; e2e/ has the per-site fixture pages
public/_locales/ English and Italian UI strings
```

### Adding a detector

1. Write the tests first (`tests/detectors/`): valid values, invalid checksums, near misses
   and values inside realistic text. Use synthetic data only; `tests/helpers/synthetic.ts`
   generates valid check digits.
2. Implement it in `src/detectors/`: a pattern, then validation; link the algorithm's
   reference in a comment.
3. Register it in `DETECTOR_IDS` (its position is its priority on overlaps), in the popup
   groups (`src/ui/popup.ts`) and in both `_locales`; tests fail until all three agree.
4. Add a row to the table above.

## Testing

```bash
pnpm typecheck && pnpm lint && pnpm test   # unit tests, incl. manifest and bundle checks
pnpm test:e2e                              # end-to-end (Playwright, Chromium)
pnpm lint:firefox                          # Firefox build + web-ext lint
```

- **Unit tests** (about 270) cover every detector, masking, the editor text model and safe
  replacement, the guard's state machine, settings parsing, the popup, the i18n catalogs and
  the built manifest and bundles.
- **End-to-end tests** load the production build into Chromium and serve a local fixture
  page **at each supported site's real origin** (claude.ai, chatgpt.com, gemini.google.com),
  so the manifest under test is the shipped one. Each page runs the same editor engine as
  the real site (ProseMirror for Claude and ChatGPT, Quill for Gemini), and every test
  checks what the **editor's own model** would send, not just the DOM.
- **On the real sites**, masking was verified by hand on Claude, ChatGPT and Gemini by
  checking the outgoing request in DevTools: it contains the placeholders, not the values.

### Firefox (manual)

Playwright cannot load extensions into Firefox, so Firefox is checked by hand
(`pnpm dev:firefox`, or load `.output/firefox-mv3/manifest.json` from `about:debugging`).
On claude.ai, chatgpt.com and gemini.google.com:

1. Paste the synthetic prompt above: the banner appears above the input and the values are
   highlighted.
2. Click **Mask**: placeholders replace the values; send, and check in the Network panel
   that the request contains `[IBAN_1]` and not the IBAN.
3. **Ignore** hides the banner and leaves the text as typed.
4. Popup: switching a detector off stops it being reported on the open page; the pause
   switch hides the banner and turns the toolbar icon grey (also after restarting Firefox).
5. After a mask, the popup statistics go up; **Reset statistics** clears them.
6. The console shows no `[AI Paste Guard]` warnings.

## Known limitations

- **It warns, it does not block.** Sending is never prevented: you can ignore the warning or
  send before masking. Masking is one-way: placeholders in the AI's answer are not turned
  back into the original values.
- **Only what it knows.** Names, postal addresses, passwords and free-form secrets are not
  detected, nor is anything in uploaded files, images or voice input. Only the main prompt
  box is watched.
- **Checksums are strict on purpose.** IBANs, codici fiscali, partite IVA and card numbers
  are reported only when their check digits are valid. This keeps false positives low
  (order numbers, transaction IDs and other look-alikes are not flagged), but a real value
  copied with a typo is not reported either: an IBAN with one wrong digit fails mod-97 and
  is ignored, although most of it is still the real account number. A possible extension is
  a second, lower-confidence tier ("possible IBAN") for values with the right shape but a
  wrong checksum.
- **Site DOM changes.** The supported sites change their markup often. Each adapter tries
  several selectors from most to least specific, and masking is verified against the
  editor afterwards (if it cannot be written, the masked text is offered to copy instead),
  but a redesign can still stop detection on a site until the adapter is updated.
- **Automated end-to-end tests run on Chromium only**; Firefox is tested manually (see
  [Testing](#testing)).
- **Overlapping formats.** If the credit card detector is turned off, an American Express
  number written in groups can be reported as a phone number instead.

## Built with Claude Code

This project was built with [Claude Code](https://www.anthropic.com/claude-code), Anthropic's
agentic coding tool, as an experiment in AI-assisted development with a human in the loop:

- **The rules came first.** [`CLAUDE.md`](CLAUDE.md) sets the non-negotiable principles
  (local only, minimal permissions, never persist detected values, no false sense of
  security), the detector contract and the workflow. Claude Code read it at the start of
  every session.
- **Work in reviewed phases.** Plan → scaffolding → detectors (tests first) → one site →
  popup → more sites → docs. After each phase Claude Code stopped, summarized and waited for
  approval; design choices (which IBAN countries, phone formats, minimum Firefox version,
  the grey/green toolbar icon) were the author's.
- **Principles turned into checks.** Rather than relying on the model remembering the rules,
  the privacy principles became lint rules and tests, which caught real issues during
  development (see [Privacy model](#privacy-model)).
- **Verified by a human on the real sites**, since automated tests cannot log in to Claude,
  ChatGPT or Gemini.
- **Small, reviewable history:** Conventional Commits, one feature or detector per commit.

## License

[MIT](LICENSE)
