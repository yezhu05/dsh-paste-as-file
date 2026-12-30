# dsh-paste-as-file

**English | [中文](docs/README.zh.md)**

Turn long pasted text in the DeepSeek Harness (DSH) chat input into a `.txt` or `.md` attachment — the way DeepSeek Web does it.

<p align="center">
  <img src="docs/img/demo-en.gif" alt="demo: long paste becomes a file card, click to preview and edit" width="720">
</p>

<p align="center">
  <img src="docs/img/features-en.png" alt="feature overview" width="880">
</p>

## ✨ Features

### 1. Auto-convert long pastes into attachments

When plain text pasted into the session composer reaches the threshold (default **20,000 characters**, matching official DeepSeek Web behavior), the plugin intercepts the paste and routes the clipboard text through the editor's own attachment pipeline — no more walls of text flooding the input box.

![converted card](docs/img/card-en.png)

- Readable filenames: first words of the text + timestamp, e.g. `meeting-notes-20261225.txt`
- A toast under the input confirms the conversion for ~5 seconds
- Hold **Shift while pasting** to always insert the raw text — the plugin never rewrites your clipboard

### 2. Click any converted card to preview & edit

DSH's native file cards are not clickable (only images get a preview), so the plugin restores DeepSeek Web behavior for **its own attachments**: click the card above the input or inside a message bubble to open a full-text preview dialog (close with Esc, the backdrop, or ✕). Hit **Edit** to change the text, then **Save**:

- Cards that are still draft attachments in the composer are re-uploaded with the edited text — what you send is exactly what you edited
- Cards inside already-sent messages update the local preview only
- Files from other sources are never touched

### 2b. Keep the raw text when you want it

Hold **Shift while pasting** and the plugin steps aside entirely — the raw text lands in the input box exactly as copied, ready to edit and send.

<p align="center">
  <img src="docs/img/escape-en.gif" alt="Shift+paste keeps the raw text" width="720">
</p>

### 3. Adjustable threshold & format

Open the plugin's detail page and change the threshold (1 – 100,000,000 characters) or switch between `.txt` and `.md`. Changes take effect immediately; the default 20,000 restores DeepSeek Web behavior.

<p align="center">
  <img src="docs/img/threshold-en.gif" alt="settings: threshold and format" width="720">
</p>

### 4. Markdown rendering toggle

Previewing a `.md` file shows a **Render / Source** switch in the dialog header. **Render** displays the Markdown as formatted HTML — headings, bold/italic, inline code, fenced code blocks, ordered/unordered lists, block quotes, tables, horizontal rules, links (with `javascript:` URLs neutralized) and images — using a built-in zero-dependency renderer with full HTML escaping, so light and dark themes both read correctly. **Source** (or **Edit**) shows the raw text. The choice is remembered in `localStorage` (`paste-as-file.mdRender`) and defaults to rendered view; the toggle is hidden in edit mode.

### 5. Resizable preview dialog

Drag the grip handle in the bottom-right corner of the preview dialog to resize it with the mouse — width and height follow the pointer (minimum 360 × 240), and the size applies for the current preview only, so the next file opens at the default size.

## 📦 Install

From the DSH plugin market (after the catalog entry is merged):

```powershell
dsh plugin add dsh-paste-as-file
```

Or directly from GitHub:

```powershell
dsh plugin add github:yezhu05/dsh-paste-as-file
```

Then reload the Web GUI and open the plugin's detail page to adjust the threshold / format.

## ⚙️ How it works

The client module registers a capture-phase `paste` listener on the document. When the event comes from a session composer, carries plain text, and exceeds the threshold (and Shift is not held), it calls `preventDefault()` and re-dispatches a synthetic `ClipboardEvent` carrying only a `File` built from the text, letting `@deepseek-ai/dsh-client-ui-conversation` take it through its normal file branch (`intakeFiles → addFiles`). The converted text is also stored in `localStorage` (`paste-as-file.previews`, max 20 entries / 2M characters each) to power click-to-preview. The settings card is rendered through the `plugins.bundle.config` slot (keyed by the package name `dsh-paste-as-file`). Settings live in `localStorage` (`paste-as-file.threshold` / `paste-as-file.format`).

No network access, no telemetry; storage is limited to the three `localStorage` keys above.

Compatibility: `package.json` declares `engines.dsh` (`>=0.3.0-rc.5`), which covers DSH 0.3.0-rc.5 and 0.4.0-rc.1. On 0.3.0-rc.5 the plugin was exercised live (paste conversion, card deletion, re-paste — all passed); on 0.4.0-rc.1 the slots and conversation-service calls were checked against the source, and the new Markdown-render and resize features have not yet been exercised live in the running app.

## 🗂 Layout

| File | Role |
| --- | --- |
| `package.json` | Manifest: `dsh.bundle.patch` + `dsh.client` injection declaration |
| `cordis.patch.yml` | Registers the `paste-as-file` plugin entry with cordis |
| `index.js` | Host-side stub (all logic lives in the client module) |
| `client.js` | Paste hook + settings card + toast + file-card preview & editing |
| `locale/en.json` `locale/zh.json` | Plugin title and description (EN/中文) |
| `icon.svg` | Plugin icon |
| `tools/gen_readme_art.py` | Generator for the README images / GIFs (Pillow) |

## 📋 Changelog

This repository follows a single-line version history; all features below ship in **1.0.0**.

- **1.0.0** — Unified release: long-paste → `.txt`/`.md` attachment with DeepSeek Web default threshold (20,000 chars), adjustable threshold and format on the plugin detail page, readable filenames, Shift-paste escape hatch, click-to-preview, and in-place editing of draft attachments (re-upload on save) or sent-message cards (local preview only); adapted to DSH 0.3.0-rc.5 (`engines.dsh`).
- **1.1.0** — Adapted to DSH 0.4.0-rc.1 (`engines.dsh >=0.4.0-rc.1`; no breaking API changes for this plugin). New: Markdown render/source toggle for `.md` previews (zero-dependency XSS-safe renderer, preference remembered) and mouse-drag resizing of the preview dialog (bottom-right handle, min 360 × 240).
- **1.2.0** — Widened `engines.dsh` to `>=0.3.0-rc.5` so the same release covers DSH 0.3.0-rc.5 (live-tested) and 0.4.0-rc.1 (source-checked). No code changes.

## 📄 License

[MIT](LICENSE)
