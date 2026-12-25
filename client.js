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
    // DeepSeek Web converts pastes longer than this by default (20,000 chars).
    const DEFAULT_THRESHOLD = 20000;
    const NOTICE_MS = 5000;
    const LS_PREVIEWS = 'paste-as-file.previews';
    // Click-to-preview keeps the converted text so the file card behaves like
    // DeepSeek Web: clicking it opens the content. Capped to bound storage.
    const PREVIEW_MAX_ENTRIES = 20;
    const PREVIEW_MAX_CHARS = 2000000;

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
      editor: {
        flex: 1, height: '60vh', minHeight: '200px', width: '100%', boxSizing: 'border-box',
        margin: 0, padding: '16px', border: 'none', outline: 'none', resize: 'none',
        background: 'transparent',
        fontFamily: 'inherit', fontSize: '13px', lineHeight: 1.7,
        whiteSpace: 'pre-wrap', wordBreak: 'break-word',
        color: 'var(--dsw-alias-label-primary, inherit)',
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

      const isDraftAttachment = preview !== null && preview.attachmentId !== null
        && attachmentIds.includes(preview.attachmentId);
      const dirty = editing && draftText !== preview.text;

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
      const body = editing
        ? h('textarea', {
            style: styles.editor,
            value: draftText,
            spellCheck: false,
            autoFocus: true,
            onChange: event => { setDraftText(event.target.value); },
          })
        : h('textarea', {
            style: styles.editor,
            value: preview.text,
            readOnly: true,
            spellCheck: false,
          });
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
        onClick: (event) => { if (event.target === event.currentTarget) setPreview(null); },
      },
      h('div', {
        style: styles.dialog,
        role: 'dialog',
        'aria-modal': true,
        'aria-label': preview.name,
      },
        h('div', { style: styles.dialogHeader },
          h('span', { style: styles.dialogTitle, title: preview.name }, preview.name),
          h('button', { type: 'button', style: styles.dialogClose, onClick: () => setPreview(null) }, '✕')),
        body,
        footer));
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
