# AI Paste Guard

Browser extension (Chrome and Firefox, Manifest V3) that detects sensitive data in prompts
typed or pasted into AI chats and lets you mask it before sending. Everything runs locally.

> **This is a demo / portfolio project, not a DLP product.** It reduces accidental leaks of
> common data types; it does not guarantee that no sensitive data reaches an AI service.
> See [Known limitations](#known-limitations).

<!-- Full README (how it works, privacy model, supported data, demo GIF, "Built with
     Claude Code") comes with phase 6. -->

## Known limitations

- **Checksums are strict on purpose.** IBANs (ISO 13616 mod-97), codici fiscali (check
  character), partite IVA and card numbers (Luhn) are reported only when their check digits
  are valid. This keeps false positives low (order numbers, transaction IDs and other
  look-alikes are not flagged), but a real value copied with a typo is not reported either:
  an IBAN with one wrong digit fails mod-97 and is ignored, although most of it is still
  the real account number. A possible extension is a second, lower-confidence tier
  ("possible IBAN") for values with the right shape but a wrong checksum.
- **Overlapping formats.** If the credit card detector is turned off, an American Express
  number written in groups can be reported as a phone number instead.
