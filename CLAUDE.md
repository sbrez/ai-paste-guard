# CLAUDE.md — AI Paste Guard

Browser extension (Chrome + Firefox, Manifest V3) that detects sensitive data in prompts
typed or pasted into AI chat interfaces (ChatGPT, Claude, Gemini) and lets the user mask it
before sending. Portfolio / learning project: code quality, tests and clarity matter more
than feature count.

## Non-negotiable principles

1. **Everything runs locally.** No `fetch`, no XHR, no WebSocket, no remote scripts, no
   analytics, no telemetry. If a feature seems to need the network, stop and ask.
2. **Minimal permissions.** Only `storage` plus host permissions for the supported AI sites.
   Never `<all_urls>`, `tabs`, `scripting` or `webRequest` without explicit approval.
3. **Never persist detected values.** Matched values and the mask mapping live only in
   memory in the content script. `storage` holds settings and anonymous counters only.
4. **No false sense of security.** The README must state clearly that this is a demo and
   not a DLP product.

## Stack

- TypeScript (strict), [WXT](https://wxt.dev) for build and cross-browser output
- Vanilla TS + minimal CSS for the popup and in-page UI (no framework unless needed)
- Vitest for unit tests, Playwright for end-to-end tests on a local fixture page
- pnpm, ESLint, Prettier

## Commands

```bash
pnpm dev            # dev build + Chrome with the extension loaded
pnpm dev:firefox    # same for Firefox
pnpm build          # production build (Chrome); pnpm build:firefox for Firefox
pnpm zip            # store-ready zip
pnpm test           # Vitest
pnpm test:e2e       # Playwright
pnpm typecheck      # tsc --noEmit
pnpm lint
```

## Structure

```
src/
  detectors/          # pure functions, no DOM, no browser APIs
    types.ts          # Detector, Match, DetectorId
    codiceFiscale.ts  # + checksum and omocodia
    iban.ts           # ISO 13616 mod-97, IT length 27
    partitaIva.ts     # Italian VAT check digit
    creditCard.ts     # Luhn
    email.ts, phone.ts
    secrets.ts        # AWS, GitHub, OpenAI, Anthropic, JWT, PEM private keys
    index.ts          # registry + scan(text) -> Match[] (sorted, non-overlapping)
  masking/            # mask(text, matches) -> { text, mapping }  e.g. [IBAN_1]
  adapters/           # one file per site: how to find the prompt input and write to it
    chatgpt.ts, claude.ts, gemini.ts, types.ts
  entrypoints/
    content.ts        # observes input, runs scan (debounced), shows UI
    popup/            # settings toggles per detector + counters
    background.ts     # only if really needed
  ui/                 # in-page warning banner/highlight (Shadow DOM, isolated styles)
tests/
  detectors/*.test.ts
  e2e/fixture.html + *.spec.ts
```

## Detector contract

```ts
export interface Match {
  detectorId: DetectorId;
  start: number; // index in the original text
  end: number;   // exclusive
  value: string;
}

export interface Detector {
  id: DetectorId;
  label: string;          // shown in UI, Italian + English via i18n
  find(text: string): Match[];
}
```

- Pattern match first, then **validate** (checksum/structure) to cut false positives.
- Detectors are pure and synchronous; keep `scan()` fast (< 5 ms on 10k chars).

### Adding a detector

1. Write tests first: valid examples, invalid checksums, near misses, text in context.
2. Use only synthetic test data. Never real personal data, never real keys.
3. Register it in `detectors/index.ts` and in the popup settings.
4. Update the README table of supported data types.

## Site adapters

- AI chat UIs are SPAs with rich editors (often `contenteditable`/ProseMirror) and change
  their DOM often. All selectors live in `adapters/`, never elsewhere.
- Use a `MutationObserver` to find the input when it is (re)mounted.
- When writing masked text back, trigger the events the editor listens to
  (e.g. `beforeinput`/`input`, or `execCommand('insertText')` as fallback) and verify
  the site's send button actually sends the masked text.
- If an adapter breaks, fail silently in the page and log a single `console.warn`.

## Workflow rules for Claude

- For non-trivial changes: explore, propose a short plan, wait for approval, then implement.
- Small, focused commits with clear messages (Conventional Commits).
- Before saying a task is done: `pnpm typecheck && pnpm lint && pnpm test` all green.
- Don't add dependencies without saying why; prefer small, well-known ones.
- Don't add permissions, network access or storage of detected values (see principles).
- Keep the README up to date: what it does, how it works, privacy model, screenshots/GIF,
  and a short "Built with Claude Code" section.

## Code style

- Strict TypeScript, no `any`. Named exports. Small functions.
- Comments explain *why*, not *what*. Checksum algorithms get a reference link.
- UI copy in Italian and English (`_locales/`).
