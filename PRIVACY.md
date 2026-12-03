# Privacy policy — AI Paste Guard

_Last updated: 3 December 2026_

AI Paste Guard is a browser extension that checks the text you type or paste into the
prompt box of supported AI chat sites (claude.ai, chatgpt.com, gemini.google.com) for
sensitive data, such as IBANs, card numbers or API keys, and lets you replace it with
placeholders before sending.

## Summary

**AI Paste Guard does not collect, transmit, sell or share any data.** Everything happens
locally in your browser.

## What the extension reads

On the supported sites only, the extension reads the text in the chat's prompt box in order
to check it. This text is processed in memory, inside your browser, and is never sent
anywhere by the extension. The extension does not read other pages, other parts of the
supported sites, your browsing history, or your files.

## What the extension stores

In your browser's local extension storage (`storage.local`), on your device only:

- your settings: whether protection is paused, and which data types are turned off;
- anonymous counters: how many times you used "Mask" and how many items of each type were
  masked. These are numbers only.

The extension **never stores** the sensitive values it detects, the text of your prompts,
the sites you used it on, or any timestamps. The mapping between placeholders and original
values exists only in memory while the page is open and is discarded when you close or
reload it.

You can reset the counters at any time from the extension's popup. Uninstalling the
extension deletes everything it stored.

## Network access

The extension makes **no network requests** of any kind: no analytics, no telemetry, no
crash reporting, no remote code. It does not use browser sync storage. This is enforced by
automated checks in the [source code](https://github.com/sbrez/ai-paste-guard).

Note that the AI chat sites themselves receive whatever you send them, as they would
without the extension. Masking only changes what you send; it does not change how those
sites handle your data.

## Permissions

- `storage`: to save your settings and the anonymous counters locally.
- Access to `claude.ai`, `chatgpt.com` and `gemini.google.com`: to read and, when you click
  "Mask", edit the text in the prompt box.

## Changes

Changes to this policy will be published in this file, in the project's public repository.

## Contact

Questions or concerns: open an issue at
<https://github.com/sbrez/ai-paste-guard/issues>.
