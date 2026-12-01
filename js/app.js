/* Khởi động ứng dụng: điều hướng, trình soạn thảo, cài đặt */
(function () {
  const { $, $$, esc } = U;
  const ROUTES = ['home', 'inbox', 'library', 'graph', 'ai'];
  const viewEl = $('#view');
  const colEl = $('#col');
  let current = null;

  function route() {
    const r = ROUTES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
    if (current === 'graph' && r !== 'graph') Views.graphCleanup();
    current = r;
    $$('.nav a').forEach((a) => {
      const on = a.dataset.route === r;
      a.classList.toggle('on', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = { home: 'Home', inbox: 'Inbox', library: 'Library', graph: 'Graph', ai: 'AI Assistant' }[r] + ' – Second Me';
    render(false);
  }

  function render(keepScroll = true) {
    // Giữ vị trí cuộn & focus khi dữ liệu thay đổi trên cùng màn hình
    const y = keepScroll ? viewEl.scrollTop : 0;
    const active = document.activeElement;
    const activeId = active && active.id && (viewEl.contains(active) || colEl.contains(active)) ? active.id : null;
    const sel = activeId && 'selectionStart' in active ? [active.selectionStart, active.selectionEnd] : null;
    if (current === 'graph') Views.graphCleanup();
    viewEl.classList.remove('full');
    Views[current](viewEl, colEl);
    viewEl.scrollTop = y;
    $('#meStat').textContent = Store.items.length + ' mục tri thức';
    if (activeId) {
      const el = document.getElementById(activeId);
      if (el) { el.focus({ preventScroll: true }); if (sel) try { el.setSelectionRange(...sel); } catch { /* ignore */ } }
    }
    updateBadge();
    $('#collectionList').innerHTML = Store.collections().map((c) => `<option value="${esc(c)}">`).join('');
  }

  function updateBadge() {
    const n = Store.items.filter((i) => i.status === 'inbox').length;
    const b = $('#inboxBadge');
    b.hidden = !n; b.textContent = n;
  }

  /* ---------- Trình soạn thảo ---------- */
  const ed = { id: null, dirty: false, preview: false };
  const edEl = $('#editor');

  function openEditor(id, defaults = {}) {
    const it = id ? Store.get(id) : null;
    if (id && !it) return U.toast('Không tìm thấy mục này');
    ed.id = it ? it.id : null;
    ed.dirty = false;
    const d = it || Object.assign({ title: '', type: 'note', collection: '', status: 'inbox', tags: [], url: '', body: '' }, defaults);
    $('#edTitleLbl').textContent = it ? 'Chỉnh sửa' : 'Mục mới';
    $('#edTitle').value = d.title;
    $('#edType').value = d.type;
    $('#edCollection').value = d.collection || '';
    $('#edStatus').value = d.status;
    $('#edTags').value = (d.tags || []).join(', ');
    $('#edUrl').value = d.url || '';
    $('#edBody').value = d.body || '';
    $('#edDelete').hidden = !it;
    $('#edMeta').textContent = it ? `Tạo ${U.fmtDate(it.created)} · Sửa ${U.timeAgo(it.updated)}` : '';
    setPreview(!!it && (d.body || '').length > 0 && defaults.edit !== true);
    toggleUrl();
    renderLinks();
    edEl.hidden = false;
    setTimeout(() => (it ? $('#edBody') : $('#edTitle')).focus(), 30);
  }

  function setPreview(on) {
    ed.preview = on;
    $('#edBody').hidden = on;
    $('#edPreview').hidden = !on;
    $('#edPreviewToggle').textContent = on ? 'Sửa nội dung' : 'Xem trước';
    if (on) $('#edPreview').innerHTML = U.md($('#edBody').value, (t) => Store.byTitle(t)?.id) || '<p class="muted">Chưa có nội dung.</p>';
  }

  function toggleUrl() { $('#edUrlWrap').hidden = $('#edType').value !== 'link' && !$('#edUrl').value; }

  function renderLinks() {
    const box = $('#edLinks');
    const it = ed.id ? Store.get(ed.id) : null;
    const out = U.wikiLinks($('#edBody').value);
    const back = it ? Store.backLinks(it).map((id) => Store.get(id)) : [];
    const parts = [];
    if (out.length) parts.push(`<div><b class="small">Liên kết đi:</b> ${out.map((t) => `<button type="button" class="wl${Store.byTitle(t) ? '' : ' missing'}" data-wl="${esc(t)}">${esc(t)}</button>`).join(' · ')}</div>`);
    if (back.length) parts.push(`<div><b class="small">Được nhắc đến trong:</b> ${back.map((b) => `<button type="button" class="wl" data-open="${esc(b.id)}">${esc(b.title)}</button>`).join(' · ')}</div>`);
    if (it && AI.enabled && (it.body || '').length > 200) parts.push('<div><button type="button" class="btn subtle sm" id="edDistill">AI chưng cất ý chính</button></div>');
    box.innerHTML = parts.join('');
    const dist = $('#edDistill');
    if (dist) dist.onclick = async () => {
      dist.disabled = true; dist.textContent = 'Đang chưng cất…';
      try {
        const s = await AI.summarize({ title: $('#edTitle').value, body: $('#edBody').value });
        $('#edBody').value = '## Tóm tắt (AI)\n' + s + '\n\n---\n' + $('#edBody').value;
        ed.dirty = true; setPreview(true); U.toast('Đã thêm phần tóm tắt – nhớ bấm Lưu');
      } catch (e) { U.toast('AI lỗi: ' + e.message); }
      dist.disabled = false; dist.textContent = 'AI chưng cất ý chính';
    };
  }

  async function closeEditor() {
    if (ed.dirty && !(await U.confirm('Có thay đổi chưa lưu. Đóng mà không lưu?', 'Bỏ thay đổi'))) return;
    edEl.hidden = true; ed.dirty = false;
  }

  function saveEditor() {
    const title = $('#edTitle').value.trim();
    if (!title) { $('#edTitle').focus(); return U.toast('Cần có tiêu đề'); }
    const dup = Store.byTitle(title);
    if (dup && dup.id !== ed.id) U.toast('Lưu ý: đã có mục khác trùng tiêu đề này');
    const data = {
      title,
      type: $('#edType').value,
      collection: $('#edCollection').value.trim(),
      status: $('#edStatus').value,
      tags: Array.from(new Set($('#edTags').value.split(',').map((t) => U.fold(t.trim()).replace(/\s+/g, '-').replace(/^#/, '')).filter(Boolean))),
      url: $('#edUrl').value.trim(),
      body: $('#edBody').value,
    };
    if (ed.id) {
      const old = Store.get(ed.id);
      Store.renameLinks(old.title, title);
      Store.update(ed.id, data, old.status === 'inbox' && data.status === 'library' ? 'Đã lưu vào Library' : 'Đã cập nhật');
    } else {
      ed.id = Store.add(data).id;
    }
    ed.dirty = false;
    edEl.hidden = true;
    U.toast('Đã lưu');
  }

  $('#edForm').onsubmit = (e) => { e.preventDefault(); saveEditor(); };
  $('#edForm').oninput = (e) => { ed.dirty = true; if (e.target.id === 'edBody') renderLinksDeb(); if (e.target.id === 'edType' || e.target.id === 'edUrl') toggleUrl(); };
  $('#edType').onchange = toggleUrl;
  const renderLinksDeb = U.debounce(renderLinks, 300);
  $('#edPreviewToggle').onclick = () => { setPreview(!ed.preview); if (!ed.preview) $('#edBody').focus(); };
  $('#edDelete').onclick = async () => {
    if (!ed.id) return;
    if (await U.confirm('Xóa vĩnh viễn mục này? Không thể hoàn tác.', 'Xóa')) { Store.remove(ed.id); ed.dirty = false; edEl.hidden = true; U.toast('Đã xóa'); }
  };

  /* ---------- Cài đặt ---------- */
  const setEl = $('#settings');
  function openSettings() {
    $('#setKey').value = Store.settings.apiKey;
    $('#setModel').value = Store.settings.model;
    $('#setStatus').textContent = '';
    setEl.hidden = false;
    $('#setKey').focus();
  }
  $('#btnSettings').onclick = openSettings;
  $('#setSave').onclick = () => {
    Store.settings.apiKey = $('#setKey').value.trim();
    Store.settings.model = $('#setModel').value.trim() || 'claude-sonnet-5-5';
    Store.saveSettings();
    $('#setStatus').textContent = 'Đã lưu.';
    render();
  };
  $('#setTest').onclick = async () => {
    const prev = { ...Store.settings };
    Store.settings.apiKey = $('#setKey').value.trim();
    Store.settings.model = $('#setModel').value.trim() || 'claude-sonnet-5-5';
    $('#setStatus').textContent = 'Đang kiểm tra…';
    try { await AI.call([{ role: 'user', content: 'Trả lời đúng một từ: OK' }], { maxTokens: 10 }); $('#setStatus').textContent = '✓ Kết nối thành công'; }
    catch (e) { $('#setStatus').textContent = '✗ ' + e.message; }
    Object.assign(Store.settings, prev);
  };
  $('#setExport').onclick = () => {
    const blob = new Blob([Store.exportJSON()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `second-me-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $('#setImport').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    if (!(await U.confirm('Nhập file sẽ thay thế toàn bộ dữ liệu hiện tại. Tiếp tục?', 'Nhập'))) return;
    try { Store.importJSON(await f.text()); Graph.reset(); U.toast('Đã nhập dữ liệu'); }
    catch (err) { U.toast('Lỗi: ' + err.message); }
  };
  $('#setSeed').onclick = async () => { if (await U.confirm('Thay dữ liệu hiện tại bằng bộ dữ liệu mẫu?', 'Nạp mẫu')) { Store.resetSample(); Graph.reset(); U.toast('Đã nạp dữ liệu mẫu'); } };
  $('#setWipe').onclick = async () => { if (await U.confirm('Xóa sạch toàn bộ ghi chú? Hãy xuất JSON trước nếu cần sao lưu.', 'Xóa sạch')) { Store.wipe(); Graph.reset(); U.toast('Đã xóa sạch'); } };

  /* ---------- Sự kiện toàn cục ---------- */
  document.addEventListener('click', async (e) => {
    const o = e.target.closest('[data-open]');
    if (o) {
      e.preventDefault();
      if (!edEl.hidden && ed.dirty && o.dataset.open !== ed.id && !(await U.confirm('Có thay đổi chưa lưu. Chuyển sang ghi chú khác?', 'Chuyển'))) return;
      openEditor(o.dataset.open); return;
    }
    const w = e.target.closest('[data-wl]');
    if (w) {
      e.preventDefault();
      const t = w.dataset.wl;
      const it = Store.byTitle(t);
      if (it) { if (!edEl.hidden) { if (ed.dirty && !(await U.confirm('Có thay đổi chưa lưu. Chuyển sang ghi chú khác?', 'Chuyển'))) return; } openEditor(it.id); }
      else if (await U.confirm(`Chưa có ghi chú “${t}”. Tạo mới?`, 'Tạo')) { edEl.hidden = true; openEditor(null, { title: t, status: 'library' }); }
      return;
    }
    if (e.target.closest('[data-settings]')) { openSettings(); return; }
    if (e.target.closest('[data-close]')) {
      const ov = e.target.closest('.overlay');
      if (ov === edEl) closeEditor(); else ov.hidden = true;
      return;
    }
    if (e.target.classList.contains('overlay') && e.target.id !== 'confirm') {
      if (e.target === edEl) closeEditor(); else e.target.hidden = true;
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches && e.target.matches('[role=button][data-open]')) { e.preventDefault(); e.target.click(); return; }
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 's' && !edEl.hidden) { e.preventDefault(); saveEditor(); }
    else if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); const q = $$('.js-q').find((x) => x.offsetParent); if (q) { q.focus(); q.select(); } }
    else if (e.key === 'Escape') {
      if (!$('#confirm').hidden) $('#cfNo').click();
      else if (!edEl.hidden) closeEditor();
      else if (!setEl.hidden) setEl.hidden = true;
      else if (!$('#picker').hidden) $('#picker').hidden = true;
    }
  });

  $$('.js-search').forEach((f) => f.onsubmit = (e) => {
    e.preventDefault();
    const inp = f.querySelector('.js-q');
    const q = inp.value.trim();
    Object.assign(Views.libState, { group: '', type: '', q });
    $$('.js-q').forEach((x) => { x.value = q; });
    if (location.hash === '#library') render(); else location.hash = 'library';
    inp.blur();
  });
  $('#btnCapture').onclick = $('#btnCaptureM').onclick = () => openEditor(null, { status: 'inbox', edit: true });

  window.App = { openEditor, render };
  Store.onChange(() => render(true));
  window.addEventListener('hashchange', route);
  route();
})();
