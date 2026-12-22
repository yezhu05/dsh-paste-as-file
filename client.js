window.__ModuleLoader__.load({
  id: 'dsh-paste-as-file',
  factory(require) {
    const React = require('react');
    const { useState, useEffect } = React;
    const h = React.createElement;

    const LS_THRESHOLD = 'paste-as-file.threshold';
    const LS_FORMAT = 'paste-as-file.format';
    // DeepSeek Web converts pastes longer than this by default (20,000 chars).
    const DEFAULT_THRESHOLD = 20000;
    const NOTICE_MS = 5000;

    const noticeStore = { seq: 0, notice: null, listeners: new Set() };
    const publish = (text, tone) => {
      noticeStore.seq += 1;
      noticeStore.notice = { seq: noticeStore.seq, text, tone };
      noticeStore.listeners.forEach(listener => { listener(); });
    };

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
        const file = new File([text], fileName(text, readFormat()), { type: 'text/plain' });
        const transfer = new DataTransfer();
        transfer.items.add(file);
        converting = true;
        try {
          source.dispatchEvent(new ClipboardEvent('paste', {
            bubbles: true, cancelable: true, clipboardData: transfer,
          }));
          publish('已转换为附件 ' + file.name + '（' + text.length + ' 字）', 'ok');
        } catch (error) {
          publish('转换失败：原文仍在剪贴板，可 Shift+粘贴 直接插入', 'error');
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
      return h('div', { style: styles.card },
        h('div', { style: styles.row },
          h('label', { style: styles.label, title: '超过该字数的粘贴文本自动转为附件 / threshold in characters' },
            '阈值', h('input', {
              type: 'number', min: 1, step: 1, value: threshold, style: styles.number,
              onChange: event => { saveThreshold(event.target.value); },
            }), '字'),
          h('label', { style: styles.label, title: '附件格式 / attachment format' },
            '格式', h('select', {
              value: format, style: styles.select,
              onChange: event => { saveFormat(event.target.value); },
            },
            h('option', { value: 'txt' }, 'txt'),
            h('option', { value: 'md' }, 'md')))),
        h('div', { style: styles.hint },
          '默认 20000 字，与网页版 DeepSeek 一致；改动即时生效。粘贴超长文本时自动变成附件卡片，文件名取自文本开头几个词。',
          h('br'),
          'Default is 20000 characters (official DeepSeek Web behavior); changes apply immediately. Shift+paste always inserts plain text.'),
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

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock', id: 'paste-as-file', order: 5,
        }, NoticeDock));
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config', key: 'dsh-paste-as-file',
        }, SettingsCard));
      },
    };
  },
});
