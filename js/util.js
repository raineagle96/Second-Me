/* Tiện ích dùng chung */
(function () {
  const U = {};

  U.$ = (s, r = document) => r.querySelector(s);
  U.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  U.esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  U.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  U.TYPES = {
    note: { label: 'Ghi chú', plural: 'Ghi chú', color: '#2a9d8f' },
    doc: { label: 'Tài liệu', plural: 'Tài liệu', color: '#3d6fd6' },
    link: { label: 'Liên kết', plural: 'Liên kết', color: '#ff6a3d' },
    idea: { label: 'Ý tưởng', plural: 'Ý tưởng', color: '#d9a400' },
  };

  U.typeLabel = (t) => (U.TYPES[t] || U.TYPES.note).label;

  U.timeAgo = (ts) => {
    const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
    if (s < 60) return 'vừa xong';
    const m = Math.round(s / 60);
    if (m < 60) return m + ' phút trước';
    const h = Math.round(m / 60);
    if (h < 24) return h + ' giờ trước';
    const d = Math.round(h / 24);
    if (d < 7) return d + ' ngày trước';
    return new Date(ts).toLocaleDateString('vi-VN');
  };

  U.fmtDate = (ts) => new Date(ts).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });

  /* Bỏ dấu tiếng Việt để tìm kiếm không phân biệt dấu */
  U.fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');

  U.tokens = (s) => U.fold(s).split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !U.STOP.has(w));
  U.STOP = new Set('va la cua cho cac nhung mot voi trong khi thi de duoc co khong nay do the nao gi toi tui ong ban minh ve tu den nhu hay hoac neu vi but and the of to in for is are a an on with what how'.split(' '));

  U.excerpt = (body, n = 160) => {
    const t = String(body || '').replace(/(^|\n)\s*(?:[-*]|\d+[.)])\s+/g, '$1').replace(/[#>*_`\[\]]/g, '').replace(/\s+/g, ' ').trim();
    return t.length > n ? t.slice(0, n - 1) + '…' : t;
  };

  /* Trích các liên kết [[Tiêu đề]] trong nội dung */
  U.wikiLinks = (body) => {
    const out = [];
    String(body || '').replace(/\[\[([^\]\n]{1,120})\]\]/g, (_, t) => { out.push(t.trim()); return _; });
    return out;
  };

  /* Markdown tối giản, an toàn (escape trước khi định dạng) */
  U.md = (src, resolve) => {
    const lines = U.esc(src || '').split('\n');
    const out = [];
    let list = null, inCode = false, code = [];
    const inline = (s) => s
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
      .replace(/(^|\s)_([^_\n]+)_(?=\s|$|[.,;:!?])/g, '$1<em>$2</em>')
      .replace(/\[\[([^\]]+)\]\]/g, (_, t) => {
        const id = resolve ? resolve(t) : null;
        return `<button type="button" class="wl${id ? '' : ' missing'}" data-wl="${t}">${t}</button>`;
      })
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/(^|\s)(https?:\/\/[^\s<]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
    const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
    for (const raw of lines) {
      if (raw.trim().startsWith('```')) {
        if (inCode) { out.push('<pre><code>' + code.join('\n') + '</code></pre>'); code = []; inCode = false; }
        else { closeList(); inCode = true; }
        continue;
      }
      if (inCode) { code.push(raw); continue; }
      const line = raw.trimEnd();
      let m;
      if ((m = line.match(/^(#{1,3})\s+(.*)$/))) { closeList(); out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); }
      else if ((m = line.match(/^\s*[-*]\s+(.*)$/))) { if (list !== 'ul') { closeList(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${inline(m[1])}</li>`); }
      else if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) { if (list !== 'ol') { closeList(); out.push('<ol>'); list = 'ol'; } out.push(`<li>${inline(m[1])}</li>`); }
      else if ((m = line.match(/^&gt;\s?(.*)$/))) { closeList(); out.push(`<blockquote>${inline(m[1])}</blockquote>`); }
      else if (!line.trim()) { closeList(); }
      else { closeList(); out.push(`<p>${inline(line)}</p>`); }
    }
    if (inCode) out.push('<pre><code>' + code.join('\n') + '</code></pre>');
    closeList();
    return out.join('');
  };

  let toastTimer;
  U.toast = (msg) => {
    const t = U.$('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  };

  U.confirm = (msg, yesLabel = 'Đồng ý') => new Promise((res) => {
    const box = U.$('#confirm');
    U.$('#cfMsg').textContent = msg;
    U.$('#cfYes').textContent = yesLabel;
    box.hidden = false;
    U.$('#cfYes').focus();
    const done = (v) => { box.hidden = true; U.$('#cfYes').onclick = U.$('#cfNo').onclick = null; res(v); };
    U.$('#cfYes').onclick = () => done(true);
    U.$('#cfNo').onclick = () => done(false);
  });

  U.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  window.U = U;
})();
