/* Các màn hình: Home, Inbox, Library, Graph, AI Assistant.
   Mỗi view nhận (main, col): col là cột giữa (danh sách / cây), ẩn nếu view không dùng. */
(function () {
  const { esc, $, $$ } = U;
  const V = {};
  const resolve = (t) => Store.byTitle(t)?.id;

  const dot = (t) => `<span class="dot t-${esc(t)}"></span>`;
  const typeLbl = (t) => `<span class="type-lbl t-${esc(t)}">${dot(t)}${esc(U.typeLabel(t))}</span>`;
  const tagsHTML = (tags) => (tags || []).slice(0, 4).map((t) => `<span class="tag">#${esc(t)}</span>`).join(' ');
  const EXT = { note: 'NOTE', doc: 'DOC', link: 'URL', idea: 'IDEA' };
  const ic = (id, s = '') => `<svg class="ic" ${s ? `style="${s}"` : ''}><use href="#i-${id}"/></svg>`;

  V.card = (i) => `
    <button type="button" class="card t-${esc(i.type)}" data-open="${esc(i.id)}">
      <div class="row between">${typeLbl(i.type)}${i.pinned ? '<svg class="ic pin" aria-label="Đã ghim"><use href="#i-pin"/></svg>' : ''}</div>
      <h3>${esc(i.title)}</h3>
      <p>${esc(U.excerpt(i.body || i.url, 170))}</p>
      <div class="meta"><span>${tagsHTML(i.tags)}</span><span style="white-space:nowrap">${esc(U.timeAgo(i.updated))}</span></div>
    </button>`;

  V.fcard = (i, right = '') => `
    <div class="fcard" role="button" tabindex="0" data-open="${esc(i.id)}">
      <span class="fi">${EXT[i.type] || 'NOTE'}</span>
      <div><b>${esc(i.title)}</b><span>${esc(U.typeLabel(i.type))}${i.collection ? ' – ' + esc(i.collection) : ''} – ${esc(U.timeAgo(i.updated))}</span></div>
      ${right || `<span class="ck">${ic('check')}</span>`}
    </div>`;

  const empty = (title, text, btn = '') => `<div class="empty"><b>${esc(title)}</b>${esc(text)}${btn ? '<div style="margin-top:14px">' + btn + '</div>' : ''}</div>`;
  const noCol = (col) => { col.hidden = true; col.innerHTML = ''; };

  /* ================= HOME ================= */
  let deepCache = null;
  V.home = (el, col) => {
    noCol(col);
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
    const acts = Store.activity.slice(0, 8);

    el.innerHTML = `
      <section class="hero">
        <div>
          <h1>${hello}</h1>
          <p>Bộ não thứ hai đang giữ <b>${items.length}</b> mục tri thức, nối với nhau bằng <b>${linkCount}</b> liên kết.${Store.isSample ? ' Đây là dữ liệu mẫu – sửa bất kỳ mục nào để bắt đầu lưu.' : ''}</p>
          <div class="row"><a class="btn white" href="#ai">${ic('spark')}Hỏi bộ não</a><a class="btn outline" href="#graph">Mở bản đồ tri thức</a></div>
        </div>
        <div class="orb" aria-hidden="true"></div>
      </section>
      <div class="stats">
        <a class="stat" href="#library" data-lib="note"><b>${count('note') + count('idea')}</b><span>Ghi chú &amp; ý tưởng</span></a>
        <a class="stat" href="#library" data-lib="doc"><b>${count('doc') + count('link')}</b><span>Tài liệu &amp; liên kết</span></a>
        <a class="stat" href="#library"><b>${Store.collections().length}</b><span>Collections</span></a>
        <a class="stat" href="#inbox"><b style="color:${inbox.length ? 'var(--accent-2)' : 'inherit'}">${inbox.length}</b><span>Chờ xử lý trong Inbox</span></a>
      </div>
      <div class="home-grid">
        <div style="display:grid;gap:16px">
          <section class="panel">
            <div class="panel-head"><h2>Hoạt động gần đây</h2><a class="small muted" href="#library">Xem thư viện</a></div>
            ${acts.length ? `<ul class="feed">${acts.map((a) => {
              const it = Store.get(a.itemId);
              return `<li>${it ? dot(it.type) : '<span class="dot"></span>'}
                <div>${it ? `<button class="link" type="button" data-open="${esc(it.id)}">${esc(it.title)}</button>` : `<span class="muted">${esc(a.title)}</span>`}<span class="verb">${esc(a.verb)}</span></div>
                <time datetime="${new Date(a.at).toISOString()}">${esc(U.timeAgo(a.at))}</time></li>`;
            }).join('')}</ul>` : empty('Chưa có hoạt động', 'Thu thập ghi chú đầu tiên để bắt đầu.')}
          </section>
          ${pinned.length ? `<section class="panel"><div class="panel-head"><h2>Đã ghim</h2></div><div class="fcards">${pinned.map((i) => V.fcard(i)).join('')}</div></section>` : ''}
        </div>
        <div style="display:grid;gap:16px">
          <section class="panel">
            <div class="panel-head"><h2 class="row gap">${ic('spark', '').replace('class="ic"', 'class="ic spark"')}Gợi ý từ AI</h2>
              ${AI.enabled ? '<button class="btn subtle sm" type="button" id="deepBtn">Phân tích sâu</button>' : '<button class="btn subtle sm" type="button" data-settings>Bật Claude</button>'}
            </div>
            <div class="sugg" id="sugg"></div>
          </section>
          <section class="panel">
            <div class="panel-head"><h2>Cơ cấu tri thức</h2></div>
            <div class="mix-bar">${mix.filter((m) => m.n).map((m) => `<i class="t-${m.t}" style="width:${(m.n / total) * 100}%"></i>`).join('')}</div>
            <div class="mix-legend">${mix.map((m) => `<span>${dot(m.t)}${esc(U.typeLabel(m.t))} ${m.n}</span>`).join('')}</div>
            <h3>Thẻ nổi bật</h3>
            <div class="chips">${Store.tags().slice(0, 14).map(([t, n]) => `<button class="chip" type="button" data-tag="${esc(t)}">#${esc(t)} <span class="muted">${n}</span></button>`).join('') || '<span class="muted small">Chưa có thẻ nào.</span>'}</div>
          </section>
        </div>
      </div>`;

    const renderSugg = () => {
      const local = AI.localSuggestions();
      const deep = (deepCache || []).map((s) => `<div class="sug ai"><h4>${ic('spark').replace('class="ic"', 'class="ic spark"')}${esc(s.title)}</h4><div class="md small">${U.md(s.text, resolve)}</div></div>`).join('');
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
    $$('[data-lib]', el).forEach((a) => a.onclick = () => Object.assign(V.libState, { type: a.dataset.lib, group: '', q: '' }));
    $$('[data-tag]', el).forEach((b) => b.onclick = () => { Object.assign(V.libState, { by: 'tag', group: b.dataset.tag, type: '', q: '' }); V.libState.open.add('tag:' + b.dataset.tag); location.hash = 'library'; });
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

  V.inbox = (el, col) => {
    noCol(col);
    const list = Store.items.filter((i) => i.status === 'inbox').sort((a, b) => b.created - a.created);
    const cols = Store.collections();
    const colOpts = (sel) => `<option value="">— Collection —</option>${cols.map((c) => `<option ${c === sel ? 'selected' : ''}>${esc(c)}</option>`).join('')}`;
    el.innerHTML = `
      <div class="ph"><div><h1>Inbox</h1><p>Thu thập nhanh, xử lý sau. Dòng đầu là tiêu đề, gõ <b>#thẻ</b> để gắn thẻ, dán URL để lưu liên kết.</p></div>
        ${list.length ? `<div class="row gap wrap">${AI.enabled ? '<button class="btn subtle" type="button" id="aiAll">AI phân loại tất cả</button>' : ''}<button class="btn white" type="button" id="fileAll">Lưu tất cả vào Library</button></div>` : ''}</div>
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
      <h2 style="margin-bottom:12px">${list.length ? list.length + ' mục chờ xử lý' : 'Không còn gì chờ xử lý'}</h2>
      ${list.length ? `<ul class="ibx">${list.map((i) => `
        <li data-id="${esc(i.id)}">
          <div>
            <div class="row gap">${dot(i.type)}<button class="t" type="button" data-open="${esc(i.id)}">${esc(i.title)}</button></div>
            ${i.body || (i.url && i.url !== i.title) ? `<p>${esc(U.excerpt(i.body || i.url, 200))}</p>` : ''}
            <div class="small muted">${esc(U.typeLabel(i.type))} · ${esc(U.timeAgo(i.created))} ${tagsHTML(i.tags)}</div>
          </div>
          <div class="acts">
            <select data-col aria-label="Chọn collection">${colOpts(i.collection)}</select>
            ${AI.enabled ? '<button class="btn subtle sm" type="button" data-ai>AI phân loại</button>' : ''}
            <button class="btn primary sm" type="button" data-file>Lưu ${ic('arrow', 'width:16px;height:16px')}</button>
            <button class="icon-btn" type="button" data-del aria-label="Xóa">${ic('trash')}</button>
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
  V.libState = { by: 'collection', group: '', type: '', q: '', sort: 'updated', treeQ: '', open: new Set(), newColl: false };
  const NONE = '\u0000none';

  function groupsOf(st, all) {
    if (st.by === 'tag') {
      return Store.tags().map(([t]) => ({ key: 'tag:' + t, name: '#' + t, val: t, items: all.filter((i) => (i.tags || []).includes(t)) }))
        .concat([{ key: 'tag:' + NONE, name: 'Chưa gắn thẻ', val: NONE, items: all.filter((i) => !(i.tags || []).length) }]).filter((g) => g.items.length);
    }
    const g = Store.collections().map((c) => ({ key: 'col:' + c, name: c, val: c, items: all.filter((i) => i.collection === c) }));
    const none = all.filter((i) => !i.collection);
    if (none.length) g.push({ key: 'col:' + NONE, name: 'Chưa phân loại', val: NONE, items: none });
    return g;
  }

  function inGroup(st, i) {
    if (!st.group) return true;
    if (st.by === 'tag') return st.group === NONE ? !(i.tags || []).length : (i.tags || []).includes(st.group);
    return st.group === NONE ? !i.collection : i.collection === st.group;
  }

  V.library = (el, col) => {
    const st = V.libState;
    const all = Store.items.filter((i) => i.status === 'library');

    /* ---- cột giữa: cây ---- */
    col.hidden = false;
    const groups = groupsOf(st, all);
    const tq = U.fold(st.treeQ);
    col.innerHTML = `
      <div class="col-head"><h2>Library</h2><p>Toàn bộ ghi chú, tài liệu và collections đã lưu.</p></div>
      <div class="seg" role="tablist">
        <button type="button" role="tab" data-by="collection" class="${st.by === 'collection' ? 'on' : ''}" aria-selected="${st.by === 'collection'}">Collections</button>
        <button type="button" role="tab" data-by="tag" class="${st.by === 'tag' ? 'on' : ''}" aria-selected="${st.by === 'tag'}">Thẻ</button>
      </div>
      <div class="search" style="margin:0">${ic('search')}<input id="treeQ" type="search" placeholder="Tìm trong thư viện…" value="${esc(st.treeQ)}" aria-label="Tìm trong cây thư viện"></div>
      <div class="col-scroll">
        <button type="button" class="tnode ${!st.group ? 'on' : ''}" data-grp="">${ic('lib', 'width:20px;height:20px;color:var(--muted)')}<span class="name">Tất cả tri thức</span><span class="count">${all.length}</span></button>
        <ul class="tree">${groups.map((g) => {
          const its = tq ? g.items.filter((i) => U.fold(i.title).includes(tq)) : g.items;
          if (tq && !its.length && !U.fold(g.name).includes(tq)) return '';
          const open = st.open.has(g.key) || !!tq;
          return `<li>
            <button type="button" class="tnode ${open ? 'open' : ''} ${st.group === g.val ? 'on' : ''}" data-grp="${esc(g.val)}" data-key="${esc(g.key)}" aria-expanded="${open}">
              <svg class="ic chev"><use href="#i-chev"/></svg>${ic(st.by === 'tag' ? 'pin' : 'folder', 'width:19px;height:19px;color:var(--muted)')}<span class="name">${esc(g.name)}</span><span class="count">${g.items.length}</span>
            </button>
            ${open ? `<ul>${its.slice(0, 60).map((i) => `<li class="tleaf"><button type="button" class="name" data-open="${esc(i.id)}">${ic('file')}<span style="overflow:hidden;text-overflow:ellipsis">${esc(i.title)}</span></button><button type="button" class="mini" data-rm="${esc(i.id)}" aria-label="Xóa ${esc(i.title)}">${ic('trash', 'width:16px;height:16px')}</button></li>`).join('')}
              ${st.by === 'collection' ? `<li><button type="button" class="add-link" data-addin="${esc(g.val)}">${ic('plus', 'width:16px;height:16px')}Thêm mới</button></li>` : ''}</ul>` : ''}
          </li>`;
        }).join('')}</ul>
      </div>
      ${st.by === 'collection' ? (st.newColl ? `<form class="row gap" id="newColl"><input id="newCollName" placeholder="Tên collection" aria-label="Tên collection mới"><button class="btn primary" type="submit">Thêm</button></form>`
        : `<button class="btn outline block" type="button" id="newCollBtn">${ic('plus')}Collection mới</button>`) : ''}`;

    $$('[data-by]', col).forEach((b) => b.onclick = () => { st.by = b.dataset.by; st.group = ''; V.library(el, col); });
    $('#treeQ', col).oninput = U.debounce((e) => { st.treeQ = e.target.value; V.library(el, col); }, 180);
    $$('.tnode', col).forEach((b) => b.onclick = () => {
      const key = b.dataset.key;
      if (key) { if (st.open.has(key) && st.group === b.dataset.grp) st.open.delete(key); else st.open.add(key); }
      st.group = b.dataset.grp; st.q = '';
      V.library(el, col);
    });
    $$('[data-rm]', col).forEach((b) => b.onclick = async () => {
      const it = Store.get(b.dataset.rm);
      if (it && await U.confirm(`Xóa “${it.title}”? Không thể hoàn tác.`, 'Xóa')) Store.remove(it.id);
    });
    $$('[data-addin]', col).forEach((b) => b.onclick = () => App.openEditor(null, { status: 'library', collection: b.dataset.addin === NONE ? '' : b.dataset.addin, edit: true }));
    const ncb = $('#newCollBtn', col);
    if (ncb) ncb.onclick = () => { st.newColl = true; V.library(el, col); setTimeout(() => $('#newCollName')?.focus(), 0); };
    const ncf = $('#newColl', col);
    if (ncf) {
      ncf.onsubmit = (e) => { e.preventDefault(); const v = $('#newCollName', col).value.trim(); st.newColl = false; if (v) { Store.addCollection(v); st.open.add('col:' + v); U.toast('Đã thêm collection'); } else V.library(el, col); };
      $('#newCollName', col).onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); st.newColl = false; V.library(el, col); } };
    }
    if (st.treeQ) { const t = $('#treeQ', col); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }

    /* ---- panel chính ---- */
    const gName = !st.group ? 'Tất cả tri thức' : st.group === NONE ? (st.by === 'tag' ? 'Chưa gắn thẻ' : 'Chưa phân loại') : (st.by === 'tag' ? '#' + st.group : st.group);
    let list = all.filter((i) => inGroup(st, i));
    if (st.type) list = list.filter((i) => i.type === st.type || (st.type === 'note' && i.type === 'idea') || (st.type === 'doc' && i.type === 'link'));
    let sub;
    if (st.q.trim()) { list = Store.search(st.q, list).map((r) => r.item); sub = `Kết quả cho “${esc(st.q)}” · ${list.length} mục`; }
    else {
      const deg = (i) => Store.outLinks(i).length + Store.backLinks(i).length;
      const by = { updated: (a, b) => b.updated - a.updated, created: (a, b) => b.created - a.created, title: (a, b) => a.title.localeCompare(b.title, 'vi'), links: (a, b) => deg(b) - deg(a) }[st.sort];
      list = [...list].sort((a, b) => (b.pinned - a.pinned) || by(a, b));
      sub = `${list.length} mục`;
    }
    const pinned = st.q ? [] : list.filter((i) => i.pinned);
    const rest = st.q ? list : list.filter((i) => !i.pinned);
    const types = [['', 'Tất cả'], ...Object.entries(U.TYPES).map(([k, v]) => [k, v.plural])];
    el.innerHTML = `
      <div class="ph"><div><h1>${esc(gName)}</h1><p>${sub}${st.q ? ' · <button class="wl" type="button" id="clrQ">bỏ tìm kiếm</button>' : ''}</p></div>
        <button class="btn white" type="button" id="libNew">${ic('plus')}Ghi chú mới</button></div>
      <div class="toolbar">
        <select class="only-narrow" id="libGrp" aria-label="Nhóm">
          <option value="">Tất cả tri thức</option>${groups.map((g) => `<option value="${esc(g.val)}" ${st.group === g.val ? 'selected' : ''}>${esc(g.name)} (${g.items.length})</option>`).join('')}
        </select>
        <div class="chips">${types.map(([k, l]) => `<button type="button" class="chip ${st.type === k ? 'on' : ''}" data-type="${k}">${k ? dot(k) : ''}${esc(l)}</button>`).join('')}</div>
        <span style="flex:1"></span>
        <select id="libSort" aria-label="Sắp xếp">
          <option value="updated" ${st.sort === 'updated' ? 'selected' : ''}>Mới cập nhật</option>
          <option value="created" ${st.sort === 'created' ? 'selected' : ''}>Mới tạo</option>
          <option value="title" ${st.sort === 'title' ? 'selected' : ''}>Theo tên A–Z</option>
          <option value="links" ${st.sort === 'links' ? 'selected' : ''}>Nhiều liên kết</option>
        </select>
      </div>
      ${pinned.length ? `<div class="fcards" style="margin-bottom:16px">${pinned.map((i) => V.fcard(i)).join('')}</div>` : ''}
      ${rest.length ? `<div class="cards">${rest.map(V.card).join('')}</div>` : (pinned.length ? '' : empty('Không có mục nào', st.q ? 'Không tìm thấy kết quả khớp với từ khóa.' : 'Tạo ghi chú mới hoặc chuyển mục từ Inbox sang.'))}`;
    $$('[data-type]', el).forEach((b) => b.onclick = () => { st.type = b.dataset.type; V.library(el, col); });
    $('#libSort', el).onchange = (e) => { st.sort = e.target.value; V.library(el, col); };
    $('#libGrp', el).onchange = (e) => { st.group = e.target.value; st.q = ''; V.library(el, col); };
    $('#libNew', el).onclick = () => App.openEditor(null, { status: 'library', type: st.type || 'note', collection: st.by === 'collection' && st.group !== NONE ? st.group : '', tags: st.by === 'tag' && st.group && st.group !== NONE ? [st.group] : [], edit: true });
    const clr = $('#clrQ', el);
    if (clr) clr.onclick = () => { st.q = ''; V.library(el, col); };
  };

  /* ================= GRAPH ================= */
  let graph = null;
  V.graph = (el, col) => {
    noCol(col);
    el.classList.add('full');
    graph = Graph.mount(el, {
      onOpen: (id) => App.openEditor(id),
      onTag: (t) => { Object.assign(V.libState, { by: 'tag', group: t, type: '', q: '' }); V.libState.open.add('tag:' + t); location.hash = 'library'; },
      onCreate: (t) => App.openEditor(null, { title: t, status: 'library', edit: true }),
    });
  };
  V.graphCleanup = () => { graph && graph.destroy(); graph = null; };

  /* ================= AI ASSISTANT ================= */
  const CK = 'secondme.chats';
  let chats;
  try { chats = JSON.parse(localStorage.getItem(CK) || 'null'); } catch { chats = null; }
  if (!chats || !Array.isArray(chats.list)) {
    chats = { list: [], cur: null, q: '' };
    try {
      const old = JSON.parse(localStorage.getItem('secondme.chat') || '[]');
      if (old.length) chats.list.push({ id: U.uid(), title: old[0].content.slice(0, 60), mode: 'regular', ctx: [], msgs: old.map((m) => ({ ...m, at: Date.now() })), updated: Date.now() });
    } catch { /* ignore */ }
  }
  const saveChats = () => { try { localStorage.setItem(CK, JSON.stringify({ list: chats.list.slice(0, 50).map((c) => ({ ...c, msgs: c.msgs.slice(-60) })), cur: chats.cur })); } catch { /* ignore */ } };
  const newChat = (mode = 'regular', ctx = []) => { const c = { id: U.uid(), title: '', mode, ctx, msgs: [], updated: Date.now() }; chats.list.unshift(c); chats.cur = c.id; saveChats(); return c; };
  const curChat = () => chats.list.find((c) => c.id === chats.cur) || chats.list[0] || newChat();
  let busy = false;

  const STARTERS = [
    'Tóm tắt những gì tui đã ghi về phân tích nghiệp vụ',
    'Inbox đang có gì cần xử lý?',
    'Gợi ý 3 kết nối bất ngờ giữa các ghi chú',
    'Tui nên học hoặc ghi chú thêm chủ đề gì?',
    'Lập checklist từ các tài liệu đã lưu',
    'Những ghi chú nào cập nhật gần đây?',
  ];
  const hhmm = (t) => new Date(t || Date.now()).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

  V.openContextChat = (ids) => { newChat('context', ids); location.hash = 'ai'; App.render(); };

  V.ai = (el, col) => {
    const c = curChat();
    chats.cur = c.id;

    /* ---- cột giữa: danh sách hội thoại ---- */
    col.hidden = false;
    const q = U.fold(chats.q || '');
    const list = chats.list.filter((x) => !q || U.fold(x.title).includes(q));
    col.innerHTML = `
      <div class="col-head"><h2>Context AI</h2><p>Hỏi đáp trên kho tri thức, hoặc chọn đúng tài liệu làm ngữ cảnh.</p></div>
      <div class="seg" role="tablist">
        <button type="button" role="tab" data-mode="regular" class="${c.mode === 'regular' ? 'on' : ''}" aria-selected="${c.mode === 'regular'}">Hỏi chung</button>
        <button type="button" role="tab" data-mode="context" class="${c.mode === 'context' ? 'on' : ''}" aria-selected="${c.mode === 'context'}">Theo ngữ cảnh</button>
      </div>
      <div class="search" style="margin:0">${ic('search')}<input id="convQ" type="search" placeholder="Tìm cuộc trò chuyện…" value="${esc(chats.q || '')}" aria-label="Tìm cuộc trò chuyện"></div>
      <div class="col-scroll">
        ${list.length ? list.map((x) => `<div class="tleaf conv ${x.id === c.id ? 'on' : ''}" style="padding:4px 4px 4px 10px">
          <button type="button" class="name" data-conv="${esc(x.id)}">${ic(x.mode === 'context' ? 'file' : 'chat')}<span style="overflow:hidden;text-overflow:ellipsis">${esc(x.title || 'Cuộc trò chuyện mới')}</span></button>
          <small>${esc(U.timeAgo(x.updated))}</small>
          <button type="button" class="mini" data-delconv="${esc(x.id)}" aria-label="Xóa cuộc trò chuyện">${ic('trash', 'width:16px;height:16px')}</button></div>`).join('') : '<p class="small muted" style="padding:8px">Chưa có cuộc trò chuyện nào.</p>'}
      </div>
      <button class="btn outline block" type="button" id="newConv">${ic('plus')}Cuộc trò chuyện mới</button>`;
    $$('[data-mode]', col).forEach((b) => b.onclick = () => { c.mode = b.dataset.mode; saveChats(); V.ai(el, col); if (c.mode === 'context' && !c.ctx.length) openPicker(c, el, col); });
    $('#convQ', col).oninput = U.debounce((e) => { chats.q = e.target.value; V.ai(el, col); const t = $('#convQ', col); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }, 180);
    $$('[data-conv]', col).forEach((b) => b.onclick = () => { chats.cur = b.dataset.conv; saveChats(); V.ai(el, col); });
    $$('[data-delconv]', col).forEach((b) => b.onclick = async () => {
      if (!(await U.confirm('Xóa cuộc trò chuyện này?', 'Xóa'))) return;
      chats.list = chats.list.filter((x) => x.id !== b.dataset.delconv);
      if (chats.cur === b.dataset.delconv) chats.cur = chats.list[0]?.id || null;
      saveChats(); V.ai(el, col);
    });
    $('#newConv', col).onclick = () => { newChat(c.mode); V.ai(el, col); $('#askQ')?.focus(); };

    /* ---- panel chính ---- */
    el.classList.add('full');
    const ctxItems = c.ctx.map((id) => Store.get(id)).filter(Boolean);
    el.innerHTML = `
      <div class="ai-wrap">
        <div class="ai-head">
          <div><h1>${esc(c.title || (c.mode === 'context' ? 'Trò chuyện theo ngữ cảnh' : 'Hỏi bộ não thứ hai'))}</h1>
            <div class="row gap wrap" style="margin-top:8px"><span class="mode-pill ${AI.enabled ? 'on' : ''}">${AI.enabled ? 'Claude · ' + esc(Store.settings.model) : 'Chế độ cục bộ'}</span>
            ${AI.enabled ? '' : '<button class="wl small" type="button" data-settings>Kết nối Claude</button>'}</div></div>
          <button class="btn white" type="button" id="saveConv" ${c.msgs.some((m) => m.role === 'assistant') ? '' : 'disabled'}>Lưu thành ghi chú</button>
          <div class="only-narrow row gap" style="width:100%">
            <select id="convSel" aria-label="Chọn cuộc trò chuyện" style="flex:1">${chats.list.map((x) => `<option value="${esc(x.id)}" ${x.id === c.id ? 'selected' : ''}>${esc(x.title || 'Cuộc trò chuyện mới')}</option>`).join('')}</select>
            <button class="btn subtle sm" type="button" id="modeBtn">${c.mode === 'context' ? 'Hỏi chung' : 'Theo ngữ cảnh'}</button>
            <button class="icon-btn" type="button" id="newConvM" aria-label="Cuộc trò chuyện mới">${ic('plus')}</button>
          </div>
        </div>
        <div class="msgs" id="msgs"></div>
        <form class="composer" id="askForm">
          <button class="round" type="button" id="addCtx" aria-label="Thêm ngữ cảnh" title="Thêm ngữ cảnh">${ic('plus')}</button>
          <textarea id="askQ" rows="1" placeholder="${c.mode === 'context' ? 'Hỏi về các tài liệu đã chọn…' : 'Nhập câu hỏi cho bộ não thứ hai…'}" aria-label="Câu hỏi"></textarea>
          <button class="btn send" type="submit" ${busy ? 'disabled' : ''}>${busy ? 'Đang trả lời…' : 'Gửi ' + ic('send', 'width:17px;height:17px')}</button>
        </form>
      </div>`;
    const msgs = $('#msgs', el), qa = $('#askQ', el);

    const render = () => {
      let html = '';
      if (c.mode === 'context') {
        html += `<div class="fcards">${ctxItems.map((i) => V.fcard(i, `<button type="button" class="ck" data-unctx="${esc(i.id)}" aria-label="Bỏ khỏi ngữ cảnh" title="Bỏ khỏi ngữ cảnh">${ic('check')}</button>`)).join('')}
          <button type="button" class="add-link" id="pickCtx">${ic('plus', 'width:16px;height:16px')}${ctxItems.length ? 'Thêm / bớt ngữ cảnh' : 'Chọn tài liệu làm ngữ cảnh'}</button></div>`;
      }
      if (!c.msgs.length) {
        html += `<div class="msg bot"><span class="av">${ic('spark', 'width:17px;height:17px')}</span><div>
          <div class="who">Second Me<time>${hhmm()}</time></div>
          <div class="bubble"><div class="md"><p>${c.mode === 'context' ? `Tui sẽ trả lời dựa trên <b>${ctxItems.length}</b> mục ngữ cảnh ông chọn.` : `Tui đã đọc <b>${Store.items.length}</b> mục trong kho. Ông muốn khai thác điều gì?`}</p>
          <div class="starters">${STARTERS.map((s) => `<button type="button" data-start="${esc(s)}">${esc(s)}</button>`).join('')}</div></div></div></div></div>`;
      }
      html += c.msgs.map((m, k) => m.role === 'user'
        ? `<div class="msg user"><span class="av">SM</span><div><div class="who">Tui<time>${hhmm(m.at)}</time></div><div class="bubble">${esc(m.content)}</div></div></div>`
        : `<div class="msg bot"><span class="av">${ic('spark', 'width:17px;height:17px')}</span><div>
            <div class="who">Second Me${m.local ? ' · cục bộ' : ''}<time>${hhmm(m.at)}</time></div>
            <div class="bubble"><div class="md">${U.md(m.content, resolve)}</div>
              ${m.sources && m.sources.length ? `<div class="src chips">${m.sources.map((id) => Store.get(id)).filter(Boolean).map((i) => `<button class="chip" type="button" data-open="${esc(i.id)}">${dot(i.type)}${esc(i.title)}</button>`).join('')}</div>` : ''}
              <div class="bar"><span class="small muted">${m.sources && m.sources.length ? m.sources.length + ' nguồn' : 'Câu trả lời'}</span><div class="row">
                <button class="icon-btn" type="button" data-redo="${k}" aria-label="Trả lời lại" title="Trả lời lại">${ic('redo', 'width:18px;height:18px')}</button>
                <button class="icon-btn" type="button" data-copy="${k}" aria-label="Sao chép" title="Sao chép">${ic('copy', 'width:18px;height:18px')}</button>
                <button class="icon-btn" type="button" data-keep="${k}" aria-label="Lưu câu trả lời thành ghi chú" title="Lưu thành ghi chú">${ic('save', 'width:18px;height:18px')}</button>
              </div></div></div></div></div>`).join('');
      if (busy) html += `<div class="msg bot"><span class="av">${ic('spark', 'width:17px;height:17px')}</span><div><div class="who">Second Me</div><div class="bubble"><div class="typing"><i></i><i></i><i></i></div></div></div></div>`;
      msgs.innerHTML = html;
      msgs.scrollTop = msgs.scrollHeight;
      $$('[data-start]', msgs).forEach((b) => b.onclick = () => send(b.dataset.start));
      $$('[data-unctx]', msgs).forEach((b) => b.onclick = (e) => { e.stopPropagation(); c.ctx = c.ctx.filter((x) => x !== b.dataset.unctx); saveChats(); V.ai(el, col); });
      const pk = $('#pickCtx', msgs); if (pk) pk.onclick = () => openPicker(c, el, col);
      $$('[data-copy]', msgs).forEach((b) => b.onclick = async () => { try { await navigator.clipboard.writeText(c.msgs[+b.dataset.copy].content); U.toast('Đã sao chép'); } catch { U.toast('Trình duyệt chặn sao chép'); } });
      $$('[data-keep]', msgs).forEach((b) => b.onclick = () => {
        const m = c.msgs[+b.dataset.keep], qm = c.msgs[+b.dataset.keep - 1];
        const it = Store.add({ title: (qm ? qm.content : 'Câu trả lời AI').slice(0, 90), body: m.content, type: 'note', status: 'inbox', tags: ['ai'] });
        U.toast('Đã lưu vào Inbox'); App.openEditor(it.id);
      });
      $$('[data-redo]', msgs).forEach((b) => b.onclick = () => { const k = +b.dataset.redo; const qm = c.msgs[k - 1]; if (!qm || busy) return; c.msgs.splice(k - 1, 2); send(qm.content); });
    };

    const send = async (text) => {
      text = (text || '').trim();
      if (!text || busy) return;
      c.msgs.push({ role: 'user', content: text, at: Date.now() });
      if (!c.title) c.title = text.slice(0, 60);
      c.updated = Date.now();
      busy = true; saveChats(); V.ai(el, col);
      const ids = c.mode === 'context' ? c.ctx : [];
      let reply;
      try {
        if (AI.enabled) { const r = await AI.ask(c.msgs.map(({ role, content }) => ({ role, content })), ids); reply = { content: r.text, sources: r.sources }; }
        else { const r = AI.localAnswer(text, ids); reply = { content: r.text, sources: r.sources, local: true }; }
      } catch (e) {
        const r = AI.localAnswer(text, ids);
        reply = { content: `_Không gọi được Claude (${e.message}). Dưới đây là kết quả tìm kiếm cục bộ._\n\n` + r.text, sources: r.sources, local: true };
      }
      c.msgs.push({ role: 'assistant', at: Date.now(), ...reply });
      c.updated = Date.now();
      busy = false; saveChats();
      if (location.hash === '#ai') V.ai(el, col);
    };
    const autosize = () => { qa.style.height = 'auto'; qa.style.height = Math.min(180, qa.scrollHeight) + 'px'; };
    qa.oninput = autosize;
    qa.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(qa.value); } };
    $('#askForm', el).onsubmit = (e) => { e.preventDefault(); send(qa.value); };
    $('#addCtx', el).onclick = () => openPicker(c, el, col);
    $('#convSel', el).onchange = (e) => { chats.cur = e.target.value; saveChats(); V.ai(el, col); };
    $('#modeBtn', el).onclick = () => { c.mode = c.mode === 'context' ? 'regular' : 'context'; saveChats(); V.ai(el, col); if (c.mode === 'context' && !c.ctx.length) openPicker(c, el, col); };
    $('#newConvM', el).onclick = () => { newChat(c.mode); V.ai(el, col); };
    $('#saveConv', el).onclick = () => {
      const body = c.msgs.map((m) => (m.role === 'user' ? '**Hỏi:** ' + m.content : m.content)).join('\n\n---\n\n');
      const it = Store.add({ title: 'Hội thoại AI: ' + (c.title || 'không tiêu đề'), body, type: 'doc', status: 'library', tags: ['ai', 'hoi-thoai'] });
      U.toast('Đã lưu cuộc trò chuyện vào Library'); App.openEditor(it.id);
    };
    render();
  };

  /* Chọn ngữ cảnh */
  function openPicker(c, el, col) {
    const box = $('#picker');
    const sel = new Set(c.ctx);
    const draw = () => {
      const q = $('#pkQ').value;
      const pool = Store.items;
      const list = q.trim() ? Store.search(q, pool).map((r) => r.item) : [...pool].sort((a, b) => b.updated - a.updated);
      $('#pkList').innerHTML = list.map((i) => `<label><input type="checkbox" value="${esc(i.id)}" ${sel.has(i.id) ? 'checked' : ''}>${dot(i.type)}<span style="flex:1">${esc(i.title)}</span><span class="small muted">${esc(i.collection || '')}</span></label>`).join('') || '<p class="muted small">Không có kết quả.</p>';
      $$('#pkList input').forEach((x) => x.onchange = () => { x.checked ? sel.add(x.value) : sel.delete(x.value); $('#pkCount').textContent = sel.size + ' mục đã chọn'; });
      $('#pkCount').textContent = sel.size + ' mục đã chọn';
    };
    $('#pkQ').value = '';
    $('#pkQ').oninput = U.debounce(draw, 120);
    $('#pkDone').onclick = () => { c.ctx = [...sel]; c.mode = 'context'; saveChats(); box.hidden = true; V.ai(el, col); };
    draw();
    box.hidden = false;
    $('#pkQ').focus();
  }

  window.Views = V;
})();
