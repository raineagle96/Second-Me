/* Bản đồ tri thức: mô phỏng lực đơn giản trên SVG, hỗ trợ kéo, phóng to, chọn nút */
(function () {
  const NS = 'http://www.w3.org/2000/svg';

  function build(opts) {
    let items = Store.items.filter((i) => opts.includeInbox || i.status === 'library');
    if (opts.collection) items = items.filter((i) => i.collection === opts.collection);
    if (opts.types && opts.types.size) items = items.filter((i) => opts.types.has(i.type));
    const ids = new Set(items.map((i) => i.id));
    const edges = [];
    const key = new Set();
    items.forEach((i) => Store.outLinks(i).forEach((j) => {
      if (!ids.has(j)) return;
      const k = [i.id, j].sort().join('|');
      if (!key.has(k)) { key.add(k); edges.push({ s: i.id, t: j, kind: 'link' }); }
    }));
    if (opts.tagEdges) {
      for (let a = 0; a < items.length; a++) for (let b = a + 1; b < items.length; b++) {
        const A = items[a], B = items[b];
        const k = [A.id, B.id].sort().join('|');
        if (key.has(k)) continue;
        if ((A.tags || []).some((t) => (B.tags || []).includes(t))) { key.add(k); edges.push({ s: A.id, t: B.id, kind: 'tag' }); }
      }
    }
    const deg = {};
    edges.forEach((e) => { deg[e.s] = (deg[e.s] || 0) + 1; deg[e.t] = (deg[e.t] || 0) + 1; });
    return { items, edges, deg };
  }

  function mount(box, opts, onSelect) {
    box.querySelectorAll('svg').forEach((s) => s.remove());
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Bản đồ tri thức: các ghi chú và liên kết giữa chúng');
    const root = document.createElementNS(NS, 'g');
    const gE = document.createElementNS(NS, 'g');
    const gN = document.createElementNS(NS, 'g');
    root.append(gE, gN);
    svg.append(root);
    box.prepend(svg);

    const { items, edges, deg } = build(opts);
    const W = () => box.clientWidth, H = () => box.clientHeight;
    const prev = mount.pos || {};
    const cols = Store.collections();
    const nodes = items.map((it, k) => {
      const p = prev[it.id];
      const ci = Math.max(0, cols.indexOf(it.collection));
      const ang = (ci / Math.max(1, cols.length)) * Math.PI * 2 + k * 0.4;
      const r = 120 + (k % 5) * 30;
      return {
        id: it.id, item: it, r: 7 + Math.min(14, (deg[it.id] || 0) * 2.4) + (it.pinned ? 3 : 0),
        x: p ? p.x : W() / 2 + Math.cos(ang) * r, y: p ? p.y : H() / 2 + Math.sin(ang) * r, vx: 0, vy: 0, fixed: false,
      };
    });
    const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
    const links = edges.map((e) => ({ ...e, a: byId[e.s], b: byId[e.t] }));
    const nb = {};
    links.forEach((l) => { (nb[l.s] = nb[l.s] || new Set()).add(l.t); (nb[l.t] = nb[l.t] || new Set()).add(l.s); });

    // Vẽ
    const lineEls = links.map((l) => {
      const ln = document.createElementNS(NS, 'line');
      ln.setAttribute('class', 'edge' + (l.kind === 'tag' ? ' tag' : ''));
      gE.append(ln); return ln;
    });
    const nodeEls = nodes.map((n) => {
      const g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'node');
      g.setAttribute('tabindex', '0');
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', n.item.title);
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('r', n.r);
      c.setAttribute('fill', (U.TYPES[n.item.type] || U.TYPES.note).color);
      const t = document.createElementNS(NS, 'text');
      t.textContent = n.item.title.length > 34 ? n.item.title.slice(0, 32) + '…' : n.item.title;
      t.setAttribute('x', n.r + 5); t.setAttribute('y', 4);
      g.append(c, t);
      g.dataset.id = n.id;
      gN.append(g);
      return g;
    });

    // Biến đổi khung nhìn
    let view = mount.view || { x: 0, y: 0, k: 1 };
    const applyView = () => root.setAttribute('transform', `translate(${view.x},${view.y}) scale(${view.k})`);
    applyView();

    // Mô phỏng
    let alpha = mount.pos ? 0.3 : 1, raf = 0, autoFit = !mount.view, api = null;
    function tick() {
      const cx = W() / 2, cy = H() / 2;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          let dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy || 0.01;
          if (d2 > 250000) continue;
          const f = (6500 / d2) * alpha;
          const d = Math.sqrt(d2);
          dx /= d; dy /= d;
          a.vx -= dx * f; a.vy -= dy * f; b.vx += dx * f; b.vy += dy * f;
        }
      }
      links.forEach((l) => {
        const dx = l.b.x - l.a.x, dy = l.b.y - l.a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        const target = l.kind === 'tag' ? 190 : 130;
        const k = (l.kind === 'tag' ? 0.012 : 0.04) * alpha;
        const f = (d - target) * k;
        const fx = (dx / d) * f, fy = (dy / d) * f;
        l.a.vx += fx; l.a.vy += fy; l.b.vx -= fx; l.b.vy -= fy;
      });
      nodes.forEach((n) => {
        n.vx += (cx - n.x) * 0.004 * alpha;
        n.vy += (cy - n.y) * 0.004 * alpha;
        if (!n.fixed) { n.x += n.vx; n.y += n.vy; }
        n.vx *= 0.6; n.vy *= 0.6;
      });
      draw();
      alpha *= 0.985;
      if (alpha > 0.02) raf = requestAnimationFrame(tick); else { raf = 0; if (autoFit && api) { autoFit = false; api.fit(); } remember(); }
    }
    function draw() {
      links.forEach((l, i) => {
        const el = lineEls[i];
        el.setAttribute('x1', l.a.x); el.setAttribute('y1', l.a.y); el.setAttribute('x2', l.b.x); el.setAttribute('y2', l.b.y);
      });
      nodes.forEach((n, i) => nodeEls[i].setAttribute('transform', `translate(${n.x},${n.y})`));
    }
    function remember() {
      mount.pos = mount.pos || {};
      nodes.forEach((n) => { mount.pos[n.id] = { x: n.x, y: n.y }; });
      mount.view = view;
    }
    const reheat = (a = 0.5) => { alpha = Math.max(alpha, a); if (!raf) raf = requestAnimationFrame(tick); };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { for (let i = 0; i < 260; i++) { tick(); cancelAnimationFrame(raf); } raf = 0; draw(); }
    else raf = requestAnimationFrame(tick);

    // Chọn nút
    let selected = null;
    function select(id) {
      selected = id;
      const near = id ? nb[id] || new Set() : null;
      nodeEls.forEach((el) => {
        const nid = el.dataset.id;
        el.classList.toggle('sel', nid === id);
        el.classList.toggle('dim', !!id && nid !== id && !near.has(nid));
      });
      lineEls.forEach((el, i) => el.classList.toggle('dim', !!id && links[i].s !== id && links[i].t !== id));
      onSelect && onSelect(id ? byId[id].item : null, id ? Array.from(near) : []);
    }

    // Tương tác chuột / cảm ứng
    const pt = (e) => { const r = svg.getBoundingClientRect(); return { x: (e.clientX - r.left - view.x) / view.k, y: (e.clientY - r.top - view.y) / view.k, sx: e.clientX, sy: e.clientY }; };
    let drag = null, lastTap = {};
    svg.addEventListener('pointerdown', (e) => {
      const g = e.target.closest('.node');
      const p = pt(e);
      svg.setPointerCapture(e.pointerId);
      svg.classList.add('drag');
      if (g) { const n = byId[g.dataset.id]; n.fixed = true; drag = { node: n, ox: p.x - n.x, oy: p.y - n.y, moved: false, sx: p.sx, sy: p.sy }; }
      else drag = { pan: true, vx: view.x, vy: view.y, sx: p.sx, sy: p.sy, moved: false };
    });
    svg.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const p = pt(e);
      if (Math.abs(p.sx - drag.sx) + Math.abs(p.sy - drag.sy) > 4) drag.moved = true;
      if (drag.node) { drag.node.x = p.x - drag.ox; drag.node.y = p.y - drag.oy; draw(); if (drag.moved) reheat(0.12); }
      else { view.x = drag.vx + (p.sx - drag.sx); view.y = drag.vy + (p.sy - drag.sy); applyView(); }
    });
    const end = () => {
      if (!drag) return;
      svg.classList.remove('drag');
      if (drag.node) {
        drag.node.fixed = false;
        if (!drag.moved) {
          const id = drag.node.id, t = Date.now();
          if (lastTap.id === id && t - lastTap.t < 400) { lastTap = {}; opts.onOpen && opts.onOpen(id); }
          else { lastTap = { id, t }; select(id); }
        }
      }
      else if (!drag.moved) select(null);
      drag = null; remember();
    };
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', end);
    svg.addEventListener('keydown', (e) => {
      const g = e.target.closest('.node');
      if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); select(g.dataset.id); }
    });
    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY);
    }, { passive: false });
    function zoomAt(f, cx, cy) {
      const r = svg.getBoundingClientRect();
      const px = (cx ?? r.left + r.width / 2) - r.left, py = (cy ?? r.top + r.height / 2) - r.top;
      const k = Math.min(3, Math.max(0.3, view.k * f));
      view.x = px - (px - view.x) * (k / view.k);
      view.y = py - (py - view.y) * (k / view.k);
      view.k = k; applyView(); remember();
    }

    api = {
      count: { nodes: nodes.length, edges: links.length },
      select,
      zoom: (f) => zoomAt(f),
      fit() {
        if (!nodes.length) return;
        const xs = nodes.map((n) => n.x), ys = nodes.map((n) => n.y);
        const minX = Math.min(...xs) - 40, maxX = Math.max(...xs) + 160, minY = Math.min(...ys) - 40, maxY = Math.max(...ys) + 40;
        const k = Math.min(2, Math.max(0.3, Math.min(W() / (maxX - minX), H() / (maxY - minY))));
        view = { k, x: (W() - (maxX - minX) * k) / 2 - minX * k, y: (H() - (maxY - minY) * k) / 2 - minY * k };
        applyView(); remember();
      },
      focus(id) {
        const n = byId[id]; if (!n) return false;
        view.x = W() / 2 - n.x * view.k; view.y = H() / 2 - n.y * view.k; applyView(); select(id); return true;
      },
      destroy() { cancelAnimationFrame(raf); remember(); },
    };
    return api;
  }

  window.Graph = { mount, reset() { mount.pos = null; mount.view = null; } };
})();
