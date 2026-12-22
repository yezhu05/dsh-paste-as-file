window.__ModuleLoader__.load({
  id: '@local/paste-as-file',
  factory(require) {
    const React = require('react');
    const { useState, useEffect } = React;
    const h = React.createElement;

    const LS_THRESHOLD = 'paste-as-file.threshold';
    const LS_FORMAT = 'paste-as-file.format';
    // DeepSeek Web converts pastes longer than this by default.
    const DEFAULT_THRESHOLD = 1000;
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

    function stampedName(ext) {
      const pad = value => String(value).padStart(2, '0');
      const now = new Date();
      return 'pasted-' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate())
        + '-' + pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds()) + '.' + ext;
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
        const file = new File([text], stampedName(readFormat()), { type: 'text/plain' });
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
      bar: {
        display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap',
        fontSize: '12px', opacity: 0.75, padding: '2px 4px', userSelect: 'none',
      },
      label: { display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' },
      number: { width: '72px', fontSize: '12px', padding: '1px 4px' },
      select: { fontSize: '12px', padding: '1px 2px' },
      notice: { marginLeft: 'auto', whiteSpace: 'nowrap' },
      ok: { color: 'var(--dsw-alias-color-text-success, #18a058)' },
      error: { color: 'var(--dsw-alias-color-text-danger, #d03050)' },
    };

    function Dock() {
      const [threshold, setThreshold] = useState(readThreshold);
      const [format, setFormat] = useState(readFormat);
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
      return h('div', { style: styles.bar },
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
          h('option', { value: 'md' }, 'md'))),
        notice !== null && h('span', { style: { ...styles.notice, ...(notice.tone === 'error' ? styles.error : styles.ok) } }, notice.text),
      );
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock', id: 'paste-as-file', order: 5,
        }, Dock));
      },
    };
  },
});
