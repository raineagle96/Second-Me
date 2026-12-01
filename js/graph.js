/* Bản đồ tri thức kiểu Obsidian: mô phỏng lực trên canvas, các nút tụ thành khối cầu.
   Bảng điều khiển: Bộ lọc · Nhóm màu · Hiển thị · Lực. */
(function () {
  const { esc } = U;
  const KEY = 'secondme.graph';
  const PALETTE = ['#4f46e5', '#22c55e', '#d946ef', '#f97316', '#ef4444', '#eab308', '#06b6d4', '#f472b6'];
  const C = { bg: '#1e1e1e', file: '#b3b3b3', tag: '#a3c46b', ghost: '#5c5c5c', edge: 'rgba(255,255,255,0.16)', hi: '#a78bfa', text: '#dcddde' };

  const DEF = () => ({
    q: '', tags: true, links: true, existing: false, orphans: true, inbox: false, demo: false,
    groups: null,
    arrows: false, textFade: 0, nodeSize: 1, linkWidth: 1,
    center: 0.5, repel: 10, linkForce: 1, linkDist: 50,
    open: { filters: true, groups: true, display: false, forces: false }, panel: true,
  });

  let gs;
  try { gs = Object.assign(DEF(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { gs = DEF(); }
  gs.open = Object.assign(DEF().open, gs.open || {});
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(gs)); } catch { /* ignore */ } };

  function defaultGroups() {
    return Store.collections().slice(0, PALETTE.length).map((c, i) => ({ q: 'collection:' + c, color: PALETTE[i] }));
  }

  /* ---------- Dữ liệu demo (không lưu) ---------- */
  function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
  function demoItems(n = 720) {
    const r = rng(42);
    const cols = Store.collections().length ? Store.collections() : ['Bộ nhớ', 'Bối cảnh', 'Nội dung', 'Bán hàng', 'Triển khai'];
    const types = ['note', 'note', 'note', 'doc', 'idea', 'link'];
    const out = [];
    const hubs = [];
    for (let i = 0; i < 34; i++) {
      const it = { id: 'demo-h' + i, title: `Chủ đề demo ${i + 1}`, type: 'doc', collection: cols[i % cols.length], tags: [], body: '', demo: true, links: [] };
      hubs.push(it); out.push(it);
    }
    for (let i = 0; i < n; i++) {
      // Cụm dày đặc (giống "memory") chiếm ~45%
      const dense = r() < 0.45;
      const col = dense ? cols[0] : cols[1 + Math.floor(r() * Math.max(1, cols.length - 1))] || cols[0];
      const it = { id: 'demo-' + i, title: `Ghi chú demo ${i + 1}`, type: types[Math.floor(r() * types.length)], collection: col, tags: [], body: '', demo: true, links: [] };
      const pool = dense ? hubs.slice(0, 8) : hubs;
      const k = dense ? 1 + Math.floor(r() * 3) : (r() < 0.75 ? 1 : 2);
      for (let j = 0; j < k; j++) it.links.push(pool[Math.floor(r() * pool.length)].id);
      if (r() < 0.25 && out.length > 40) it.links.push(out[34 + Math.floor(r() * (out.length - 34))].id);
      if (r() < 0.05) it.links = [];
      if (r() < 0.12) it.tags.push('demo-' + (1 + Math.floor(r() * 6)));
      out.push(it);
    }
    for (let i = 1; i < hubs.length; i++) if (r() < 0.6) hubs[i].links.push(hubs[Math.floor(r() * i)].id);
    return out;
  }

  /* ---------- Truy vấn nhóm ---------- */
  function matches(q, node) {
    q = (q || '').trim();
    if (!q) return false;
    const it = node.item;
    const m = q.match(/^(collection|path|tag|type):(.*)$/i);
    if (m) {
      const k = m[1].toLowerCase(), v = U.fold(m[2]).trim();
      if (!it) return k === 'tag' && node.kind === 'tag' && U.fold(node.label).replace(/^#/, '') === v.replace(/^#/, '');
      if (k === 'collection' || k === 'path') return U.fold(it.collection).includes(v);
      if (k === 'tag') return (it.tags || []).some((t) => U.fold(t) === v.replace(/^#/, ''));
      if (k === 'type') return it.type === v || U.fold(U.typeLabel(it.type)) === v;
    }
    if (q.startsWith('#')) return it ? (it.tags || []).some((t) => U.fold(t) === U.fold(q.slice(1))) : U.fold(node.label) === U.fold(q);
    return U.fold(node.label).includes(U.fold(q));
  }

  /* ---------- Dựng đồ thị ---------- */
  function build() {
    let items = gs.demo ? demoItems() : Store.items.filter((i) => gs.inbox || i.status === 'library');
    if (!gs.links) items = items.filter((i) => i.type !== 'link');
    const nodes = [], byId = new Map(), edges = [], seen = new Set();
    const add = (n) => { if (!byId.has(n.id)) { byId.set(n.id, n); nodes.push(n); } return byId.get(n.id); };
    items.forEach((it) => add({ id: it.id, kind: it.demo ? 'demo' : 'file', label: it.title, item: it }));
    const link = (a, b) => {
      if (a === b) return;
      const k = a < b ? a + '|' + b : b + '|' + a;
      if (seen.has(k)) return; seen.add(k); edges.push({ s: a, t: b });
    };
    items.forEach((it) => {
      if (it.demo) it.links.forEach((j) => byId.has(j) && link(it.id, j));
      else U.wikiLinks(it.body).forEach((t) => {
        const target = Store.byTitle(t);
        if (target && byId.has(target.id)) link(it.id, target.id);
        else if (!target && !gs.existing) { add({ id: 'ghost:' + U.fold(t), kind: 'ghost', label: t }); link(it.id, 'ghost:' + U.fold(t)); }
      });
      if (gs.tags) (it.tags || []).forEach((t) => { add({ id: 'tag:' + t, kind: 'tag', label: '#' + t }); link(it.id, 'tag:' + t); });
    });
    // Lọc theo ô tìm kiếm
    let keep = nodes;
    if (gs.q.trim()) {
      const ok = new Set(nodes.filter((n) => n.kind !== 'tag' && n.kind !== 'ghost' && (matches(gs.q, n) || U.fold(n.label).includes(U.fold(gs.q)))).map((n) => n.id));
      edges.forEach((e) => { if (ok.has(e.s) && byId.get(e.t)?.kind === 'tag') ok.add(e.t); });
      keep = nodes.filter((n) => ok.has(n.id));
    }
    const keepSet = new Set(keep.map((n) => n.id));
    let E = edges.filter((e) => keepSet.has(e.s) && keepSet.has(e.t));
    const deg = new Map();
    E.forEach((e) => { deg.set(e.s, (deg.get(e.s) || 0) + 1); deg.set(e.t, (deg.get(e.t) || 0) + 1); });
    if (!gs.orphans) keep = keep.filter((n) => deg.get(n.id));
    keep.forEach((n) => { n.deg = deg.get(n.id) || 0; });
    const idx = new Map(keep.map((n, i) => [n.id, i]));
    E = E.filter((e) => idx.has(e.s) && idx.has(e.t)).map((e) => ({ a: idx.get(e.s), b: idx.get(e.t) }));
    return { nodes: keep, edges: E };
  }

  /* ---------- Bảng điều khiển ---------- */
  function sec(id, title, body, tools = '') {
    return `<div class="gsec ${gs.open[id] ? 'open' : ''}" data-sec="${id}">
      <div class="h"><button type="button" aria-expanded="${!!gs.open[id]}"><svg class="ic"><use href="#i-chev"/></svg>${title}</button>${tools ? `<div class="tools">${tools}</div>` : ''}</div>
      <div class="b">${body}</div></div>`;
  }
  const sw = (k, label) => `<label class="sw">${label}<input type="checkbox" data-k="${k}" ${gs[k] ? 'checked' : ''}></label>`;
  const rg = (k, label, min, max, step) => `<label class="range">${label}<input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${gs[k]}"></label>`;

  function panelHTML() {
    if (!gs.groups) gs.groups = defaultGroups();
    return sec('filters', 'Bộ lọc', `
        <input type="search" data-k="q" placeholder="Tìm ghi chú…" value="${esc(gs.q)}" aria-label="Lọc ghi chú trên bản đồ">
        ${sw('tags', 'Thẻ')}${sw('links', 'Liên kết web')}${sw('existing', 'Chỉ mục đã tồn tại')}${sw('orphans', 'Mồ côi')}${sw('inbox', 'Mục trong Inbox')}
        ${sw('demo', 'Xem thử 750 nút demo')}`,
        '<button type="button" data-act="reset" aria-label="Khôi phục mặc định" title="Khôi phục mặc định"><svg class="ic"><use href="#i-reset"/></svg></button><button type="button" data-act="close" aria-label="Thu gọn bảng" title="Thu gọn"><svg class="ic"><use href="#i-x"/></svg></button>')
      + sec('groups', 'Nhóm', `
        ${gs.groups.map((g, i) => `<div class="grp"><input type="text" data-g="${i}" value="${esc(g.q)}" aria-label="Truy vấn nhóm ${i + 1}"><input type="color" data-gc="${i}" value="${esc(g.color)}" aria-label="Màu nhóm ${i + 1}"><button type="button" class="x" data-gx="${i}" aria-label="Xóa nhóm"><svg class="ic"><use href="#i-x"/></svg></button></div>`).join('')}
        <p class="ghint">Cú pháp: collection:Tên · tag:the · type:note · hoặc chữ trong tiêu đề</p>
        <button type="button" class="gbtn" data-act="addgroup">Nhóm mới</button>`)
      + sec('display', 'Hiển thị', `${sw('arrows', 'Mũi tên')}${rg('textFade', 'Ngưỡng hiện chữ', -2, 2, 0.1)}${rg('nodeSize', 'Kích thước nút', 0.3, 3, 0.1)}${rg('linkWidth', 'Độ dày liên kết', 0.2, 4, 0.1)}`)
      + sec('forces', 'Lực', `${rg('center', 'Lực hút tâm', 0, 1, 0.02)}${rg('repel', 'Lực đẩy', 0, 20, 0.5)}${rg('linkForce', 'Lực liên kết', 0, 2, 0.05)}${rg('linkDist', 'Khoảng cách liên kết', 10, 200, 2)}`);
  }

  /* ---------- Gắn vào view ---------- */
  function mount(host, opts = {}) {
    const showPanel = gs.panel && host.clientWidth >= 640;
    host.innerHTML = `<div class="gview">
      <canvas aria-label="Bản đồ tri thức dạng mạng lưới hình cầu"></canvas>
      <div class="gtitle">Graph view</div><div class="gstat" id="gStat"></div>
      <aside class="gpanel" id="gPanel" ${showPanel ? '' : 'hidden'}></aside>
      <button class="gopen" type="button" id="gOpen" ${showPanel ? 'hidden' : ''}>Bộ lọc</button>
      <div class="gcard" id="gCard" hidden></div></div>`;
    const wrap = host.querySelector('.gview');
    const cv = wrap.querySelector('canvas');
    const ctx = cv.getContext('2d');
    const panel = wrap.querySelector('#gPanel');
    const card = wrap.querySelector('#gCard');
    let W = 0, H = 0, dpr = 1;
    let data = { nodes: [], edges: [] }, nb = [];
    let view = { x: 0, y: 0, k: 1 };
    let alpha = 1, raf = 0, fitted = false, hover = -1, sel = -1, needDraw = true;
    const prevPos = mount.prevPos || new Map();

    function resize() {
      dpr = window.devicePixelRatio || 1;
      W = wrap.clientWidth; H = wrap.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      if (!fitted) { view.x = W / 2; view.y = H / 2; }
      needDraw = true; kick();
    }
    const ro = new ResizeObserver(resize);

    function rebuild(keepView) {
      data = build();
      const n = data.nodes.length;
      const r0 = Math.sqrt(n) * 9 + 20;
      const rand = rng(7);
      data.nodes.forEach((p) => {
        const old = prevPos.get(p.id);
        if (old) { p.x = old.x; p.y = old.y; }
        else { const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * r0; p.x = Math.cos(a) * d; p.y = Math.sin(a) * d; }
        p.vx = 0; p.vy = 0; p.fx = null;
      });
      nb = data.nodes.map(() => []);
      data.edges.forEach((e) => { nb[e.a].push(e.b); nb[e.b].push(e.a); });
      hover = -1; sel = -1; card.hidden = true;
      colorize();
      alpha = 1; if (!keepView) fitted = false;
      wrap.querySelector('#gStat').textContent = `${n} nút · ${data.edges.length} liên kết${gs.demo ? ' · dữ liệu demo' : ''}`;
      kick();
    }

    function colorize() {
      data.nodes.forEach((p) => {
        let c = p.kind === 'tag' ? C.tag : p.kind === 'ghost' ? C.ghost : C.file;
        for (const g of gs.groups || []) if (matches(g.q, p)) { c = g.color; break; }
        p.color = c;
      });
      needDraw = true;
    }

    /* Mô phỏng lực */
    function step() {
      const N = data.nodes, n = N.length;
      const rep = gs.repel * 9 * alpha, cutoff = 300 * 300;
      for (let i = 0; i < n; i++) {
        const a = N[i];
        for (let j = i + 1; j < n; j++) {
          const b = N[j];
          let dx = b.x - a.x, dy = b.y - a.y;
          let d2 = dx * dx + dy * dy;
          if (d2 > cutoff) continue;
          if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 1; }
          const f = rep / d2;
          a.vx -= dx * f; a.vy -= dy * f; b.vx += dx * f; b.vy += dy * f;
        }
      }
      const ls = gs.linkForce * 0.06 * alpha, L = gs.linkDist;
      for (const e of data.edges) {
        const a = N[e.a], b = N[e.b];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        const w = 1 / Math.min(nb[e.a].length, nb[e.b].length);
        const f = (d - L) / d * ls * w;
        a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f;
      }
      const cs = gs.center * 0.02 * alpha;
      // Giữ khối cầu: lực hút tâm + biên mềm hình tròn
      const R = Math.sqrt(n) * 16 + 60 + 140 * Math.max(0, 1 - n / 200);
      for (const p of N) {
        p.vx -= p.x * cs; p.vy -= p.y * cs;
        const d = Math.hypot(p.x, p.y);
        if (d > R) { const k = (d - R) / d * 0.08; p.vx -= p.x * k; p.vy -= p.y * k; }
        if (p.fx != null) { p.x = p.fx; p.y = p.fy; p.vx = p.vy = 0; continue; }
        p.vx *= 0.58; p.vy *= 0.58;
        p.x += p.vx; p.y += p.vy;
      }
      alpha = Math.max(0, alpha * 0.988);
    }

    /* Tự canh khung cho vừa khối cầu (cho tới khi người dùng tự kéo / phóng to) */
    function fit(smooth) {
      const N = data.nodes;
      if (!N.length || !W) return;
      const ds = N.map((p) => Math.hypot(p.x, p.y)).sort((a, b) => a - b);
      const m = ds[Math.floor(ds.length * 0.97)] || 1;
      const side = !panel.hidden && W > 760 ? 306 : 0;
      const k = Math.min(2.2, Math.max(0.12, (Math.min(W - side, H) * 0.42) / (m + 24)));
      const f = smooth ? 0.2 : 1;
      const cx = (W - side) / 2;
      view.k += (k - view.k) * f; view.x += (cx - view.x) * f; view.y += (H / 2 - view.y) * f;
    }

    function radius(p) { return (2.4 + Math.sqrt(p.deg || 0) * 1.55) * gs.nodeSize; }

    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
      const N = data.nodes, k = view.k;
      const focus = hover >= 0 ? hover : sel;
      const near = focus >= 0 ? new Set([focus, ...nb[focus]]) : null;
      const sx = (p) => p.x * k + view.x, sy = (p) => p.y * k + view.y;
      // cạnh
      ctx.lineWidth = Math.max(0.35, gs.linkWidth * Math.min(1.4, Math.max(0.45, k)));
      ctx.strokeStyle = near ? 'rgba(255,255,255,0.05)' : C.edge;
      ctx.beginPath();
      for (const e of data.edges) {
        if (near && (e.a === focus || e.b === focus)) continue;
        const a = N[e.a], b = N[e.b];
        ctx.moveTo(sx(a), sy(a)); ctx.lineTo(sx(b), sy(b));
      }
      ctx.stroke();
      if (near) {
        ctx.strokeStyle = C.hi; ctx.lineWidth *= 1.6; ctx.beginPath();
        for (const e of data.edges) if (e.a === focus || e.b === focus) { const a = N[e.a], b = N[e.b]; ctx.moveTo(sx(a), sy(a)); ctx.lineTo(sx(b), sy(b)); }
        ctx.stroke();
      }
      if (gs.arrows && k > 0.5) {
        ctx.fillStyle = near ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.35)';
        for (const e of data.edges) {
          const a = N[e.a], b = N[e.b];
          const ang = Math.atan2(b.y - a.y, b.x - a.x), rr = radius(b) * k + 2;
          const tx = sx(b) - Math.cos(ang) * rr, ty = sy(b) - Math.sin(ang) * rr, s = 4.5;
          ctx.beginPath(); ctx.moveTo(tx, ty);
          ctx.lineTo(tx - Math.cos(ang - 0.45) * s, ty - Math.sin(ang - 0.45) * s);
          ctx.lineTo(tx - Math.cos(ang + 0.45) * s, ty - Math.sin(ang + 0.45) * s); ctx.fill();
        }
      }
      // nút
      for (let i = 0; i < N.length; i++) {
        const p = N[i], x = sx(p), y = sy(p);
        if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
        const r = Math.max(1.4, radius(p) * k);
        ctx.globalAlpha = near && !near.has(i) ? 0.18 : 1;
        ctx.fillStyle = i === focus ? '#fff' : p.color;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        if (i === sel) { ctx.strokeStyle = C.hi; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + 3, 0, Math.PI * 2); ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
      // chữ
      const t = 1.1 + gs.textFade * 0.5;
      const base = Math.min(1, Math.max(0, (k - t) / 0.45));
      ctx.font = '400 12px Lexend, system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      for (let i = 0; i < N.length; i++) {
        const p = N[i];
        let a = base;
        if (near) a = near.has(i) ? 1 : base * 0.15;
        if (a <= 0.02) continue;
        const x = sx(p), y = sy(p);
        if (x < -80 || y < -20 || x > W + 80 || y > H + 20) continue;
        ctx.globalAlpha = a;
        ctx.fillStyle = C.text;
        const lab = p.label.length > 40 ? p.label.slice(0, 38) + '…' : p.label;
        ctx.fillText(lab, x, y + Math.max(1.4, radius(p) * k) + 4);
      }
      ctx.globalAlpha = 1;
    }

    function loop() {
      raf = 0;
      if (alpha > 0.004) {
        const iters = data.nodes.length > 400 ? 1 : 2;
        for (let i = 0; i < iters; i++) step();
        if (!fitted) fit(true);
        needDraw = true;
      }
      if (needDraw) { draw(); needDraw = false; }
      if (alpha > 0.004) raf = requestAnimationFrame(loop);
      else remember();
    }
    function kick(a) { if (a) alpha = Math.max(alpha, a); if (!raf) raf = requestAnimationFrame(loop); }
    function remember() { data.nodes.forEach((p) => prevPos.set(p.id, { x: p.x, y: p.y })); mount.prevPos = prevPos; }

    /* Tương tác */
    const toWorld = (cx, cy) => { const r = cv.getBoundingClientRect(); return { x: (cx - r.left - view.x) / view.k, y: (cy - r.top - view.y) / view.k }; };
    function hit(cx, cy) {
      const w = toWorld(cx, cy);
      let best = -1, bd = Infinity;
      data.nodes.forEach((p, i) => {
        const d = Math.hypot(p.x - w.x, p.y - w.y);
        const r = radius(p) + 4 / view.k;
        if (d < r && d < bd) { bd = d; best = i; }
      });
      return best;
    }
    const pointers = new Map();
    let drag = null, pinch = null, lastTap = { i: -1, t: 0 };
    cv.addEventListener('pointerdown', (e) => {
      cv.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: view.k }; drag = null; return;
      }
      const i = hit(e.clientX, e.clientY);
      const w = toWorld(e.clientX, e.clientY);
      cv.classList.add('drag');
      drag = i >= 0 ? { i, ox: w.x - data.nodes[i].x, oy: w.y - data.nodes[i].y, sx: e.clientX, sy: e.clientY, moved: false }
        : { pan: true, vx: view.x, vy: view.y, sx: e.clientX, sy: e.clientY, moved: false };
    });
    cv.addEventListener('pointermove', (e) => {
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const r = cv.getBoundingClientRect();
        zoomAt(pinch.k * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d / view.k, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
        return;
      }
      if (!drag) {
        const i = hit(e.clientX, e.clientY);
        if (i !== hover) { hover = i; cv.classList.toggle('hover', i >= 0); needDraw = true; kick(); }
        return;
      }
      if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 4) drag.moved = true;
      if (drag.pan) { if (drag.moved) fitted = true; view.x = drag.vx + e.clientX - drag.sx; view.y = drag.vy + e.clientY - drag.sy; needDraw = true; kick(); }
      else if (drag.moved) {
        const w = toWorld(e.clientX, e.clientY), p = data.nodes[drag.i];
        p.fx = w.x - drag.ox; p.fy = w.y - drag.oy; p.x = p.fx; p.y = p.fy;
        hover = drag.i; kick(0.25);
      }
    });
    const up = (e) => {
      pointers.delete(e.pointerId);
      if (pinch) { if (pointers.size < 2) pinch = null; return; }
      cv.classList.remove('drag');
      if (!drag) return;
      if (drag.i != null && !drag.pan) {
        const p = data.nodes[drag.i]; p.fx = null;
        if (!drag.moved) {
          const now = Date.now();
          if (lastTap.i === drag.i && now - lastTap.t < 400) { lastTap = { i: -1, t: 0 }; openNode(p); }
          else { lastTap = { i: drag.i, t: now }; select(drag.i); }
        }
      } else if (!drag.moved) select(-1);
      drag = null; remember();
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => { if (!drag && hover >= 0) { hover = -1; needDraw = true; kick(); } });
    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      const r = cv.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    function zoomAt(f, px, py) {
      const k = Math.min(6, Math.max(0.08, view.k * f));
      view.x = px - (px - view.x) * (k / view.k);
      view.y = py - (py - view.y) * (k / view.k);
      view.k = k; fitted = true; needDraw = true; kick();
    }

    function openNode(p) {
      if (p.kind === 'file') opts.onOpen && opts.onOpen(p.id);
      else if (p.kind === 'tag') opts.onTag && opts.onTag(p.label.slice(1));
      else if (p.kind === 'ghost') opts.onCreate && opts.onCreate(p.label);
    }
    function select(i) {
      sel = i; needDraw = true; kick();
      if (i < 0) { card.hidden = true; return; }
      const p = data.nodes[i], it = p.item;
      const kind = { file: U.typeLabel(it?.type), demo: 'Dữ liệu demo', tag: 'Thẻ', ghost: 'Chưa có ghi chú' }[p.kind];
      card.innerHTML = `<div class="row between"><span class="type-lbl"><span class="dot" style="background:${esc(p.color)}"></span>${esc(kind)}</span><button class="icon-btn" type="button" data-cx aria-label="Đóng"><svg class="ic"><use href="#i-x"/></svg></button></div>
        <h3>${esc(p.label)}</h3>
        <p>${p.deg} liên kết${it && it.collection ? ' · ' + esc(it.collection) : ''}</p>
        ${it && it.body ? `<p>${esc(U.excerpt(it.body, 150))}</p>` : ''}
        ${p.kind === 'file' ? '<button class="btn primary sm" type="button" data-go>Mở ghi chú</button>' : p.kind === 'tag' ? '<button class="btn subtle sm" type="button" data-go>Xem trong Library</button>' : p.kind === 'ghost' ? '<button class="btn subtle sm" type="button" data-go>Tạo ghi chú này</button>' : ''}`;
      card.hidden = false;
      card.querySelector('[data-cx]').onclick = () => select(-1);
      const go = card.querySelector('[data-go]');
      if (go) go.onclick = () => openNode(p);
    }

    /* Bảng điều khiển */
    function renderPanel() {
      panel.innerHTML = panelHTML();
      panel.querySelectorAll('.gsec .h > button').forEach((b) => b.onclick = () => {
        const s = b.closest('.gsec'), id = s.dataset.sec;
        gs.open[id] = !gs.open[id]; s.classList.toggle('open', gs.open[id]); b.setAttribute('aria-expanded', gs.open[id]); persist();
      });
      panel.querySelectorAll('[data-k]').forEach((el) => {
        const k = el.dataset.k;
        const ev = el.type === 'checkbox' ? 'change' : 'input';
        el.addEventListener(ev, U.debounce(() => {
          gs[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
          persist();
          if (['q', 'tags', 'links', 'existing', 'orphans', 'inbox', 'demo'].includes(k)) rebuild(k === 'q');
          else if (['center', 'repel', 'linkForce', 'linkDist'].includes(k)) kick(0.6);
          else { needDraw = true; kick(); }
        }, el.type === 'search' ? 160 : 0));
      });
      panel.querySelectorAll('[data-g]').forEach((el) => el.addEventListener('input', U.debounce(() => { gs.groups[+el.dataset.g].q = el.value; persist(); colorize(); kick(); }, 200)));
      panel.querySelectorAll('[data-gc]').forEach((el) => el.addEventListener('input', () => { gs.groups[+el.dataset.gc].color = el.value; persist(); colorize(); kick(); }));
      panel.querySelectorAll('[data-gx]').forEach((el) => el.onclick = () => { gs.groups.splice(+el.dataset.gx, 1); persist(); renderPanel(); colorize(); kick(); });
      panel.querySelector('[data-act=addgroup]').onclick = () => {
        gs.groups.push({ q: '', color: PALETTE[gs.groups.length % PALETTE.length] }); persist(); renderPanel();
        const ins = panel.querySelectorAll('[data-g]'); ins[ins.length - 1].focus();
      };
      panel.querySelector('[data-act=reset]').onclick = () => {
        const keepOpen = gs.open; gs = DEF(); gs.open = keepOpen; gs.groups = defaultGroups(); persist(); renderPanel(); rebuild(false);
      };
      panel.querySelector('[data-act=close]').onclick = () => { gs.panel = false; persist(); panel.hidden = true; wrap.querySelector('#gOpen').hidden = false; };
    }
    wrap.querySelector('#gOpen').onclick = () => { gs.panel = true; persist(); panel.hidden = false; wrap.querySelector('#gOpen').hidden = true; };

    renderPanel();
    resize();
    ro.observe(wrap);
    rebuild(false);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { for (let i = 0; i < 300; i++) step(); alpha = 0; fit(false); needDraw = true; kick(); }

    return {
      destroy() { cancelAnimationFrame(raf); raf = 0; ro.disconnect(); remember(); },
      focus(id) { const i = data.nodes.findIndex((p) => p.id === id); if (i < 0) return false; const p = data.nodes[i]; view.k = Math.max(view.k, 1.4); view.x = W / 2 - p.x * view.k; view.y = H / 2 - p.y * view.k; fitted = true; select(i); return true; },
    };
  }

  window.Graph = { mount, reset() { mount.prevPos = null; } };
})();
