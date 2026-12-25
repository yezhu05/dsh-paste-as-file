# dsh-paste-as-file

**[English](README.md) · [中文](docs/README.zh.md)**

Turn long pasted text in the DSH chat input into a `.txt` or `.md` attachment — the way DeepSeek Web does it.

## What it does

- **Auto-convert on paste**: when plain text pasted into the session composer is at or above a threshold (default **20,000 characters**, matching the official DeepSeek Web behavior), the plugin intercepts the paste and packages the clipboard text into an attachment through the editor's own attachment pipeline — no more walls of text flooding the input box.
- **Readable filenames**: the attachment is named after the first few words of the text plus a timestamp (e.g. `meeting-notes-20261222-204300.txt`).
- **Switchable format**: choose `.txt` or `.md` in the settings card on the plugin's detail page.
- **Adjustable threshold**: type a new threshold (1 – 100,000,000 characters) in the settings card; it takes effect immediately. Clear the stored value (or enter 20000) to restore the default.
- **Plain-text escape hatch**: hold **Shift while pasting** (or paste again normally) to always insert the raw text — the plugin never rewrites your clipboard.
- **Toast notice**: a success/failure hint appears below the input for about 5 seconds.
- **Click to preview & edit**: DSH's native file cards are not clickable (only images get a preview), so the plugin restores the DeepSeek Web behavior for **its own attachments** — click the card above the input or inside a message bubble to open a full-text preview dialog (close with Esc, clicking the backdrop, or ✕). The **Edit** button at the bottom-right lets you modify the text and **Save**: if the card is still a draft attachment in the composer, saving re-uploads the edited text and replaces the original attachment, so what you send is exactly what you edited; cards inside already-sent messages only update the local preview. Files from other sources are untouched.
- **Compatible with current DSH**: `package.json` declares `engines.dsh` (`>=0.3.0-rc.5 <0.4.0-0`); verified against the DSH 0.3.0-rc.5 slot and conversation-service contracts, with live end-to-end tests.

## Install

From the DSH plugin market (after the catalog entry is merged):

```powershell
dsh plugin add dsh-paste-as-file
```

Or directly from GitHub:

```powershell
dsh plugin add github:yezhu05/dsh-paste-as-file
```

Reload the Web GUI afterwards, open the plugin's detail page and adjust the threshold / format in the settings card.

## How it works

The client module registers a capture-phase `paste` listener on the document. When the event comes from a session composer, carries plain text, and exceeds the threshold (and Shift is not held), it calls `preventDefault()` and re-dispatches a synthetic `ClipboardEvent` carrying only a `File` built from the text, letting `@deepseek-ai/dsh-client-ui-conversation` take it through its normal file branch (`intakeFiles → addFiles`). The converted text is also stored in `localStorage` (`paste-as-file.previews`, max 20 entries / 2M characters each) to power click-to-preview. The settings card is rendered through the `plugins.bundle.config` slot (keyed by the package name `dsh-paste-as-file`, the same contract used by the official voice-input bundle). Settings live in `localStorage` (`paste-as-file.threshold` / `paste-as-file.format`).

No network access, no telemetry; storage is limited to the three `localStorage` keys above.

## Layout

| File | Role |
| --- | --- |
| `package.json` | Manifest: `dsh.bundle.patch` + `dsh.client` injection declaration |
| `cordis.patch.yml` | Registers the `paste-as-file` plugin entry with cordis |
| `index.js` | Host-side stub (all logic lives in the client module) |
| `client.js` | Paste hook + settings card + toast + file-card preview & editing |
| `locale/en.json` `locale/zh.json` | Plugin title and description (EN/中文) |
| `icon.svg` | Plugin icon |

## Changelog

- **2.4.0** — Adapted to DSH 0.3.0-rc.5 (`engines.dsh` added; slot / conversation-service contracts re-verified); the preview dialog is now editable: click **Edit**, change the text, then **Save** — draft attachments get replaced with the edited file and re-uploaded; sent-message cards only update the local preview.
- **2.3.0** — Fixed the card's ✕ delete button being swallowed by the preview click handler (delete failed and a second file could not be added): the handler now walks up from the click target and passes through native controls (button / link / input / svg / close-like widgets) before deciding.
- **2.2.0** — Fixed click-to-preview not opening: the preview listener was accidentally registered into the preview-state broadcast set (a no-arg call threw); the overlay now mounts to `document.body` via `useDocumentPortal` so it is not clipped by the composer's stacking context.
- **2.1.0** — Added click-to-preview for converted file cards (DSH native file cards are not clickable).
- **2.0.0** — Default threshold aligned with the official DeepSeek Web (20,000 characters); settings moved from the composer plugin strip to the plugin detail page; attachment names now come from the first words of the text + timestamp.
- **1.0.0** — Initial release, default threshold 1000 characters, settings in the composer plugin strip.

## License

MIT — see [LICENSE](LICENSE).
