# AI Paste Guard

Browser extension (Chrome and Firefox, Manifest V3) that detects sensitive data in prompts
typed or pasted into AI chats and lets you mask it before sending. Everything runs locally.

> **This is a demo / portfolio project, not a DLP product.** It reduces accidental leaks of
> common data types; it does not guarantee that no sensitive data reaches an AI service.
> See [Known limitations](#known-limitations).

<!-- Full README (how it works, privacy model, supported data, demo GIF, "Built with
     Claude Code") comes with phase 6. -->

## Testing

```bash
pnpm typecheck && pnpm lint && pnpm test   # unit tests (Vitest), incl. manifest and bundle checks
pnpm test:e2e                              # end-to-end (Playwright, Chromium)
pnpm lint:firefox                          # Firefox build + web-ext lint
```

The end-to-end suite loads the production build into Chromium and serves a local fixture
page **at each supported site's real origin** (claude.ai, chatgpt.com, gemini.google.com),
so the manifest is the shipped one. Each page runs the same editor engine as the real site
(ProseMirror for Claude and ChatGPT, Quill for Gemini), and every test checks what the
editor's own model would send, not just the DOM. Every test also fails if the page or the
extension makes any network request.

### Firefox (manual)

Playwright cannot load extensions into Firefox, so Firefox is checked by hand
(`pnpm dev:firefox`, or load `.output/firefox-mv3/manifest.json` from `about:debugging`).
On claude.ai, chatgpt.com and gemini.google.com:

1. Type or paste the synthetic prompt below: the banner appears above the input and the
   values are highlighted.
   ```
   CF RSSMRA85T10A562S, IBAN IT60 X054 2811 1010 0000 0123 456, mail mario.rossi@example.com
   ```
2. Click **Mask**: placeholders replace the values; send, and check in the Network panel
   that the request contains `[IBAN_1]` and not the IBAN.
3. **Ignore** hides the banner and leaves the text as typed.
4. Popup: switching a detector off stops it being reported on the open page; the pause
   switch hides the banner and turns the toolbar icon grey (also after restarting Firefox).
5. After a mask, the popup statistics go up; **Reset statistics** clears them.
6. The console shows no `[AI Paste Guard]` warnings.

## Known limitations

- **Checksums are strict on purpose.** IBANs (ISO 13616 mod-97), codici fiscali (check
  character), partite IVA and card numbers (Luhn) are reported only when their check digits
  are valid. This keeps false positives low (order numbers, transaction IDs and other
  look-alikes are not flagged), but a real value copied with a typo is not reported either:
  an IBAN with one wrong digit fails mod-97 and is ignored, although most of it is still
  the real account number. A possible extension is a second, lower-confidence tier
  ("possible IBAN") for values with the right shape but a wrong checksum.
- **Site DOM changes.** The supported sites change their markup often. Each adapter tries
  several selectors from most to least specific, and masking is verified against the
  editor afterwards (if it cannot be written, the masked text is offered to copy instead),
  but a redesign can still stop detection on a site until the adapter is updated.
- **Automated end-to-end tests run on Chromium only**; Firefox is tested manually (see
  [Testing](#testing)).
- **Overlapping formats.** If the credit card detector is turned off, an American Express
  number written in groups can be reported as a phone number instead.
