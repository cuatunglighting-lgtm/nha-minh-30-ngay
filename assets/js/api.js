/* Lớp gọi API + phiên đăng nhập + hàng đợi nộp bài. */
(function () {
  const C = window.APP_CONFIG;
  const SKEY = 'nm30_session';
  const OKEY = 'nm30_outbox';

  const Session = {
    get() {
      try {
        const s = JSON.parse(localStorage.getItem(SKEY) || 'null');
        if (!s || !s.token || Date.now() > s.exp) return null;
        return s;
      } catch (e) { return null; }
    },
    set(token, user, minutes) {
      const s = { token, user, minutes: minutes || C.SESSION_MINUTES, exp: Date.now() + (minutes || C.SESSION_MINUTES) * 60000 };
      try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch (e) { }
      return s;
    },
    touch() {
      const s = Session.get(); if (!s) return;
      s.exp = Date.now() + s.minutes * 60000;
      try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch (e) { }
    },
    setUser(user) {
      const s = Session.get(); if (!s || !user) return;
      s.user = user;
      try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch (e) { }
    },
    clear() { try { localStorage.removeItem(SKEY); } catch (e) { } }
  };

  class ApiError extends Error { constructor(msg, code) { super(msg); this.code = code; } }

  async function api(action, params) {
    if (!/^https:\/\/script\.google\.com\//.test(C.API_URL) || C.API_URL.indexOf('DAN_URL') >= 0) {
      throw new ApiError('Chưa cấu hình API_URL trong assets/js/config.js.', 'CONFIG');
    }
    const s = Session.get();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), C.REQUEST_TIMEOUT_MS);
    let res;
    try {
      res = await fetch(C.API_URL, {
        method: 'POST', redirect: 'follow', credentials: 'omit',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, token: s ? s.token : '', params: params || {} }),
        signal: ctrl.signal
      });
    } catch (e) {
      clearTimeout(timer);
      if (e.name === 'AbortError') throw new ApiError('Hết thời gian chờ máy chủ. Vui lòng thử lại.', 'NETWORK');
      throw new ApiError('Không có kết nối mạng. Kiểm tra Wi-Fi/4G rồi thử lại.', 'NETWORK');
    }
    clearTimeout(timer);
    let data;
    try { data = await res.json(); }
    catch (e) { throw new ApiError('Máy chủ trả dữ liệu không hợp lệ. Kiểm tra Apps Script đã Deploy với quyền “Bất kỳ ai”.', 'SERVER'); }
    if (!data.ok) {
      if (data.code === 'AUTH' && action !== 'login') Session.clear();
      throw new ApiError(data.error || 'Có lỗi xảy ra.', data.code || 'SERVER');
    }
    Session.touch();
    return data.data;
  }

  /* Hàng đợi nộp bài: giữ bài trong máy đến khi máy chủ xác nhận, gửi lại khi mạng chập chờn (có requestId nên không trùng). */
  const Outbox = {
    get() { try { return JSON.parse(localStorage.getItem(OKEY) || 'null'); } catch (e) { return null; } },
    put(item) { try { localStorage.setItem(OKEY, JSON.stringify(item)); } catch (e) { } },
    clear() { try { localStorage.removeItem(OKEY); } catch (e) { } },
    async flush() {
      const it = Outbox.get();
      if (!it) return null;
      try {
        const r = await api(it.action, it.params);
        Outbox.clear();
        return { ok: true, data: r };
      } catch (e) {
        if (e.code === 'NETWORK' || e.code === 'BUSY' || e.code === 'SERVER') return { ok: false, retry: true, error: e.message };
        if (e.code === 'AUTH') return { ok: false, retry: true, auth: true, error: e.message };
        Outbox.clear();
        return { ok: false, retry: false, error: e.message };
      }
    }
  };

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'r-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
  }

  window.Session = Session;
  window.api = api;
  window.Outbox = Outbox;
  window.uuid = uuid;
})();
