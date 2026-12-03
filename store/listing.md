# Store listing — AI Paste Guard

Texts and answers to paste into the Chrome Web Store and addons.mozilla.org (AMO) forms.
Images are in [`images/`](images/). Privacy policy URL:
<https://github.com/sbrez/ai-paste-guard/blob/main/PRIVACY.md>

## Common fields

- **Name:** AI Paste Guard
- **Category:** Chrome: _Privacy & Security_ (if not offered: _Tools_) · AMO: _Privacy &
  Security_
- **Homepage / support URL:** <https://github.com/sbrez/ai-paste-guard> · issues:
  <https://github.com/sbrez/ai-paste-guard/issues>
- **License (AMO):** MIT
- **Languages:** English (default), Italian

## Short description

Chrome allows 132 characters, AMO 250.

**en** (120 characters)

> Spots IBANs, cards, tax codes, emails and API keys in AI chat prompts and masks them
> before you send. Runs 100% locally.

**it** (128 characters)

> Rileva IBAN, carte, codici fiscali, email e chiavi API nei prompt delle chat AI e li
> maschera prima dell'invio. Tutto in locale.

## Detailed description

### en

```
Pasted a document into an AI chat and forgot it contained an IBAN, a customer's email or an API key? AI Paste Guard checks what you type or paste into Claude, ChatGPT and Gemini and warns you before you send.

HOW IT WORKS
• As you type or paste, sensitive values are highlighted and a small banner lists what was found.
• One click on "Mask" replaces them with placeholders such as [IBAN_1] or [EMAIL_1]: the AI can still help you, without seeing the real values.
• Undo with Ctrl+Z (⌘Z on Mac), or click "Ignore" if a value is meant to be there.

WHAT IT DETECTS
• Italian codice fiscale and partita IVA
• IBAN (37 SEPA countries)
• Payment card numbers (Visa, Mastercard, Amex and more)
• Email addresses and phone numbers
• AWS, GitHub, OpenAI and Anthropic keys, JSON Web Tokens, private keys (PEM)
Values are validated (checksums such as mod-97 and Luhn), not just pattern-matched, to keep false alarms low.

PRIVATE BY DESIGN
• Everything runs in your browser. The extension makes no network requests at all: no analytics, no telemetry, no remote code.
• Detected values are never stored. Only your settings and anonymous counts (e.g. "3 IBANs masked") are kept, locally.
• Minimal permissions: storage, plus access to the three supported chat sites only.
• Open source: https://github.com/sbrez/ai-paste-guard

SETTINGS
Turn each data type on or off, pause protection with one switch (the toolbar icon turns grey), and see or reset your anonymous statistics.

PLEASE NOTE
This is an open-source demo project, not a data-loss-prevention (DLP) product. It catches common, well-formed data types; it does not detect names, addresses or free-text secrets, does not check uploaded files, and does not block sending. Keep reviewing what you share.
```

### it

```
Hai incollato un documento in una chat AI dimenticando che conteneva un IBAN, l'email di un cliente o una chiave API? AI Paste Guard controlla ciò che scrivi o incolli in Claude, ChatGPT e Gemini e ti avvisa prima dell'invio.

COME FUNZIONA
• Mentre scrivi o incolli, i dati sensibili vengono evidenziati e un piccolo banner elenca cosa è stato trovato.
• Con un clic su "Maschera" vengono sostituiti da segnaposto come [IBAN_1] o [EMAIL_1]: l'AI può aiutarti lo stesso, senza vedere i valori reali.
• Annulla con Ctrl+Z (⌘Z su Mac), oppure clicca "Ignora" se un dato deve restare.

COSA RILEVA
• Codice fiscale e partita IVA
• IBAN (37 paesi SEPA)
• Numeri di carta di pagamento (Visa, Mastercard, Amex e altre)
• Indirizzi email e numeri di telefono
• Chiavi AWS, GitHub, OpenAI e Anthropic, JSON Web Token, chiavi private (PEM)
I valori vengono validati (checksum come mod-97 e Luhn), non solo riconosciuti dalla forma, per ridurre i falsi allarmi.

PRIVACY BY DESIGN
• Tutto avviene nel browser. L'estensione non fa alcuna richiesta di rete: niente analytics, niente telemetria, niente codice remoto.
• I dati rilevati non vengono mai salvati. Restano solo le impostazioni e conteggi anonimi (es. "3 IBAN mascherati"), in locale.
• Permessi minimi: storage e accesso ai soli tre siti di chat supportati.
• Open source: https://github.com/sbrez/ai-paste-guard

IMPOSTAZIONI
Attiva o disattiva ogni tipo di dato, metti in pausa la protezione con un interruttore (l'icona diventa grigia), consulta o azzera le statistiche anonime.

NOTA
È un progetto dimostrativo open source, non un prodotto di data loss prevention (DLP). Riconosce i tipi di dato più comuni e ben formati; non rileva nomi, indirizzi o segreti in testo libero, non controlla i file caricati e non blocca l'invio. Continua a verificare ciò che condividi.
```

## Chrome Web Store — Privacy practices tab

**Single purpose**

> Detect sensitive data (such as IBANs, card numbers and API keys) in the prompt box of
> supported AI chat sites and let the user replace it with placeholders before sending.

**Permission justifications**

- `storage`: Saves the user's settings (pause switch, which data types are enabled) and
  anonymous counters (how many items of each type were masked) in local storage. No
  detected values are stored.
- **Host permissions** (content script on claude.ai, chatgpt.com, gemini.google.com):
  Needed to read the text in the chat's prompt box to check it for sensitive data, and to
  replace it with placeholders when the user clicks "Mask". The extension runs on these
  three sites only.

**Remote code:** No, I am not using remote code. (All code is bundled in the package.)

**Data usage:** tick **none** of the data types. The extension processes the prompt text
locally to check it, but does not collect or transmit it. Then tick all three
certifications:

- I do not sell or transfer user data to third parties, outside of the approved use cases.
- I do not use or transfer user data for purposes that are unrelated to my item's single
  purpose.
- I do not use or transfer user data to determine creditworthiness or for lending
  purposes.

**Privacy policy URL:** <https://github.com/sbrez/ai-paste-guard/blob/main/PRIVACY.md>

**Account → Trader status (EU):** _Non-trader_ (free, personal open-source project).

## AMO — notes for reviewers

The add-on is built with WXT (Vite) and TypeScript; the attached source archive builds the
exact same files.

```
Requirements: Node.js 22.18 or later; pnpm 12.26.0 (run `corepack enable`, which picks the
version pinned in package.json).

pnpm install --frozen-lockfile
pnpm build:firefox

Output: .output/firefox-mv3/ (the same files as the submitted package).
```

How to test without an account on the AI sites: the automated end-to-end tests serve local
copies of the prompt editors; see "Testing" in README.md. With an account on any supported
site, paste this synthetic prompt (fake / published sample values only):

```
Hi, I'm Mario Rossi, codice fiscale RSSMRA85T10A562S.
My IBAN is IT60 X054 2811 1010 0000 0123 456, email mario.rossi@example.com,
card 4111 1111 1111 1111. Can you write a short cover letter for me?
```

The add-on makes no network requests; `data_collection_permissions` is set to `none`.
