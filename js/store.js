/* Lưu trữ cục bộ (localStorage) + dữ liệu mẫu */
(function () {
  const KEY = 'secondme.v1';
  const SET_KEY = 'secondme.settings';
  const listeners = new Set();

  const day = 86400000;
  const now = Date.now();

  function sample() {
    const mk = (o, ageDays, extra = 0) => ({
      id: U.uid(), type: 'note', body: '', url: '', tags: [], collection: '', status: 'library', pinned: false,
      created: now - ageDays * day, updated: now - (ageDays * day) + extra, ...o,
    });
    const items = [
      mk({ title: 'Phương pháp PARA', type: 'note', pinned: true, collection: 'Năng suất cá nhân', tags: ['para', 'to-chuc', 'second-brain'],
        body: '# PARA\nChia mọi thông tin thành 4 nhóm theo mức độ hành động:\n- **Projects**: việc có mục tiêu và hạn chót\n- **Areas**: trách nhiệm duy trì lâu dài\n- **Resources**: chủ đề quan tâm, tài liệu tham khảo\n- **Archives**: những gì đã xong hoặc tạm dừng\n\nKết hợp với [[Quy trình CODE]] để biến ghi chú thành sản phẩm. Xem thêm [[Zettelkasten – ghi chú nguyên tử]].' }, 30, day * 20),
      mk({ title: 'Quy trình CODE', type: 'note', collection: 'Năng suất cá nhân', tags: ['second-brain', 'quy-trinh'],
        body: '**C**apture – **O**rganize – **D**istill – **E**xpress.\n\n1. Capture: chỉ giữ những gì gây cộng hưởng\n2. Organize: sắp theo [[Phương pháp PARA]]\n3. Distill: tóm tắt nhiều lớp, tô đậm ý chính\n4. Express: dùng ghi chú để tạo ra sản phẩm thật (tài liệu, bài viết, quyết định)' }, 28, day * 3),
      mk({ title: 'Zettelkasten – ghi chú nguyên tử', type: 'note', collection: 'Năng suất cá nhân', tags: ['zettelkasten', 'ghi-chu'],
        body: 'Mỗi ghi chú chỉ chứa **một ý**, viết bằng lời của mình, và luôn liên kết tới ít nhất một ghi chú khác.\n\nLiên kết quan trọng hơn thư mục: cấu trúc tự nảy sinh từ mạng lưới. Áp dụng cùng [[Phương pháp PARA]].' }, 25),
      mk({ title: 'Checklist review BRD', type: 'doc', pinned: true, collection: 'Phân tích nghiệp vụ', tags: ['ba', 'brd', 'checklist'],
        body: '## Trước khi gửi BRD\n- Mục tiêu nghiệp vụ đo được chưa?\n- Phạm vi in-scope / out-of-scope rõ ràng\n- Danh sách bên liên quan và người phê duyệt\n- Yêu cầu phi chức năng (hiệu năng, bảo mật, log)\n- Giả định & rủi ro\n- Truy vết sang [[Mẫu User Story chuẩn INVEST]]\n\nDùng thêm [[Kỹ thuật đặt câu hỏi 5W1H]] khi phỏng vấn nghiệp vụ.' }, 20, day * 12),
      mk({ title: 'Mẫu User Story chuẩn INVEST', type: 'doc', collection: 'Phân tích nghiệp vụ', tags: ['ba', 'user-story', 'agile'],
        body: '> Là **[vai trò]**, tôi muốn **[hành động]** để **[giá trị]**.\n\nTiêu chí INVEST: Independent, Negotiable, Valuable, Estimable, Small, Testable.\n\nAcceptance criteria viết theo Given / When / Then. Liên quan: [[Checklist review BRD]], [[Viết testcase từ acceptance criteria]].' }, 18),
      mk({ title: 'Viết testcase từ acceptance criteria', type: 'note', collection: 'Phân tích nghiệp vụ', tags: ['ba', 'testcase', 'qc'],
        body: 'Mỗi tiêu chí Given/When/Then tạo ít nhất 1 case dương và 1 case âm.\n- Phân vùng tương đương\n- Giá trị biên\n- Bảng quyết định cho nghiệp vụ nhiều điều kiện\n\nNguồn: [[Mẫu User Story chuẩn INVEST]].' }, 12, day * 2),
      mk({ title: 'Kỹ thuật đặt câu hỏi 5W1H', type: 'note', collection: 'Phân tích nghiệp vụ', tags: ['ba', 'phong-van', 'ky-nang'],
        body: 'What – Why – Who – When – Where – How. Hỏi **Why** ít nhất 3 lần để chạm tới nhu cầu gốc thay vì giải pháp người dùng tự đề xuất.' }, 15),
      mk({ title: 'Building a Second Brain – Forte Labs', type: 'link', url: 'https://fortelabs.com/', collection: 'Đọc & học', tags: ['second-brain', 'doc-sach'],
        body: 'Tổng quan phương pháp của Tiago Forte. Ý chính đã ghi lại ở [[Quy trình CODE]] và [[Phương pháp PARA]].' }, 26),
      mk({ title: 'Mermaid – vẽ sơ đồ bằng văn bản', type: 'link', url: 'https://mermaid.js.org/', collection: 'Đọc & học', tags: ['cong-cu', 'so-do', 'ba'],
        body: 'Dùng để vẽ sequence diagram, flowchart ngay trong tài liệu Markdown – tiện cho FSD. Xem [[Checklist review BRD]].' }, 9),
      mk({ title: 'Ý tưởng: thư viện mẫu FSD dùng lại', type: 'idea', collection: 'Dự án cá nhân', tags: ['y-tuong', 'ba', 'fsd'],
        body: 'Gom các khối hay dùng (luồng phê duyệt, phân quyền, import Excel, thông báo email) thành mẫu có sẵn, kèm testcase mẫu từ [[Viết testcase từ acceptance criteria]].' }, 6, day),
      mk({ title: 'Ý tưởng: bản đồ hóa kỹ năng BA', type: 'idea', collection: 'Dự án cá nhân', tags: ['y-tuong', 'ky-nang', 'ba'],
        body: 'Vẽ graph kỹ năng: phân tích, mô hình hóa, giao tiếp, kiểm thử. Mỗi kỹ năng gắn với ghi chú thực hành như [[Kỹ thuật đặt câu hỏi 5W1H]].' }, 4),
      mk({ title: 'Đọc lại: Deep Work – chương 2', type: 'note', status: 'inbox', tags: ['doc-sach'], body: 'Làm việc sâu cần khối thời gian dài không bị gián đoạn. Thử chặn lịch 2 tiếng mỗi sáng.' }, 1),
      mk({ title: 'https://www.nngroup.com/articles/', type: 'link', status: 'inbox', url: 'https://www.nngroup.com/articles/', body: 'Bài viết UX của Nielsen Norman Group – lọc vài bài về form design.' }, 0.4),
      mk({ title: 'Hỏi team dev về chuẩn đặt tên API', type: 'idea', status: 'inbox', tags: ['ba'], body: 'Thống nhất kebab-case hay camelCase cho endpoint trước khi viết FSD đợt tới.' }, 0.1),
    ];
    const activity = items
      .map((i) => ({ id: U.uid(), itemId: i.id, title: i.title, verb: i.updated > i.created + 1000 ? 'Đã cập nhật' : 'Đã tạo', at: i.updated }))
      .sort((a, b) => b.at - a.at);
    return { items, activity, collections: ['Phân tích nghiệp vụ', 'Năng suất cá nhân', 'Dự án cá nhân', 'Đọc & học'], sample: true };
  }

  function read(k, fallback) {
    try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
  }
  function write(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; }
  }

  let state = read(KEY, null);
  if (!state || !Array.isArray(state.items)) state = sample();
  state.collections = state.collections || [];
  state.activity = state.activity || [];

  const settings = Object.assign({ apiKey: '', model: 'claude-sonnet-5-5' }, read(SET_KEY, {}));

  const S = {
    get items() { return state.items; },
    get activity() { return state.activity; },
    get isSample() { return !!state.sample; },
    settings,

    collections() {
      const set = new Set(state.collections);
      state.items.forEach((i) => i.collection && set.add(i.collection));
      return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
    },
    get(id) { return state.items.find((i) => i.id === id); },
    byTitle(title) {
      const f = U.fold(title).trim();
      return state.items.find((i) => U.fold(i.title).trim() === f);
    },
    tags() {
      const m = new Map();
      state.items.forEach((i) => (i.tags || []).forEach((t) => m.set(t, (m.get(t) || 0) + 1)));
      return Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
    },

    save() {
      delete state.sample;
      if (!write(KEY, state)) U.toast('Không lưu được – bộ nhớ trình duyệt có thể đã đầy hoặc bị chặn.');
      listeners.forEach((fn) => fn());
    },
    saveSettings() { write(SET_KEY, settings); },
    onChange(fn) { listeners.add(fn); },

    log(item, verb) {
      state.activity.unshift({ id: U.uid(), itemId: item.id, title: item.title, verb, at: Date.now() });
      state.activity = state.activity.slice(0, 120);
    },

    add(data) {
      const item = Object.assign({
        id: U.uid(), type: 'note', title: 'Không tiêu đề', body: '', url: '', tags: [], collection: '',
        status: 'inbox', pinned: false, created: Date.now(), updated: Date.now(),
      }, data);
      state.items.unshift(item);
      if (item.collection && !state.collections.includes(item.collection)) state.collections.push(item.collection);
      S.log(item, item.status === 'inbox' ? 'Đã thu thập' : 'Đã tạo');
      S.save();
      return item;
    },
    update(id, patch, verb = 'Đã cập nhật') {
      const it = S.get(id);
      if (!it) return null;
      Object.assign(it, patch, { updated: Date.now() });
      if (it.collection && !state.collections.includes(it.collection)) state.collections.push(it.collection);
      S.log(it, verb);
      S.save();
      return it;
    },
    remove(id) {
      const it = S.get(id);
      if (!it) return;
      state.items = state.items.filter((i) => i.id !== id);
      S.log(it, 'Đã xóa');
      S.save();
    },
    addCollection(name) {
      name = name.trim();
      if (name && !state.collections.includes(name)) { state.collections.push(name); S.save(); }
    },
    removeCollection(name) {
      state.collections = state.collections.filter((c) => c !== name);
      state.items.forEach((i) => { if (i.collection === name) i.collection = ''; });
      S.save();
    },

    /* Liên kết: [[wiki]] trong nội dung */
    outLinks(item) {
      const ids = [];
      U.wikiLinks(item.body).forEach((t) => { const x = S.byTitle(t); if (x && x.id !== item.id && !ids.includes(x.id)) ids.push(x.id); });
      return ids;
    },
    backLinks(item) {
      return state.items.filter((o) => o.id !== item.id && S.outLinks(o).includes(item.id)).map((o) => o.id);
    },
    /* Đổi tên tiêu đề → cập nhật các [[liên kết]] đang trỏ tới */
    renameLinks(oldTitle, newTitle) {
      if (!oldTitle || oldTitle === newTitle) return;
      const re = new RegExp('\\[\\[' + oldTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\]\\]', 'g');
      state.items.forEach((i) => { if (re.test(i.body)) i.body = i.body.replace(re, '[[' + newTitle + ']]'); });
    },

    /* Tìm kiếm có xếp hạng (không phân biệt dấu) */
    search(q, pool = state.items) {
      const terms = U.tokens(q);
      if (!terms.length) return [];
      return pool.map((i) => {
        const t = U.fold(i.title), b = U.fold(i.body), g = U.fold((i.tags || []).join(' ') + ' ' + i.collection);
        let s = 0;
        terms.forEach((w) => {
          if (t.includes(w)) s += 5;
          if (g.includes(w)) s += 3;
          const n = b.split(w).length - 1;
          s += Math.min(n, 5);
        });
        return { item: i, score: s };
      }).filter((r) => r.score > 0).sort((a, b) => b.score - a.score);
    },

    exportJSON() { return JSON.stringify({ app: 'second-me', version: 1, exported: new Date().toISOString(), items: state.items, collections: state.collections, activity: state.activity }, null, 2); },
    importJSON(text) {
      const d = JSON.parse(text);
      if (!d || !Array.isArray(d.items)) throw new Error('File không đúng định dạng Second Me');
      state = { items: d.items, collections: d.collections || [], activity: d.activity || [] };
      S.save();
    },
    resetSample() { state = sample(); delete state.sample; S.save(); },
    wipe() { state = { items: [], collections: [], activity: [] }; S.save(); },
  };

  window.Store = S;
})();
