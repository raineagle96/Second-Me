/* Các màn hình: Home, Inbox, Library, Graph, AI Assistant */
(function () {
  const { esc, $, $$ } = U;
  const V = {};
  const resolve = (t) => Store.byTitle(t)?.id;

  const dot = (t) => `<span class="dot t-${esc(t)}"></span>`;
  const typeLbl = (t) => `<span class="type-lbl t-${esc(t)}">${dot(t)}${esc(U.typeLabel(t))}</span>`;
  const tagsHTML = (tags) => (tags || []).slice(0, 4).map((t) => `<span class="tag">#${esc(t)}</span>`).join(' ');

  V.card = (i) => `
    <button type="button" class="card t-${esc(i.type)}" data-open="${esc(i.id)}">
      <div class="row gap" style="justify-content:space-between">${typeLbl(i.type)}${i.pinned ? '<svg class="ic pin" aria-label="Đã ghim"><use href="#i-pin"/></svg>' : ''}</div>
      <h3>${esc(i.title)}</h3>
      <p>${esc(U.excerpt(i.body || i.url, 170))}</p>
      <div class="meta"><span>${tagsHTML(i.tags)}</span><span style="white-space:nowrap">${esc(U.timeAgo(i.updated))}</span></div>
    </button>`;

  const empty = (title, text, btn = '') => `<div class="empty"><b>${esc(title)}</b>${esc(text)}${btn ? '<div style="margin-top:14px">' + btn + '</div>' : ''}</div>`;

  /* ================= HOME ================= */
  let deepCache = null;
  V.home = (el) => {
    const items = Store.items;
    const lib = items.filter((i) => i.status === 'library');
    const inbox = items.filter((i) => i.status === 'inbox');
    const linkCount = items.reduce((s, i) => s + Store.outLinks(i).length, 0);
    const h = new Date().getHours();
    const hello = h < 11 ? 'Chào buổi sáng' : h < 14 ? 'Chào buổi trưa' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
    const count = (t) => lib.filter((i) => i.type === t).length;
    const mix = Object.keys(U.TYPES).map((t) => ({ t, n: items.filter((i) => i.type === t).length }));
    const total = Math.max(1, items.length);
    const pinned = items.filter((i) => i.pinned).slice(0, 4);
    const acts = Store.activity.slice(0, 9);

    el.innerHTML = `
      ${Store.isSample ? '<p class="small muted" style="margin:0 0 10px">Đang hiển thị dữ liệu mẫu – chỉnh sửa bất kỳ mục nào để bắt đầu lưu, hoặc xóa sạch trong Cài đặt.</p>' : ''}
      <div class="ph">
        <div><h1>${hello}</h1><p>Bộ não thứ hai đang giữ <b>${items.length}</b> mục tri thức, nối với nhau bằng <b>${linkCount}</b> liên kết.</p></div>
      </div>
      <div class="stats">
        <a class="stat" href="#library" data-lib="note"><b>${count('note') + count('idea')}</b><span>Ghi chú &amp; ý tưởng</span></a>
        <a class="stat" href="#library" data-lib="doc"><b>${count('doc') + count('link')}</b><span>Tài liệu &amp; liên kết</span></a>
        <a class="stat" href="#library" data-lib="collections"><b>${Store.collections().length}</b><span>Collections</span></a>
        <a class="stat" href="#inbox"><b style="color:${inbox.length ? 'var(--accent)' : 'inherit'}">${inbox.length}</b><span>Chờ xử lý trong Inbox</span></a>
      </div>
      <div class="home-grid">
        <div style="display:grid;gap:18px">
          <section class="panel">
            <div class="panel-head"><h2>Hoạt động gần đây</h2><a class="small muted" href="#library">Xem thư viện</a></div>
            ${acts.length ? `<ul class="feed">${acts.map((a) => {
              const it = Store.get(a.itemId);
              return `<li>${it ? dot(it.type) : '<span class="dot"></span>'}
                <div>${it ? `<button class="link" type="button" data-open="${esc(it.id)}">${esc(it.title)}</button>` : `<span class="muted">${esc(a.title)}</span>`}<span class="verb">${esc(a.verb)}</span></div>
                <time datetime="${new Date(a.at).toISOString()}">${esc(U.timeAgo(a.at))}</time></li>`;
            }).join('')}</ul>` : empty('Chưa có hoạt động', 'Thu thập ghi chú đầu tiên để bắt đầu.')}
          </section>
          ${pinned.length ? `<section><div class="panel-head"><h2>Đã ghim</h2></div><div class="cards">${pinned.map(V.card).join('')}</div></section>` : ''}
        </div>
        <div style="display:grid;gap:18px">
          <section class="panel">
            <div class="panel-head"><h2 class="row gap"><svg class="ic spark"><use href="#i-spark"/></svg>Gợi ý từ AI</h2>
              ${AI.enabled ? '<button class="btn subtle sm" type="button" id="deepBtn">Phân tích sâu</button>' : '<button class="btn subtle sm" type="button" data-settings>Bật Claude</button>'}
            </div>
            <div class="sugg" id="sugg"></div>
          </section>
          <section class="panel">
            <div class="panel-head"><h2>Cơ cấu tri thức</h2></div>
            <div class="mix">
              <div class="mix-bar">${mix.map((m) => `<i class="t-${m.t}" style="width:${(m.n / total) * 100}%"></i>`).join('')}</div>
              <div class="mix-legend">${mix.map((m) => `<span>${dot(m.t)}${esc(U.typeLabel(m.t))} ${m.n}</span>`).join('')}</div>
            </div>
            <h3 style="margin-top:4px">Thẻ nổi bật</h3>
            <div class="chips">${Store.tags().slice(0, 14).map(([t, n]) => `<button class="chip" type="button" data-tag="${esc(t)}">#${esc(t)} <span class="muted">${n}</span></button>`).join('') || '<span class="muted small">Chưa có thẻ nào.</span>'}</div>
          </section>
        </div>
      </div>`;

    const renderSugg = () => {
      const local = AI.localSuggestions();
      const deep = (deepCache || []).map((s) => `<div class="sug ai"><h4><svg class="ic spark"><use href="#i-spark"/></svg>${esc(s.title)}</h4><div class="md small">${U.md(s.text, resolve)}</div></div>`).join('');
      $('#sugg', el).innerHTML = deep + local.map((s, k) => `
        <div class="sug"><h4>${esc(s.title)}</h4><p>${esc(s.text)}</p>
          <div class="row">${s.actions.map((a, j) => a.href ? `<a class="btn subtle sm" href="${esc(a.href)}">${esc(a.label)}</a>` : `<button type="button" class="btn subtle sm" data-sug="${k}:${j}">${esc(a.label)}</button>`).join('')}</div>
        </div>`).join('');
      $$('[data-sug]', el).forEach((b) => b.onclick = () => {
        const [k, j] = b.dataset.sug.split(':').map(Number);
        const a = local[k].actions[j];
        if (a.open) App.openEditor(a.open);
        if (a.connect) {
          const it = Store.get(a.connect[0]);
          Store.update(it.id, { body: (it.body || '').trimEnd() + `\n\nLiên quan: [[${a.connect[1]}]]` }, 'Đã liên kết');
          U.toast('Đã nối hai ghi chú');
        }
      });
    };
    renderSugg();
    const deepBtn = $('#deepBtn', el);
    if (deepBtn) deepBtn.onclick = async () => {
      deepBtn.disabled = true; deepBtn.textContent = 'Đang phân tích…';
      try { deepCache = await AI.deepSuggestions(); renderSugg(); }
      catch (e) { U.toast('AI lỗi: ' + e.message); }
      deepBtn.disabled = false; deepBtn.textContent = 'Phân tích lại';
    };
    $$('[data-lib]', el).forEach((a) => a.onclick = () => { V.libState.tab = a.dataset.lib; V.libState.coll = ''; V.libState.tag = ''; });
    $$('[data-tag]', el).forEach((b) => b.onclick = () => { Object.assign(V.libState, { tab: 'all', tag: b.dataset.tag, coll: '', q: '' }); location.hash = 'library'; });
  };

  /* ================= INBOX ================= */
  V.parseCapture = (raw) => {
    let text = raw.trim();
    const tags = [];
    text = text.replace(/(^|\s)#([\p{L}\p{N}_-]{2,30})/gu, (_, sp, t) => { tags.push(U.fold(t)); return sp; }).trim();
    const lines = text.split('\n');
    let title = (lines[0] || '').trim();
    let body = lines.slice(1).join('\n').trim();
    const urlM = text.match(/https?:\/\/[^\s]+/);
    const url = urlM ? urlM[0] : '';
    if (title.length > 120) { body = text; title = title.slice(0, 80) + '…'; }
    return { title: title || 'Không tiêu đề', body, url, tags: Array.from(new Set(tags)), guessType: url && title === url ? 'link' : '' };
  };

  V.inbox = (el) => {
    const list = Store.items.filter((i) => i.status === 'inbox').sort((a, b) => b.created - a.created);
    const cols = Store.collections();
    const colOpts = (sel) => `<option value="">— Collection —</option>${cols.map((c) => `<option ${c === sel ? 'selected' : ''}>${esc(c)}</option>`).join('')}`;
    el.innerHTML = `
      <div class="ph"><div><h1>Inbox</h1><p>Thu thập nhanh mọi thứ, xử lý sau. Dòng đầu là tiêu đề, gõ <b>#thẻ</b> để gắn thẻ, dán URL để lưu liên kết.</p></div></div>
      <form class="capture" id="capForm">
        <textarea id="capText" placeholder="Điều gì vừa xuất hiện trong đầu?&#10;Ví dụ: Ý tưởng cải tiến quy trình phê duyệt #ba #y-tuong" aria-label="Nội dung thu thập"></textarea>
        <div class="row">
          <div class="row gap wrap">
            <select id="capType" aria-label="Loại">
              <option value="">Tự nhận diện loại</option>${Object.entries(U.TYPES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}
            </select>
            <select id="capCol" aria-label="Collection">${colOpts('')}</select>
          </div>
          <button class="btn primary" type="submit">Thu thập <kbd>Ctrl ↵</kbd></button>
        </div>
      </form>
      <div class="panel-head" style="margin-bottom:12px">
        <h2>${list.length ? list.length + ' mục chờ xử lý' : 'Không còn gì chờ xử lý'}</h2>
        ${list.length ? `<div class="row gap wrap">${AI.enabled ? '<button class="btn subtle sm" type="button" id="aiAll">AI phân loại tất cả</button>' : ''}<button class="btn subtle sm" type="button" id="fileAll">Lưu tất cả vào Library</button></div>` : ''}
      </div>
      ${list.length ? `<ul class="ibx">${list.map((i) => `
        <li class="t-${esc(i.type)}" data-id="${esc(i.id)}">
          <div>
            <div class="row gap">${dot(i.type)}<button class="t" type="button" data-open="${esc(i.id)}">${esc(i.title)}</button></div>
            ${i.body || (i.url && i.url !== i.title) ? `<p>${esc(U.excerpt(i.body || i.url, 200))}</p>` : ''}
            <div class="small muted">${esc(U.typeLabel(i.type))} · ${esc(U.timeAgo(i.created))} ${tagsHTML(i.tags)}</div>
          </div>
          <div class="acts">
            <select data-col aria-label="Chọn collection">${colOpts(i.collection)}</select>
            ${AI.enabled ? '<button class="btn subtle sm" type="button" data-ai>AI phân loại</button>' : ''}
            <button class="btn primary sm" type="button" data-file>Lưu <svg class="ic" style="width:16px;height:16px"><use href="#i-arrow"/></svg></button>
            <button class="icon-btn" type="button" data-del aria-label="Xóa"><svg class="ic"><use href="#i-trash"/></svg></button>
          </div>
        </li>`).join('')}</ul>` : empty('Inbox trống', 'Mọi thứ đã được xử lý. Thu thập ý tưởng mới ở khung phía trên.')}`;

    const form = $('#capForm', el), ta = $('#capText', el);
    form.onsubmit = (e) => {
      e.preventDefault();
      if (!ta.value.trim()) { ta.focus(); return; }
      const p = V.parseCapture(ta.value);
      const type = $('#capType', el).value || p.guessType || (p.url ? 'link' : 'note');
      Store.add({ title: p.title, body: p.body, url: p.url, tags: p.tags, type, collection: $('#capCol', el).value, status: 'inbox' });
      U.toast('Đã thu thập vào Inbox');
      setTimeout(() => $('#capText')?.focus(), 0);
    };
    ta.onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) form.requestSubmit(); };

    $$('.ibx li', el).forEach((li) => {
      const id = li.dataset.id;
      $('[data-col]', li).onchange = (e) => Store.update(id, { collection: e.target.value }, 'Đã phân loại');
      $('[data-file]', li).onclick = () => { Store.update(id, { status: 'library' }, 'Đã lưu vào Library'); U.toast('Đã chuyển vào Library'); };
      $('[data-del]', li).onclick = async () => { if (await U.confirm('Xóa mục này khỏi Inbox?', 'Xóa')) Store.remove(id); };
      const ai = $('[data-ai]', li);
      if (ai) ai.onclick = async () => {
        ai.disabled = true; ai.textContent = 'Đang phân loại…';
        try { const p = await AI.classify(Store.get(id)); Store.update(id, p, 'AI đã phân loại'); U.toast('AI đã gợi ý tiêu đề, thẻ và collection'); }
        catch (e) { U.toast('AI lỗi: ' + e.message); ai.disabled = false; ai.textContent = 'AI phân loại'; }
      };
    });
    const fileAll = $('#fileAll', el);
    if (fileAll) fileAll.onclick = () => { list.forEach((i) => { i.status = 'library'; i.updated = Date.now(); Store.log(i, 'Đã lưu vào Library'); }); Store.save(); U.toast(`Đã lưu ${list.length} mục vào Library`); };
    const aiAll = $('#aiAll', el);
    if (aiAll) aiAll.onclick = async () => {
      aiAll.disabled = true;
      let done = 0;
      for (const i of list) {
        aiAll.textContent = `Đang phân loại ${done + 1}/${list.length}…`;
        try { const p = await AI.classify(i); Object.assign(i, p, { updated: Date.now() }); Store.log(i, 'AI đã phân loại'); done++; }
        catch (e) { U.toast('AI lỗi: ' + e.message); break; }
      }
      Store.save();
      if (done) U.toast(`AI đã phân loại ${done} mục`);
    };
  };

  /* ================= LIBRARY ================= */
  V.libState = { tab: 'all', coll: '', tag: '', q: '', sort: 'updated' };
  V.library = (el) => {
    const st = V.libState;
    const all = Store.items.filter((i) => i.status === 'library');
    const tabs = [['all', 'Tất cả', all.length], ...Object.entries(U.TYPES).map(([k, v]) => [k, v.plural, all.filter((i) => i.type === k).length]), ['collections', 'Collections', Store.collections().length]];
    el.innerHTML = `
      <div class="ph"><div><h1>Library</h1><p>Toàn bộ ghi chú, tài liệu và collections đã được lưu.</p></div>
        <button class="btn primary" type="button" id="libNew"><svg class="ic"><use href="#i-plus"/></svg>Ghi chú mới</button></div>
      <div class="chips" style="margin-bottom:16px" role="tablist">${tabs.map(([k, l, n]) => `<button class="chip ${st.tab === k ? 'on' : ''}" role="tab" aria-selected="${st.tab === k}" type="button" data-tab="${k}">${k !== 'all' && k !== 'collections' ? dot(k) : ''}${esc(l)} <span style="opacity:.7">${n}</span></button>`).join('')}</div>
      <div id="libBody"></div>`;
    $$('[data-tab]', el).forEach((b) => b.onclick = () => { st.tab = b.dataset.tab; V.library(el); });
    $('#libNew', el).onclick = () => App.openEditor(null, { status: 'library', type: ['note', 'doc', 'link', 'idea'].includes(st.tab) ? st.tab : 'note', collection: st.coll });
    const body = $('#libBody', el);

    if (st.tab === 'collections') {
      const cols = Store.collections();
      body.innerHTML = `
        <form class="row gap wrap" id="colForm" style="margin-bottom:16px;max-width:520px">
          <input id="colName" placeholder="Tên collection mới" aria-label="Tên collection mới" style="flex:1 1 220px">
          <button class="btn subtle" type="submit">Thêm collection</button>
        </form>
        ${cols.length ? `<div class="colls">${cols.map((c) => {
          const its = all.filter((i) => i.collection === c);
          const mix = Object.keys(U.TYPES).map((t) => ({ t, n: its.filter((i) => i.type === t).length })).filter((m) => m.n);
          return `<div class="coll" role="button" tabindex="0" data-coll="${esc(c)}">
            <div class="row" style="justify-content:space-between;gap:8px"><h3>${esc(c)}</h3><button class="icon-btn" type="button" data-rmcoll="${esc(c)}" aria-label="Xóa collection ${esc(c)}"><svg class="ic" style="width:16px;height:16px"><use href="#i-trash"/></svg></button></div>
            <div class="small muted">${its.length} mục · cập nhật ${its.length ? esc(U.timeAgo(Math.max(...its.map((i) => i.updated)))) : '—'}</div>
            <div class="stack-mini">${mix.map((m) => `<i class="t-${m.t}" style="flex:${m.n}"></i>`).join('')}</div>
            <div class="small">${its.slice(0, 3).map((i) => esc(i.title)).join(' · ') || '<span class="muted">Chưa có mục nào</span>'}</div>
          </div>`;
        }).join('')}</div>` : empty('Chưa có collection', 'Tạo collection để gom ghi chú theo dự án hoặc chủ đề.')}`;
      $('#colForm', body).onsubmit = (e) => { e.preventDefault(); const v = $('#colName', body).value.trim(); if (v) { Store.addCollection(v); U.toast('Đã thêm collection'); } };
      $$('[data-coll]', body).forEach((c) => {
        const go = (e) => { if (e.target.closest('[data-rmcoll]')) return; Object.assign(st, { tab: 'all', coll: c.dataset.coll, tag: '', q: '' }); V.library(el); };
        c.onclick = go; c.onkeydown = (e) => { if (e.key === 'Enter') go(e); };
      });
      $$('[data-rmcoll]', body).forEach((b) => b.onclick = async (e) => {
        e.stopPropagation();
        if (await U.confirm(`Xóa collection “${b.dataset.rmcoll}”? Các mục bên trong vẫn được giữ lại.`, 'Xóa collection')) Store.removeCollection(b.dataset.rmcoll);
      });
      return;
    }

    const cols = Store.collections();
    const tags = Store.tags();
    body.innerHTML = `
      <div class="toolbar">
        <input class="grow" id="libQ" type="search" placeholder="Lọc theo từ khóa…" value="${esc(st.q)}" aria-label="Lọc theo từ khóa">
        <select id="libColl" aria-label="Collection" style="width:auto"><option value="">Mọi collection</option>${cols.map((c) => `<option ${c === st.coll ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
        <select id="libTag" aria-label="Thẻ" style="width:auto"><option value="">Mọi thẻ</option>${tags.map(([t]) => `<option value="${esc(t)}" ${t === st.tag ? 'selected' : ''}>#${esc(t)}</option>`).join('')}</select>
        <select id="libSort" aria-label="Sắp xếp" style="width:auto">
          <option value="updated" ${st.sort === 'updated' ? 'selected' : ''}>Mới cập nhật</option>
          <option value="created" ${st.sort === 'created' ? 'selected' : ''}>Mới tạo</option>
          <option value="title" ${st.sort === 'title' ? 'selected' : ''}>Theo tên A–Z</option>
          <option value="links" ${st.sort === 'links' ? 'selected' : ''}>Nhiều liên kết</option>
        </select>
      </div>
      <div id="libGrid"></div>`;
    const renderGrid = () => {
      let list = all;
      if (st.tab !== 'all') list = list.filter((i) => i.type === st.tab);
      if (st.coll) list = list.filter((i) => i.collection === st.coll);
      if (st.tag) list = list.filter((i) => (i.tags || []).includes(st.tag));
      if (st.q.trim()) {
        const ranked = Store.search(st.q, list);
        list = ranked.map((r) => r.item);
      } else {
        const deg = (i) => Store.outLinks(i).length + Store.backLinks(i).length;
        const by = { updated: (a, b) => b.updated - a.updated, created: (a, b) => b.created - a.created, title: (a, b) => a.title.localeCompare(b.title, 'vi'), links: (a, b) => deg(b) - deg(a) }[st.sort];
        list = [...list].sort((a, b) => (b.pinned - a.pinned) || by(a, b));
      }
      const filt = [st.coll && 'collection “' + st.coll + '”', st.tag && '#' + st.tag].filter(Boolean).join(', ');
      $('#libGrid', body).innerHTML = (filt ? `<p class="small muted" style="margin:0 0 12px">Đang lọc: ${esc(filt)} · <button class="wl" type="button" id="clrF">bỏ lọc</button></p>` : '') +
        (list.length ? `<div class="cards">${list.map(V.card).join('')}</div>` : empty('Không có mục nào', st.q ? 'Không tìm thấy kết quả khớp với từ khóa.' : 'Tạo ghi chú mới hoặc chuyển mục từ Inbox sang.'));
      const clr = $('#clrF', body);
      if (clr) clr.onclick = () => { st.coll = ''; st.tag = ''; V.library(el); };
    };
    $('#libQ', body).oninput = U.debounce((e) => { st.q = e.target.value; renderGrid(); }, 120);
    $('#libColl', body).onchange = (e) => { st.coll = e.target.value; renderGrid(); };
    $('#libTag', body).onchange = (e) => { st.tag = e.target.value; renderGrid(); };
    $('#libSort', body).onchange = (e) => { st.sort = e.target.value; renderGrid(); };
    renderGrid();
  };

  /* ================= GRAPH ================= */
  V.graphState = { tagEdges: false, includeInbox: false, collection: '', types: new Set() };
  let graph = null;
  V.graph = (el) => {
    const gs = V.graphState;
    const cols = Store.collections();
    el.innerHTML = `
      <div class="ph"><div><h1>Graph</h1><p>Mỗi chấm là một mục tri thức; đường nối là liên kết <b>[[ ]]</b>. Chạm để xem, chạm hai lần để mở, kéo để sắp xếp.</p></div></div>
      <div class="graph-wrap">
        <div class="graph-box" id="gbox">
          <div class="graph-zoom"><button type="button" id="gIn" aria-label="Phóng to">+</button><button type="button" id="gOut" aria-label="Thu nhỏ">−</button><button type="button" id="gFit" aria-label="Vừa khung" style="font-size:12px">⤢</button></div>
          <div class="graph-legend">${Object.entries(U.TYPES).map(([k, v]) => `<span>${dot(k)}${esc(v.label)}</span>`).join('')}</div>
        </div>
        <aside class="gpanel" id="gpanel" aria-live="polite"></aside>
      </div>`;
    const panel = $('#gpanel', el);
    const showFilters = () => {
      panel.innerHTML = `
        <h2>Bộ lọc</h2>
        <p>${graph.count.nodes} nút · ${graph.count.edges} liên kết</p>
        <label>Tìm và tập trung vào
          <input id="gFind" list="gTitles" placeholder="Gõ tên ghi chú…"><datalist id="gTitles">${Store.items.map((i) => `<option value="${esc(i.title)}">`).join('')}</datalist>
        </label>
        <label>Collection
          <select id="gColl"><option value="">Tất cả</option>${cols.map((c) => `<option ${c === gs.collection ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
        </label>
        <div><div class="small muted" style="font-weight:600;margin-bottom:6px">Loại</div>
          <div class="chips">${Object.entries(U.TYPES).map(([k, v]) => `<button type="button" class="chip ${gs.types.has(k) ? 'on' : ''}" data-gt="${k}">${dot(k)}${esc(v.label)}</button>`).join('')}</div></div>
        <label class="row gap" style="font-weight:500;color:var(--ink)"><input type="checkbox" id="gTag" style="width:20px;min-height:20px" ${gs.tagEdges ? 'checked' : ''}> Nối các mục có chung thẻ</label>
        <label class="row gap" style="font-weight:500;color:var(--ink)"><input type="checkbox" id="gInbox" style="width:20px;min-height:20px" ${gs.includeInbox ? 'checked' : ''}> Hiện cả mục trong Inbox</label>
        <h3>Trung tâm tri thức</h3>
        <ul class="mini-list">${hubs().map((i) => `<li><button type="button" data-focus="${esc(i.id)}">${dot(i.type)}${esc(i.title)}</button></li>`).join('')}</ul>`;
      $('#gFind', panel).onchange = (e) => { const it = Store.byTitle(e.target.value); if (it && !graph.focus(it.id)) U.toast('Mục này đang bị ẩn bởi bộ lọc'); };
      $('#gColl', panel).onchange = (e) => { gs.collection = e.target.value; remount(); };
      $('#gTag', panel).onchange = (e) => { gs.tagEdges = e.target.checked; remount(); };
      $('#gInbox', panel).onchange = (e) => { gs.includeInbox = e.target.checked; remount(); };
      $$('[data-gt]', panel).forEach((b) => b.onclick = () => { const t = b.dataset.gt; gs.types.has(t) ? gs.types.delete(t) : gs.types.add(t); remount(); });
      $$('[data-focus]', panel).forEach((b) => b.onclick = () => graph.focus(b.dataset.focus));
    };
    const hubs = () => [...Store.items].filter((i) => gs.includeInbox || i.status === 'library')
      .map((i) => ({ i, d: Store.outLinks(i).length + Store.backLinks(i).length })).filter((x) => x.d).sort((a, b) => b.d - a.d).slice(0, 6).map((x) => x.i);
    const showItem = (it, near) => {
      if (!it) return showFilters();
      panel.innerHTML = `
        <div class="row" style="justify-content:space-between">${typeLbl(it.type)}<button class="btn subtle sm" type="button" id="gBack">Bộ lọc</button></div>
        <h2>${esc(it.title)}</h2>
        <div class="small muted">${esc(it.collection || 'Chưa có collection')} · ${esc(U.timeAgo(it.updated))}</div>
        <div class="chips">${(it.tags || []).map((t) => `<span class="tag">#${esc(t)}</span>`).join(' ')}</div>
        <div class="md small">${U.md(U.excerpt(it.body, 420), resolve)}</div>
        <button class="btn primary" type="button" data-open="${esc(it.id)}">Mở ghi chú</button>
        ${near.length ? `<h3>Kết nối (${near.length})</h3><ul class="mini-list">${near.map((id) => Store.get(id)).filter(Boolean).map((n) => `<li><button type="button" data-focus="${esc(n.id)}">${dot(n.type)}${esc(n.title)}</button></li>`).join('')}</ul>` : '<p>Chưa có kết nối nào. Mở ghi chú và thêm [[liên kết]].</p>'}`;
      $('#gBack', panel).onclick = () => graph.select(null);
      $$('[data-focus]', panel).forEach((b) => b.onclick = () => graph.focus(b.dataset.focus));
    };
    const remount = () => {
      graph && graph.destroy();
      graph = Graph.mount($('#gbox', el), { ...gs, onOpen: (id) => App.openEditor(id) }, showItem);
      showFilters();
      if (!graph.count.nodes) panel.insertAdjacentHTML('afterbegin', '<p><b>Không có mục nào để hiển thị</b> với bộ lọc hiện tại.</p>');
    };
    remount();
    $('#gIn', el).onclick = () => graph.zoom(1.25);
    $('#gOut', el).onclick = () => graph.zoom(0.8);
    $('#gFit', el).onclick = () => graph.fit();
  };
  V.graphCleanup = () => { graph && graph.destroy(); graph = null; };

  /* ================= AI ASSISTANT ================= */
  let chat = [];
  try { chat = JSON.parse(localStorage.getItem('secondme.chat') || '[]'); } catch { chat = []; }
  const saveChat = () => { try { localStorage.setItem('secondme.chat', JSON.stringify(chat.slice(-40))); } catch { /* ignore */ } };
  let busy = false;

  const STARTERS = [
    'Tóm tắt những gì tui đã ghi về phân tích nghiệp vụ',
    'Inbox đang có gì cần xử lý?',
    'Gợi ý 3 kết nối bất ngờ giữa các ghi chú',
    'Tui nên học hoặc ghi chú thêm chủ đề gì?',
    'Lập checklist từ các tài liệu đã lưu',
    'Những ghi chú nào cập nhật gần đây?',
  ];

  V.ai = (el) => {
    el.innerHTML = `
      <div class="ph"><div><h1>AI Assistant</h1><p>Hỏi đáp và khai thác toàn bộ kho tri thức. Câu trả lời trích dẫn ghi chú nguồn để ông bấm mở.</p></div>
        <div class="row gap wrap"><span class="mode-pill ${AI.enabled ? 'on' : ''}">${AI.enabled ? 'Claude · ' + esc(Store.settings.model) : 'Chế độ cục bộ'}</span>
        ${AI.enabled ? '' : '<button class="btn subtle sm" type="button" data-settings>Kết nối Claude</button>'}
        <button class="btn subtle sm" type="button" id="clrChat">Cuộc trò chuyện mới</button></div></div>
      <div class="chat">
        <div class="msgs" id="msgs"></div>
        <form class="composer" id="askForm">
          <textarea id="askQ" rows="1" placeholder="Hỏi bất cứ điều gì về tri thức của ông…" aria-label="Câu hỏi"></textarea>
          <button class="btn primary" type="submit" aria-label="Gửi"><svg class="ic"><use href="#i-send"/></svg></button>
        </form>
      </div>`;
    const msgs = $('#msgs', el), q = $('#askQ', el);
    const render = () => {
      if (!chat.length) {
        msgs.innerHTML = `<div class="msg bot"><div class="who"><svg class="ic" style="width:16px;height:16px"><use href="#i-spark"/></svg>Second Me</div>
          <div class="md"><p>Tui đã đọc <b>${Store.items.length}</b> mục trong kho. Ông muốn khai thác điều gì?</p></div>
          <div class="starters">${STARTERS.map((s) => `<button type="button" data-start="${esc(s)}">${esc(s)}</button>`).join('')}</div></div>`;
        $$('[data-start]', msgs).forEach((b) => b.onclick = () => send(b.dataset.start));
        return;
      }
      msgs.innerHTML = chat.map((m) => m.role === 'user'
        ? `<div class="msg user">${esc(m.content)}</div>`
        : `<div class="msg bot"><div class="who"><svg class="ic" style="width:16px;height:16px"><use href="#i-spark"/></svg>Second Me${m.local ? ' · cục bộ' : ''}</div>
            <div class="md">${U.md(m.content, resolve)}</div>
            ${m.sources && m.sources.length ? `<div class="src chips">${m.sources.map((id) => Store.get(id)).filter(Boolean).map((i) => `<button class="chip" type="button" data-open="${esc(i.id)}">${dot(i.type)}${esc(i.title)}</button>`).join('')}</div>` : ''}
          </div>`).join('') + (busy ? '<div class="msg bot"><div class="typing"><i></i><i></i><i></i></div></div>' : '');
      msgs.scrollTop = msgs.scrollHeight;
    };
    const send = async (text) => {
      text = (text || '').trim();
      if (!text || busy) return;
      chat.push({ role: 'user', content: text });
      busy = true; render(); q.value = ''; autosize();
      try {
        if (AI.enabled) {
          const r = await AI.ask(chat.map(({ role, content }) => ({ role, content })));
          chat.push({ role: 'assistant', content: r.text, sources: r.sources });
        } else {
          const r = AI.localAnswer(text);
          chat.push({ role: 'assistant', content: r.text, sources: r.sources, local: true });
        }
      } catch (e) {
        const r = AI.localAnswer(text);
        chat.push({ role: 'assistant', content: `_Không gọi được Claude (${e.message}). Dưới đây là kết quả tìm kiếm cục bộ._\n\n` + r.text, sources: r.sources, local: true });
      }
      busy = false; saveChat(); render();
    };
    const autosize = () => { q.style.height = 'auto'; q.style.height = Math.min(180, q.scrollHeight) + 'px'; };
    q.oninput = autosize;
    q.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(q.value); } };
    $('#askForm', el).onsubmit = (e) => { e.preventDefault(); send(q.value); };
    $('#clrChat', el).onclick = () => { chat = []; saveChat(); render(); q.focus(); };
    render();
  };

  window.Views = V;
})();
