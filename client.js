window.__ModuleLoader__.load({
  id: 'dsh-paste-as-file',
  factory(require) {
    const React = require('react');
    const { useState, useEffect } = React;
    const h = React.createElement;
    // Set by apply(); resolves the conversation service that owns the
    // composer's draft attachments (see PreviewDock save handler).
    let conversationLookup = () => undefined;

    const LS_THRESHOLD = 'paste-as-file.threshold';
    const LS_FORMAT = 'paste-as-file.format';
    // Preview preference for .md files: rendered Markdown or the raw text.
    const LS_MD_RENDER = 'paste-as-file.mdRender';
    // DeepSeek Web converts pastes longer than this by default (20,000 chars).
    const DEFAULT_THRESHOLD = 20000;
    const NOTICE_MS = 5000;
    const LS_PREVIEWS = 'paste-as-file.previews';
    // Click-to-preview keeps the converted text so the file card behaves like
    // DeepSeek Web: clicking it opens the content. Capped to bound storage.
    const PREVIEW_MAX_ENTRIES = 20;
    const PREVIEW_MAX_CHARS = 2000000;
    // Preview dialog resize-handle limits (pixels).
    const RESIZE_MIN_W = 360;
    const RESIZE_MIN_H = 240;

    // --- i18n -------------------------------------------------------------
    // UI strings follow the DSH locale preference (Chinese when the app runs
    // in Chinese, English otherwise). Resolved once from the `locale`
    // service at startup; a live `locale/change` subscription updates it so
    // a mid-session language switch is picked up on the next render.
    let currentLang = 'zh';
    let localeSubscribed = false;
    const STRINGS = {
      zh: {
        thresholdLabel: '阈值',
        charsSuffix: '字',
        formatLabel: '格式',
        thresholdTitle: '超过该字数的粘贴文本自动转为附件',
        formatTitle: '附件格式',
        settingsHint: '默认 20000 字，与网页版 DeepSeek 一致；改动即时生效。粘贴超长文本时自动变成附件卡片，文件名取自文本开头几个词。',
        settingsHint2: '按住 Shift 粘贴始终插入纯文本原文。',
        convertedNotice: (name, chars) => '已转换为附件 ' + name + '（' + chars + ' 字）',
        convertFailed: '转换失败：原文仍在剪贴板，可 Shift+粘贴 直接插入',
        savedNotice: '已保存修改，并替换为编辑后的附件',
        savedNoticeLocal: '已保存修改',
        addFailed: '无法添加编辑后的附件',
        charsInfo: (n) => n + ' 字',
        willReplaceDraft: ' · 保存后会替换待发送的附件',
        sentOnlyLocal: ' · 已发送的消息无法改动，仅修改本地预览',
        editableHint: ' · 可编辑',
        cancel: '取消',
        save: '保存',
        saving: '保存中…',
        edit: '编辑',
        renderView: '渲染',
        sourceView: '原文',
        mdToggleTitle: '在 Markdown 渲染与纯文本原文之间切换',
        resizeHint: '拖动调整预览窗口大小',
      },
      en: {
        thresholdLabel: 'Threshold',
        charsSuffix: ' chars',
        formatLabel: 'Format',
        thresholdTitle: 'Pasted text at or above this length becomes an attachment',
        formatTitle: 'Attachment format',
        settingsHint: 'Default is 20000 characters (official DeepSeek Web behavior); changes apply immediately. Long pastes become attachment cards named after the first words of the text.',
        settingsHint2: 'Hold Shift while pasting to always insert the raw text.',
        convertedNotice: (name, chars) => 'Converted to attachment ' + name + ' (' + chars + ' chars)',
        convertFailed: 'Conversion failed: the original text is still on your clipboard — Shift+paste inserts it directly',
        savedNotice: 'Saved — the draft attachment was replaced with the edited file',
        savedNoticeLocal: 'Saved (local preview only)',
        addFailed: 'Could not add the edited attachment',
        charsInfo: (n) => n + ' chars',
        willReplaceDraft: ' · saving replaces the pending draft attachment',
        sentOnlyLocal: ' · sent messages cannot be changed; local preview only',
        editableHint: ' · editable',
        cancel: 'Cancel',
        save: 'Save',
        saving: 'Saving…',
        edit: 'Edit',
        renderView: 'Render',
        sourceView: 'Source',
        mdToggleTitle: 'Toggle between rendered Markdown and the raw text',
        resizeHint: 'Drag to resize the preview',
      },
    };
    const t = () => STRINGS[currentLang] || STRINGS.zh;

    function resolveLangFromSnapshot(snapshot) {
      const active = snapshot && typeof snapshot.active === 'string' ? snapshot.active.toLowerCase() : '';
      return active.startsWith('zh') ? 'zh' : 'en';
    }

    function initLocale(ctx) {
      try {
        const locale = ctx && typeof ctx.get === 'function' ? ctx.get('locale') : undefined;
        if (locale && typeof locale.getSnapshot === 'function') {
          currentLang = resolveLangFromSnapshot(locale.getSnapshot());
          if (!localeSubscribed && typeof locale.subscribe === 'function') {
            locale.subscribe(() => { currentLang = resolveLangFromSnapshot(locale.getSnapshot()); });
            localeSubscribed = true;
          }
        }
      } catch { /* locale service unavailable — keep the default language */ }
    }

    const noticeStore = { seq: 0, notice: null, listeners: new Set() };
    const publish = (text, tone) => {
      noticeStore.seq += 1;
      noticeStore.notice = { seq: noticeStore.seq, text, tone };
      noticeStore.listeners.forEach(listener => { listener(); });
    };

    const previewStore = { seq: 0, preview: null, listeners: new Set() };
    const openPreview = (name, text, attachmentId) => {
      previewStore.seq += 1;
      previewStore.preview = { seq: previewStore.seq, name, text, attachmentId: attachmentId || null };
      previewStore.listeners.forEach(listener => { listener(); });
    };

    /**
     * Update a stored preview after the user edits it in the dialog. When the
     * edit replaced a draft attachment, `nextAttachmentId` re-points the open
     * dialog at the replacement so another edit keeps targeting the live one.
     */
    function updatePreviewText(name, text, nextAttachmentId) {
      savePreview(name, text);
      if (previewStore.preview !== null && previewStore.preview.name === name) {
        previewStore.preview = {
          ...previewStore.preview,
          text,
          attachmentId: nextAttachmentId !== undefined ? nextAttachmentId : previewStore.preview.attachmentId,
        };
        previewStore.listeners.forEach(listener => { listener(); });
      }
    }

    function loadPreviews() {
      try {
        const parsed = JSON.parse(localStorage.getItem(LS_PREVIEWS) || '{}');
        return parsed && typeof parsed === 'object' ? parsed : {};
      } catch { return {}; }
    }

    function savePreview(name, text) {
      try {
        const store = loadPreviews();
        store[name] = { text: text.slice(0, PREVIEW_MAX_CHARS), at: Date.now() };
        const entries = Object.entries(store)
          .sort((a, b) => b[1].at - a[1].at)
          .slice(0, PREVIEW_MAX_ENTRIES);
        localStorage.setItem(LS_PREVIEWS, JSON.stringify(Object.fromEntries(entries)));
      } catch { /* storage full or unavailable; preview simply stays empty */ }
    }

    function readPreview(name) {
      const entry = loadPreviews()[name];
      return entry && typeof entry.text === 'string' ? entry.text : null;
    }

    function readThreshold() {
      const raw = localStorage.getItem(LS_THRESHOLD);
      const value = raw === null ? NaN : Number(raw);
      if (!Number.isFinite(value)) return DEFAULT_THRESHOLD;
      return Math.min(Math.max(Math.floor(value), 1), 100000000);
    }

    function readFormat() {
      return localStorage.getItem(LS_FORMAT) === 'md' ? 'md' : 'txt';
    }

    function readMdRender() {
      return localStorage.getItem(LS_MD_RENDER) === 'off' ? false : true;
    }

    function writeMdRender(enabled) {
      try { localStorage.setItem(LS_MD_RENDER, enabled ? 'on' : 'off'); } catch { /* unavailable */ }
    }

    function stampedStamp() {
      const pad = value => String(value).padStart(2, '0');
      const now = new Date();
      return now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate())
        + '-' + pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds());
    }

    /**
     * Attachment name: the first few words of the pasted text, then the
     * timestamp, so the card is recognizable at a glance (like DeepSeek Web).
     */
    function fileName(text, ext) {
      const head = text.slice(0, 64)
        .replace(/\s+/g, ' ')
        .replace(/[\\/:*?"<>|#%&{}$!'@+`=]/g, '')
        .trim();
      const base = head.length > 0 ? head.slice(0, 24).trim() : '';
      return (base || 'pasted') + '-' + stampedStamp() + '.' + ext;
    }

    /**
     * Document-level capture paste hook. Intercepts a plain-text paste into
     * the resident composer when it exceeds the threshold, and re-dispatches
     * it as a one-file paste so the composer's own intake path (the same one
     * used for real file pastes) turns it into an attachment. The clipboard
     * is never modified, so Shift+paste or another Ctrl+V always recovers.
     */
    function installPasteHook() {
      const EDITABLE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';
      let converting = false;
      const onPaste = (event) => {
        if (converting || event.defaultPrevented || event.shiftKey) return;
        const clipboardData = event.clipboardData;
        if (clipboardData === null || clipboardData.files.length > 0) return;
        const text = clipboardData.getData('text/plain');
        if (text.length < readThreshold()) return;
        const source = event.composedPath().find(node => node instanceof Element);
        if (source === undefined) return;
        if (source.closest(EDITABLE) === null) return; // not an editor paste
        if (source.closest('[data-composer-card]') === null) return; // not the chat composer
        event.preventDefault();
        event.stopPropagation();
        const name = fileName(text, readFormat());
        const file = new File([text], name, { type: 'text/plain' });
        savePreview(name, text);
        const transfer = new DataTransfer();
        transfer.items.add(file);
        converting = true;
        try {
          source.dispatchEvent(new ClipboardEvent('paste', {
            bubbles: true, cancelable: true, clipboardData: transfer,
          }));
          publish(t().convertedNotice(file.name, text.length), 'ok');
        } catch (error) {
          publish(t().convertFailed, 'error');
        } finally {
          converting = false;
        }
      };
      document.addEventListener('paste', onPaste, true);
      return () => { document.removeEventListener('paste', onPaste, true); };
    }

    // --- Markdown rendering (zero-dependency, XSS-safe) --------------------
    // All user text is HTML-escaped FIRST; only the plugin's own generated
    // tags are inserted afterwards, so no attacker-authored markup survives.

    function escapeHtml(text) {
      return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    /** Exact inverse of escapeHtml, used only on text this module escaped. */
    function unescapeHtml(escaped) {
      return escaped
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, '&');
    }

    /**
     * Inline-level Markdown to HTML. Input is already escaped; link URLs are
     * restricted to http(s), mailto and local anchors to block javascript:.
     */
    function mdInline(escaped) {
      let out = escaped;
      const codes = [];
      out = out.replace(/`([^`\n]+)`/g, (_, code) => {
        codes.push('<code>' + code + '</code>');
        return '\u0000' + (codes.length - 1) + '\u0000';
      });
      out = out
        .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) =>
          isSafeUrl(src, true)
            ? '<img src="' + src + '" alt="' + alt + '" loading="lazy" referrerpolicy="no-referrer" />'
            : alt)
        .replace(/\[([^\]]*)\]\(([^)\s]+)\)/g, (_, label, href) =>
          isSafeUrl(href, false)
            ? '<a href="' + href + '" target="_blank" rel="noopener noreferrer">' + label + '</a>'
            : label)
        .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
        .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
        .replace(/(^|[^_])__([^_\n]+)__/g, '$1<strong>$2</strong>')
        .replace(/(^|[^_])_([^_\n]+)_/g, '$1<em>$2</em>')
        .replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
      return out.replace(/\u0000(\d+)\u0000/g, (_, index) => codes[Number(index)]);
    }

    /**
     * URL allow-list for the renderer's own <a href> / <img src> output.
     * The value is already HTML-escaped (so quotes cannot break out of the
     * attribute); this additionally rejects javascript:, data: and other
     * schemes that would execute in the app's origin. Protocol-relative
     * "//" URLs are rejected as well: they inherit the page scheme, and
     * under file:// or a custom app protocol they resolve unexpectedly.
     */
    function isSafeUrl(url, isImage) {
      if (url.length > 2048) return false;
      if (/^#/i.test(url)) return !isImage;
      if (/^https?:\/\//i.test(url)) return true;
      if (!isImage && /^mailto:/i.test(url)) return true;
      // Local image paths ("./img/a.png") are rendered as broken images by
      // the app, so they are kept only for images and never for links.
      return isImage && /^(?!\/{2})\.{0,2}\//.test(url);
    }

    function mdBlockHtml(markdown) {
      const escaped = escapeHtml(markdown.replace(/\r\n?/g, '\n'));
      const lines = escaped.split('\n');
      const html = [];
      let i = 0;
      let inParagraph = false;
      const closeParagraph = () => { if (inParagraph) { html.push('</p>'); inParagraph = false; } };
      // The table splitter below is applied to an already-escaped line, so
      // "\|" arrives as "\|" and must not be treated as a column boundary.
      const splitCells = (row) => {
        const cells = [];
        let cell = '';
        for (let k = 0; k < row.length; k += 1) {
          if (row[k] === '\\' && row[k + 1] === '|') { cell += '|'; k += 1; continue; }
          if (row[k] === '|') { cells.push(cell); cell = ''; continue; }
          cell += row[k];
        }
        cells.push(cell);
        return cells;
      };
      while (i < lines.length) {
        const line = lines[i];
        // Fenced code block ``` ... ```
        const fence = line.match(/^\s*```(.*)$/);
        if (fence !== null) {
          closeParagraph();
          const lang = fence[1].trim();
          const code = [];
          i += 1;
          while (i < lines.length && !/^\s*```/.test(lines[i])) { code.push(lines[i]); i += 1; }
          i += 1; // skip the closing fence
          html.push('<pre><code'
            + (lang !== '' ? ' data-lang="' + lang + '"' : '')
            + '>' + code.join('\n') + '</code></pre>');
          continue;
        }
        // Heading: # .. ######
        const heading = line.match(/^(#{1,6})\s+(.*)$/);
        if (heading !== null) {
          closeParagraph();
          const level = heading[1].length;
          html.push('<h' + level + '>' + mdInline(heading[2]) + '</h' + level + '>');
          i += 1;
          continue;
        }
        // Horizontal rule
        if (/^\s*([-*_])\s*(?:\1\s*){2,}$/.test(line)) {
          closeParagraph();
          html.push('<hr />');
          i += 1;
          continue;
        }
        // Blockquote
        if (/^\s*&gt;\s?/.test(line)) {
          closeParagraph();
          const quote = [];
          while (i < lines.length && /^\s*&gt;\s?/.test(lines[i])) {
            quote.push(lines[i].replace(/^\s*&gt;\s?/, ''));
            i += 1;
          }
          // Inner lines are already escaped; decode the entities the outer
          // pass introduced so the recursive call escapes them exactly once.
          html.push('<blockquote>' + mdBlockHtml(unescapeHtml(quote.join('\n'))) + '</blockquote>');
          continue;
        }
        // Unordered list
        if (/^\s*[-*+]\s+/.test(line)) {
          closeParagraph();
          const items = [];
          while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
            items.push('<li>' + mdInline(lines[i].replace(/^\s*[-*+]\s+/, '')) + '</li>');
            i += 1;
          }
          html.push('<ul>' + items.join('') + '</ul>');
          continue;
        }
        // Ordered list
        if (/^\s*\d+[.)]\s+/.test(line)) {
          closeParagraph();
          const items = [];
          while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
            items.push('<li>' + mdInline(lines[i].replace(/^\s*\d+[.)]\s+/, '')) + '</li>');
            i += 1;
          }
          html.push('<ol>' + items.join('') + '</ol>');
          continue;
        }
        // Table: | a | b | header row followed by |---|---|
        if (/^\s*\|.*\|\s*$/.test(line) && i + 1 < lines.length
          && /^\s*\|?\s*:?-{2,}[^|]*\|/.test(lines[i + 1])) {
          closeParagraph();
          const parseRow = (row) => {
            const trimmed = row.trim().replace(/^\|/, '').replace(/\|$/, '');
            return splitCells(trimmed).map(cell => cell.trim());
          };
          const header = parseRow(lines[i]);
          i += 2;
          const bodyRows = [];
          while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
            bodyRows.push(parseRow(lines[i]));
            i += 1;
          }
          html.push('<table><thead><tr>'
            + header.map(cell => '<th>' + mdInline(cell) + '</th>').join('')
            + '</tr></thead>'
            + (bodyRows.length > 0 ? '<tbody>' + bodyRows.map(row =>
                '<tr>' + row.map(cell => '<td>' + mdInline(cell) + '</td>').join('') + '</tr>').join('') + '</tbody>' : '')
            + '</table>');
          continue;
        }
        // Blank line
        if (/^\s*$/.test(line)) {
          closeParagraph();
          i += 1;
          continue;
        }
        // Paragraph text (lazy continuation until a blank / block line)
        if (!inParagraph) { html.push('<p>'); inParagraph = true; }
        html.push(mdInline(line));
        if (i + 1 >= lines.length || /^\s*$/.test(lines[i + 1])) {
          html.push('</p>');
          inParagraph = false;
        } else {
          html.push('<br />');
        }
        i += 1;
      }
      closeParagraph();
      return html.join('\n');
    }

    const styles = {
      card: {
        display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px',
      },
      row: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' },
      label: { display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap' },
      number: { width: '110px', fontSize: '13px', padding: '3px 6px' },
      select: { fontSize: '13px', padding: '2px 4px' },
      hint: { fontSize: '12px', opacity: 0.65, lineHeight: 1.6 },
      bar: {
        display: 'flex', alignItems: 'center', fontSize: '12px', opacity: 0.75,
        padding: '2px 4px', userSelect: 'none', minHeight: '18px',
      },
      notice: { marginLeft: 'auto', whiteSpace: 'nowrap' },
      ok: { color: 'var(--dsw-alias-color-text-success, #18a058)' },
      error: { color: 'var(--dsw-alias-color-text-danger, #d03050)' },
      overlay: {
        position: 'fixed', inset: 0, zIndex: 10000,
        background: 'rgba(0, 0, 0, 0.45)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '40px',
      },
      dialog: {
        position: 'relative',
        display: 'flex', flexDirection: 'column', width: 'min(860px, 100%)',
        maxHeight: '85vh', borderRadius: '12px', overflow: 'hidden',
        background: 'var(--dsw-specific-input-major, #fff)',
        boxShadow: '0 12px 48px rgba(0, 0, 0, 0.25)',
        border: '0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,0.1))',
      },
      dialogHeader: {
        display: 'flex', alignItems: 'center', gap: '10px',
        padding: '12px 16px', borderBottom: '0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,0.1))',
        flex: 'none',
      },
      dialogTitle: {
        flex: 1, minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
        fontSize: '14px', fontWeight: 500, color: 'var(--dsw-alias-label-primary, inherit)',
      },
      dialogClose: {
        flex: 'none', width: '24px', height: '24px', padding: 0,
        border: 'none', borderRadius: '50%', background: 'transparent',
        color: 'var(--dsw-alias-label-secondary, inherit)', cursor: 'pointer', fontSize: '13px',
      },
      body: {
        flex: 1, minHeight: 0, overflow: 'auto', boxSizing: 'border-box',
        padding: '16px', margin: 0,
        color: 'var(--dsw-alias-label-primary, inherit)',
        fontSize: '13px', lineHeight: 1.7, wordBreak: 'break-word',
      },
      editor: {
        flex: 1, minHeight: 0, height: 'auto', width: '100%', boxSizing: 'border-box',
        margin: 0, padding: '16px', border: 'none', outline: 'none', resize: 'none',
        background: 'transparent',
        fontFamily: 'inherit', fontSize: '13px', lineHeight: 1.7,
        whiteSpace: 'pre-wrap', wordBreak: 'break-word',
        color: 'var(--dsw-alias-label-primary, inherit)',
      },
      markdown: {
        maxWidth: '100%',
      },
      toggle: {
        flex: 'none', fontSize: '12px', padding: '3px 10px', borderRadius: '999px',
        border: '0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,0.15))',
        background: 'transparent', color: 'var(--dsw-alias-label-secondary, inherit)',
        cursor: 'pointer', whiteSpace: 'nowrap',
      },
      toggleActive: {
        background: 'var(--dsw-alias-brand-primary, #4d6bfe)',
        border: 'none', color: 'var(--dsw-alias-label-on-color, #fff)',
      },
      resizeHandle: {
        position: 'absolute', right: 0, bottom: 0, width: '16px', height: '16px',
        cursor: 'nwse-resize', touchAction: 'none',
        // Diagonal grip strokes drawn with the theme's label color.
        background:
          'linear-gradient(135deg, transparent 0 55%, var(--dsw-alias-label-secondary, #999) 55% 60%, transparent 60% 70%,'
          + ' var(--dsw-alias-label-secondary, #999) 70% 75%, transparent 75% 85%,'
          + ' var(--dsw-alias-label-secondary, #999) 85% 90%, transparent 90%)',
        opacity: 0.6,
      },
      resizeHandleActive: {
        opacity: 1,
      },
      dialogFooter: {
        display: 'flex', alignItems: 'center', gap: '8px', flex: 'none',
        padding: '10px 16px', borderTop: '0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,0.1))',
      },
      dialogInfo: {
        flex: 1, minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis',
        fontSize: '12px', color: 'var(--dsw-alias-label-secondary, inherit)',
      },
      button: {
        flex: 'none', fontSize: '13px', padding: '5px 12px', borderRadius: '8px',
        border: '0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,0.15))',
        background: 'transparent', color: 'var(--dsw-alias-label-primary, inherit)', cursor: 'pointer',
      },
      buttonPrimary: {
        border: 'none', background: 'var(--dsw-alias-brand-primary, #4d6bfe)',
        color: 'var(--dsw-alias-label-on-color, #fff)',
      },
    };

    // Styles for the HTML produced by mdBlockHtml (injected once, uses only
    // theme CSS variables so light and dark themes both read correctly).
    const MD_CSS = `
.paf-md { max-width: 100%; }
.paf-md h1, .paf-md h2, .paf-md h3, .paf-md h4, .paf-md h5, .paf-md h6 {
  margin: 0.9em 0 0.5em; line-height: 1.4; font-weight: 600;
  color: var(--dsw-alias-label-primary, inherit);
}
.paf-md h1:first-child, .paf-md h2:first-child, .paf-md h3:first-child { margin-top: 0; }
.paf-md h1 { font-size: 1.6em; } .paf-md h2 { font-size: 1.4em; } .paf-md h3 { font-size: 1.2em; }
.paf-md h4 { font-size: 1.1em; } .paf-md h5 { font-size: 1em; } .paf-md h6 { font-size: 0.95em; }
.paf-md p { margin: 0.6em 0; }
.paf-md ul, .paf-md ol { margin: 0.6em 0; padding-left: 1.8em; }
.paf-md li { margin: 0.25em 0; }
.paf-md blockquote {
  margin: 0.8em 0; padding: 0.3em 1em;
  border-left: 3px solid var(--dsw-alias-border-l2, rgba(0,0,0,0.15));
  color: var(--dsw-alias-label-secondary, inherit);
  background: var(--dsw-specific-input-secondary, transparent);
  border-radius: 4px;
}
.paf-md code {
  font-family: var(--dsw-alias-font-mono, ui-monospace, Consolas, monospace);
  font-size: 0.92em;
  background: var(--dsw-specific-input-secondary, rgba(127,127,127,0.15));
  border-radius: 4px; padding: 0.1em 0.4em;
}
.paf-md pre {
  margin: 0.8em 0; padding: 12px 14px; overflow: auto;
  background: var(--dsw-specific-input-secondary, rgba(127,127,127,0.12));
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,0.1));
  border-radius: 8px;
}
.paf-md pre code { background: transparent; padding: 0; font-size: 12.5px; line-height: 1.6; }
.paf-md table { border-collapse: collapse; margin: 0.8em 0; max-width: 100%; display: block; overflow-x: auto; }
.paf-md th, .paf-md td {
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,0.15));
  padding: 5px 10px; text-align: left; vertical-align: top;
}
.paf-md th { background: var(--dsw-specific-input-secondary, rgba(127,127,127,0.1)); font-weight: 600; }
.paf-md hr { border: none; border-top: 0.5px solid var(--dsw-alias-border-l2, rgba(0,0,0,0.15)); margin: 1.2em 0; }
.paf-md a { color: var(--dsw-alias-brand-primary, #4d6bfe); text-decoration: none; }
.paf-md a:hover { text-decoration: underline; }
.paf-md img { max-width: 100%; }
`;
    let mdCssInjected = false;
    function ensureMdCss() {
      if (mdCssInjected) return;
      const style = document.createElement('style');
      style.textContent = MD_CSS;
      document.head.appendChild(style);
      mdCssInjected = true;
    }

    /**
     * Settings card rendered on the plugin's detail page via the
     * `plugins.bundle.config` slot (keyed by the bundle package name,
     * same contract as the official voice-input bundle).
     */
    function SettingsCard() {
      const [threshold, setThreshold] = useState(readThreshold);
      const [format, setFormat] = useState(readFormat);
      const saveThreshold = (value) => {
        const number = Number(value);
        if (Number.isFinite(number)) {
          const clamped = Math.min(Math.max(Math.floor(number), 1), 100000000);
          localStorage.setItem(LS_THRESHOLD, String(clamped));
          setThreshold(clamped);
        }
      };
      const saveFormat = (value) => {
        localStorage.setItem(LS_FORMAT, value);
        setFormat(value);
      };
      const labels = t();
      return h('div', { style: styles.card },
        h('div', { style: styles.row },
          h('label', { style: styles.label, title: labels.thresholdTitle },
            labels.thresholdLabel, h('input', {
              type: 'number', min: 1, step: 1, value: threshold, style: styles.number,
              onChange: event => { saveThreshold(event.target.value); },
            }), labels.charsSuffix),
          h('label', { style: styles.label, title: labels.formatTitle },
            labels.formatLabel, h('select', {
              value: format, style: styles.select,
              onChange: event => { saveFormat(event.target.value); },
            },
            h('option', { value: 'txt' }, 'txt'),
            h('option', { value: 'md' }, 'md')))),
        h('div', { style: styles.hint },
          labels.settingsHint,
          h('br'),
          labels.settingsHint2),
      );
    }

    /**
     * Composer dock: hosts the paste hook and shows the success/failure
     * notice for a few seconds after each conversion. Settings live on the
     * plugin detail page (SettingsCard above), not here.
     */
    function NoticeDock() {
      const [notice, setNotice] = useState(null);
      useEffect(() => installPasteHook(), []);
      useEffect(() => {
        const listener = () => { setNotice(noticeStore.notice); };
        noticeStore.listeners.add(listener);
        return () => { noticeStore.listeners.delete(listener); };
      }, []);
      useEffect(() => {
        if (notice === null) return;
        const timer = setTimeout(() => {
          if (noticeStore.notice !== null && noticeStore.notice.seq === notice.seq) {
            noticeStore.notice = null;
            setNotice(null);
          }
        }, NOTICE_MS);
        return () => { clearTimeout(timer); };
      }, [notice]);
      return h('div', { style: styles.bar },
        notice !== null && h('span', { style: { ...styles.notice, ...(notice.tone === 'error' ? styles.error : styles.ok) } }, notice.text),
      );
    }

    /**
     * Click-to-preview: DSH's own file cards are not clickable (both the
     * composer rail card and the sent-message card render plain spans), so
     * this module restores the DeepSeek Web behavior for the attachments this
     * plugin created: clicking a file card whose name matches a stored
     * conversion opens the text in a lightbox overlay. The dialog is also an
     * editor: the stored text can be changed and saved, and when the card is
     * a draft attachment in the composer the edited text is re-uploaded as a
     * replacement draft attachment (so the message is sent with the edits).
     */
    function PreviewDock(props) {
      const usePortal = props && props.useDocumentPortal;
      const Portal = typeof usePortal === 'function' ? usePortal() : null;
      const sessionId = props && props.sessionId;
      const useInput = props && props.useInput;
      const inputActions = props && props.inputActions;
      const inputState = typeof useInput === 'function' ? useInput(s => s) : undefined;
      const attachmentIds = inputState && Array.isArray(inputState.attachmentIds) ? inputState.attachmentIds : [];
      const idsKey = attachmentIds.join('\u0000');
      const [preview, setPreview] = useState(null);
      const [editing, setEditing] = useState(false);
      const [draftText, setDraftText] = useState('');
      const [saving, setSaving] = useState(false);
      const [saveError, setSaveError] = useState(null);
      // Markdown preview preference (only meaningful for .md files).
      const [mdRender, setMdRender] = useState(readMdRender);
      // Dialog size, adjustable by dragging the bottom-right handle.
      const [dialogSize, setDialogSize] = useState({ width: null, height: null });
      const [resizing, setResizing] = useState(false);
      // Set while a drag is in progress and cleared a moment after it ends,
      // so the click that the browser fires on pointer-up over the backdrop
      // cannot close the dialog the user was just resizing.
      const suppressBackdropClick = React.useRef(false);
      useEffect(() => {
        const onClick = (event) => {
          const target = event.target;
          if (!target || typeof target.closest !== 'function') return;
          const card = target.closest('[data-message-attachments] [title$=".txt"], [data-message-attachments] [title$=".md"], [data-composer-card] [title$=".txt"], [data-composer-card] [title$=".md"]');
          if (card === null) return;
          // The card's own controls (remove ×, retry, download) live inside
          // the card element; never swallow their clicks or deletion breaks.
          let node = target;
          while (node && node !== card) {
            const tag = node.tagName;
            const cls = typeof node.className === 'string' ? node.className : '';
            const label = typeof node.getAttribute === 'function' ? (node.getAttribute('aria-label') || '') : '';
            if (tag === 'BUTTON' || tag === 'A' || tag === 'INPUT' || tag === 'svg'
              || (node.getAttribute && node.getAttribute('role') === 'button')
              || /close|remove|delete|dismiss/i.test(cls)
              || /close|remove|delete|dismiss|删除|关闭/i.test(label)
              || node.textContent === '×' || node.textContent === '✕') {
              return; // native control click — let the composer handle it
            }
            node = node.parentElement;
          }
          const name = card.getAttribute('title');
          if (name === null || name === '') return;
          const text = readPreview(name);
          if (text === null) return; // not a file this plugin created
          event.preventDefault();
          event.stopPropagation();
          // Find the draft attachment behind a composer card (if any) so the
          // dialog knows whether it can replace the file being sent.
          let attachmentId = null;
          const conversation = conversationLookup();
          if (conversation && typeof conversation.resolveDraftAttachments === 'function') {
            const candidates = conversation.resolveDraftAttachments(attachmentIds)
              .filter(a => a && a.kind === 'file' && a.file && a.file.name === name);
            if (candidates.length > 0) attachmentId = candidates[0].id;
          }
          openPreview(name, text, attachmentId);
        };
        document.addEventListener('click', onClick, true);
        return () => { document.removeEventListener('click', onClick, true); };
      }, [idsKey]);
      useEffect(() => {
        const listener = () => {
          setPreview(previewStore.preview);
          setSaveError(null);
          setSaving(false);
        };
        previewStore.listeners.add(listener);
        return () => { previewStore.listeners.delete(listener); };
      }, []);
      useEffect(() => {
        if (preview === null) return;
        const onKey = (event) => { if (event.key === 'Escape') setPreview(null); };
        document.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('keydown', onKey); };
      }, [preview]);
      useEffect(() => {
        if (preview === null) { setEditing(false); setDraftText(''); return; }
        if (!editing) setDraftText(preview.text);
      }, [preview, editing]);
      // Reset the dialog to its default size whenever a new preview opens.
      const previewSeq = preview === null ? null : preview.seq;
      useEffect(() => {
        if (previewSeq !== null) setDialogSize({ width: null, height: null });
      }, [previewSeq]);

      const isDraftAttachment = preview !== null && preview.attachmentId !== null
        && attachmentIds.includes(preview.attachmentId);
      const dirty = editing && draftText !== preview.text;

      // Only .md files offer the rendered/raw toggle, and only outside edit
      // mode (editing always shows the raw textarea).
      const isMarkdown = preview !== null && /\.md$/i.test(preview.name);
      const canRender = isMarkdown && !editing && mdRender;

      const toggleMdRender = () => {
        setMdRender(prev => {
          writeMdRender(!prev);
          return !prev;
        });
      };

      const startResize = (event) => {
        event.preventDefault();
        event.stopPropagation();
        // Only the primary button starts a drag; a right-click on the grip
        // should leave the context menu alone.
        if (event.button !== 0) return;
        const handle = event.currentTarget;
        const startX = event.clientX;
        const startY = event.clientY;
        const dialog = handle.parentElement;
        const startWidth = dialog.offsetWidth;
        const startHeight = dialog.offsetHeight;
        // Keep the dialog inside the viewport: the overlay has 40px padding,
        // so the usable area is the window minus 80px on each axis.
        const maxWidth = Math.max(RESIZE_MIN_W, window.innerWidth - 80);
        const maxHeight = Math.max(RESIZE_MIN_H, window.innerHeight - 80);
        const onMove = (moveEvent) => {
          const width = Math.min(maxWidth, Math.max(RESIZE_MIN_W, startWidth + (moveEvent.clientX - startX)));
          const height = Math.min(maxHeight, Math.max(RESIZE_MIN_H, startHeight + (moveEvent.clientY - startY)));
          setDialogSize({ width, height });
        };
        const onUp = () => {
          document.removeEventListener('pointermove', onMove);
          document.removeEventListener('pointerup', onUp);
          setResizing(false);
          // The click that follows this pointer-up lands wherever the pointer
          // is — often the backdrop. Swallow it, then re-arm.
          suppressBackdropClick.current = true;
          setTimeout(() => { suppressBackdropClick.current = false; }, 250);
        };
        setResizing(true);
        // setPointerCapture keeps the drag alive even when the pointer
        // momentarily leaves the handle; document listeners are the fallback.
        try { handle.setPointerCapture(event.pointerId); } catch { /* optional */ }
        document.addEventListener('pointermove', onMove);
        document.addEventListener('pointerup', onUp);
      };

      const startEdit = () => { setDraftText(preview.text); setSaveError(null); setEditing(true); };
      const cancelEdit = () => { setEditing(false); setSaveError(null); };

      const saveEdit = async () => {
        if (preview === null || saving) return;
        const name = preview.name;
        const nextText = draftText;
        setSaving(true);
        setSaveError(null);
        try {
          const conversation = conversationLookup();
          let nextAttachmentId;
          const canReplace = isDraftAttachment && conversation
            && typeof conversation.createDrafts === 'function'
            && typeof conversation.releaseDraftAttachment === 'function'
            && inputActions && typeof inputActions.addAttachments === 'function'
            && typeof inputActions.removeAttachment === 'function'
            && typeof sessionId === 'string';
          if (canReplace) {
            const file = new File([nextText], name, { type: 'text/plain' });
            const created = conversation.createDrafts(sessionId, [file], false);
            const newId = created && created[0] ? created[0].id : null;
            const added = newId !== null && inputActions.addAttachments([newId]) === true;
            if (!added) {
              if (newId !== null) conversation.releaseDraftAttachment(newId);
              throw new Error(t().addFailed);
            }
            const removed = inputActions.removeAttachment(preview.attachmentId) === true;
            conversation.releaseDraftAttachment(preview.attachmentId);
            if (!removed) {
              // Old attachment was already detached by the composer; the new
              // one is in place, so the edit still succeeded.
            }
            nextAttachmentId = newId;
          }
          updatePreviewText(name, nextText, nextAttachmentId);
          setEditing(false);
          publish(canReplace ? t().savedNotice : t().savedNoticeLocal, 'ok');
        } catch (error) {
          setSaveError(error instanceof Error ? error.message : String(error));
        } finally {
          setSaving(false);
        }
      };

      if (preview === null) return null;
      if (canRender) ensureMdCss();
      const body = editing
        ? h('textarea', {
            style: styles.editor,
            value: draftText,
            spellCheck: false,
            autoFocus: true,
            onChange: event => { setDraftText(event.target.value); },
          })
        : canRender
          ? h('div', {
              className: 'paf-md',
              style: styles.body,
              dangerouslySetInnerHTML: { __html: mdBlockHtml(preview.text) },
            })
          : h('textarea', {
              style: styles.editor,
              value: preview.text,
              readOnly: true,
              spellCheck: false,
            });
      const dialogStyle = { ...styles.dialog };
      if (dialogSize.width !== null) dialogStyle.width = dialogSize.width + 'px';
      if (dialogSize.height !== null) {
        dialogStyle.height = dialogSize.height + 'px';
        dialogStyle.maxHeight = 'none';
      }
      if (resizing) dialogStyle.userSelect = 'none';
      const header = h('div', { style: styles.dialogHeader },
        h('span', { style: styles.dialogTitle, title: preview.name }, preview.name),
        isMarkdown && h('button', {
          type: 'button',
          style: editing
            ? { ...styles.toggle, opacity: 0.45, cursor: 'default' }
            : { ...styles.toggle, ...(mdRender ? styles.toggleActive : {}) },
          title: t().mdToggleTitle,
          disabled: editing,
          onClick: toggleMdRender,
        }, mdRender ? t().sourceView : t().renderView),
        h('button', { type: 'button', style: styles.dialogClose, onClick: () => setPreview(null) }, '✕'));
      const footer = h('div', { style: styles.dialogFooter },
        h('span', { style: styles.dialogInfo },
          t().charsInfo(editing ? draftText.length : preview.text.length)
          + (editing
            ? (isDraftAttachment ? t().willReplaceDraft : t().sentOnlyLocal)
            : t().editableHint)),
        saveError !== null && h('span', { style: styles.error, role: 'alert' }, saveError),
        editing
          ? h(React.Fragment, null,
              h('button', { type: 'button', style: styles.button, disabled: saving, onClick: cancelEdit }, t().cancel),
              h('button', {
                type: 'button',
                style: { ...styles.button, ...styles.buttonPrimary, opacity: dirty && !saving ? 1 : 0.6 },
                disabled: saving || !dirty,
                onClick: () => { void saveEdit(); },
              }, saving ? t().saving : t().save))
          : h('button', { type: 'button', style: { ...styles.button, ...styles.buttonPrimary }, onClick: startEdit }, t().edit),
      );
      const overlay = h('div', {
        style: styles.overlay,
        onClick: (event) => {
          if (event.target !== event.currentTarget) return;
          if (suppressBackdropClick.current) { suppressBackdropClick.current = false; return; }
          setPreview(null);
        },
      },
      h('div', {
        style: dialogStyle,
        role: 'dialog',
        'aria-modal': true,
        'aria-label': preview.name,
      },
        header,
        body,
        footer,
        h('div', {
          style: resizing ? { ...styles.resizeHandle, ...styles.resizeHandleActive } : styles.resizeHandle,
          title: t().resizeHint,
          onPointerDown: startResize,
        })));
      // The dock sits inside the composer card (a transformed/stacking
      // context), so a fixed overlay must escape to the document body via
      // the slot's document portal to cover the whole viewport.
      return Portal ? h(Portal, null, overlay) : overlay;
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        initLocale(ctx);
        conversationLookup = () => (ctx && typeof ctx.get === 'function' ? ctx.get('conversation') : undefined);
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock', id: 'paste-as-file', order: 5,
        }, NoticeDock));
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock', id: 'paste-as-file-preview', order: 6,
        }, PreviewDock));
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config', key: 'dsh-paste-as-file',
        }, SettingsCard));
      },
    };
  },
});
