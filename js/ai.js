/* AI: gọi Claude API trực tiếp từ trình duyệt (khóa do người dùng nhập), có chế độ cục bộ khi không có khóa */
(function () {
  const API = 'https://api.anthropic.com/v1/messages';

  const AI = {
    get enabled() { return !!Store.settings.apiKey; },

    async call(messages, { system, maxTokens = 1500 } = {}) {
      const { apiKey, model } = Store.settings;
      if (!apiKey) throw new Error('Chưa có API key');
      const res = await fetch(API, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({ model: model || 'claude-sonnet-5-5', max_tokens: maxTokens, system, messages }),
      });
      let data = null;
      try { data = await res.json(); } catch { /* ignore */ }
      if (!res.ok) {
        const msg = data?.error?.message || ('HTTP ' + res.status);
        throw new Error(msg);
      }
      return (data.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim();
    },

    /* Chọn ngữ cảnh liên quan nhất để gửi kèm câu hỏi */
    context(question, limit = 14) {
      let ranked = Store.search(question).map((r) => r.item);
      if (ranked.length < 6) {
        const extra = [...Store.items].sort((a, b) => (b.pinned - a.pinned) || (b.updated - a.updated));
        extra.forEach((i) => { if (!ranked.includes(i)) ranked.push(i); });
      }
      return ranked.slice(0, limit);
    },

    serialize(items, bodyLen = 1400) {
      return items.map((i) => [
        `### ${i.title}`,
        `Loại: ${U.typeLabel(i.type)} | Collection: ${i.collection || '—'} | Thẻ: ${(i.tags || []).join(', ') || '—'} | Trạng thái: ${i.status} | Cập nhật: ${new Date(i.updated).toISOString().slice(0, 10)}`,
        i.url ? `URL: ${i.url}` : '',
        String(i.body || '').slice(0, bodyLen),
      ].filter(Boolean).join('\n')).join('\n\n');
    },

    overview() {
      const items = Store.items;
      const by = {};
      items.forEach((i) => { by[i.type] = (by[i.type] || 0) + 1; });
      return `Tổng ${items.length} mục (${Object.entries(by).map(([k, v]) => U.typeLabel(k) + ': ' + v).join(', ')}). Collections: ${Store.collections().join(', ') || 'chưa có'}. Thẻ phổ biến: ${Store.tags().slice(0, 15).map((t) => t[0]).join(', ')}. Inbox chưa xử lý: ${items.filter((i) => i.status === 'inbox').length}.`;
    },

    async ask(history, ctxIds) {
      const q = history[history.length - 1].content;
      const pinned = (ctxIds || []).map((id) => Store.get(id)).filter(Boolean);
      const ctx = pinned.length ? pinned : AI.context(q);
      const system = [
        'Bạn là trợ lý "Second Me" – bộ não thứ hai của người dùng. Trả lời bằng tiếng Việt, ngắn gọn, có cấu trúc (Markdown cơ bản: tiêu đề ##, gạch đầu dòng, **đậm**).',
        'Chỉ dựa vào kho tri thức bên dưới khi nói về dữ liệu của người dùng; khi bổ sung kiến thức chung thì nói rõ đó là kiến thức chung.',
        'Mỗi khi dùng một ghi chú, trích dẫn đúng tiêu đề của nó dưới dạng [[Tiêu đề]]. Không bịa ra ghi chú không có.',
        'Nếu kho không có thông tin, nói thẳng và gợi ý nên ghi chú gì thêm.',
        '',
        'TỔNG QUAN KHO: ' + AI.overview(),
        '',
        pinned.length ? 'NGỮ CẢNH NGƯỜI DÙNG ĐÃ CHỌN (ưu tiên trả lời dựa trên các mục này):' : 'CÁC MỤC LIÊN QUAN:',
        AI.serialize(ctx, pinned.length ? 6000 : 1400),
      ].join('\n');
      const msgs = history.slice(-10).map((m) => ({ role: m.role, content: m.content }));
      const text = await AI.call(msgs, { system });
      return { text, sources: ctx.filter((i) => text.includes('[[' + i.title + ']]')).map((i) => i.id) };
    },

    /* Trả lời cục bộ khi không có API key: tìm kiếm + tóm lược */
    localAnswer(q, ctxIds) {
      const f = U.fold(q);
      const pinned = (ctxIds || []).map((id) => Store.get(id)).filter(Boolean);
      if (pinned.length) {
        const hits = Store.search(q, pinned);
        const list = (hits.length ? hits.map((h) => h.item) : pinned).slice(0, 5);
        return { text: `Trong **${pinned.length}** mục ngữ cảnh đã chọn, phần liên quan nhất:\n` + list.map((i) => `- [[${i.title}]]: ${U.excerpt(i.body, 220)}`).join('\n') + '\n\n_Chế độ cục bộ: thêm API key trong Cài đặt để AI tổng hợp câu trả lời._', sources: list.map((i) => i.id) };
      }
      const items = Store.items;
      if (/inbox|chua xu ly/.test(f)) {
        const ib = items.filter((i) => i.status === 'inbox');
        return { text: ib.length ? `Inbox đang có **${ib.length}** mục chưa xử lý:\n` + ib.map((i) => `- [[${i.title}]]`).join('\n') : 'Inbox đang trống – mọi thứ đã được xử lý.', sources: ib.map((i) => i.id) };
      }
      if (/(tong quan|thong ke|co bao nhieu|bao nhieu)/.test(f)) {
        return { text: '## Tổng quan\n' + AI.overview(), sources: [] };
      }
      if (/(gan day|moi nhat|vua roi)/.test(f)) {
        const r = [...items].sort((a, b) => b.updated - a.updated).slice(0, 6);
        return { text: 'Những mục cập nhật gần đây:\n' + r.map((i) => `- [[${i.title}]] – ${U.timeAgo(i.updated)}`).join('\n'), sources: r.map((i) => i.id) };
      }
      const hits = Store.search(q).slice(0, 5);
      if (!hits.length) return { text: 'Tui chưa tìm thấy ghi chú nào khớp với câu hỏi này. Thử từ khóa khác, hoặc thêm khóa API trong **Cài đặt** để AI trả lời sâu hơn.', sources: [] };
      const lines = hits.map((h) => `- [[${h.item.title}]] (${U.typeLabel(h.item.type)}${h.item.collection ? ' · ' + h.item.collection : ''}): ${U.excerpt(h.item.body, 180)}`);
      return { text: `Tìm thấy **${hits.length}** mục liên quan nhất:\n` + lines.join('\n') + '\n\n_Chế độ cục bộ: kết quả dựa trên tìm kiếm từ khóa. Thêm API key trong Cài đặt để AI tổng hợp và suy luận._', sources: hits.map((h) => h.item.id) };
    },

    /* Gợi ý cục bộ cho trang Home */
    localSuggestions() {
      const items = Store.items;
      const out = [];
      const inbox = items.filter((i) => i.status === 'inbox');
      if (inbox.length) {
        const oldest = inbox.reduce((a, b) => (a.created < b.created ? a : b));
        out.push({ kind: 'inbox', title: `Xử lý ${inbox.length} mục trong Inbox`, text: `Mục lâu nhất đã nằm chờ ${U.timeAgo(oldest.created)}. Phân loại xong để tri thức không bị trôi.`, actions: [{ label: 'Mở Inbox', href: '#inbox' }] });
      }
      const lib = items.filter((i) => i.status === 'library');
      const orphans = lib.filter((i) => !Store.outLinks(i).length && !Store.backLinks(i).length);
      if (orphans.length) {
        const o = orphans[0];
        out.push({ kind: 'orphan', title: `“${o.title}” chưa nối với ghi chú nào`, text: `Có ${orphans.length} ghi chú đứng riêng lẻ. Thêm [[liên kết]] để chúng xuất hiện trên bản đồ tri thức.`, actions: [{ label: 'Mở ghi chú', open: o.id }] });
      }
      // Cặp chia sẻ ≥ 2 thẻ nhưng chưa liên kết
      let best = null;
      for (let a = 0; a < lib.length; a++) for (let b = a + 1; b < lib.length; b++) {
        const A = lib[a], B = lib[b];
        const shared = (A.tags || []).filter((t) => (B.tags || []).includes(t));
        if (shared.length >= 2 && !Store.outLinks(A).includes(B.id) && !Store.outLinks(B).includes(A.id)) {
          if (!best || shared.length > best.shared.length) best = { A, B, shared };
        }
      }
      if (best) out.push({ kind: 'link', title: 'Có thể liên kết hai ghi chú này', text: `“${best.A.title}” và “${best.B.title}” cùng có thẻ ${best.shared.map((t) => '#' + t).join(' ')}.`, actions: [{ label: 'Nối lại', connect: [best.A.id, best.B.title] }, { label: 'Xem', open: best.A.id }] });
      const untagged = lib.filter((i) => !(i.tags || []).length);
      if (untagged.length) out.push({ kind: 'tag', title: `${untagged.length} mục chưa có thẻ`, text: 'Gắn thẻ giúp tìm lại và giúp AI hiểu ngữ cảnh tốt hơn.', actions: [{ label: 'Mở mục đầu tiên', open: untagged[0].id }] });
      const stale = lib.filter((i) => Date.now() - i.updated > 14 * 86400000);
      if (stale.length) {
        const s = stale[Math.floor((Date.now() / 86400000) % stale.length)];
        out.push({ kind: 'review', title: 'Ôn lại hôm nay', text: `“${s.title}” – lần cuối chạm vào ${U.timeAgo(s.updated)}. Đọc lại 2 phút và chưng cất thêm một ý.`, actions: [{ label: 'Đọc lại', open: s.id }] });
      }
      if (!out.length) out.push({ kind: 'ok', title: 'Bộ não đang gọn gàng', text: 'Không có việc tồn đọng. Thử hỏi AI Assistant để tìm ý tưởng mới từ các ghi chú.', actions: [{ label: 'Hỏi AI', href: '#ai' }] });
      return out;
    },

    /* Gợi ý từ Claude (khi có key) */
    async deepSuggestions() {
      const items = [...Store.items].sort((a, b) => b.updated - a.updated).slice(0, 30);
      const text = await AI.call([{ role: 'user', content: 'Dựa trên kho tri thức, đưa ra đúng 3 gợi ý hữu ích nhất cho tôi lúc này (kết nối ý tưởng bất ngờ, khoảng trống kiến thức nên bổ sung, hoặc việc nên làm tiếp). Trả về JSON thuần, không giải thích: [{"title":"...","text":"... (tối đa 40 từ, nhắc tên ghi chú dạng [[Tiêu đề]])"}]' }], {
        system: 'Bạn là trợ lý tri thức cá nhân. Chỉ trả về JSON hợp lệ.\n\nTỔNG QUAN: ' + AI.overview() + '\n\nKHO:\n' + AI.serialize(items, 500),
        maxTokens: 800,
      });
      const json = text.slice(text.indexOf('['), text.lastIndexOf(']') + 1);
      return JSON.parse(json).slice(0, 3);
    },

    /* Tự phân loại một mục trong Inbox */
    async classify(item) {
      const cols = Store.collections();
      const tags = Store.tags().slice(0, 40).map((t) => t[0]);
      const text = await AI.call([{ role: 'user', content: `Phân loại mục sau.\nTiêu đề: ${item.title}\nURL: ${item.url || '-'}\nNội dung: ${String(item.body).slice(0, 2000)}\n\nCollections hiện có: ${cols.join(', ') || '(trống)'}\nThẻ hiện có: ${tags.join(', ') || '(trống)'}\n\nTrả về JSON thuần: {"title":"tiêu đề ngắn gọn rõ nghĩa","type":"note|doc|link|idea","collection":"ưu tiên collection hiện có, hoặc tên mới ngắn","tags":["2-4 thẻ, chữ thường không dấu, nối bằng gạch ngang, ưu tiên thẻ có sẵn"]}` }], {
        system: 'Bạn phân loại tri thức cá nhân. Chỉ trả về JSON hợp lệ.', maxTokens: 300,
      });
      const j = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
      const patch = {};
      if (j.title && typeof j.title === 'string') patch.title = j.title.slice(0, 140);
      if (U.TYPES[j.type]) patch.type = j.type;
      if (j.collection && typeof j.collection === 'string') patch.collection = j.collection.slice(0, 60);
      if (Array.isArray(j.tags)) patch.tags = j.tags.filter((t) => typeof t === 'string').map((t) => t.slice(0, 30)).slice(0, 5);
      return patch;
    },

    async summarize(item) {
      return AI.call([{ role: 'user', content: `Chưng cất ghi chú sau thành 3–5 gạch đầu dòng ý chính (tiếng Việt, Markdown), thêm 1 dòng "**Áp dụng:** ..." ở cuối.\n\nTiêu đề: ${item.title}\n\n${String(item.body).slice(0, 6000)}` }], { maxTokens: 600 });
    },
  };

  window.AI = AI;
})();
