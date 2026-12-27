/* Giao diện Nhà mình 30 ngày. Không chứa nghiệp vụ – mọi kiểm tra quyền, chấm điểm, kỷ luật đều ở Apps Script. */
(function () {
  const C = window.APP_CONFIG;
  const root = document.getElementById('app');
  const KID = { son: 'Con trai', daughter: 'Con gái' };
  const ST = { cho: 'Chờ thực hiện', da_thuc_hien: 'Đã thực hiện', mien: 'Bố mẹ miễn' };
  const mem = {};   // trạng thái giao diện (con đang chọn, đợt đang xem…)

  /* ---------- Bộ nhớ đệm dữ liệu (hiện ngay dữ liệu cũ, tải mới ở nền) ---------- */
  const READ = /^(me|ping|child_today|child_history|child_day|child_makeup|parent_overview|parent_summary|parent_day|parent_commitments|parent_commitTables|parent_sets|parent_setDay|parent_setExport|parent_chores|parent_configGet|admin_users)$/;
  const apiRaw = window.api;
  const cacheMem = {};
  const ckey = k => 'nm30_c_' + ((me() || {}).username || '_') + '_' + k;
  function getCache(k) {
    if (cacheMem[k]) return cacheMem[k];
    try { const x = JSON.parse(localStorage.getItem(ckey(k)) || 'null'); if (x) cacheMem[k] = x; return x; } catch (e) { return null; }
  }
  function setCache(k, d, js) {
    const x = { t: Date.now(), d, js: js || JSON.stringify(d) };
    cacheMem[k] = x;
    try { localStorage.setItem(ckey(k), JSON.stringify(x)); } catch (e) { }
  }
  function dropAll() {
    Object.keys(cacheMem).forEach(k => delete cacheMem[k]);
    try { const pre = ckey(''); Object.keys(localStorage).filter(k => k.indexOf(pre) === 0).forEach(k => localStorage.removeItem(k)); } catch (e) { }
  }
  /** Mọi lệnh ghi xong thì bỏ dữ liệu đệm để lần mở sau lấy số liệu mới. */
  const api = async (action, params) => { const r = await apiRaw(action, params); if (!READ.test(action)) dropAll(); return r; };
  /** Tải dữ liệu cho một màn hình: có bản đệm thì trả về ngay (vẽ tức thì), đồng thời tải mới ở nền;
   *  nếu dữ liệu mới khác thì vẽ lại màn hình (chỉ khi người dùng vẫn đang ở màn đó). */
  async function load(k, action, params, t, retry) {
    let c = getCache(k); const scr = stack[stack.length - 1];
    const localToday = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    if (c && c.d && c.d.today && c.d.today !== localToday) c = null; // dữ liệu của ngày hôm trước: không hiện
    if (c && Date.now() - c.t < FRESH) return c.d; // vừa tải trong 30 giây: dùng luôn, không gọi máy chủ
    const pr = apiRaw(action, params).then(d => { const js = JSON.stringify(d); const changed = !c || js !== c.js; setCache(k, d, js); return { d, changed }; });
    if (c) {
      pr.then(r => { if (r.changed && stack[stack.length - 1] === scr && scr) refreshKeep(); }).catch(e => { guard(e); });
      return c.d;
    }
    loading(t);
    try { const r = await pr; return stack[stack.length - 1] === scr ? r.d : null; }
    catch (e) { if (!(await guard(e))) errorView(t, e, retry); return null; }
  }
  const FRESH = 30000;
  // Màn hình → khoá dữ liệu đệm (để biết màn đang mở có dữ liệu mới không)
  const SCREEN_KEY = { c_today: 'c_today', c_history: 'c_history', p_today: 'ov', p_all: 'ov', sets: 'sets', set_detail: 'sets', commit_tables: 'ct', commit_table: 'ct', levels: 'ct', p_commit: 'commit', chores: 'chores', config: 'cfg', accounts: 'acc' };
  /** Lưu dữ liệu "nạp một lần" (boot) vào bộ đệm; trả về các khoá có thay đổi. */
  function fillBoot(b) {
    const changed = [];
    Object.keys((b && b.data) || {}).forEach(k => {
      const js = JSON.stringify(b.data[k]), old = getCache(k);
      setCache(k, b.data[k], js);
      if (!old || old.js !== js) changed.push(k);
    });
    return changed;
  }
  /** Vẽ lại màn đang mở mà giữ nguyên vị trí cuộn (không nhảy lên đầu trang). */
  function refreshKeep() {
    const y = window.scrollY;
    reload();
    requestAnimationFrame(() => window.scrollTo(0, y));
  }
  let stack = [];
  let retryTimer = null;

  /* ---------- tiện ích ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = s => { const p = String(s || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : esc(s); };
  const me = () => (Session.get() || {}).user || null;
  const has = q => { const u = me(); return !!(u && u.vaiTro === 'parent' && (u.quyen || []).indexOf(q) >= 0); };
  const scope = () => ((me() || {}).phamVi || []);
  const PERM_LABEL = { xem: 'Xem kết quả', ky_luat: 'Nhận xét & kỷ luật', sua_cau_hoi: 'Quản lý bộ câu hỏi', sua_cau_hinh: 'Cam kết, khen thưởng & cấu hình', quan_tri: 'Admin tài khoản' };
  const ckTarget = c => c.kieu === 'toi_da' ? `<b>tối đa ${esc(c.mucTieu)} ${esc(c.donVi)}</b>` : c.kieu === 'toi_thieu' ? `<b>tối thiểu ${esc(c.mucTieu)} ${esc(c.donVi)}</b>` : '';
  const RW_ST = { cho_trao: 'Chờ trao', da_trao: 'Đã trao', huy: 'Đã huỷ' };
  const levelChip = m => `<span class="chip lv${esc(m)}">Mức ${esc(m)}</span>`;

  function toast(msg, kind) {
    const t = document.createElement('div');
    t.className = 'toast ' + (kind || '');
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('show'), 10);
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 3200);
  }

  function sheet(html, onReady) {
    const wrap = document.createElement('div');
    wrap.className = 'sheet-wrap';
    wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="sheet-grip"></div>${html}</div>`;
    document.body.appendChild(wrap);
    const close = () => { wrap.classList.remove('show'); setTimeout(() => wrap.remove(), 250); };
    wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('[data-close]')) close(); });
    requestAnimationFrame(() => wrap.classList.add('show'));
    if (onReady) onReady(wrap.querySelector('.sheet'), close);
    return close;
  }

  function confirmSheet(title, text, okLabel) {
    return new Promise(res => {
      sheet(`<h3>${esc(title)}</h3><p class="muted">${esc(text)}</p>
        <div class="row gap"><button class="btn ghost" data-close>Huỷ</button><button class="btn primary" data-ok>${esc(okLabel || 'Đồng ý')}</button></div>`,
        (el, close) => {
          el.querySelector('[data-ok]').onclick = () => { close(); res(true); };
          el.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => res(false)));
        });
    });
  }

  function pwField(id, label, ac) {
    return `<label class="field"><span>${esc(label)}</span><div class="pw"><input id="${id}" type="password" autocomplete="${ac || 'current-password'}" minlength="8" required>
      <button type="button" class="eye" data-eye="${id}" aria-label="Hiện mật khẩu">👁</button></div></label>`;
  }

  /* ---------- khung màn hình ---------- */
  function tabsFor(u) {
    if (!u) return [];
    if (u.vaiTro !== 'parent') return [['c_today', '✍️', 'Bài hôm nay'], ['c_history', '📅', 'Hành trình'], ['settings', '⚙️', 'Setting']];
    const t = [];
    if (has('xem')) t.push(['p_today', '🏠', 'Hôm nay'], ['p_all', '📊', 'Toàn thời gian']);
    if (manageItems().length) t.push(['p_manage', '🛠️', 'Quản lý']);
    t.push(['settings', '⚙️', 'Setting']);
    return t;
  }

  function render(title, body, opt) {
    opt = opt || {};
    const u = me();
    const isRoot = stack.length <= 1;
    const top = isRoot
      ? `<div class="brand"><img src="assets/images/branding/logo-96.webp" width="40" height="40" alt="Logo" onerror="this.src='assets/images/branding/logo.png'"><div><b>${esc(C.APP_NAME)}</b><small>${u ? esc(u.hoTen) : 'Rèn luyện mỗi ngày'}</small></div></div>`
      : `<button class="back" data-act="back">‹ Quay lại</button><div class="title">${esc(title)}</div>`;
    const tabs = u ? `<nav class="tabbar">${tabsFor(u).map(t => `<button data-tab="${t[0]}" class="${opt.tab === t[0] ? 'on' : ''}"><i>${t[1]}</i><span>${t[2]}</span></button>`).join('')}</nav>` : '';
    const pending = Outbox.get() ? `<div class="pending">⏳ Đang gửi bài làm… máy sẽ tự gửi lại khi có mạng</div>` : '';
    root.innerHTML = `<header class="topbar">${top}</header>${pending}<main class="${u ? 'has-tabs' : ''}">${isRoot && title ? `<h1 class="page-title">${esc(title)}</h1>` : ''}${body}</main>${tabs}`;
    window.scrollTo(0, 0);
  }

  const loading = t => render(t, '<div class="card skeleton"><div></div><div></div><div></div></div>', { tab: (stack[0] || {}).tab });

  function errorView(title, e, retry) {
    render(title, `<div class="empty"><div class="big">⚠️</div><p>${esc(e.message)}</p><button class="btn primary" data-act="retry">Thử lại</button></div>`, { tab: (stack[0] || {}).tab });
    root.querySelector('[data-act=retry]').onclick = retry;
  }

  function go(name, args, opts) {
    opts = opts || {};
    if (opts.tab) stack = [{ name, args, tab: name }];
    else stack.push({ name, args });
    SCREENS[name](args || {});
  }
  function back() { if (stack.length > 1) { stack.pop(); const s = stack[stack.length - 1]; SCREENS[s.name](s.args || {}); } }
  function reload() { const s = stack[stack.length - 1]; if (s) SCREENS[s.name](s.args || {}); }
  function home(boot) {
    const u = me();
    if (!u) return SCREENS.login();
    if (boot) fillBoot(boot); // vừa đăng nhập: dữ liệu mọi màn đã có sẵn
    go(tabsFor(u)[0][0], {}, { tab: true });
    flushOutbox();
    if (boot) return;
    // Mở lại app: 1 lần gọi lấy dữ liệu mọi màn + làm mới quyền (admin có thể vừa đổi quyền)
    apiRaw('boot').then(r => {
      if (r.apiMajor && r.apiMajor !== C.EXPECTED_API_MAJOR) toast('Apps Script và giao diện khác phiên bản – hãy cập nhật cả hai.', 'err');
      const old = JSON.stringify(me()); Session.setUser(r.user);
      if (old !== JSON.stringify(me())) { dropAll(); fillBoot(r); Object.keys(mem).forEach(k => delete mem[k]); go(tabsFor(me())[0][0], {}, { tab: true }); return; }
      const changed = fillBoot(r), s = stack[stack.length - 1];
      if (s && changed.indexOf(SCREEN_KEY[s.name]) >= 0) refreshKeep();
    }).catch(e => { guard(e); });
  }
  async function guard(e) {
    if (e.code === 'AUTH') { toast('Phiên đăng nhập đã hết, vui lòng đăng nhập lại.'); stack = []; SCREENS.login(); return true; }
    return false;
  }

  root.addEventListener('click', e => {
    const tab = e.target.closest('[data-tab]');
    if (tab) return go(tab.dataset.tab, {}, { tab: true });
    if (e.target.closest('[data-act=back]')) return back();
    const eye = e.target.closest('[data-eye]');
    if (eye) { e.preventDefault(); toggleEye(eye); }
  });
  function toggleEye(eye) {
    const i = document.getElementById(eye.dataset.eye); if (!i) return;
    const show = i.type === 'password';
    i.type = show ? 'text' : 'password';
    eye.textContent = show ? '🙈' : '👁';
    eye.setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
  }
  document.body.addEventListener('click', e => {
    const eye = e.target.closest('.sheet [data-eye]');
    if (eye) { e.preventDefault(); toggleEye(eye); }
  });

  /* ---------- hàng đợi ---------- */
  async function flushOutbox() {
    clearTimeout(retryTimer);
    const it = Outbox.get();
    const u = me();
    if (!it || !u) return;
    if (it.user !== u.username) return; // bài của tài khoản khác trên cùng máy: chờ tài khoản đó đăng nhập
    const r = await Outbox.flush();
    if (!r) return;
    if (r.ok) {
      dropAll();
      try { localStorage.removeItem(it.draftKey); } catch (e) { }
      toast('Đã nộp bài thành công!', 'ok');
      if (stack[0] && (stack[0].name === 'c_today' || stack[0].name === 'c_makeup')) go('c_today', {}, { tab: true });
    } else if (r.retry && !r.auth) {
      retryTimer = setTimeout(flushOutbox, 6000);
      if (stack[0] && stack[0].name === 'c_today') reload();
    } else if (!r.retry) {
      toast(r.error, 'err');
      reload();
    }
  }
  window.addEventListener('online', flushOutbox);

  /* ---------- màn hình ---------- */
  const SCREENS = {};

  SCREENS.login = function () {
    stack = [];
    root.innerHTML = `<div class="login">
      <img class="logo" src="assets/images/branding/logo-264.webp" width="132" height="132" alt="Logo" onerror="this.src='assets/images/branding/logo.png'">
      <h1>${esc(C.APP_NAME)}</h1><p class="muted">Mỗi ngày một bước – cả nhà cùng tiến bộ</p>
      <form id="f" class="card" autocomplete="on">
        <label class="field"><span>Tên đăng nhập</span><input id="u" autocapitalize="none" autocomplete="username" required></label>
        ${pwField('p', 'Mật khẩu')}
        <button class="btn primary block" id="sb">Đăng nhập</button>
        <p class="muted small" id="msg"></p>
      </form>
      <p class="muted small">Phiên bản ${esc(C.FRONTEND_VERSION)}</p></div>`;
    document.getElementById('f').onsubmit = async ev => {
      ev.preventDefault();
      const b = document.getElementById('sb'); b.disabled = true; b.textContent = 'Đang đăng nhập…';
      try {
        const r = await api('login', { username: document.getElementById('u').value.trim(), password: document.getElementById('p').value });
        Session.set(r.token, r.user, r.minutes);
        home(r.boot);
      } catch (e) {
        document.getElementById('msg').textContent = e.message;
        b.disabled = false; b.textContent = 'Đăng nhập';
      }
    };
  };

  /* ===== CON ===== */
  SCREENS.c_today = async function () {
    const t = 'Bài hôm nay';
    const d = await load('c_today', 'child_today', {}, t, () => SCREENS.c_today());
    if (!d) return;
    // Con đang làm bài: không vẽ lại (tránh mất lần chạm và nhảy lên đầu trang). Đáp án đã lưu trong bản nháp.
    if (d.status === 'lam_bai' && document.getElementById('submit') && root.dataset.quiz === d.today + '|' + d.ngay) return;
    drawChildToday(d);
  };

  function drawChildToday(d) {
    const tab = { tab: 'c_today' };
    const pending = Outbox.get();
    if (pending && pending.user === (me() || {}).username && d.status === 'lam_bai') {
      return render('Bài hôm nay', `<div class="empty"><div class="big">⏳</div><p>Bài làm của con đã lưu trong máy và đang được gửi lên.<br>Giữ mạng ổn định, máy sẽ tự gửi lại.</p><button class="btn primary" data-act="flush">Gửi lại ngay</button></div>`, tab),
        root.querySelector('[data-act=flush]').onclick = flushOutbox;
    }
    if (d.status === 'can_ky') return drawSign(d);
    const mk = (d.lamBu || []).map(x => `<button class="card makeup" data-mk="${esc(x.id)}"><b>🔁 Bài làm bù ngày ${esc(x.ngay)} (${fmtDate(x.ngayDuong)})</b><small>Bố mẹ cho con làm lại · hạn hết hôm nay · chỉ trắc nghiệm + tự luận</small><span class="btn sm primary">Làm bù</span></button>`).join('');
    const bindMk = () => root.querySelectorAll('[data-mk]').forEach(b => b.onclick = () => go('c_makeup', { id: b.dataset.mk }));
    const msg = {
      chua_bat_dau: ['🌱', '“' + (d.tenBo || '') + '” bắt đầu ngày ' + fmtDate(d.start) + '. Hẹn gặp con nhé!'],
      chua_co_bo: ['📚', 'Bố mẹ chưa chọn bộ câu hỏi cho con.'],
      khong_co_cau_hoi: ['📭', 'Hôm nay bộ câu hỏi chưa có câu nào. Con báo bố mẹ nhé.'],
      ket_thuc: ['🎉', 'Con đã hoàn thành bộ câu hỏi. Cảm ơn con đã cố gắng! Chờ bố mẹ chọn bộ mới nhé.'],
      chua_mo: ['⏰', 'Bài hôm nay mở lúc ' + d.open + '.'],
      da_dong: ['🔒', 'Đã quá giờ nộp bài hôm nay (' + d.close + ').']
    }[d.status];
    if (msg) return render('Bài hôm nay', `${mk}<div class="empty"><div class="big">${msg[0]}</div><p>${esc(msg[1])}</p></div>`, tab), bindMk();
    if (d.status === 'da_nop') {
      const tm = (d.thuongMoi || []).map(x => `<div class="card reward big-reward">🎉 <b>Chúc mừng con đạt mốc “${esc(x.moTaMoc)}”!</b><p>Phần thưởng: ${esc(x.phanThuong)}</p></div>`).join('');
      render('Ngày ' + d.ngay + '/' + d.soNgay + ' – đã nộp', `${mk}<p class="done-banner">✅ Con đã hoàn thành bài hôm nay. Hẹn con ngày mai!</p>${tm}
        <div class="card"><div class="row between"><div class="qn">🧹 Việc nhà hôm nay</div><button class="btn sm" id="editvn">Bổ sung</button></div><div id="vnshow">${choresDayHtml(d.detail.viecNha)}</div></div>` + detailHtml(d.detail, false, true), tab);
      bindMk();
      document.getElementById('editvn').onclick = () => {
        const cur = { ids: ((d.detail.viecNha || {}).viec || []).map(v => v.id), khac: (d.detail.viecNha || {}).khac || '' };
        sheet(`<h3>Việc nhà hôm nay</h3><div id="vnedit">${choresPicker(d.viecNhaDanhMuc || [], cur)}</div><div class="row gap"><button type="button" class="btn ghost" data-close>Huỷ</button><button class="btn primary" id="savevn">Lưu</button></div>`, (el, close) => {
          bindChores(el.querySelector('#vnedit'), cur, () => { });
          el.querySelector('#savevn').onclick = async () => {
            try { const r = await api('child_chores', { viecNha: cur }); d.detail.viecNha = r.viecNha; document.getElementById('vnshow').innerHTML = choresDayHtml(r.viecNha); close(); toast('Đã lưu việc nhà. Bố mẹ sẽ thấy ngay.', 'ok'); }
            catch (e) { if (!(await guard(e))) toast(e.message, 'err'); }
          };
        });
      };
      return;
    }
    drawQuiz(d, mk);
    bindMk();
  }

  /* Bài làm bù: chỉ trắc nghiệm + tự luận, nộp vào đúng ngày đã bỏ lỡ */
  SCREENS.c_makeup = async function (a) {
    const t = 'Bài làm bù';
    const d = await load('mk_' + a.id, 'child_makeup', { id: a.id }, t, () => SCREENS.c_makeup(a));
    if (!d) return;
    if (document.getElementById('submit') && root.dataset.quiz === 'bu|' + d.lamBuId) return;
    drawQuiz(d);
  };

  function drawSign(d) {
    const ck = d.camKet.map(c => `<li>${esc(c.noiDung)}${c.kieu !== 'giu' ? ' – ' + ckTarget(c) : ''} ${levelChip(c.muc)}</li>`).join('');
    const kl = d.kyLuat.map(k => `<li>${levelChip(k.muc)} <b>${esc(k.ten)}:</b> ${esc(k.bienPhap)}</li>`).join('');
    const mt = (d.mocThuong || []).map(m => `<li>🎁 <b>${esc(m.nhan)}:</b> ${esc(m.phanThuong)}</li>`).join('');
    render('Bản cam kết', `
      <div class="card hero"><small>Đợt ${fmtDate(d.batDau)} → ${fmtDate(d.ketThuc)} · ${esc(d.tenBo)}</small><h2>${esc(d.tenBang)}</h2><p class="muted small">Con đọc kỹ rồi ký để bắt đầu đợt này.</p></div>
      <div class="card"><h3>Con cam kết mỗi ngày</h3><ol class="ck">${ck}</ol></div>
      <div class="card"><h3>Mức kỷ luật khi vi phạm</h3><ul class="plain">${kl}</ul>
      <p class="muted small">Bỏ lỡ bài một ngày hoặc trắc nghiệm dưới mức Đạt cũng bị tính vi phạm. Vi phạm một cam kết nhiều lần trong 7 ngày thì tăng một mức.</p></div>
      ${mt ? `<div class="card reward"><h3>Khen thưởng theo mốc</h3><ul class="plain">${mt}</ul><p class="muted small">“Ngày tốt” là ngày con nộp bài, Đạt và không vi phạm.</p></div>` : ''}
      <form id="fs" class="card">
        <label class="field"><span>Con gõ đầy đủ họ tên để ký</span><input id="ten" required minlength="4" autocomplete="name"></label>
        <label class="check"><input type="checkbox" id="dy"> Con đã đọc kỹ, hiểu và tự nguyện thực hiện cam kết này.</label>
        <button class="btn primary block">Ký cam kết</button></form>`, { tab: 'c_today' });
    document.getElementById('fs').onsubmit = async ev => {
      ev.preventDefault();
      const b = ev.target.querySelector('button'); b.disabled = true;
      try { await api('child_sign', { hoTen: document.getElementById('ten').value, dongY: document.getElementById('dy').checked, phanBoId: d.phanBoId }); toast('Đã ký cam kết. Cố lên con!', 'ok'); mem.c_today = null; SCREENS.c_today(); }
      catch (e) { b.disabled = false; if (!(await guard(e))) toast(e.message, 'err'); }
    };
  }

  /* Việc nhà: chọn nhanh từ danh mục + ghi chú việc khác */
  function choresPicker(list, cur) {
    cur = cur || { ids: [], khac: '' };
    return `<div class="chips">${list.map(c => `<button type="button" class="chipbtn ${cur.ids.indexOf(c.id) >= 0 ? 'on' : ''}" data-chore="${esc(c.id)}">${esc(c.ten)}</button>`).join('')}</div>
      <label class="field"><span>Việc khác / ghi chú cho bố mẹ</span><textarea id="vnk" rows="2" maxlength="500" placeholder="VD: Trông em cho mẹ đi chợ">${esc(cur.khac)}</textarea></label>`;
  }
  function bindChores(scope, cur, onChange) {
    scope.querySelectorAll('[data-chore]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.chore, i = cur.ids.indexOf(id);
      if (i >= 0) cur.ids.splice(i, 1); else cur.ids.push(id);
      b.classList.toggle('on', i < 0); onChange();
    }));
    const k = scope.querySelector('#vnk'); if (k) k.addEventListener('input', () => { cur.khac = k.value; onChange(); });
  }
  function choresDayHtml(vn) {
    if (!vn) return '';
    const items = (vn.viec || []).map(v => `<span class="chip okbg">${esc(v.ten)}</span>`).join(' ');
    return items || vn.khac ? `${items}${vn.khac ? `<p class="small">📝 ${esc(vn.khac)}</p>` : ''}` : '<p class="muted small">Chưa ghi việc nhà.</p>';
  }

  function drawQuiz(d, top) {
    const u = me(), bu = !!d.lamBuId;
    const dk = 'nm30_draft_' + u.username + '_' + (bu ? 'bu_' + d.ngayDuong : d.today);
    root.dataset.quiz = bu ? 'bu|' + d.lamBuId : d.today + '|' + d.ngay;
    let dr; try { dr = JSON.parse(localStorage.getItem(dk) || 'null'); } catch (e) { dr = null; }
    dr = dr || { answers: {}, essay: '', camKet: {}, requestId: uuid() };
    dr.viecNha = dr.viecNha || { ids: [], khac: '' };
    const save = () => { try { localStorage.setItem(dk, JSON.stringify(dr)); } catch (e) { } };
    save();

    const mc = d.tracNghiem.map((q, i) => `<div class="card q" data-q="${esc(q.id)}"><div class="qn">Câu ${i + 1}</div><p class="qt">${esc(q.cauHoi)}</p>
      ${['A', 'B', 'C', 'D'].map(k => `<button type="button" class="opt ${dr.answers[q.id] === k ? 'sel' : ''}" data-k="${k}"><b>${k}</b><span>${esc(q[k])}</span></button>`).join('')}</div>`).join('');
    const essay = d.tuLuan ? `<div class="card"><div class="qn">Câu ${d.tracNghiem.length + 1} – Tự luận</div><p class="qt">${esc(d.tuLuan.cauHoi)}</p>
      <textarea id="essay" rows="7" placeholder="Con viết thật lòng, cụ thể nhé…">${esc(dr.essay)}</textarea>
      <div class="muted small" id="cnt"></div></div>` : '';
    const ck = d.camKet.map(c => {
      const v = dr.camKet[c.id];
      const ctl = c.kieu === 'giu'
        ? `<div class="seg"><button type="button" data-ck="${esc(c.id)}" data-v="1" class="${v === true ? 'on yes' : ''}">Đã giữ</button><button type="button" data-ck="${esc(c.id)}" data-v="0" class="${v === false ? 'on no' : ''}">Chưa giữ</button></div>`
        : `<div class="num"><input type="number" inputmode="numeric" min="0" max="1440" data-ckn="${esc(c.id)}" value="${v === undefined ? '' : esc(v)}" placeholder="0"><span>${esc(c.donVi)} (${c.kieu === 'toi_da' ? 'tối đa' : 'tối thiểu'} ${esc(c.mucTieu)})</span></div>`;
      return `<div class="ckrow"><p>${esc(c.noiDung)} ${levelChip(c.muc)}</p>${ctl}</div>`;
    }).join('');
    render(bu ? 'Làm bù ngày ' + d.ngay + '/' + d.soNgay : 'Ngày ' + d.ngay + '/' + d.soNgay, `${top || ''}
      <div class="card hero ${bu ? 'hero-bu' : ''}"><small>${esc(d.tenBo)} · ${bu ? 'Làm bù ngày ' + fmtDate(d.ngayDuong) : 'Chủ đề hôm nay'}</small><h2>${esc(d.chuDe)}</h2><p class="muted small">${bu ? 'Hạn làm bù: hết ngày hôm nay. Lỗi bỏ lỡ của ngày này vẫn được tính. Bài đang làm được tự lưu trong máy.' : 'Bắt buộc hoàn thành trước ' + esc(d.close) + '. Bài đang làm được tự lưu trong máy.'}</p></div>
      ${mc}${essay}
      ${bu ? '' : `<div class="card"><div class="qn">Tự đánh giá cam kết hôm nay</div><p class="muted small">Trung thực là cam kết quan trọng nhất. Bố mẹ sẽ đối chiếu.</p>${ck}</div>
      <div class="card" id="vncard"><div class="qn">🧹 Việc nhà hôm nay con đã làm</div><p class="muted small">Chọn các việc đã làm. Tối nay làm thêm thì sau khi nộp bài con vẫn bổ sung được.</p>${choresPicker(d.viecNhaDanhMuc || [], dr.viecNha)}</div>`}
      <button class="btn primary block big" id="submit">${bu ? 'Nộp bài làm bù' : 'Nộp bài'}</button>`, { tab: 'c_today' });
    if (!bu) bindChores(document.getElementById('vncard'), dr.viecNha, save);

    const cnt = () => { const e = document.getElementById('essay'); if (!e) return; const n = e.value.trim().length; document.getElementById('cnt').textContent = n + ' / tối thiểu ' + d.essayMin + ' ký tự'; document.getElementById('cnt').className = 'small ' + (n >= d.essayMin ? 'okc' : 'muted'); };
    cnt();
    root.querySelectorAll('.q').forEach(card => card.addEventListener('click', e => {
      const b = e.target.closest('.opt'); if (!b) return;
      dr.answers[card.dataset.q] = b.dataset.k; save();
      card.querySelectorAll('.opt').forEach(x => x.classList.toggle('sel', x === b));
    }));
    const es = document.getElementById('essay');
    if (es) es.addEventListener('input', () => { dr.essay = es.value; save(); cnt(); });
    root.querySelectorAll('[data-ck]').forEach(b => b.addEventListener('click', () => {
      dr.camKet[b.dataset.ck] = b.dataset.v === '1'; save();
      root.querySelectorAll(`[data-ck="${b.dataset.ck}"]`).forEach(x => { x.classList.remove('on', 'yes', 'no'); });
      b.classList.add('on', b.dataset.v === '1' ? 'yes' : 'no');
    }));
    root.querySelectorAll('[data-ckn]').forEach(i => i.addEventListener('input', () => { dr.camKet[i.dataset.ckn] = i.value === '' ? undefined : Number(i.value); save(); }));

    document.getElementById('submit').onclick = async () => {
      const miss = d.tracNghiem.findIndex(q => !dr.answers[q.id]);
      if (miss >= 0) { toast('Con chưa trả lời câu ' + (miss + 1) + '.', 'err'); root.querySelectorAll('.q')[miss].scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      if (d.tuLuan && (dr.essay || '').trim().length < d.essayMin) { toast('Câu tự luận cần ít nhất ' + d.essayMin + ' ký tự.', 'err'); es.focus(); return; }
      const ckMiss = d.camKet.find(c => dr.camKet[c.id] === undefined || dr.camKet[c.id] === null);
      if (ckMiss) { toast('Con chưa tự đánh giá: ' + ckMiss.noiDung, 'err'); return; }
      if (!(await confirmSheet(bu ? 'Nộp bài làm bù?' : 'Nộp bài hôm nay?', 'Sau khi nộp con không sửa được nữa.', 'Nộp bài'))) return;
      Outbox.put({ user: u.username, draftKey: dk, action: 'child_submit', params: bu ? { requestId: dr.requestId, answers: dr.answers, essay: dr.essay, lamBuId: d.lamBuId } : { requestId: dr.requestId, answers: dr.answers, essay: dr.essay, camKet: dr.camKet, viecNha: dr.viecNha } });
      mem.c_today = null;
      const b = document.getElementById('submit'); b.disabled = true; b.textContent = 'Đang nộp…';
      await flushOutbox();
    };
  }

  SCREENS.c_history = async function () {
    const t = 'Hành trình';
    const d = await load('c_history', 'child_history', {}, t, () => SCREENS.c_history());
    if (d) drawSummary(t, d, false, 'c_history');
  };

  SCREENS.day = async function (a) {
    const t = (a.con ? KID[a.con] + ' – ' : '') + 'Ngày ' + (a.ngay || '') + ' (' + fmtDate(a.ngayDuong) + ')';
    const d = a.parent ? await load('pday_' + a.con + a.ngayDuong, 'parent_day', { con: a.con, ngayDuong: a.ngayDuong }, t, () => SCREENS.day(a))
      : await load('cday_' + a.ngayDuong, 'child_day', { ngayDuong: a.ngayDuong }, t, () => SCREENS.day(a));
    if (!d) return;
    render(t, detailHtml(d, !!a.parent), { tab: stack[0].tab });
    if (a.parent) bindParentDetail(d);
  };

  /* ===== DÙNG CHUNG ===== */
  function gridHtml(s, parent) {
    return `<div class="grid30">${s.days.map(d => {
      const cls = d.status === 'da_nop' ? (d.dat && !d.soViPham ? 'g-ok' : 'g-warn') : d.status === 'lam_bu' ? 'g-bu' : d.status === 'bo_lo' ? 'g-miss' : d.status === 'hom_nay' ? 'g-today' : 'g-none';
      const clickable = parent || (d.status !== 'chua_toi' && (d.status === 'da_nop' || d.status === 'lam_bu' || d.soViPham));
      return `<button class="cell ${cls}" ${clickable ? `data-day="${d.ngay}" data-date="${d.ngayDuong}"` : 'disabled'}><b>${d.ngay}</b><small>${d.diem != null ? d.diem + '/' + d.tongCau : d.status === 'bo_lo' ? 'Bỏ lỡ' : ''}</small>${d.soViPham ? `<i class="dot lv${d.mucCao}"></i>` : ''}</button>`;
    }).join('')}</div>
    <div class="legend"><span class="g-ok">Đạt</span><span class="g-warn">Chưa đạt / có vi phạm</span><span class="g-miss">Bỏ lỡ</span><span class="g-bu">Làm bù</span><span class="g-today">Hôm nay</span></div>`;
  }

  function vpListHtml(list, parent) {
    if (!list.length) return '<p class="muted">Chưa có vi phạm nào. Tuyệt vời! 👏</p>';
    return list.map(v => `<div class="vp lv${v.muc} ${v.trangThai}"><div class="row between">${levelChip(v.muc)}<small class="muted">Ngày ${esc(v.ngay)} · ${fmtDate(v.ngayDuong)}</small></div>
      <p><b>${esc(v.noiDung)}</b></p><p class="small">➜ ${esc(v.bienPhap)}</p>
      ${v.ghiChu ? `<p class="small muted">Ghi chú: ${esc(v.ghiChu)}</p>` : ''}
      <div class="row between"><span class="st st-${esc(v.trangThai)}">${esc(ST[v.trangThai] || v.trangThai)}</span><small class="muted">${v.nguon === 'bo_me' ? 'Bố mẹ ghi' : 'Tự động'}</small></div>
      ${parent && has('ky_luat') && v.trangThai === 'cho' ? `<div class="row gap"><button class="btn sm" data-vp="${esc(v.id)}" data-st="da_thuc_hien">✓ Đã thực hiện</button><button class="btn sm ghost" data-vp="${esc(v.id)}" data-st="mien">Miễn</button></div>` : ''}</div>`).join('');
  }

  function dotLabel(x) { return esc(x.tenBo) + ' · ' + fmtDate(x.batDau) + ' → ' + fmtDate(x.ketThuc) + (x.trangThai === 'dang_dung' ? ' (đang dùng)' : x.trangThai === 'sap_toi' ? ' (sắp tới)' : ''); }

  function drawSummary(t, s, parent, tab, extraTop) {
    if (!s.dot) {
      render(t, `${extraTop || ''}<div class="empty"><div class="big">📚</div><p>${parent ? 'Chưa chọn bộ câu hỏi cho ' + esc((KID[s.con] || '').toLowerCase()) + '.' : 'Bố mẹ chưa chọn bộ câu hỏi cho con.'}</p>${parent && has('sua_cau_hoi') ? '<button class="btn primary" data-go-sets>Chọn bộ câu hỏi</button>' : ''}</div>`, { tab });
      const g = root.querySelector('[data-go-sets]'); if (g) g.onclick = () => go('sets', {});
      root.querySelectorAll('[data-kid]').forEach(b => b.onclick = () => { mem.kid = b.dataset.kid; reload(); });
      return;
    }
    const st = s.stats;
    const dotSel = parent && s.dots.length > 1 ? `<label class="field"><span>Đợt</span><select id="dotsel">${s.dots.map(x => `<option value="${esc(x.id)}" ${x.id === s.dot.id ? 'selected' : ''}>${dotLabel(x)}</option>`).join('')}</select></label>` : '';
    const lv = [1, 2, 3].map(m => `<div class="tile lv${m}"><b>${s.byLevel[m] || 0}</b><small>Mức ${m}</small></div>`).join('');
    render(t, `${extraTop || ''}${dotSel}
      <div class="card dotcard"><small class="muted">Bộ câu hỏi</small><b>${esc(s.dot.tenBo)}</b><small class="muted">${fmtDate(s.dot.batDau)} → ${fmtDate(s.dot.ketThuc)} · ${s.soNgay} ngày · Đạt khi đúng từ ${esc(s.passPct)}%</small>
        <small class="muted">Cam kết: <b>${esc(s.dot.tenBang || '—')}</b> · ${s.signed ? (s.kyBoi ? '✍️ đã ký: ' + esc(s.kyBoi) : 'đã ký') : '<span class="errc">chưa ký</span>'}</small></div>
      <div class="tiles"><div class="tile"><b>${st.done}/${s.soNgay}</b><small>Đã làm</small></div><div class="tile"><b>${st.missed}</b><small>Bỏ lỡ${st.lamBu ? ' (' + st.lamBu + ' làm bù)' : ''}</small></div><div class="tile"><b>${st.tiLe}%</b><small>Đúng trắc nghiệm</small></div><div class="tile"><b>${s.streak}</b><small>Chuỗi ngày tốt</small></div></div>
      ${rewardsHtml(s, parent)}
      <div class="card"><h3>${s.soNgay} ngày</h3>${gridHtml(s, parent)}</div>
      ${choresStatsHtml(s)}
      <div class="card"><h3>Vi phạm theo mức</h3><div class="tiles three">${lv}</div></div>
      ${parent && has('ky_luat') ? '<button class="btn primary block" data-act="addvp">＋ Ghi vi phạm</button>' : ''}
      <div class="card"><h3>Danh sách vi phạm</h3>${vpListHtml(s.viPham, parent)}</div>`, { tab });
    root.querySelectorAll('[data-day]').forEach(b => b.onclick = () => go('day', { ngay: b.dataset.day, ngayDuong: b.dataset.date, con: parent ? s.con : '', parent }));
    const ds = document.getElementById('dotsel');
    if (ds) ds.onchange = () => { mem.dot = mem.dot || {}; mem.dot[s.con] = ds.value; reload(); };
    if (parent) bindVpActions(s.con);
    root.querySelectorAll('[data-rw]').forEach(b => b.onclick = async () => {
      b.disabled = true;
      try { await api('parent_setReward', { id: b.dataset.rw, trangThai: b.dataset.st }); toast(b.dataset.st === 'da_trao' ? 'Đã ghi nhận trao thưởng. 🎉' : 'Đã cập nhật.', 'ok'); mem.ov = null; reload(); }
      catch (e) { b.disabled = false; if (!(await guard(e))) toast(e.message, 'err'); }
    });
  }

  function rewardsHtml(s, parent) {
    const mocs = (s.mocs || []).map(m => {
      const pct = Math.min(100, Math.round(m.hienTai * 100 / m.soNgay));
      return `<div class="moc ${m.ngayDat ? 'done' : ''}"><div class="row between"><span>${m.ngayDat ? '✅' : '🎯'} <b>${esc(m.nhan)}</b></span><small>${m.ngayDat ? 'Đạt ' + fmtDate(m.ngayDat) : Math.min(m.hienTai, m.soNgay) + '/' + m.soNgay}</small></div>
        <div class="bar"><i style="width:${m.ngayDat ? 100 : pct}%"></i></div><small class="muted">🎁 ${esc(m.phanThuong)}</small></div>`;
    }).join('');
    const got = (s.thuong || []).map(x => `<div class="rw ${x.trangThai}"><div class="row between"><b>🎁 ${esc(x.phanThuong)}</b><span class="chip ${x.trangThai === 'da_trao' ? 'okbg' : x.trangThai === 'huy' ? '' : 'warnbg'}">${RW_ST[x.trangThai] || x.trangThai}</span></div>
      <small class="muted">${esc(x.moTaMoc)} · đạt ngày ${fmtDate(x.ngayDat)}${x.ghiChu ? ' · ' + esc(x.ghiChu) : ''}</small>
      ${parent && has('ky_luat') && x.trangThai === 'cho_trao' ? `<div class="row gap"><button class="btn sm primary" data-rw="${esc(x.id)}" data-st="da_trao">✓ Đã trao</button><button class="btn sm ghost" data-rw="${esc(x.id)}" data-st="huy">Huỷ</button></div>` : ''}</div>`).join('');
    if (!mocs && !got) return '';
    return `<div class="card reward-card"><h3>🏆 Khen thưởng</h3><p class="small muted">Chuỗi ngày tốt hiện tại: <b>${s.streak}</b> · Kỷ lục: ${s.best} · Tổng ngày tốt: ${s.stats.tot}</p>${mocs}${got ? '<h3 class="mt">Đã đạt</h3>' + got : ''}</div>`;
  }

  function choresStatsHtml(s) {
    const v = s.viecNha; if (!v) return '';
    const max = Math.max(1, ...v.theoViec.map(x => x.soLan));
    return `<div class="card"><h3>🧹 Việc nhà trong đợt</h3>
      <div class="tiles three"><div class="tile"><b>${v.soNgayCo}</b><small>Ngày có làm</small></div><div class="tile"><b>${v.tongViec}</b><small>Lượt việc</small></div><div class="tile"><b>${s.stats.done ? Math.round(v.soNgayCo * 100 / s.stats.done) : 0}%</b><small>Ngày nộp bài có việc nhà</small></div></div>
      ${v.theoViec.map(x => `<div class="hbar"><span>${esc(x.ten)}</span><div class="bar"><i style="width:${Math.round(x.soLan * 100 / max)}%"></i></div><b>${x.soLan}</b></div>`).join('') || '<p class="muted small">Chưa có việc nào được ghi.</p>'}
      ${v.ghiChu.length ? `<details><summary class="small">Ghi chú việc khác (${v.ghiChu.length})</summary>${v.ghiChu.map(n => `<p class="small"><b>Ngày ${esc(n.ngay)} · ${fmtDate(n.ngayDuong)}:</b> ${esc(n.khac)}</p>`).join('')}</details>` : ''}</div>`;
  }

  function detailHtml(d, parent, noChores) {
    if (!d.submitted && !parent) return `<div class="empty"><div class="big">📭</div><p>Ngày này con chưa nộp bài.</p></div><div class="card"><h3>Vi phạm</h3>${vpListHtml(d.viPham || [], false)}</div>`;
    const qs = (d.tracNghiem || []).map((q, i) => `<div class="card q"><div class="qn">Câu ${i + 1}</div><p class="qt">${esc(q.cauHoi)}</p>
      ${['A', 'B', 'C', 'D'].map(k => { const right = q.dapAn === k, chose = q.chon === k; return `<div class="opt ro ${right ? 'right' : ''} ${chose && !right ? 'wrong' : ''}"><b>${k}</b><span>${esc(q[k])}</span>${right ? '<em>✓</em>' : chose ? '<em>✗</em>' : ''}</div>`; }).join('')}
      ${d.submitted && !q.chon ? '<p class="small muted">Không trả lời</p>' : ''}</div>`).join('');
    const ck = (d.camKet || []).map(c => `<div class="ckrow"><p>${esc(c.noiDung)}</p><b class="${c.dat ? 'okc' : 'errc'}">${c.kieu === 'giu' ? (c.giaTri ? 'Đã giữ' : 'Chưa giữ') : esc(c.giaTri) + ' ' + esc(c.donVi)} ${c.dat ? '✓' : '✗'}</b></div>`).join('');
    const mkBox = !d.submitted && parent && has('ky_luat') ? (d.lamBu ? `<div class="card makeup"><b>🔁 Đang cho làm bù</b><small>Con làm được đến hết ngày ${fmtDate(d.lamBu.hanCuoi)} · người cho: ${esc(d.lamBu.nguoiCho)}</small><button class="btn sm ghost" id="mkcancel">Huỷ làm bù</button></div>`
      : d.choBu ? `<div class="card makeup"><b>🔁 Cho con làm bù ngày này?</b><small>Con làm lại trắc nghiệm + tự luận, hạn hết ngày hôm nay, ngoài bài hôm nay. Lỗi bỏ lỡ vẫn giữ và không tính ngày tốt.</small><button class="btn sm primary" id="mkallow">Cho làm bù</button></div>` : '') : '';
    return `${d.submitted ? `<div class="card hero ${d.baiBu ? 'hero-bu' : ''}"><small>${esc(d.tenBo)} · ${esc(d.chuDe)}</small><h2>${esc(d.diem)}/${esc(d.tongCau)} câu đúng <span class="chip ${d.dat ? 'okbg' : 'errbg'}">${d.dat ? 'Đạt' : 'Chưa đạt'}</span>${d.baiBu ? ' <span class="chip bubg">Làm bù</span>' : ''}</h2><p class="muted small">${d.baiBu ? 'Nộp bù lúc ' : 'Nộp lúc '}${esc(d.nopLuc)}</p></div>` : `<div class="card warn">Chưa nộp bài ngày này${d.chuDe ? ' · Chủ đề: ' + esc(d.chuDe) : ''}</div>${mkBox}`}
      ${qs}
      ${d.tuLuanHoi ? `<div class="card"><div class="qn">Tự luận</div><p class="qt">${esc(d.tuLuanHoi)}</p>${d.submitted ? `<div class="essay">${esc(d.tuLuan)}</div>` : ''}</div>` : ''}
      ${ck ? `<div class="card"><div class="qn">Tự đánh giá cam kết</div>${ck}</div>` : ''}
      ${d.submitted && !noChores && !d.baiBu ? `<div class="card"><div class="qn">🧹 Việc nhà con đã làm</div>${choresDayHtml(d.viecNha)}</div>` : ''}
      ${d.submitted && ((parent && has('ky_luat')) || d.nhanXet) ? `<div class="card"><div class="qn">Nhận xét của bố mẹ</div>${parent && has('ky_luat') ? `<textarea id="nx" rows="4" placeholder="Lời động viên hoặc góp ý cho con…">${esc(d.nhanXet)}</textarea><button class="btn primary" id="savenx">Lưu nhận xét</button>` : `<p>${esc(d.nhanXet)}</p><small class="muted">— ${esc(d.nguoiNhanXet)}</small>`}</div>` : ''}
      <div class="card"><h3>Vi phạm ngày này</h3>${vpListHtml(d.viPham || [], parent)}</div>`;
  }

  /* ===== BỐ MẸ ===== */
  SCREENS.p_today = async function () {
    const t = 'Hôm nay';
    const d = await load('ov', 'parent_overview', {}, t, () => SCREENS.p_today());
    if (d) drawParentToday(d);
  };

  function drawParentToday(ov) {
    const cards = Object.keys(ov.kids).map(k => {
      const s = ov.kids[k], h = s.homNay, today = s.days[s.ngayHienTai - 1];
      const todayVp = s.viPham.filter(v => v.ngayDuong === ov.today);
      const status = !s.dot ? `<p class="muted">Chưa chọn bộ câu hỏi.</p>`
        : s.ngayHienTai < 1 ? `<p class="muted">“${esc(s.dot.tenBo)}” bắt đầu ngày ${fmtDate(s.start)}</p>`
        : s.ngayHienTai > s.soNgay ? `<p class="muted">Đã xong “${esc(s.dot.tenBo)}”. Hãy chọn bộ mới.</p>`
        : h.daNop ? `<p class="okc"><b>✅ Đã nộp · ${h.diem}/${h.tongCau} đúng</b> · lúc ${esc(String(h.nopLuc).slice(11, 16))}</p>` : '<p class="errc"><b>⏳ Chưa nộp bài hôm nay</b></p>';
      return `<div class="card kid"><div class="row between"><h3>${esc(s.hoTen)}${s.hoTen !== KID[k] ? ` <small class="muted">(${KID[k]})</small>` : ''}</h3>${s.dot && s.ngayHienTai >= 1 && s.ngayHienTai <= s.soNgay ? `<span class="chip">Ngày ${s.ngayHienTai}/${s.soNgay}</span>` : ''}</div>
        ${s.dot ? `<p class="small muted">📚 ${esc(s.dot.tenBo)}</p>` : ''}
        ${!s.signed ? '<p class="warn small">Chưa ký cam kết</p>' : ''}${status}
        <div class="tiles"><div class="tile"><b>${s.stats.done}</b><small>Đã làm</small></div><div class="tile"><b>${s.stats.missed}</b><small>Bỏ lỡ</small></div><div class="tile"><b>${s.stats.tiLe}%</b><small>Đúng</small></div><div class="tile"><b>${s.viPham.filter(v => v.trangThai === 'cho').length}</b><small>Kỷ luật chờ</small></div></div>
        ${s.thuongCho ? `<p class="small okc"><b>🎁 ${s.thuongCho} khen thưởng chờ trao</b> – xem ở Toàn thời gian</p>` : ''}
        ${todayVp.length ? `<p class="small"><b>Vi phạm hôm nay:</b> ${todayVp.map(v => levelChip(v.muc) + ' ' + esc(v.noiDung)).join('<br>')}</p>` : ''}
        <div class="row gap">${(!s.dot || s.ngayHienTai > s.soNgay) && has('sua_cau_hoi') ? '<button class="btn sm primary" data-go-sets>Chọn bộ câu hỏi</button>' : ''}${today ? `<button class="btn sm" data-open="${k}" data-date="${today.ngayDuong}" data-n="${today.ngay}">Xem bài hôm nay</button>` : ''}<button class="btn sm ghost" data-all="${k}">Toàn thời gian ›</button>${canSchedule() ? `<button class="btn sm ghost" data-sched="${k}">📅 Ngày & giờ</button>` : ''}</div></div>`;
    }).join('');
    render('Hôm nay · ' + fmtDate(ov.today), (cards || '<div class="empty"><p>Tài khoản chưa được cấp quyền xem con nào.</p></div>') + (has('ky_luat') ? '<button class="btn primary block" data-act="addvp">＋ Ghi vi phạm</button>' : ''), { tab: 'p_today' });
    root.querySelectorAll('[data-open]').forEach(b => b.onclick = () => go('day', { con: b.dataset.open, ngayDuong: b.dataset.date, ngay: b.dataset.n, parent: true }));
    root.querySelectorAll('[data-all]').forEach(b => b.onclick = () => { mem.kid = b.dataset.all; go('p_all', {}, { tab: true }); });
    root.querySelectorAll('[data-go-sets]').forEach(b => b.onclick = () => go('sets', {}));
    root.querySelectorAll('[data-sched]').forEach(b => b.onclick = () => scheduleSheet(b.dataset.sched, ov.kids[b.dataset.sched].dot));
    bindVpActions('son');
  }

  SCREENS.p_all = async function () {
    const t = 'Toàn thời gian';
    const draw = ov => {
      const keys = Object.keys(ov.kids);
      if (!keys.length) return render(t, '<div class="empty"><p>Tài khoản chưa được cấp quyền xem con nào.</p></div>', { tab: 'p_all' });
      const k = keys.indexOf(mem.kid) >= 0 ? mem.kid : keys[0];
      const want = (mem.dot || {})[k];
      const seg = keys.length > 1 ? `<div class="seg wide">${keys.map(x => `<button data-kid="${x}" class="${x === k ? 'on' : ''}">${esc(ov.kids[x].hoTen)}</button>`).join('')}</div>` : '';
      const show = s => { drawSummary(t, s, true, 'p_all', seg); root.querySelectorAll('[data-kid]').forEach(b => b.onclick = () => { mem.kid = b.dataset.kid; draw(ov); }); };
      if (want && (!ov.kids[k].dot || ov.kids[k].dot.id !== want)) {
        load('dot_' + want, 'parent_summary', { con: k, phanBoId: want }, t, () => SCREENS.p_all()).then(x => { if (x) show(x); });
      } else show(ov.kids[k]);
    };
    const d = await load('ov', 'parent_overview', {}, t, () => SCREENS.p_all());
    if (d) draw(d);
  };

  function bindVpActions(con) {
    root.querySelectorAll('[data-vp]').forEach(b => b.onclick = async () => {
      b.disabled = true;
      try { await api('parent_setViolation', { id: b.dataset.vp, trangThai: b.dataset.st }); toast('Đã cập nhật.', 'ok'); mem.ov = null; reload(); }
      catch (e) { b.disabled = false; if (!(await guard(e))) toast(e.message, 'err'); }
    });
    const add = root.querySelector('[data-act=addvp]');
    if (add) add.onclick = () => addViolationSheet(scope().indexOf(mem.kid) >= 0 ? mem.kid : (scope().indexOf(con) >= 0 ? con : scope()[0]));
  }

  async function addViolationSheet(con) {
    let kl = mem.kl;
    if (!kl) { try { kl = mem.kl = (await api('parent_commitments')).kyLuat; } catch (e) { return toast(e.message, 'err'); } }
    const today = ((getCache('ov') || {}).d || {}).today || new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    const rid = uuid();
    sheet(`<h3>Ghi vi phạm</h3><form id="fv">
      <label class="field"><span>Con</span><select id="vc">${scope().map(k => `<option value="${k}" ${k === con ? 'selected' : ''}>${KID[k]}</option>`).join('')}</select></label>
      <label class="field"><span>Ngày</span><input id="vd" type="date" value="${today}" required></label>
      <label class="field"><span>Nội dung vi phạm</span><input id="vn" required minlength="3" placeholder="VD: Dùng điện thoại sau 22h"></label>
      <label class="field"><span>Mức kỷ luật</span><select id="vm">${kl.map(k => `<option value="${k.muc}">Mức ${k.muc} – ${esc(k.ten)}</option>`).join('')}</select></label>
      <p class="small muted" id="vbp"></p>
      <label class="field"><span>Ghi chú (không bắt buộc)</span><input id="vg"></label>
      <div class="row gap"><button type="button" class="btn ghost" data-close>Huỷ</button><button class="btn primary">Lưu</button></div></form>`, (el, close) => {
      const bp = () => { const k = kl.find(x => String(x.muc) === el.querySelector('#vm').value); el.querySelector('#vbp').textContent = k ? '➜ ' + k.bienPhap : ''; };
      el.querySelector('#vm').onchange = bp; bp();
      el.querySelector('#fv').onsubmit = async ev => {
        ev.preventDefault();
        const b = ev.target.querySelector('.primary'); b.disabled = true;
        try {
          await api('parent_addViolation', { requestId: rid, con: el.querySelector('#vc').value, ngayDuong: el.querySelector('#vd').value, noiDung: el.querySelector('#vn').value, muc: Number(el.querySelector('#vm').value), ghiChu: el.querySelector('#vg').value });
          close(); toast('Đã ghi vi phạm.', 'ok'); mem.ov = null; reload();
        } catch (e) { b.disabled = false; toast(e.message, 'err'); }
      };
    });
  }

  function bindParentDetail(d) {
    const mkAct = async (b, action, params, msg) => {
      b.disabled = true;
      try { await api(action, params); dropAll(); toast(msg, 'ok'); reload(); }
      catch (e) { b.disabled = false; if (!(await guard(e))) toast(e.message, 'err'); }
    };
    const ma = document.getElementById('mkallow');
    if (ma) ma.onclick = async () => { if (await confirmSheet('Cho con làm bù ngày ' + d.ngay + '?', 'Con làm được đến hết hôm nay, chỉ một lần. Lỗi bỏ lỡ vẫn giữ.', 'Cho làm bù')) mkAct(ma, 'parent_allowMakeup', { con: d.con, ngayDuong: d.ngayDuong }, 'Đã cho làm bù. Con sẽ thấy ở màn Bài hôm nay.'); };
    const mc = document.getElementById('mkcancel');
    if (mc) mc.onclick = () => mkAct(mc, 'parent_cancelMakeup', { id: d.lamBu.id }, 'Đã huỷ làm bù.');
    const btn = document.getElementById('savenx');
    if (btn) btn.onclick = async () => {
      btn.disabled = true;
      try { await api('parent_comment', { baiId: d.baiId, nhanXet: document.getElementById('nx').value }); toast('Đã lưu nhận xét.', 'ok'); }
      catch (e) { if (!(await guard(e))) toast(e.message, 'err'); }
      btn.disabled = false;
    };
    bindVpActions(d.con);
  }

  SCREENS.p_commit = async function () {
    const t = 'Tình trạng ký cam kết';
    const draw = c => {
      const kids = Object.keys(c.kids).map(k => { const x = c.kids[k]; return `<div class="card"><h3>${KID[k]}</h3>
        ${x.dot ? `<p class="small muted">Đợt ${fmtDate(x.dot.batDau)} → ${fmtDate(x.dot.ketThuc)} · ${esc(x.dot.tenBo)}<br>Bảng: <b>${esc(x.dot.tenBang || '—')}</b></p>
        <p class="${x.daKy ? 'okc' : 'errc'} small"><b>${x.daKy ? '✍️ Đã ký: ' + esc(x.hoTenKy) + ' · ' + esc(x.kyLuc) : 'Con chưa ký cam kết của đợt này'}</b></p>
        <ol class="ck">${x.camKet.map(ck => `<li>${esc(ck.noiDung)}${ck.kieu !== 'giu' ? ' – ' + ckTarget(ck) : ''} ${levelChip(ck.muc)}</li>`).join('')}</ol>
        ${x.mocThuong.length ? `<ul class="plain small">${x.mocThuong.map(m => `<li>🎁 <b>${esc(m.nhan)}:</b> ${esc(m.phanThuong)}</li>`).join('')}</ul>` : ''}` : '<p class="muted">Chưa có đợt nào.</p>'}</div>`; }).join('');
      render(t, `${kids}<div class="card"><h3>Các mức kỷ luật</h3><ul class="plain">${c.kyLuat.map(k => `<li>${levelChip(k.muc)} <b>${esc(k.ten)}:</b> ${esc(k.bienPhap)}</li>`).join('')}</ul></div>
        <p class="muted small">Sửa cam kết và mốc thưởng ở Quản lý → Bảng cam kết & khen thưởng. Tên và biện pháp của từng mức kỷ luật sửa ở Quản lý → Hình thức kỷ luật.</p>`, { tab: 'p_manage' });
    };
    const d = await load('commit', 'parent_commitments', {}, t, () => SCREENS.p_commit());
    if (d) { mem.kl = d.kyLuat; draw(d); }
  };

  /* ===== QUẢN LÝ ===== */
  function manageItems() {
    const m = [];
    if (has('xem') || has('sua_cau_hoi')) m.push(['sets', '📚', 'Bộ câu hỏi', has('sua_cau_hoi') ? 'Tạo bộ từ Excel, chọn bộ cho từng con, sửa, xoá bộ' : 'Xem bộ câu hỏi của các con']);
    if (has('xem') || has('sua_cau_hinh')) m.push(['commit_tables', '📝', 'Bảng cam kết & khen thưởng', has('sua_cau_hinh') ? 'Tạo bảng cam kết cho từng đợt, cam kết, mốc khen thưởng' : 'Xem các bảng cam kết và mốc khen thưởng']);
    if (has('xem') || has('sua_cau_hinh')) m.push(['levels', '⚖️', 'Hình thức kỷ luật', has('sua_cau_hinh') ? 'Sửa tên, biện pháp từng mức; thêm/bớt mức' : 'Xem các mức và biện pháp kỷ luật']);
    if (has('xem') || has('sua_cau_hinh')) m.push(['p_commit', '✍️', 'Tình trạng ký cam kết', 'Con đã ký bảng cam kết của đợt hiện tại chưa']);
    if (has('xem') || has('sua_cau_hinh')) m.push(['chores', '🧹', 'Danh mục việc nhà', 'Các việc nhà để con chọn khi ghi lại mỗi ngày']);
    if (has('sua_cau_hinh')) m.push(['config', '⏱️', 'Cấu hình chung', 'Giờ mở/đóng bài, tỉ lệ Đạt, kỷ luật tự động, phần thưởng, phiên đăng nhập']);
    if (has('quan_tri')) m.push(['accounts', '👥', 'Tài khoản & phân quyền', 'Tạo tài khoản, cấp quyền, chọn con được xem, khoá, đặt lại mật khẩu']);
    return m;
  }

  SCREENS.p_manage = function () {
    render('Quản lý', manageItems().map(m => `<button class="card menu" data-go="${m[0]}"><i>${m[1]}</i><div><b>${m[2]}</b><small>${m[3]}</small></div><span>›</span></button>`).join('') + `
      <p class="muted small center">Mọi thay đổi đều được ghi nhật ký: ai sửa, lúc nào, nội dung cũ và mới.</p>`, { tab: 'p_manage' });
    root.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go, {}));
  };

  /* ----- Bộ câu hỏi ----- */
  const tomorrow = () => { const d = new Date(Date.now() + 7 * 3600000 + 86400000); return d.toISOString().slice(0, 10); };

  SCREENS.sets = async function () {
    const t = 'Bộ câu hỏi';
    const draw = d => {
      const kidCards = Object.keys(d.kids).map(k => {
        const x = d.kids[k], cur = x.hienTai, up = x.sapToi;
        return `<div class="card kidset"><div class="row between"><h3>${esc(x.tenCon)}</h3><div class="row gap0">${canSchedule() && (cur || up || x.dots.length) ? `<button class="btn sm ghost" data-sched="${k}">📅 Ngày & giờ</button>` : ''}${d.canEdit ? `<button class="btn sm primary" data-assign="${k}">${cur || up ? 'Đổi bộ' : 'Chọn bộ'}</button>` : ''}</div></div>
          ${cur ? `<div class="dotline on"><b>Đang dùng:</b> ${esc(cur.tenBo)}<br><small class="muted">Ngày ${cur.ngayHienTai}/${cur.soNgay} · ${fmtDate(cur.batDau)} → ${fmtDate(cur.ketThuc)}<br>Cam kết: ${esc(cur.tenBang || '—')}${has('sua_cau_hinh') ? ` · <a href="#" data-chbang="${esc(cur.id)}" data-k="${k}">đổi bảng</a>` : ''}</small>${d.canEdit ? `<button class="btn sm ghost" data-stop="${esc(cur.id)}" data-name="${esc(cur.tenBo)}" data-k="${k}">Dừng</button>` : ''}</div>` : '<p class="muted small">Hiện không dùng bộ nào.</p>'}
          ${up ? `<div class="dotline"><b>Sắp tới:</b> ${esc(up.tenBo)}<br><small class="muted">Bắt đầu ${fmtDate(up.batDau)} · ${up.soNgay} ngày<br>Cam kết: ${esc(up.tenBang || '—')}${has('sua_cau_hinh') ? ` · <a href="#" data-chbang="${esc(up.id)}" data-k="${k}">đổi bảng</a>` : ''}</small>${d.canEdit ? `<button class="btn sm ghost" data-stop="${esc(up.id)}" data-name="${esc(up.tenBo)}" data-k="${k}" data-up="1">Huỷ</button>` : ''}</div>` : ''}</div>`;
      }).join('');
      const setCards = d.sets.map(x => `<div class="card set">
          <div class="row between"><b>${esc(x.ten)}</b><span class="chip">${x.soNgay} ngày · ${x.soCau} câu</span></div>
          ${x.moTa ? `<p class="small muted">${esc(x.moTa)}</p>` : ''}
          <p class="small">${x.suDung.map(s => `<span class="chip ${s.kieu === 'dang_dung' ? 'okbg' : ''}">${esc(s.tenCon)} ${s.kieu === 'dang_dung' ? 'đang dùng' : 'từ ' + fmtDate(s.batDau)}</span>`).join(' ') || '<span class="muted">Chưa giao cho con nào</span>'}</p>
          <div class="row gap"><button class="btn sm" data-open-set="${esc(x.id)}">Xem${d.canEdit ? ' / sửa' : ''}</button>
          ${d.canEdit ? `<button class="btn sm ghost" data-exp="${esc(x.id)}">⬇️ Excel</button><button class="btn sm ghost" data-ren="${esc(x.id)}">Đổi tên</button><button class="btn sm danger" data-del="${esc(x.id)}">Xoá</button>` : ''}</div></div>`).join('');
      render(t, `${kidCards}
        <h3 class="sec">Danh sách bộ</h3>
        ${d.canEdit ? `<div class="row gap"><button class="btn primary" id="newset">＋ Tạo bộ mới từ Excel</button><button class="btn ghost" id="tpl">⬇️ File mẫu</button></div>` : ''}
        ${setCards || '<div class="empty"><p>Chưa có bộ câu hỏi nào.</p></div>'}`, { tab: (stack[0] || {}).tab });
      root.querySelectorAll('[data-open-set]').forEach(b => b.onclick = () => go('set_detail', { boId: b.dataset.openSet }));
      root.querySelectorAll('[data-assign]').forEach(b => b.onclick = () => assignSheet(d, b.dataset.assign));
      root.querySelectorAll('[data-sched]').forEach(b => b.onclick = () => { const x = d.kids[b.dataset.sched]; scheduleSheet(b.dataset.sched, x.sapToi || x.hienTai || x.dots[0]); });
      root.querySelectorAll('[data-chbang]').forEach(b => b.onclick = async ev => {
        ev.preventDefault();
        let ct; try { ct = await api('parent_commitTables'); } catch (e) { return toast(e.message, 'err'); }
        const dot = [d.kids[b.dataset.k].hienTai, d.kids[b.dataset.k].sapToi].find(x => x && x.id === b.dataset.chbang);
        sheet(`<h3>Đổi bảng cam kết</h3><p class="small muted">${esc(KID[b.dataset.k])} · ${esc(dot.tenBo)}. Sau khi đổi, con phải ký lại bảng mới mới làm bài được.</p>
          <label class="field"><span>Bảng cam kết</span><select id="cbs">${ct.tables.map(x => `<option value="${esc(x.id)}" ${x.id === dot.bangId ? 'selected' : ''}>${esc(x.ten)}</option>`).join('')}</select></label>
          <div class="row gap"><button type="button" class="btn ghost" data-close>Huỷ</button><button class="btn primary" id="cbok">Đổi bảng</button></div>`, (el, close) => {
          el.querySelector('#cbok').onclick = async () => {
            try { await api('parent_setDotCommit', { phanBoId: dot.id, bangId: el.querySelector('#cbs').value }); close(); toast('Đã đổi bảng cam kết. Con cần ký lại.', 'ok'); mem.ov = null; SCREENS.sets(); }
            catch (e) { toast(e.message, 'err'); }
          };
        });
      });
      root.querySelectorAll('[data-stop]').forEach(b => b.onclick = async () => {
        const isUp = !!b.dataset.up;
        if (!(await confirmSheet(isUp ? 'Huỷ bộ sắp dùng?' : 'Dừng bộ đang dùng?', (isUp ? 'Huỷ' : 'Dừng') + ' “' + b.dataset.name + '” của ' + KID[b.dataset.k].toLowerCase() + '.' + (isUp ? '' : ' Nếu hôm nay con chưa nộp bài thì không bị tính bỏ lỡ hôm nay.'), isUp ? 'Huỷ bộ' : 'Dừng'))) return;
        try { await api('parent_stopAssign', { phanBoId: b.dataset.stop }); toast('Đã cập nhật.', 'ok'); mem.ov = null; SCREENS.sets(); }
        catch (e) { if (!(await guard(e))) toast(e.message, 'err'); }
      });
      root.querySelectorAll('[data-exp]').forEach(b => b.onclick = () => exportSet(b.dataset.exp, b));
      root.querySelectorAll('[data-ren]').forEach(b => b.onclick = () => renameSheet(d.sets.find(x => x.id === b.dataset.ren)));
      root.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
        const x = d.sets.find(y => y.id === b.dataset.del);
        if (!(await confirmSheet('Xoá “' + x.ten + '”?', x.daDung ? 'Bộ này đã có con làm bài: bộ sẽ được ẩn khỏi danh sách, kết quả cũ vẫn xem lại được.' : 'Bộ này chưa có ai làm: toàn bộ ' + x.soCau + ' câu hỏi sẽ bị xoá hẳn.', 'Xoá bộ'))) return;
        try { await api('parent_setDelete', { boId: x.id }); toast('Đã xoá bộ.', 'ok'); SCREENS.sets(); }
        catch (e) { if (!(await guard(e))) toast(e.message, 'err'); }
      });
      const ns = document.getElementById('newset'); if (ns) ns.onclick = () => go('set_import', { mode: 'tao' });
      const tp = document.getElementById('tpl'); if (tp) tp.onclick = () => downloadTemplate(tp);
    };
    const d = await load('sets', 'parent_sets', {}, t, () => SCREENS.sets());
    if (d) draw(d);
  };

  /* ----- Nút riêng: đổi ngày bắt đầu (từng con) và giờ mở/đóng bài (chung) ----- */
  function canSchedule() { return has('sua_cau_hoi') || has('sua_cau_hinh'); }
  async function scheduleSheet(con, dot) {
    const canDate = has('sua_cau_hoi') && dot && dot.boId;
    const canTime = has('sua_cau_hinh');
    let cfg = null;
    if (canTime) { try { cfg = await apiRaw('parent_configGet', {}); } catch (e) { return toast(e.message, 'err'); } }
    const val = k => ((cfg && cfg.items.find(i => i.khoa === k)) || {}).giaTri || '';
    const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    const isUp = !!dot && dot.trangThai === 'sap_toi';
    // Đợt sắp tới: hiện sẵn ngày đang đặt. Đợt đang chạy/đã xong: để trống – chọn ngày nào thì bắt đầu lại từ ngày đó.
    const defDate = isUp ? dot.batDau : '';
    sheet(`<h3>📅 Ngày & giờ – ${esc(KID[con])}</h3><form id="fsch">
      ${canDate ? `<div class="card flat"><p class="small muted">Bộ: <b>${esc(dot.tenBo)}</b>${dot.tenBang ? ' · Cam kết: ' + esc(dot.tenBang) : ''}<br>Hiện tại: ${isUp ? 'bắt đầu ' + fmtDate(dot.batDau) : fmtDate(dot.batDau) + ' → ' + fmtDate(dot.ketThuc)}</p>
        <label class="field"><span>Ngày bắt đầu (ngày 1)</span><input id="sd" type="date" min="${today}" value="${defDate}" placeholder="Chọn ngày"></label>
        <p class="small muted" id="sdn"></p></div>` : dot ? '' : `<p class="small muted">${esc(KID[con])} chưa có bộ câu hỏi – hãy dùng nút “Chọn bộ” ở Quản lý → Bộ câu hỏi.</p>`}
      ${canTime ? `<div class="card flat"><div class="row gap"><label class="field grow"><span>Giờ mở bài</span><input id="so" type="time" value="${esc(val('gio_mo_bai'))}"></label>
        <label class="field grow"><span>Giờ đóng bài</span><input id="sc" type="time" value="${esc(val('gio_dong_bai'))}"></label></div>
        <p class="small muted">Giờ mở/đóng bài áp dụng chung cho cả hai con. Ngoài khung giờ này con không làm bài được.</p></div>` : ''}
      <div class="row gap"><button type="button" class="btn ghost" data-close>Huỷ</button><button class="btn primary">Lưu</button></div></form>`, (el, close) => {
      const sd = el.querySelector('#sd');
      // So trực tiếp giá trị trong ô (iPhone không luôn báo sự kiện "change" cho ô ngày)
      const same = () => !sd || !sd.value || (isUp && sd.value === dot.batDau);
      const note = () => {
        if (!sd) return;
        const n = el.querySelector('#sdn');
        if (same()) { n.textContent = isUp ? 'Giữ nguyên ngày bắt đầu.' : 'Để trống nếu không đổi ngày. Chọn ngày để con bắt đầu lại từ ngày 1.'; return; }
        if (sd.value < today) { n.textContent = '⚠️ Ngày bắt đầu không được trước hôm nay.'; return; }
        n.textContent = isUp ? 'Dời ngày bắt đầu của đợt sắp tới sang ' + fmtDate(sd.value) + '.'
          : 'Con sẽ làm lại từ ngày 1 của bộ này kể từ ' + fmtDate(sd.value) + '. Đợt hiện tại kết thúc hôm trước đó, kết quả cũ vẫn xem được; con ký lại cam kết.';
      };
      if (sd) { ['input', 'change', 'blur'].forEach(ev => sd.addEventListener(ev, note)); note(); }
      el.querySelector('#fsch').onsubmit = async ev => {
        ev.preventDefault();
        const b = ev.target.querySelector('.primary'); b.disabled = true; b.textContent = 'Đang lưu…';
        const done = [];
        try {
          if (sd && !same()) {
            if (sd.value < today) throw new Error('Ngày bắt đầu không được trước hôm nay (' + fmtDate(today) + ').');
            if (!isUp && !(await confirmSheet('Bắt đầu lại từ ' + fmtDate(sd.value) + '?', 'Con sẽ làm lại từ ngày 1 của “' + dot.tenBo + '”.', 'Đồng ý'))) { b.disabled = false; b.textContent = 'Lưu'; return; }
            await api('parent_assign', { con, boId: dot.boId, bangId: dot.bangId, batDau: sd.value });
            done.push('ngày bắt đầu ' + fmtDate(sd.value));
          }
          if (canTime) {
            const values = {}, o = el.querySelector('#so').value, c = el.querySelector('#sc').value;
            if (o && o !== val('gio_mo_bai')) values.gio_mo_bai = o;
            if (c && c !== val('gio_dong_bai')) values.gio_dong_bai = c;
            if (Object.keys(values).length) { await api('parent_configSave', { values }); done.push('giờ làm bài ' + (o || val('gio_mo_bai')) + '–' + (c || val('gio_dong_bai'))); }
          }
          close();
          toast(done.length ? 'Đã lưu ' + done.join(', ') + '.' : 'Không có thay đổi.', 'ok');
          if (done.length) reload();
        } catch (e) { b.disabled = false; b.textContent = 'Lưu'; if (!(await guard(e))) toast(e.message, 'err'); }
      };
    });
  }

  async function assignSheet(d, con) {
    const x = d.kids[con], cur = x.hienTai;
    if (!d.sets.length) return toast('Chưa có bộ câu hỏi nào. Hãy tạo bộ trước.', 'err');
    let ct; try { ct = await api('parent_commitTables'); } catch (e) { return toast(e.message, 'err'); }
    if (!ct.tables.length) return toast('Chưa có bảng cam kết nào. Hãy tạo bảng cam kết trước.', 'err');
    const defBang = (x.sapToi || cur || {}).bangId || '';
    sheet(`<h3>Chọn bộ cho ${esc(x.tenCon.toLowerCase())}</h3><form id="fas">
      <label class="field"><span>Bộ câu hỏi</span><select id="asb">${d.sets.map(s => `<option value="${esc(s.id)}">${esc(s.ten)} (${s.soNgay} ngày)</option>`).join('')}</select></label>
      <label class="field"><span>Bảng cam kết của đợt này</span><select id="asc">${ct.tables.map(t => `<option value="${esc(t.id)}" ${t.id === defBang ? 'selected' : ''}>${esc(t.ten)}</option>`).join('')}</select></label>
      <label class="field"><span>Bắt đầu từ ngày</span><input id="asd" type="date" value="${tomorrow()}" min="${esc(d.today)}" required></label>
      <p class="small muted" id="asn"></p>
      <div class="row gap"><button type="button" class="btn ghost" data-close>Huỷ</button><button class="btn primary">Lưu</button></div></form>`, (el, close) => {
      const note = () => {
        const v = el.querySelector('#asd').value;
        el.querySelector('#asn').textContent = (cur ? '“' + cur.tenBo + '” sẽ kết thúc vào ngày trước ' + fmtDate(v) + '. ' : '') + (x.sapToi ? 'Bộ sắp tới “' + x.sapToi.tenBo + '” sẽ bị thay thế. ' : '') + 'Con sẽ ký bảng cam kết mới trước khi làm bài ngày đầu.';
      };
      el.querySelector('#asd').onchange = note; note();
      el.querySelector('#fas').onsubmit = async ev => {
        ev.preventDefault();
        const b = ev.target.querySelector('.primary'); b.disabled = true;
        try { await api('parent_assign', { con, boId: el.querySelector('#asb').value, bangId: el.querySelector('#asc').value, batDau: el.querySelector('#asd').value }); close(); toast('Đã chọn bộ cho ' + x.tenCon.toLowerCase() + '.', 'ok'); mem.ov = null; mem.sets = null; SCREENS.sets(); }
        catch (e) { b.disabled = false; toast(e.message, 'err'); }
      };
    });
  }

  function renameSheet(x) {
    sheet(`<h3>Đổi tên bộ</h3><form id="frn">
      <label class="field"><span>Tên bộ</span><input id="rnt" required minlength="2" maxlength="80" value="${esc(x.ten)}"></label>
      <label class="field"><span>Mô tả (không bắt buộc)</span><textarea id="rnm" rows="3" maxlength="300">${esc(x.moTa)}</textarea></label>
      <div class="row gap"><button type="button" class="btn ghost" data-close>Huỷ</button><button class="btn primary">Lưu</button></div></form>`, (el, close) => {
      el.querySelector('#frn').onsubmit = async ev => {
        ev.preventDefault();
        try { await api('parent_setRename', { boId: x.id, ten: el.querySelector('#rnt').value, moTa: el.querySelector('#rnm').value }); close(); toast('Đã đổi tên.', 'ok'); mem.sets = null; SCREENS.sets(); }
        catch (e) { toast(e.message, 'err'); }
      };
    });
  }

  SCREENS.set_detail = async function (a) {
    const t = 'Bộ câu hỏi';
    const d = await load('sets', 'parent_sets', {}, t, () => SCREENS.set_detail(a));
    if (!d) return;
    const x = d.sets.find(s => s.id === a.boId);
    if (!x) return render(t, '<div class="empty"><p>Bộ câu hỏi không còn tồn tại.</p></div>', { tab: stack[0].tab });
    const locked = {}; (x.ngayKhoa || []).forEach(n => { locked[n] = 1; });
    const cells = Array.from({ length: x.soNgay }, (_, i) => i + 1).map(n => `<button class="cell ${locked[n] ? 'g-lock' : ''}" data-sd="${n}"><b>${n}</b><small>${locked[n] ? '🔒' : ''}</small></button>`).join('');
    render(x.ten, `<div class="card"><b>${esc(x.ten)}</b>${x.moTa ? `<p class="small muted">${esc(x.moTa)}</p>` : ''}<p class="small">${x.soNgay} ngày · ${x.soCau} câu</p></div>
      ${d.canEdit ? '<button class="card menu" id="upd"><i>📥</i><div><b>Cập nhật bộ này từ Excel</b><small>Sửa hoặc thêm câu, thêm ngày. Ngày đã có con làm được giữ nguyên.</small></div><span>›</span></button>' : ''}
      <div class="card"><h3>Chọn ngày để ${d.canEdit ? 'xem hoặc sửa' : 'xem'}</h3><div class="grid30">${cells}</div>
      <p class="muted small">🔒 Ngày đã có con làm bài: chỉ xem, không sửa được để điểm cũ không bị sai.</p></div>`, { tab: stack[0].tab });
    root.querySelectorAll('[data-sd]').forEach(b => b.onclick = () => go('set_day', { boId: x.id, ngay: Number(b.dataset.sd) }));
    const up = document.getElementById('upd'); if (up) up.onclick = () => go('set_import', { mode: 'cap_nhat', boId: x.id, ten: x.ten });
  };

  SCREENS.set_day = async function (a) {
    const t = 'Ngày ' + a.ngay;
    const d = await load('sd_' + a.boId + '_' + a.ngay, 'parent_setDay', { boId: a.boId, ngay: a.ngay }, t, () => SCREENS.set_day(a));
    if (!d) return;
    const canEdit = has('sua_cau_hoi') && !d.khoa;
    const ro = canEdit ? '' : 'disabled';
    const nav = `<div class="row between daynav">${d.ngay > 1 ? `<button class="btn sm ghost" data-nav="-1">‹ Ngày ${d.ngay - 1}</button>` : '<span></span>'}<span class="muted small">${esc(d.tenBo)}</span>${d.ngay < d.soNgay ? `<button class="btn sm ghost" data-nav="1">Ngày ${d.ngay + 1} ›</button>` : '<span></span>'}</div>`;
    let n = 0;
    const qs = d.cauHoi.map(q => q.loai === 'tn' ? `<div class="card q edit" data-id="${esc(q.id)}"><div class="qn">Câu ${++n} – trắc nghiệm</div>
        <textarea data-f="cauHoi" rows="3" ${ro}>${esc(q.cauHoi)}</textarea>
        ${['A', 'B', 'C', 'D'].map(k => `<div class="optedit ${q.dapAn === k ? 'right' : ''}"><button type="button" class="pick" data-pick="${k}" ${ro} aria-label="Đáp án đúng ${k}">${k}</button><textarea data-f="${k}" rows="2" ${ro}>${esc(q[k])}</textarea></div>`).join('')}
        <p class="muted small">Bấm vào chữ cái để chọn đáp án đúng (đang chọn: <b data-ans>${esc(q.dapAn)}</b>).</p></div>`
      : `<div class="card q edit" data-id="${esc(q.id)}"><div class="qn">Câu ${++n} – tự luận</div><textarea data-f="cauHoi" rows="4" ${ro}>${esc(q.cauHoi)}</textarea></div>`).join('');
    render('Ngày ' + d.ngay + '/' + d.soNgay, `${nav}
      ${d.khoa ? '<div class="card warn">🔒 Đã có con làm bài ngày này nên chỉ xem được, không sửa được.</div>' : ''}
      <div class="card"><label class="field"><span>Chủ đề của ngày</span><input id="cd" value="${esc(d.chuDe)}" ${ro}></label></div>
      ${qs}
      ${canEdit ? '<button class="btn primary block big" id="savebank">Lưu ngày ' + d.ngay + '</button>' : ''}`, { tab: stack[0].tab });
    root.querySelectorAll('[data-nav]').forEach(b => b.onclick = () => { const st = stack[stack.length - 1]; st.args = { boId: a.boId, ngay: d.ngay + Number(b.dataset.nav) }; SCREENS.set_day(st.args); });
    root.querySelectorAll('.q.edit').forEach(card => card.addEventListener('click', e => {
      const p = e.target.closest('[data-pick]'); if (!p || p.disabled) return;
      card.querySelectorAll('.optedit').forEach(o => o.classList.toggle('right', o.querySelector('[data-pick]') === p));
      card.querySelector('[data-ans]').textContent = p.dataset.pick;
    }));
    const sb = document.getElementById('savebank');
    if (sb) sb.onclick = async () => {
      const items = Array.from(root.querySelectorAll('.q.edit')).map(c => {
        const o = { id: c.dataset.id };
        c.querySelectorAll('[data-f]').forEach(f => { o[f.dataset.f] = f.value; });
        const ans = c.querySelector('[data-ans]'); if (ans) o.dapAn = ans.textContent;
        return o;
      });
      sb.disabled = true; sb.textContent = 'Đang lưu…';
      try {
        const r = await api('parent_setDaySave', { boId: a.boId, ngay: d.ngay, chuDe: document.getElementById('cd').value, cauHoi: items });
        toast(r.soCauDaSua ? 'Đã lưu ' + r.soCauDaSua + ' câu.' : 'Không có thay đổi.', 'ok');
      } catch (e) { if (!(await guard(e))) toast(e.message, 'err'); }
      sb.disabled = false; sb.textContent = 'Lưu ngày ' + d.ngay;
    };
  };

  /* ----- Bảng cam kết & khen thưởng ----- */
  const KIEU_CK = { giu: 'Giữ / không giữ', toi_da: 'Tối đa (số)', toi_thieu: 'Tối thiểu (số)' };
  const KIEU_MOC = { lien_tiep: 'Ngày tốt liên tiếp', tong: 'Tổng số ngày tốt trong đợt' };

  SCREENS.commit_tables = async function () {
    const t = 'Bảng cam kết & khen thưởng';
    const d = await load('ct', 'parent_commitTables', {}, t, () => SCREENS.commit_tables());
    if (!d) return;
    const cards = d.tables.map(x => `<div class="card set">
        <div class="row between"><b>${esc(x.ten)}</b><span class="chip">${x.camKet.filter(i => i.active).length} cam kết · ${x.mocThuong.filter(m => m.active).length} mốc thưởng</span></div>
        ${x.moTa ? `<p class="small muted">${esc(x.moTa)}</p>` : ''}
        <p class="small">${x.suDung.map(s => `<span class="chip ${s.kieu === 'dang_dung' ? 'okbg' : ''}">${esc(s.tenCon)} ${s.kieu === 'dang_dung' ? 'đang dùng' : 'từ ' + fmtDate(s.batDau)}</span>`).join(' ') || '<span class="muted">Chưa dùng cho đợt nào</span>'}</p>
        <div class="row gap"><button class="btn sm" data-open-ct="${esc(x.id)}">Xem${d.canEdit ? ' / sửa' : ''}</button>
        ${d.canEdit ? `<button class="btn sm ghost" data-copy-ct="${esc(x.id)}">Nhân bản</button><button class="btn sm danger" data-del-ct="${esc(x.id)}">Xoá</button>` : ''}</div></div>`).join('');
    render(t, `<p class="small muted">Mỗi đợt của con dùng một bảng cam kết. Khi bắt đầu đợt mới hoặc đổi bảng, con phải ký lại. Mốc khen thưởng tự được ghi nhận khi con đạt; bố mẹ bấm “Đã trao” sau khi trao.</p>
      ${d.canEdit ? '<button class="btn primary block" id="newct">＋ Tạo bảng cam kết mới</button>' : ''}${cards || '<div class="empty"><p>Chưa có bảng cam kết nào.</p></div>'}`, { tab: stack[0].tab });
    root.querySelectorAll('[data-open-ct]').forEach(b => b.onclick = () => go('commit_table', { id: b.dataset.openCt }));
    root.querySelectorAll('[data-copy-ct]').forEach(b => b.onclick = () => tableSheet(d, null, b.dataset.copyCt));
    root.querySelectorAll('[data-del-ct]').forEach(b => b.onclick = async () => {
      const x = d.tables.find(y => y.id === b.dataset.delCt);
      if (!(await confirmSheet('Xoá “' + x.ten + '”?', 'Các đợt cũ đã ký vẫn giữ bản cam kết lúc ký.', 'Xoá bảng'))) return;
      try { await api('parent_commitTableDelete', { id: x.id }); toast('Đã xoá bảng.', 'ok'); SCREENS.commit_tables(); }
      catch (e) { if (!(await guard(e))) toast(e.message, 'err'); }
    });
    const nb = document.getElementById('newct'); if (nb) nb.onclick = () => tableSheet(d, null, '');
  };

  function tableSheet(d, x, copyFrom) {
    const isNew = !x;
    const src = copyFrom ? d.tables.find(t => t.id === copyFrom) : null;
    sheet(`<h3>${isNew ? 'Tạo bảng cam kết' : 'Đổi tên bảng'}</h3><form id="ftb">
      <label class="field"><span>Tên bảng (ví dụ: Cam kết con trai – đợt 2)</span><input id="tbn" required minlength="2" maxlength="80" value="${esc(x ? x.ten : src ? src.ten + ' (bản sao)' : '')}"></label>
      <label class="field"><span>Mô tả (không bắt buộc)</span><textarea id="tbm" rows="2" maxlength="300">${esc(x ? x.moTa : src ? src.moTa : '')}</textarea></label>
      ${isNew ? `<label class="field"><span>Bắt đầu từ</span><select id="tbc"><option value="">Bảng trống</option>${d.tables.map(t => `<option value="${esc(t.id)}" ${t.id === copyFrom ? 'selected' : ''}>Sao chép “${esc(t.ten)}”</option>`).join('')}</select></label>` : ''}
      <div class="row gap"><button type="button" class="btn ghost" data-close>Huỷ</button><button class="btn primary">Lưu</button></div></form>`, (el, close) => {
      el.querySelector('#ftb').onsubmit = async ev => {
        ev.preventDefault();
        const b = ev.target.querySelector('.primary'); b.disabled = true;
        try {
          const r = await api('parent_commitTableSave', { id: x ? x.id : '', ten: el.querySelector('#tbn').value, moTa: el.querySelector('#tbm').value, copyFrom: isNew ? el.querySelector('#tbc').value : '' });
          close(); toast('Đã lưu.', 'ok');
          if (isNew) go('commit_table', { id: r.id }); else reload();
        } catch (e) { b.disabled = false; toast(e.message, 'err'); }
      };
    });
  }

  SCREENS.commit_table = async function (a) {
    const t = 'Bảng cam kết';
    const d = await load('ct', 'parent_commitTables', {}, t, () => SCREENS.commit_table(a));
    if (!d) return;
    const x = d.tables.find(y => y.id === a.id);
    if (!x) return render(t, '<div class="empty"><p>Bảng cam kết không còn tồn tại.</p></div>', { tab: stack[0].tab });
    const ed = d.canEdit;
    const items = x.camKet.map(i => `<div class="ckrow ${i.active ? '' : 'off'}"><p>${esc(i.noiDung)}</p>
      <div class="row between"><small>${ckTarget(i)} ${levelChip(i.muc)} ${i.active ? '' : '<span class="chip">Đang tắt</span>'}</small>${ed ? `<button class="btn sm ghost" data-ei="${esc(i.id)}">Sửa</button>` : ''}</div></div>`).join('');
    const mocs = x.mocThuong.map(m => `<div class="ckrow ${m.active ? '' : 'off'}"><p>🎁 <b>${esc(m.nhan)}</b></p>
      <div class="row between"><small>${esc(m.phanThuong)} ${m.active ? '' : '<span class="chip">Đang tắt</span>'}</small>${ed ? `<button class="btn sm ghost" data-em="${esc(m.id)}">Sửa</button>` : ''}</div></div>`).join('');
    render(x.ten, `<div class="card"><div class="row between"><b>${esc(x.ten)}</b>${ed ? '<button class="btn sm ghost" id="ren">Đổi tên</button>' : ''}</div>${x.moTa ? `<p class="small muted">${esc(x.moTa)}</p>` : ''}
        ${x.suDung.length ? `<p class="small warn">Đang dùng cho ${esc(x.suDung.map(s => s.tenCon).join(', '))}. Thay đổi áp dụng cho các ngày tiếp theo; bản con đã ký vẫn được lưu nguyên.</p>` : ''}</div>
      <div class="card"><h3>Cam kết</h3>${items || '<p class="muted">Chưa có cam kết nào.</p>'}${ed ? '<button class="btn block" id="addi">＋ Thêm cam kết</button>' : ''}</div>
      <div class="card"><h3>Mốc khen thưởng</h3><p class="small muted">“Ngày tốt” = nộp bài, Đạt, không có vi phạm (vi phạm được miễn thì không tính).</p>${mocs || '<p class="muted">Chưa có mốc nào.</p>'}${ed ? '<button class="btn block" id="addm">＋ Thêm mốc khen thưởng</button>' : ''}</div>
      <div class="card"><div class="row between"><h3>Mức kỷ luật (dùng chung)</h3>${ed ? '<button class="btn sm ghost" id="edlv">Sửa</button>' : ''}</div><ul class="plain">${d.kyLuat.map(k => `<li>${levelChip(k.muc)} <b>${esc(k.ten)}:</b> ${esc(k.bienPhap)}</li>`).join('')}</ul></div>`, { tab: stack[0].tab });
    const el = document.getElementById('edlv'); if (el) el.onclick = () => go('levels', {});
    if (!ed) return;
    document.getElementById('ren').onclick = () => tableSheet(d, x, '');
    document.getElementById('addi').onclick = () => itemSheet(d, x, null);
    document.getElementById('addm').onclick = () => mocSheet(x, null);
    root.querySelectorAll('[data-ei]').forEach(b => b.onclick = () => itemSheet(d, x, x.camKet.find(i => i.id === b.dataset.ei)));
    root.querySelectorAll('[data-em]').forEach(b => b.onclick = () => mocSheet(x, x.mocThuong.find(m => m.id === b.dataset.em)));
  };

  function itemSheet(d, x, it) {
    it = it || { noiDung: '', kieu: 'giu', mucTieu: '', donVi: 'phút', muc: 1, active: true };
    sheet(`<h3>${it.id ? 'Sửa cam kết' : 'Thêm cam kết'}</h3><form id="fi">
      <label class="field"><span>Nội dung</span><textarea id="in" rows="3" required minlength="5" maxlength="300">${esc(it.noiDung)}</textarea></label>
      <label class="field"><span>Cách con tự đánh giá mỗi ngày</span><select id="ik">${Object.keys(KIEU_CK).map(k => `<option value="${k}" ${it.kieu === k ? 'selected' : ''}>${KIEU_CK[k]}</option>`).join('')}</select></label>
      <div id="inum" class="row gap" ${it.kieu === 'giu' ? 'hidden' : ''}><label class="field grow"><span>Mục tiêu</span><input id="imt" type="number" inputmode="numeric" min="0" max="1440" value="${esc(it.mucTieu)}"></label>
        <label class="field grow"><span>Đơn vị</span><input id="idv" maxlength="20" value="${esc(it.donVi || 'phút')}"></label></div>
      <label class="field"><span>Mức kỷ luật khi không giữ</span><select id="il">${d.kyLuat.map(k => `<option value="${k.muc}" ${k.muc === it.muc ? 'selected' : ''}>Mức ${k.muc} – ${esc(k.ten)}</option>`).join('')}</select></label>
      <label class="check"><input type="checkbox" id="ia" ${it.active ? 'checked' : ''}> Đang áp dụng</label>
      <div class="row gap"><button type="button" class="btn ghost" data-close>Huỷ</button><button class="btn primary">Lưu</button></div></form>`, (el, close) => {
      el.querySelector('#ik').onchange = () => { el.querySelector('#inum').hidden = el.querySelector('#ik').value === 'giu'; };
      el.querySelector('#fi').onsubmit = async ev => {
        ev.preventDefault();
        const b = ev.target.querySelector('.primary'); b.disabled = true;
        try {
          await api('parent_commitItemSave', { bangId: x.id, id: it.id || '', noiDung: el.querySelector('#in').value, kieu: el.querySelector('#ik').value, mucTieu: el.querySelector('#imt').value, donVi: el.querySelector('#idv').value, mucKyLuat: Number(el.querySelector('#il').value), active: el.querySelector('#ia').checked });
          close(); toast('Đã lưu cam kết.', 'ok'); reload();
        } catch (e) { b.disabled = false; toast(e.message, 'err'); }
      };
    });
  }

  function mocSheet(x, m) {
    m = m || { kieu: 'lien_tiep', soNgay: 7, phanThuong: '', active: true };
    sheet(`<h3>${m.id ? 'Sửa mốc khen thưởng' : 'Thêm mốc khen thưởng'}</h3><form id="fm">
      <label class="field"><span>Loại mốc</span><select id="mk">${Object.keys(KIEU_MOC).map(k => `<option value="${k}" ${m.kieu === k ? 'selected' : ''}>${KIEU_MOC[k]}</option>`).join('')}</select></label>
      <label class="field"><span>Số ngày</span><input id="mn" type="number" inputmode="numeric" min="1" max="100" required value="${esc(m.soNgay)}"></label>
      <label class="field"><span>Phần thưởng</span><textarea id="mp" rows="2" required maxlength="300" placeholder="VD: Cả nhà đi ăn kem">${esc(m.phanThuong)}</textarea></label>
      <label class="check"><input type="checkbox" id="ma" ${m.active ? 'checked' : ''}> Đang áp dụng</label>
      <div class="row gap"><button type="button" class="btn ghost" data-close>Huỷ</button><button class="btn primary">Lưu</button></div></form>`, (el, close) => {
      el.querySelector('#fm').onsubmit = async ev => {
        ev.preventDefault();
        const b = ev.target.querySelector('.primary'); b.disabled = true;
        try {
          await api('parent_mocSave', { bangId: x.id, id: m.id || '', kieu: el.querySelector('#mk').value, soNgay: Number(el.querySelector('#mn').value), phanThuong: el.querySelector('#mp').value, active: el.querySelector('#ma').checked });
          close(); toast('Đã lưu mốc khen thưởng.', 'ok'); reload();
        } catch (e) { b.disabled = false; toast(e.message, 'err'); }
      };
    });
  }

  /* ----- Hình thức kỷ luật ----- */
  SCREENS.levels = async function () {
    const t = 'Hình thức kỷ luật';
    const d = await load('ct', 'parent_commitTables', {}, t, () => SCREENS.levels());
    if (!d) return;
    const ed = has('sua_cau_hinh');
    let list = d.kyLuat.map(k => ({ ten: k.ten, bienPhap: k.bienPhap }));
    const draw = () => {
      render(t, `<p class="small muted">Mức càng cao càng nghiêm. Mỗi cam kết, việc bỏ lỡ bài và điểm thấp được gắn với một mức. Vi phạm đã ghi trước đó giữ nguyên biện pháp lúc ghi.</p>
        ${list.map((k, i) => `<div class="card lvcard lv${Math.min(i + 1, 3)}"><div class="row between"><span>${levelChip(i + 1)}</span>${ed && i === list.length - 1 && list.length > 1 ? `<button class="btn sm danger" data-rm="${i}">Xoá mức này</button>` : ''}</div>
          ${ed ? `<label class="field"><span>Tên hình thức</span><input data-lt="${i}" maxlength="60" value="${esc(k.ten)}"></label>
          <label class="field"><span>Biện pháp cụ thể</span><textarea data-lb="${i}" rows="3" maxlength="500">${esc(k.bienPhap)}</textarea></label>` : `<p><b>${esc(k.ten)}</b></p><p class="small">${esc(k.bienPhap)}</p>`}</div>`).join('')}
        ${ed ? `${list.length < 6 ? '<button class="btn block" id="addlv">＋ Thêm mức ' + (list.length + 1) + '</button>' : ''}<button class="btn primary block big" id="savelv">Lưu các mức kỷ luật</button>` : ''}`, { tab: stack[0].tab });
      if (!ed) return;
      root.querySelectorAll('[data-lt]').forEach(i => i.oninput = () => { list[+i.dataset.lt].ten = i.value; });
      root.querySelectorAll('[data-lb]').forEach(i => i.oninput = () => { list[+i.dataset.lb].bienPhap = i.value; });
      const ad = document.getElementById('addlv'); if (ad) ad.onclick = () => { list.push({ ten: '', bienPhap: '' }); draw(); window.scrollTo(0, document.body.scrollHeight); };
      root.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => {
        if (!(await confirmSheet('Xoá mức ' + list.length + '?', 'Chỉ xoá được khi không còn cam kết hay cấu hình nào dùng mức này. Bấm Lưu để áp dụng.', 'Xoá'))) return;
        list.pop(); draw();
      });
      document.getElementById('savelv').onclick = async ev => {
        const b = ev.target; b.disabled = true; b.textContent = 'Đang lưu…';
        try { const r = await api('parent_levelsSave', { levels: list }); mem.kl = r.kyLuat; toast('Đã lưu ' + r.kyLuat.length + ' mức kỷ luật.', 'ok'); list = r.kyLuat.map(k => ({ ten: k.ten, bienPhap: k.bienPhap })); draw(); }
        catch (e) { b.disabled = false; b.textContent = 'Lưu các mức kỷ luật'; if (!(await guard(e))) toast(e.message, 'err'); }
      };
    };
    draw();
  };

  /* ----- Danh mục việc nhà ----- */
  SCREENS.chores = async function () {
    const t = 'Danh mục việc nhà';
    const dd = await load('chores', 'parent_chores', {}, t, () => SCREENS.chores());
    if (!dd) return;
    const list = dd.list;
    const ed = has('sua_cau_hinh');
    render(t, `<p class="small muted">Các con chọn những việc đã làm mỗi ngày từ danh mục này, và ghi thêm việc khác nếu có.</p>
      <div class="card">${list.map(c => `<div class="ckrow ${c.active ? '' : 'off'}"><div class="row between"><span>🧹 ${esc(c.ten)} ${c.active ? '' : '<span class="chip">Đang tắt</span>'}</span>${ed ? `<button class="btn sm ghost" data-ch="${esc(c.id)}">Sửa</button>` : ''}</div></div>`).join('')}
      ${ed ? '<button class="btn block" id="addch">＋ Thêm việc</button>' : ''}</div>`, { tab: stack[0].tab });
    const open = c => sheet(`<h3>${c ? 'Sửa việc nhà' : 'Thêm việc nhà'}</h3><form id="fch">
        <label class="field"><span>Tên việc</span><input id="chn" required minlength="2" maxlength="80" value="${esc(c ? c.ten : '')}"></label>
        ${c ? `<label class="check"><input type="checkbox" id="cha" ${c.active ? 'checked' : ''}> Đang dùng</label>` : ''}
        <div class="row gap"><button type="button" class="btn ghost" data-close>Huỷ</button><button class="btn primary">Lưu</button></div></form>`, (el, close) => {
      el.querySelector('#fch').onsubmit = async ev => {
        ev.preventDefault();
        try { await api('parent_choreSave', { id: c ? c.id : '', ten: el.querySelector('#chn').value, active: c ? el.querySelector('#cha').checked : true }); close(); toast('Đã lưu.', 'ok'); reload(); }
        catch (e) { toast(e.message, 'err'); }
      };
    });
    root.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => open(list.find(c => c.id === b.dataset.ch)));
    const ad = document.getElementById('addch'); if (ad) ad.onclick = () => open(null);
  };

  SCREENS.config = async function () {
    const t = 'Cấu hình chung';
    const c = await load('cfg', 'parent_configGet', {}, t, () => SCREENS.config());
    if (!c) return;
    const field = it => {
      const id = 'cf_' + it.khoa;
      if (it.kind === 'level') return `<label class="field"><span>${esc(it.label)}</span><select id="${id}">${c.kyLuat.map(k => `<option value="${k.muc}" ${String(k.muc) === it.giaTri ? 'selected' : ''}>Mức ${k.muc} – ${esc(k.ten)}</option>`).join('')}</select></label>`;
      const type = it.kind === 'date' ? 'date' : it.kind === 'time' ? 'time' : it.kind === 'int' ? 'number' : 'text';
      return `<label class="field"><span>${esc(it.label)}</span><input id="${id}" type="${type}" ${it.kind === 'int' ? `inputmode="numeric" min="${it.min}" max="${it.max}"` : ''} value="${esc(it.giaTri)}" required></label>`;
    };
    render(t, `<form class="card" id="fcf">${c.items.map(field).join('')}
      <p class="small muted">Ngày bắt đầu và bộ câu hỏi của từng con chọn ở Quản lý → Bộ câu hỏi.</p>
      <button class="btn primary block">Lưu cấu hình</button></form>`, { tab: 'p_manage' });
    document.getElementById('fcf').onsubmit = async ev => {
      ev.preventDefault();
      const old = {}; c.items.forEach(it => { old[it.khoa] = it.giaTri; });
      const values = {}; c.items.forEach(it => { const v = document.getElementById('cf_' + it.khoa).value; if (v !== old[it.khoa]) values[it.khoa] = v; });
      if (!Object.keys(values).length) return toast('Không có thay đổi.');
      const b = ev.target.querySelector('button'); b.disabled = true;
      try { const r = await api('parent_configSave', { values }); toast('Đã lưu ' + r.soMucDaSua + ' mục.', 'ok'); mem.ov = null; SCREENS.config(); }
      catch (e) { b.disabled = false; if (!(await guard(e))) toast(e.message, 'err'); }
    };
  };

  /* ===== TÀI KHOẢN & PHÂN QUYỀN (ADMIN) ===== */
  SCREENS.accounts = async function () {
    const t = 'Tài khoản & phân quyền';
    const d = await load('acc', 'admin_users', {}, t, () => SCREENS.accounts());
    if (!d) return;
    const card = x => `<button class="card acc ${x.active ? '' : 'off'}" data-acc="${esc(x.id)}">
      <div class="row between"><b>${esc(x.hoTen)}</b><span class="chip">${x.vaiTro === 'child' ? 'Con' : x.quyen.indexOf('quan_tri') >= 0 ? 'Admin' : 'Người lớn'}</span></div>
      <small class="muted">@${esc(x.username)}${x.active ? '' : ' · ĐÃ KHOÁ'}</small>
      <p class="small">${x.vaiTro === 'child' ? 'Làm bài của: <b>' + esc(KID[x.con] || x.con) + '</b>' : 'Xem: <b>' + esc(x.phamVi.map(k => KID[k]).join(', ') || '—') + '</b><br>' + x.quyen.map(q => `<span class="chip q">${esc(PERM_LABEL[q] || q)}</span>`).join(' ')}</p></button>`;
    render(t, `<button class="btn primary block" id="addacc">＋ Thêm tài khoản</button>${d.users.map(card).join('')}
      <p class="muted small">Đổi quyền hoặc khoá tài khoản có hiệu lực ngay ở lần bấm tiếp theo của người đó, không cần đăng xuất.</p>`, { tab: 'p_manage' });
    document.getElementById('addacc').onclick = () => accountSheet(d, null);
    root.querySelectorAll('[data-acc]').forEach(b => b.onclick = () => accountSheet(d, d.users.find(x => x.id === b.dataset.acc)));
  };

  function accountSheet(d, x) {
    const isNew = !x;
    x = x || { vaiTro: 'parent', quyen: ['xem'], phamVi: Object.keys(KID), active: true, con: 'son' };
    const perms = Object.keys(d.perms).map(k => `<label class="check"><input type="checkbox" name="q" value="${k}" ${x.quyen.indexOf(k) >= 0 ? 'checked' : ''}> <span><b>${esc(PERM_LABEL[k] || k)}</b><br><small class="muted">${esc(d.perms[k])}</small></span></label>`).join('');
    const kids = Object.keys(d.children).map(k => `<label class="check inline"><input type="checkbox" name="s" value="${k}" ${x.phamVi.indexOf(k) >= 0 ? 'checked' : ''}> ${esc(d.children[k])}</label>`).join('');
    sheet(`<h3>${isNew ? 'Thêm tài khoản' : 'Sửa tài khoản @' + esc(x.username)}</h3><form id="fa">
      ${isNew ? `<label class="field"><span>Tên đăng nhập (chữ thường không dấu, số)</span><input id="au" autocapitalize="none" required pattern="[a-z0-9_.]{3,30}" placeholder="vd: banoi"></label>` : ''}
      <label class="field"><span>Họ tên hiển thị</span><input id="an" required value="${esc(x.hoTen || '')}"></label>
      <div class="field"><span>Vai trò</span><div class="seg"><button type="button" data-role="parent" class="${x.vaiTro === 'parent' ? 'on' : ''}">Người lớn</button><button type="button" data-role="child" class="${x.vaiTro === 'child' ? 'on' : ''}">Con</button></div></div>
      <div id="r-child" ${x.vaiTro === 'child' ? '' : 'hidden'}><label class="field"><span>Tài khoản này làm bài của</span><select id="ac">${Object.keys(d.children).map(k => `<option value="${k}" ${x.con === k ? 'selected' : ''}>${esc(d.children[k])}</option>`).join('')}</select></label></div>
      <div id="r-parent" ${x.vaiTro === 'parent' ? '' : 'hidden'}>
        <div class="field"><span>Được xem con nào</span><div class="row gap">${kids}</div></div>
        <div class="field"><span>Quyền</span>${perms}</div></div>
      ${isNew ? pwField('ap', 'Mật khẩu ban đầu (tối thiểu 8 ký tự)', 'new-password') : ''}
      <label class="check"><input type="checkbox" id="aa" ${x.active ? 'checked' : ''}> Đang hoạt động (bỏ chọn để khoá)</label>
      <div class="row gap"><button type="button" class="btn ghost" data-close>Huỷ</button><button class="btn primary">Lưu</button></div>
      ${isNew ? '' : `<hr><h3>Đặt lại mật khẩu</h3>${pwField('arp', 'Mật khẩu mới', 'new-password')}<button type="button" class="btn block" id="arb">Đặt lại mật khẩu</button>`}
      </form>`, (el, close) => {
      let role = x.vaiTro;
      el.querySelectorAll('[data-role]').forEach(b => b.onclick = () => {
        role = b.dataset.role;
        el.querySelectorAll('[data-role]').forEach(y => y.classList.toggle('on', y === b));
        el.querySelector('#r-child').hidden = role !== 'child'; el.querySelector('#r-parent').hidden = role !== 'parent';
      });
      const arb = el.querySelector('#arb');
      if (arb) arb.onclick = async () => {
        const pw = el.querySelector('#arp').value;
        if (pw.length < 8) return toast('Mật khẩu tối thiểu 8 ký tự.', 'err');
        arb.disabled = true;
        try { await api('admin_resetPassword', { id: x.id, newPassword: pw }); el.querySelector('#arp').value = ''; toast('Đã đặt lại mật khẩu cho @' + x.username + '.', 'ok'); }
        catch (e) { toast(e.message, 'err'); }
        arb.disabled = false;
      };
      el.querySelector('#fa').onsubmit = async ev => {
        ev.preventDefault();
        const p = { id: isNew ? '' : x.id, hoTen: el.querySelector('#an').value, vaiTro: role, active: el.querySelector('#aa').checked };
        if (isNew) { p.username = el.querySelector('#au').value.trim().toLowerCase(); p.password = el.querySelector('#ap').value; }
        if (role === 'child') p.con = el.querySelector('#ac').value;
        else { p.quyen = Array.from(el.querySelectorAll('[name=q]:checked')).map(i => i.value); p.phamVi = Array.from(el.querySelectorAll('[name=s]:checked')).map(i => i.value); }
        const b = ev.target.querySelector('.primary'); b.disabled = true;
        try { await api('admin_saveUser', p); close(); toast(isNew ? 'Đã tạo tài khoản @' + p.username + '.' : 'Đã lưu.', 'ok'); SCREENS.accounts(); }
        catch (e) { b.disabled = false; toast(e.message, 'err'); }
      };
    });
  }

  /* ===== NHẬP / XUẤT FILE EXCEL ===== */
  const XLSX_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
  function loadXlsx() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    return new Promise((res, rej) => {
      const sc = document.createElement('script'); sc.src = XLSX_URL; sc.async = true;
      sc.onload = () => window.XLSX ? res(window.XLSX) : rej(new Error('Không tải được thư viện Excel.'));
      sc.onerror = () => rej(new Error('Không tải được thư viện Excel. Kiểm tra mạng rồi thử lại.'));
      document.head.appendChild(sc);
    });
  }
  const HEAD_ALIAS = { ngay: 'ngay', 'ngày': 'ngay', stt: 'stt', 'câu': 'stt', cau: 'stt', loai: 'loai', 'loại': 'loai', chude: 'chuDe', 'chủ đề': 'chuDe', 'chu de': 'chuDe', cauhoi: 'cauHoi', 'câu hỏi': 'cauHoi', 'cau hoi': 'cauHoi', a: 'A', b: 'B', c: 'C', d: 'D', dapan: 'dapAn', 'đáp án': 'dapAn', 'dap an': 'dapAn' };
  const normHead = h => { const k = String(h || '').trim().toLowerCase(); return HEAD_ALIAS[k] || HEAD_ALIAS[k.replace(/\s+/g, '')] || null; };
  const COL_W = [6, 5, 6, 28, 60, 35, 35, 35, 35, 7, 26].map(w => ({ wch: w }));
  const GUIDE = [
    ['Cột', 'Ý nghĩa'],
    ['ngay', 'Ngày thứ mấy của bộ: 1, 2, 3… (liên tục, tối đa 100 ngày)'],
    ['stt', 'Thứ tự câu trong ngày: 1, 2, 3… (không trùng trong cùng một ngày)'],
    ['loai', 'tn = trắc nghiệm, tl = tự luận. Để trống: có A–D thì là trắc nghiệm, không có thì là tự luận'],
    ['chuDe', 'Chủ đề của ngày. Chỉ cần ghi ở 1 dòng của ngày đó'],
    ['cauHoi', 'Nội dung câu hỏi (5–1000 ký tự)'],
    ['A, B, C, D', 'Bốn lựa chọn khác nhau (bỏ trống với câu tự luận)'],
    ['dapAn', 'Đáp án đúng: A, B, C hoặc D'],
    ['', ''],
    ['Quy định', 'Mỗi ngày 1–10 câu trắc nghiệm và tối đa 1 câu tự luận. Số câu mỗi ngày có thể khác nhau.'],
    ['Kết quả', 'Đạt khi số câu đúng ≥ tỉ lệ Đạt (mặc định 60%) – đổi trong Quản lý → Cấu hình chung.']
  ];

  async function writeBook(rows, name, withLock) {
    const X = await loadXlsx();
    const head = ['ngay', 'stt', 'loai', 'chuDe', 'cauHoi', 'A', 'B', 'C', 'D', 'dapAn'].concat(withLock ? ['khoa'] : []);
    const ws = X.utils.json_to_sheet(rows, { header: head }); ws['!cols'] = COL_W;
    const g = X.utils.aoa_to_sheet(GUIDE); g['!cols'] = [{ wch: 12 }, { wch: 90 }];
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'CAU_HOI'); X.utils.book_append_sheet(wb, g, 'HUONG_DAN');
    X.writeFile(wb, name);
  }
  const fileName = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z0-9 _.-]+/g, ' ').replace(/\s+/g, ' ').trim() || 'bo-cau-hoi';

  async function exportSet(boId, btn) {
    const old = btn.textContent; btn.disabled = true; btn.textContent = 'Đang tạo…';
    try { const d = await api('parent_setExport', { boId }); await writeBook(d.rows, fileName(d.ten) + '.xlsx', true); toast('Đã tạo file ' + d.rows.length + ' câu.', 'ok'); }
    catch (e) { if (!(await guard(e))) toast(e.message, 'err'); }
    btn.disabled = false; btn.textContent = old;
  }

  async function downloadTemplate(btn) {
    const rows = [
      { ngay: 1, stt: 1, loai: 'tn', chuDe: 'Toán – Hàm số bậc nhất', cauHoi: 'Đồ thị hàm số y = 2x + 1 cắt trục tung tại điểm nào?', A: '(0; 1)', B: '(1; 0)', C: '(0; 2)', D: '(-1; 0)', dapAn: 'A' },
      { ngay: 1, stt: 2, loai: 'tn', chuDe: '', cauHoi: 'Hàm số y = -3x + 5 đồng biến hay nghịch biến trên R?', A: 'Đồng biến', B: 'Nghịch biến', C: 'Không đổi', D: 'Không xác định', dapAn: 'B' },
      { ngay: 1, stt: 3, loai: 'tl', chuDe: '', cauHoi: 'Vẽ đồ thị hàm số y = 2x + 1 và nêu cách con xác định hai điểm để vẽ.' },
      { ngay: 2, stt: 1, loai: 'tn', chuDe: 'Tiếng Anh – Thì hiện tại hoàn thành', cauHoi: 'Choose the correct sentence.', A: 'I have finished my homework.', B: 'I has finished my homework.', C: 'I have finish my homework.', D: 'I finished have my homework.', dapAn: 'A' },
      { ngay: 2, stt: 2, loai: 'tn', chuDe: '', cauHoi: 'She ___ in Hanoi since 2020.', A: 'lives', B: 'is living', C: 'has lived', D: 'lived', dapAn: 'C' }
    ];
    const old = btn.textContent; btn.disabled = true;
    try { await writeBook(rows, 'File mau bo cau hoi.xlsx', false); toast('Đã tải file mẫu.', 'ok'); } catch (e) { toast(e.message, 'err'); }
    btn.disabled = false; btn.textContent = old;
  }

  SCREENS.set_import = function (a) {
    const isNew = a.mode !== 'cap_nhat';
    const title = isNew ? 'Tạo bộ mới từ Excel' : 'Cập nhật bộ từ Excel';
    render(title, `
      ${isNew ? `<div class="card"><label class="field"><span>Tên bộ (ví dụ: Bộ 3 – Toán lớp 11)</span><input id="st" maxlength="80" required></label>
        <label class="field"><span>Mô tả (không bắt buộc)</span><textarea id="sm" rows="2" maxlength="300"></textarea></label></div>`
      : `<div class="card"><b>${esc(a.ten)}</b><p class="small muted">Dòng trùng ngày + stt sẽ được sửa, dòng mới được thêm. Ngày đã có con làm bài được giữ nguyên. Muốn bỏ bớt câu hoặc đổi hẳn cấu trúc thì tạo bộ mới.</p></div>`}
      <div class="card"><h3>Chọn file Excel hoặc CSV</h3>
        <p class="small muted">App kiểm tra và <b>báo trước</b> số câu sẽ thêm, sửa và các lỗi kèm số dòng. Chỉ ghi khi bạn bấm xác nhận.</p>
        <div class="row gap"><label class="btn primary filebtn">📂 Chọn file<input type="file" id="imp" accept=".xlsx,.xls,.csv" hidden></label>${isNew ? '<button class="btn ghost" id="tpl2">⬇️ File mẫu</button>' : ''}</div>
        <div id="res"></div></div>`, { tab: stack[0].tab });
    const tp = document.getElementById('tpl2'); if (tp) tp.onclick = () => downloadTemplate(tp);
    document.getElementById('imp').onchange = async ev => {
      const f = ev.target.files[0]; ev.target.value = '';
      if (!f) return;
      const box = document.getElementById('res');
      const meta = () => isNew ? { mode: 'tao', ten: document.getElementById('st').value.trim(), moTa: document.getElementById('sm').value.trim() } : { mode: 'cap_nhat', boId: a.boId };
      if (isNew && meta().ten.length < 2) { toast('Đặt tên bộ trước khi chọn file.', 'err'); document.getElementById('st').focus(); return; }
      box.innerHTML = '<p class="muted">Đang đọc file…</p>';
      let rows;
      try {
        const X = await loadXlsx();
        const wb = X.read(await f.arrayBuffer(), { type: 'array' });
        const ws = wb.Sheets['CAU_HOI'] || wb.Sheets[wb.SheetNames[0]];
        const raw = X.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false });
        if (raw.length < 2) throw new Error('File không có dữ liệu.');
        const map = raw[0].map(normHead);
        ['ngay', 'stt', 'cauHoi'].forEach(k => { if (map.indexOf(k) < 0) throw new Error('File thiếu cột “' + k + '”. Hãy dùng file mẫu.'); });
        rows = raw.slice(1).filter(r => r.some(c => String(c).trim() !== '')).map(r => { const o = {}; map.forEach((k, i) => { if (k) o[k] = r[i]; }); return o; });
      } catch (e) { box.innerHTML = `<p class="errc">${esc(e.message)}</p>`; return; }
      try {
        const s1 = await api('parent_setImport', Object.assign(meta(), { rows, dryRun: true }));
        const ok = !s1.soLoi;
        box.innerHTML = `<div class="sum"><p><b>${esc(f.name)}</b> · ${s1.tongDong} dòng · bộ sau khi nhập có <b>${s1.soNgay} ngày</b></p>
          <div class="tiles"><div class="tile"><b>${s1.them}</b><small>Thêm mới</small></div><div class="tile"><b>${s1.sua}</b><small>Sửa</small></div><div class="tile"><b>${s1.khongDoi}</b><small>Không đổi</small></div><div class="tile ${s1.soLoi ? 'lv3' : ''}"><b>${s1.soLoi}</b><small>Lỗi</small></div></div>
          ${s1.boQua.length ? `<p class="small warn">🔒 Bỏ qua ${s1.dongBoQua} dòng của ngày đã có con làm: ${esc(s1.boQua.join(', '))}</p>` : ''}
          ${s1.loi.length ? `<div class="card warn small"><b>Cần sửa trong file rồi chọn lại:</b><ul>${s1.loi.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
          ${ok && (s1.them + s1.sua) ? `<button class="btn primary block" id="doimp">${isNew ? 'Tạo bộ “' + esc(s1.ten) + '” (' + s1.them + ' câu)' : 'Xác nhận ' + (s1.them + s1.sua) + ' thay đổi'}</button>` : ok ? '<p class="okc">File giống hệt bộ hiện tại, không có gì để nhập.</p>' : ''}</div>`;
        const b = document.getElementById('doimp');
        if (b) b.onclick = async () => {
          b.disabled = true; b.textContent = 'Đang nhập…';
          try {
            const r = await api('parent_setImport', Object.assign(meta(), { rows, dryRun: false }));
            mem.sets = null;
            box.innerHTML = `<p class="done-banner">✅ ${isNew ? 'Đã tạo bộ “' + esc(r.ten) + '”: ' + r.them + ' câu, ' + r.soNgay + ' ngày.' : 'Đã cập nhật: thêm ' + r.them + ', sửa ' + r.sua + ' câu.'}</p>
              ${isNew ? '<button class="btn primary block" id="goassign">Chọn bộ này cho con ›</button>' : ''}`;
            const g = document.getElementById('goassign'); if (g) g.onclick = () => { stack.pop(); SCREENS.sets(); };
          } catch (e) { b.disabled = false; b.textContent = 'Thử lại'; if (!(await guard(e))) toast(e.message, 'err'); }
        };
      } catch (e) { if (!(await guard(e))) box.innerHTML = `<p class="errc">${esc(e.message)}</p>`; }
    };
  };

  /* ===== SETTING ===== */
  SCREENS.settings = function () {
    const u = me();
    const theme = localStorage.getItem('nm30_theme') || 'mac-dinh';
    render('Setting', `
      <div class="card"><h3>Tài khoản</h3><p><b>${esc(u.hoTen)}</b> · ${esc(u.username)}</p><p class="muted small">${u.vaiTro === 'parent' ? 'Quyền: ' + esc((u.quyen || []).map(q => PERM_LABEL[q] || q).join(', ') || 'chưa có') + '<br>Được xem: ' + esc(scope().map(k => KID[k]).join(', ') || 'chưa có') : 'Con – làm bài và xem hành trình của mình'}</p></div>
      <form class="card" id="fp"><h3>Đổi mật khẩu</h3>${pwField('op', 'Mật khẩu hiện tại')}${pwField('np', 'Mật khẩu mới (tối thiểu 8 ký tự)', 'new-password')}${pwField('np2', 'Nhập lại mật khẩu mới', 'new-password')}<button class="btn primary">Đổi mật khẩu</button></form>
      <div class="card"><h3>Chủ đề</h3><div class="seg wide">${[['mac-dinh', 'Xanh biển'], ['nang-am', 'Nắng ấm'], ['dem', 'Ban đêm']].map(t => `<button data-theme="${t[0]}" class="${theme === t[0] ? 'on' : ''}">${t[1]}</button>`).join('')}</div></div>
      <button class="btn danger block" id="lo">Đăng xuất</button>
      <p class="muted small center">Phiên bản ${esc(C.FRONTEND_VERSION)}</p>`, { tab: 'settings' });
    document.getElementById('fp').onsubmit = async ev => {
      ev.preventDefault();
      const np = document.getElementById('np').value;
      if (np.length < 8) return toast('Mật khẩu mới tối thiểu 8 ký tự.', 'err');
      if (np !== document.getElementById('np2').value) return toast('Hai lần nhập mật khẩu mới không khớp.', 'err');
      try { await api('changePassword', { oldPassword: document.getElementById('op').value, newPassword: np }); ev.target.reset(); toast('Đã đổi mật khẩu.', 'ok'); }
      catch (e) { toast(e.message, 'err'); }
    };
    root.querySelectorAll('[data-theme]').forEach(b => b.onclick = () => { setTheme(b.dataset.theme); SCREENS.settings(); });
    document.getElementById('lo').onclick = async () => {
      if (!(await confirmSheet('Đăng xuất?', 'Bạn sẽ cần nhập lại mật khẩu ở lần sau.', 'Đăng xuất'))) return;
      try { await api('logout'); } catch (e) { }
      dropAll(); Session.clear(); Object.keys(mem).forEach(k => delete mem[k]); SCREENS.login();
    };
  };

  function setTheme(t) {
    try { localStorage.setItem('nm30_theme', t); } catch (e) { }
    document.documentElement.dataset.theme = t;
    const m = document.querySelector('meta[name=theme-color]');
    if (m) m.content = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#34509e';
  }

  /* ---------- khởi động ---------- */
  // Lưu sẵn giao diện trong máy (service worker) – lần mở sau hiện màn đăng nhập ngay, không chờ tải từ GitHub
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('service-worker.js').catch(() => { }); });
  }
  setTheme(localStorage.getItem('nm30_theme') || 'mac-dinh');
  home();

})();
