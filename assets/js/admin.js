import { GitHubStore, processImage } from './github.js';
import { verify, openVault, makeAccount } from './auth.js';
import { FILES, imageUrl, esc } from './data.js';
import { groupsOf, inGroup } from './groups.js';
import { callTickets } from './tickets.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const I = {
  up: '<path d="M12 19V5M5 12l7-7 7 7"/>', down: '<path d="M12 5v14M5 12l7 7 7-7"/>', del: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
};
const ic = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const KEYS = Object.keys(FILES); // site, nail, spa, gallery
const DAYS = [[1, 'T2'], [2, 'T3'], [3, 'T4'], [4, 'T5'], [5, 'T6'], [6, 'T7'], [0, 'CN']];

const A = {
  store: null, demo: false, data: null, orig: {}, staged: new Map(), removed: new Set(),
  tab: 'designs', filter: 'all', user: '', cfg: null, remember: true,
  tk: { status: '', date: '', data: null, error: '', photos: new Map(), draft: {} }, // phiếu khách
  up: { status: '', groups: [], name: '', price: '' }, // ảnh đang chuẩn bị đăng
};

const TABS = [
  ['designs', 'Mẫu nail', ['gallery']],
  ['tickets', 'Phiếu khách', []],
  ['groups', 'Nhóm nail', ['nail']],
  ['options', 'Tuỳ chọn nail', ['nail']],
  ['prices', 'Bảng giá nail', ['nail']],
  ['spa', 'Dịch vụ spa', ['spa']],
  ['home', 'Trang chủ', ['site']],
  ['site', 'Thông tin tiệm', ['site']],
  ['account', 'Tài khoản', []],
];

// ---------- Khởi động ----------
const SESSION = 'mymy-admin-session';
init();
async function init() {
  bindLogin();
  const s = readSession();
  A.user = s?.user || ''; // cần tên đăng nhập để kiểm tra lại mật khẩu trong mục Tài khoản
  if (s?.cfg) await connect(s.cfg, true);
  else if (s?.user) await startDemo(true);
  else showLogin();
  addEventListener('beforeunload', (e) => { if (dirtyKeys().length) { e.preventDefault(); e.returnValue = ''; } });
}
function readSession() {
  for (const st of [sessionStorage, localStorage]) { try { const v = JSON.parse(st.getItem(SESSION)); if (v) return v; } catch {} }
  return null;
}
function writeSession(v, remember = A.remember) {
  try { sessionStorage.removeItem(SESSION); localStorage.removeItem(SESSION); (remember ? localStorage : sessionStorage).setItem(SESSION, JSON.stringify(v)); } catch {}
}

async function readAccount() {
  if (A.store) { try { return await A.store.readJSON('data/admin.json'); } catch {} }
  return fetch('../data/admin.json', { cache: 'no-store' }).then((r) => r.json());
}

function showLogin(msg = '', err = false) {
  status($('[data-login-status]'), msg, err ? 'error' : '');
  $('[data-login]').hidden = false; $('[data-app]').hidden = true; $('[data-logout]').hidden = true;
  $('[data-login-form]').password.value = '';
  setTimeout(() => $('[data-login-form]').user.focus(), 50);
}

function bindLogin() {
  const f = $('[data-login-form]');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    status($('[data-login-status]'), 'Đang kiểm tra...');
    try {
      const acc = await fetch('../data/admin.json', { cache: 'no-store' }).then((r) => r.json());
      const auth = await verify(acc, f.user.value, f.password.value);
      if (!auth) return status($('[data-login-status]'), 'Sai tên đăng nhập hoặc mật khẩu.', 'error');
      A.remember = f.remember.checked;
      A.user = acc.user;
      if (acc.vault) {
        const cfg = await openVault(auth, acc.vault);
        writeSession({ user: acc.user, cfg });
        await connect(cfg);
      } else {
        writeSession({ user: acc.user });
        await startDemo();
      }
    } catch (err) { status($('[data-login-status]'), `Không đăng nhập được: ${err.message}`, 'error'); }
  });
  $('[data-logout]').addEventListener('click', () => {
    if (dirtyKeys().length && !confirm('Có thay đổi chưa lưu. Vẫn đăng xuất?')) return;
    try { sessionStorage.removeItem(SESSION); localStorage.removeItem(SESSION); } catch {}
    A.store = null; A.data = null; showLogin('Đã đăng xuất.');
  });
  $('[data-save]').addEventListener('click', save);
}

async function connect(cfg, silent = false) {
  const store = new GitHubStore(cfg);
  try {
    await store.check();
    const data = {};
    for (const k of KEYS) data[k] = await store.readJSON(FILES[k]);
    A.store = store; A.demo = false; A.cfg = cfg; setData(data);
    openApp();
    if (!silent) toast('Đã đăng nhập');
  } catch (e) {
    // token hết hạn hoặc repo đổi: vẫn cho vào chế độ xem thử để kết nối lại
    await startDemo(true);
    A.tab = 'account'; renderNav(); renderPane();
    toast(`Chưa kết nối được GitHub: ${e.message}`);
  }
}

async function startDemo(silent = false) {
  const data = {};
  for (const k of KEYS) data[k] = await fetch(`../${FILES[k]}`, { cache: 'no-store' }).then((r) => r.json());
  A.store = null; A.demo = true; A.cfg = null; setData(data);
  if (!A.user) A.user = readSession()?.user || 'admin';
  openApp();
  if (!silent) toast('Đã đăng nhập. Chưa kết nối GitHub nên thay đổi chưa lưu thật.');
}

function setData(data) {
  A.data = data;
  A.orig = Object.fromEntries(KEYS.map((k) => [k, JSON.stringify(data[k])]));
  A.staged.clear(); A.removed.clear();
}

function openApp() {
  $('[data-login]').hidden = true; $('[data-app]').hidden = false; $('[data-logout]').hidden = false;
  $('[data-mode]').hidden = !A.demo; $('[data-mode]').textContent = 'Chưa kết nối';
  $('[data-short]').textContent = A.data.site.short || 'MyMy';
  renderNav(); renderPane(); syncSave();
}

// ---------- Theo dõi thay đổi ----------
const dirtyKeys = () => (A.data ? KEYS.filter((k) => JSON.stringify(A.data[k]) !== A.orig[k]) : []);
function syncSave() {
  const d = dirtyKeys();
  const b = $('[data-save]');
  b.disabled = !d.length;
  b.textContent = d.length ? `Lưu lên web (${d.length})` : 'Đã lưu';
  $$('[data-nav] [data-tab]').forEach((btn) => {
    const files = TABS.find((t) => t[0] === btn.dataset.tab)[2];
    btn.querySelector('.dot').hidden = !files.some((f) => d.includes(f));
  });
}

// ---------- Đọc/ghi theo đường dẫn "site.hours.0.label" ----------
function get(path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), A.data); }
function set(path, v) {
  const ks = path.split('.'); const last = ks.pop();
  const o = ks.reduce((o, k) => o[k], A.data); o[last] = v; syncSave();
}

// ---------- Ô nhập ----------
const val = (p) => { const v = get(p); return v == null ? '' : v; };
function txt(path, label, o = {}) {
  const attrs = `data-b="${path}"${o.num ? ' data-num' : ''}${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}`;
  const input = o.area ? `<textarea ${attrs} rows="${o.rows || 3}">${esc(val(path))}</textarea>`
    : `<input ${attrs} type="${o.type || (o.num ? 'number' : 'text')}"${o.num ? ' inputmode="numeric" min="0"' : ''} value="${esc(val(path))}">`;
  return `<label class="field"><span class="field__label">${esc(label)}</span>${input}</label>`;
}
function sel(path, label, options) {
  return `<label class="field"><span class="field__label">${esc(label)}</span><select data-b="${path}">${options.map(([v, l]) => `<option value="${esc(v)}"${String(val(path)) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
}
const chk = (path, label) => `<label class="check"><input type="checkbox" data-bc="${path}"${get(path) ? ' checked' : ''}> ${esc(label)}</label>`;
function tools(path, i, len, label = '') {
  return `<div class="row__tools">${label ? `<span class="lbl">${esc(label)}</span>` : '<span class="lbl"></span>'}
    <button class="ibtn" type="button" data-act="up" data-path="${path}" data-i="${i}" aria-label="Lên trên"${i === 0 ? ' disabled' : ''}>${ic('up')}</button>
    <button class="ibtn" type="button" data-act="down" data-path="${path}" data-i="${i}" aria-label="Xuống dưới"${i === len - 1 ? ' disabled' : ''}>${ic('down')}</button>
    <button class="ibtn ibtn--del" type="button" data-act="del" data-path="${path}" data-i="${i}" aria-label="Xoá">${ic('del')}</button></div>`;
}
const addBtn = (path, tpl, label) => `<button class="btn btn--sm btn--line add" type="button" data-act="add" data-path="${path}" data-tpl="${tpl}">+ ${esc(label)}</button>`;

function src(p) {
  if (!p) return '';
  if (A.staged.has(p)) return A.staged.get(p).url;
  if (/^(https?:|blob:|data:)/.test(p)) return p;
  return A.store ? A.store.rawUrl(p) : `../${p}`;
}
function imgField(path, label, { ar = '4 / 3', max = 1600 } = {}) {
  const p = get(path);
  return `<div class="field"><span class="field__label">${esc(label)}</span><div class="imgf">
    <div class="imgf__pic${A.staged.has(p) ? ' is-new' : ''}" style="--ar:${ar}">${p ? `<img src="${esc(src(p))}" alt="" loading="lazy">` : ''}</div>
    <div class="imgf__ctl"><span class="btn btn--sm filebtn">Chọn ảnh<input type="file" accept="image/*" data-imgfor="${path}" data-max="${max}"></span>
      <input type="text" data-b="${path}" value="${esc(p || '')}" aria-label="Đường dẫn ảnh" placeholder="hoặc dán link ảnh"></div></div></div>`;
}

const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'muc';
function uniqueId(base, list) { let id = slug(base), n = 2; while (list.some((x) => x.id === id)) id = `${slug(base)}-${n++}`; return id; }

const TPL = {
  hour: () => ({ label: 'Ngày mới', days: [], open: '09:00', close: '21:00' }),
  hero: () => ({ image: '', script: 'Chào mừng', title: 'Tiêu đề mới', text: '' }),
  reason: () => ({ title: 'Lý do mới', text: '', image: '' }),
  space: () => '',
  group: () => { const name = prompt('Tên nhóm nail mới?', 'Nhóm mới'); if (!name) return null; return { id: uniqueId(name, A.data.nail.groups), name, desc: '', from: 200 }; },
  option: () => ({ id: uniqueId('tuy-chon', A.data.nail.options), label: 'Tuỳ chọn mới', type: 'single', choices: [{ id: 'mac-dinh', label: 'Mặc định', add: 0 }] }),
  choice: (path) => ({ id: uniqueId('lua-chon', get(path)), label: 'Lựa chọn mới', add: 0 }),
  pgroup: () => ({ name: 'Nhóm giá mới', items: [{ name: 'Dịch vụ', price: 100 }] }),
  pitem: () => ({ name: 'Dịch vụ mới', price: 100 }),
  cat: () => { const name = prompt('Tên nhóm dịch vụ spa mới?', 'Nhóm mới'); if (!name) return null; return { id: uniqueId(name, A.data.spa.categories), name, desc: '' }; },
  svc: () => ({ id: uniqueId('dich-vu', A.data.spa.services), cat: A.data.spa.categories[0]?.id || '', name: 'Dịch vụ mới', desc: '', duration: 60, price: 200, old: 0, image: '', hot: false }),
};

// ---------- Điều hướng ----------
function renderNav() {
  $('[data-nav]').innerHTML = TABS.map(([id, label]) => `<button type="button" data-tab="${id}" aria-current="${id === A.tab}">${label}<span class="dot" hidden></span></button>`).join('');
  $('[data-nav]').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; A.tab = b.dataset.tab; A.tk.status = ''; renderNav(); renderPane(); syncSave(); scrollTo(0, 0); };
}

function renderPane() {
  const m = $('[data-main]');
  const y = scrollY;
  m.innerHTML = (A.demo && A.tab !== 'account' ? `<p class="note adm__warn">Chưa kết nối GitHub nên thay đổi chưa được lưu thật. <button type="button" data-goaccount style="background:none;border:0;padding:0;font:inherit;font-weight:700;color:var(--caramel);text-decoration:underline">Kết nối ngay</button></p>` : '') + PANES[A.tab]();
  bindPane(m);
  m.onsubmit = (e) => { const f = e.target.closest('[data-form]'); if (f) { e.preventDefault(); onAccountSubmit(f); } };
  scrollTo(0, y);
}

const head = (t, p) => `<div class="pane__head"><div><h1>${t}</h1>${p ? `<p>${p}</p>` : ''}</div></div>`;

const PANES = {
  tickets: ticketsPane,
  account() {
    const c = A.cfg || guessRepo();
    const ok = !!A.store;
    return `<div class="pane">${head('Tài khoản', 'Kết nối GitHub để lưu thay đổi lên web, và đổi tên đăng nhập, mật khẩu.')}
      <div class="box"><h2>Kết nối GitHub</h2>
        <p class="note">${ok ? `Đang kết nối repo <b>${esc(c.owner)}/${esc(c.repo)}</b>, nhánh ${esc(c.branch)}.` : 'Chưa kết nối. Làm một lần: nhập token GitHub, token sẽ được mã hoá bằng mật khẩu quản trị và lưu vào web. Sau đó chỉ cần tên đăng nhập và mật khẩu.'}</p>
        <form class="adm__form" data-form="gh">
          <div class="grid3"><label class="field"><span class="field__label">Tài khoản GitHub</span><input name="owner" value="${esc(c.owner)}" autocapitalize="none" spellcheck="false" required></label>
            <label class="field"><span class="field__label">Tên repo</span><input name="repo" value="${esc(c.repo)}" autocapitalize="none" spellcheck="false" required></label>
            <label class="field"><span class="field__label">Nhánh</span><input name="branch" value="${esc(c.branch || 'main')}" autocapitalize="none" spellcheck="false" required></label></div>
          <label class="field"><span class="field__label">Token GitHub</span><input name="token" type="password" autocomplete="off" spellcheck="false"${ok ? ' placeholder="Để trống nếu giữ token cũ"' : ' required'} aria-describedby="tk-h">
            <span class="adm__muted" id="tk-h" style="font-size:13px">Fine-grained token, chỉ chọn repo của web, quyền "Contents: Read and write". Cách tạo có trong README.</span></label>
          <label class="field"><span class="field__label">Mật khẩu quản trị hiện tại</span><input name="password" type="password" autocomplete="current-password" required></label>
          <label class="field"><span class="field__label">Mật khẩu mới (nên đặt ngay)</span><input name="fresh" type="password" autocomplete="new-password" minlength="12" aria-describedby="fr-h">
            <span class="adm__muted" id="fr-h" style="font-size:13px">Từ 12 ký tự. Token được khoá bằng mật khẩu này và nằm công khai trên GitHub, kể cả trong lịch sử. Nếu để trống, mật khẩu hiện tại được dùng để khoá token.</span></label>
          <p class="adm__status" role="status" data-st="gh"></p>
          <button class="btn" type="submit">${ok ? 'Cập nhật kết nối' : 'Kết nối và lưu'}</button>
        </form></div>
      <div class="box"><h2>Sổ phiếu khách</h2>
        <p class="note">${c.ticketKey && A.data.site.tickets?.url ? 'Đã nối. Phiếu khách xác nhận nằm trong Google Sheet "MyMy - Phiếu khách", ảnh nằm trong Google Drive của bạn.' : 'Chưa nối. Phiếu khách xác nhận sẽ lưu vào Google Sheet và Google Drive của bạn, chỉ bạn xem được. Làm một lần, nên làm trên máy tính.'}</p>
        <ol class="steps">
          <li>Đăng nhập Gmail của tiệm, mở <a class="link" href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">Google Apps Script</a>. Xoá hết chữ có sẵn trong khung soạn thảo.</li>
          <li><button class="btn btn--sm btn--line" type="button" data-copycode>Sao chép mã</button> rồi dán vào khung đó, bấm nút lưu (hình đĩa mềm).</li>
          <li>Chọn hàm <b>caiDat</b> ở thanh trên, bấm <b>Run</b> (Chạy) và cho phép quyền. Google báo ứng dụng chưa xác minh vì đây là mã của riêng bạn: bấm <b>Advanced</b> (Nâng cao) rồi <b>Go to...</b> (Đi tới).</li>
          <li>Ở <b>Execution log</b> (Nhật ký thực thi) hiện <b>Mã quản lý</b>. Chép mã đó vào ô bên dưới, không gửi cho ai.</li>
          <li>Bấm <b>Deploy → New deployment</b> (Triển khai → Bản triển khai mới), chọn loại <b>Web app</b>. Execute as: <b>Me</b> (Tôi). Who has access: <b>Anyone</b> (Bất kỳ ai). Bấm Deploy, chép đường dẫn <b>Web app URL</b> vào ô bên dưới.</li>
        </ol>
        <form class="adm__form" data-form="gg">
          <label class="field"><span class="field__label">Đường dẫn web app</span><input name="url" type="url" value="${esc(A.data.site.tickets?.url || '')}" placeholder="https://script.google.com/macros/s/.../exec" autocapitalize="none" spellcheck="false" required></label>
          <label class="field"><span class="field__label">Mã quản lý</span><input name="key" type="password" autocomplete="off" spellcheck="false"${c.ticketKey ? ' placeholder="Để trống nếu giữ mã cũ"' : ' required'}></label>
          <label class="field"><span class="field__label">Mật khẩu quản trị hiện tại</span><input name="password" type="password" autocomplete="current-password" required></label>
          <p class="adm__status" role="status" data-st="gg"></p>
          <button class="btn" type="submit"${ok ? '' : ' disabled'}>${ok ? 'Nối sổ phiếu' : 'Kết nối GitHub trước'}</button>
        </form></div>
      <div class="box"><h2>Đổi tên đăng nhập, mật khẩu</h2>
        <form class="adm__form" data-form="pw">
          <div class="grid2"><label class="field"><span class="field__label">Tên đăng nhập</span><input name="user" value="${esc(A.user)}" autocomplete="username" autocapitalize="none" required></label>
            <label class="field"><span class="field__label">Mật khẩu hiện tại</span><input name="password" type="password" autocomplete="current-password" required></label>
            <label class="field"><span class="field__label">Mật khẩu mới</span><input name="next" type="password" autocomplete="new-password" minlength="6" required></label>
            <label class="field"><span class="field__label">Nhập lại mật khẩu mới</span><input name="again" type="password" autocomplete="new-password" minlength="6" required></label></div>
          <p class="adm__status" role="status" data-st="pw"></p>
          <button class="btn" type="submit"${ok ? '' : ' disabled'}>Đổi mật khẩu</button>
          ${ok ? '' : '<p class="note">Kết nối GitHub trước để lưu mật khẩu mới lên web.</p>'}
        </form></div>
      <div class="box"><h2>Phiên đăng nhập</h2><p class="adm__muted">Đang đăng nhập với tên <b>${esc(A.user)}</b>.</p><button class="btn btn--line" type="button" data-logout-inline>Đăng xuất</button></div></div>`;
  },
  site() {
    const s = 'site';
    return `<div class="pane">${head('Thông tin tiệm', 'Tên, địa chỉ, số điện thoại, link và giờ mở cửa hiển thị trên mọi trang.')}
      <div class="box"><h2>Cơ bản</h2><div class="grid2">${txt(`${s}.name`, 'Tên tiệm')}${txt(`${s}.short`, 'Tên ngắn (logo)')}</div>
        ${txt(`${s}.tagline`, 'Khẩu hiệu')}<div class="grid2">${txt(`${s}.phone`, 'Số điện thoại', { type: 'tel' })}${txt(`${s}.street`, 'Thôn, đường')}</div>${txt(`${s}.district`, 'Xã (phường), thành phố')}</div>
      <div class="box"><h2>Liên kết</h2>${txt(`${s}.links.zalo`, 'Link Zalo', { ph: 'https://zalo.me/09...' })}${txt(`${s}.links.facebook`, 'Link Facebook')}${txt(`${s}.links.maps`, 'Link Google Maps')}</div>
      <div class="box"><h2>Giờ mở cửa</h2><div class="rows">${(A.data.site.hours || []).map((h, i) => `<div class="row">${tools(`${s}.hours`, i, A.data.site.hours.length, h.label)}
        <div class="grid3">${txt(`${s}.hours.${i}.label`, 'Tên hiển thị')}${txt(`${s}.hours.${i}.open`, 'Mở cửa', { type: 'time' })}${txt(`${s}.hours.${i}.close`, 'Đóng cửa', { type: 'time' })}</div>
        <div class="days">${DAYS.map(([d, l]) => `<label><input type="checkbox" data-days="${s}.hours.${i}.days" value="${d}"${h.days.includes(d) ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div></div>`).join('')}</div>
        ${addBtn(`${s}.hours`, 'hour', 'Thêm khung giờ')}</div></div>`;
  },

  home() {
    const s = A.data.site;
    return `<div class="pane">${head('Trang chủ', 'Ảnh lớn đầu trang (tự chuyển), phần giới thiệu, lý do chọn tiệm và ảnh không gian.')}
      <div class="box"><div class="box__head"><h2>Ảnh lớn đầu trang</h2></div><div class="rows">${(s.hero || []).map((h, i) => `<div class="row">${tools('site.hero', i, s.hero.length, `Ảnh ${i + 1}`)}
        ${imgField(`site.hero.${i}.image`, 'Ảnh (ngang)', { ar: '16 / 9', max: 1920 })}<div class="grid2">${txt(`site.hero.${i}.script`, 'Dòng chữ viết tay')}${txt(`site.hero.${i}.title`, 'Tiêu đề lớn')}</div>${txt(`site.hero.${i}.text`, 'Mô tả ngắn', { area: true, rows: 2 })}</div>`).join('')}</div>
        ${addBtn('site.hero', 'hero', 'Thêm ảnh đầu trang')}</div>
      <div class="box"><h2>Giới thiệu</h2>${txt('site.about.title', 'Tiêu đề')}${txt('site.about.text', 'Nội dung', { area: true, rows: 5 })}${imgField('site.about.image', 'Ảnh (dọc)', { ar: '4 / 5' })}</div>
      <div class="box"><h2>Tại sao chọn tiệm</h2><div class="rows">${(s.reasons || []).map((r, i) => `<div class="row">${tools('site.reasons', i, s.reasons.length, r.title)}
        <div class="grid2">${txt(`site.reasons.${i}.title`, 'Tiêu đề')}${txt(`site.reasons.${i}.text`, 'Mô tả')}</div>${imgField(`site.reasons.${i}.image`, 'Ảnh tròn', { ar: '1 / 1' })}</div>`).join('')}</div>
        ${addBtn('site.reasons', 'reason', 'Thêm lý do')}</div>
      <div class="box"><h2>Không gian tiệm</h2><p class="note">Ảnh đầu tiên hiển thị lớn nhất. Nên có 6 ảnh.</p><div class="rows">${(s.space || []).map((p, i) => `<div class="row">${tools('site.space', i, s.space.length, `Ảnh ${i + 1}`)}${imgField(`site.space.${i}`, 'Ảnh')}</div>`).join('')}</div>
        ${addBtn('site.space', 'space', 'Thêm ảnh không gian')}</div></div>`;
  },

  groups() {
    const g = A.data.nail.groups;
    const count = (id) => A.data.gallery.items.filter((x) => inGroup(x, id)).length;
    return `<div class="pane">${head('Nhóm nail', 'Các nhóm hiển thị thành tab trên Menu Nail. Kéo lên xuống để đổi thứ tự.')}
      <div class="box"><div class="rows">${g.map((x, i) => `<div class="row">${tools('nail.groups', i, g.length, `${x.name} (${count(x.id)} mẫu)`)}
        <div class="grid3">${txt(`nail.groups.${i}.name`, 'Tên nhóm')}${txt(`nail.groups.${i}.from`, 'Giá từ (nghìn)', { num: true })}<div class="field"><span class="field__label">Mã nhóm</span><input value="${esc(x.id)}" disabled></div></div>
        ${txt(`nail.groups.${i}.desc`, 'Mô tả ngắn')}</div>`).join('')}</div>${addBtn('nail.groups', 'group', 'Thêm nhóm nail')}</div></div>`;
  },

  options() {
    const o = A.data.nail.options;
    return `<div class="pane">${head('Tuỳ chọn nail', 'Khách chọn các tuỳ chọn này khi bấm vào một mẫu. "Cộng thêm" là số tiền (nghìn) cộng vào giá mẫu.')}
      ${o.map((op, i) => `<div class="box">${tools('nail.options', i, o.length, op.label)}
        <div class="grid2">${txt(`nail.options.${i}.label`, 'Tên tuỳ chọn')}${sel(`nail.options.${i}.type`, 'Kiểu chọn', [['single', 'Chọn một'], ['multi', 'Chọn nhiều']])}</div>
        <div class="rows">${op.choices.map((c, j) => `<div class="row">${tools(`nail.options.${i}.choices`, j, op.choices.length)}<div class="grid2">${txt(`nail.options.${i}.choices.${j}.label`, 'Lựa chọn')}${txt(`nail.options.${i}.choices.${j}.add`, 'Cộng thêm (nghìn)', { num: true })}</div></div>`).join('')}</div>
        ${addBtn(`nail.options.${i}.choices`, 'choice', 'Thêm lựa chọn')}</div>`).join('')}
      ${addBtn('nail.options', 'option', 'Thêm tuỳ chọn')}</div>`;
  },

  prices() {
    const p = A.data.nail.prices;
    return `<div class="pane">${head('Bảng giá nail', 'Bảng giá ở cuối trang Menu Nail.')}
      ${p.map((g, i) => `<div class="box">${tools('nail.prices', i, p.length, g.name)}${txt(`nail.prices.${i}.name`, 'Tên nhóm giá')}
        <div class="rows">${g.items.map((it, j) => `<div class="row">${tools(`nail.prices.${i}.items`, j, g.items.length)}<div class="grid2">${txt(`nail.prices.${i}.items.${j}.name`, 'Dịch vụ')}${txt(`nail.prices.${i}.items.${j}.price`, 'Giá (nghìn)', { num: true })}</div></div>`).join('')}</div>
        ${addBtn(`nail.prices.${i}.items`, 'pitem', 'Thêm dòng giá')}</div>`).join('')}
      ${addBtn('nail.prices', 'pgroup', 'Thêm nhóm giá')}</div>`;
  },

  spa() {
    const { categories: c, services: s } = A.data.spa;
    const cats = c.map((x) => [x.id, x.name]);
    return `<div class="pane">${head('Dịch vụ spa', 'Nhóm dịch vụ và từng dịch vụ trên Menu Spa. "Giá cũ" lớn hơn giá thì web tự hiện % giảm.')}
      <div class="box"><h2>Nhóm dịch vụ</h2><div class="rows">${c.map((x, i) => `<div class="row">${tools('spa.categories', i, c.length, `${x.name} (${s.filter((v) => v.cat === x.id).length})`)}
        <div class="grid2">${txt(`spa.categories.${i}.name`, 'Tên nhóm')}${txt(`spa.categories.${i}.desc`, 'Mô tả')}</div></div>`).join('')}</div>${addBtn('spa.categories', 'cat', 'Thêm nhóm spa')}</div>
      <div class="box"><h2>Dịch vụ</h2><div class="rows">${s.map((v, i) => `<div class="row">${tools('spa.services', i, s.length, v.name)}
        <div class="grid2">${txt(`spa.services.${i}.name`, 'Tên dịch vụ')}${sel(`spa.services.${i}.cat`, 'Thuộc nhóm', cats)}</div>
        ${txt(`spa.services.${i}.desc`, 'Mô tả ngắn')}
        <div class="grid4">${txt(`spa.services.${i}.duration`, 'Thời gian (phút)', { num: true })}${txt(`spa.services.${i}.price`, 'Giá (nghìn)', { num: true })}${txt(`spa.services.${i}.old`, 'Giá cũ (0 = không)', { num: true })}<div class="field"><span class="field__label">Nổi bật</span>${chk(`spa.services.${i}.hot`, 'Bán chạy')}</div></div>
        ${imgField(`spa.services.${i}.image`, 'Ảnh dịch vụ')}</div>`).join('')}</div>${addBtn('spa.services', 'svc', 'Thêm dịch vụ spa')}</div></div>`;
  },

  designs() {
    const groups = A.data.nail.groups;
    const items = A.data.gallery.items;
    const list = items.map((it, i) => [it, i]).filter(([it]) => A.filter === 'all' || inGroup(it, A.filter));
    A.up.groups = A.up.groups.filter((id) => groups.some((g) => g.id === id));
    return `<div class="pane">${head('Mẫu nail', 'Đăng ảnh chụp từ iPhone, mỗi lần một ảnh, vào một hoặc nhiều nhóm. Ảnh tự xoay đúng chiều và nén nhẹ trước khi tải lên.')}
      <div class="box"><h2>Đăng ảnh mới</h2>
        <div class="up">
          <div class="field"><span class="field__label">1. Chọn ảnh</span><label class="upz" data-drop><input type="file" accept="image/*" data-file aria-label="Chọn ảnh"><span class="upz__in" data-up-pic></span></label></div>
          <div class="up__side">
            <div class="field"><span class="field__label" id="up-g">2. Chọn nhóm (chọn được nhiều nhóm)</span><div class="filters filters--wrap" role="group" aria-labelledby="up-g">${groupChips(A.up.groups, 'data-upgroup')}</div></div>
            <div class="grid2"><label class="field"><span class="field__label">3. Tên mẫu</span><input data-up="name" value="${esc(A.up.name)}"></label>
              <label class="field"><span class="field__label">Giá từ (nghìn)</span><input data-up="price" value="${esc(A.up.price)}" inputmode="numeric"></label></div>
            <button class="btn btn--block" type="button" data-publish></button>
          </div></div>
      </div>
      <div class="box"><div class="box__head"><h2>Ảnh đã đăng (${items.length})</h2></div>
        <div class="filters" data-filters>${filterChips()}</div>
        <div class="mgrid">${list.map(([it, i]) => `<div class="mi">
          <div class="imgf__pic${A.staged.has(it.src) ? ' is-new' : ''}"><img src="${esc(src(it.src) || imageUrl(it))}" alt="" loading="lazy"></div>
          <input data-b="gallery.items.${i}.name" value="${esc(it.name)}" aria-label="Tên mẫu">
          <div class="mi__row"><input data-b="gallery.items.${i}.price" data-num type="number" inputmode="numeric" value="${it.price ?? ''}" aria-label="Giá từ (nghìn)">
            <button class="ibtn ibtn--del" type="button" data-delitem="${i}" aria-label="Xoá ảnh">${ic('del')}</button></div>
          <details class="mi__groups"><summary>Nhóm: <span data-gnames>${esc(groupNames(it))}</span></summary><div class="filters filters--wrap">${groupChips(groupsOf(it), `data-item="${i}" data-itemgroup`)}</div></details>
          ${chk(`gallery.items.${i}.hot`, 'Gắn nhãn Hot')}</div>`).join('') || '<p class="note">Nhóm này chưa có ảnh.</p>'}</div></div></div>`;
  },
};

// ---------- Phiếu khách (Google Sheet) ----------
const dmy = (d) => d.split('-').reverse().join('/');
const tkCall = (body) => callTickets(A.data.site.tickets.url, { key: A.cfg.ticketKey, ...body });
const tkReady = () => !!(A.data.site.tickets?.url && A.cfg?.ticketKey);

function ticketsPane() {
  const intro = head('Phiếu khách', 'Phiếu khách đã bấm xác nhận hoặc đặt lịch. Phiếu đặt lịch nằm ở ngày hẹn. Khách sửa và xác nhận lại thì phiếu ở đây cập nhật theo, vẫn giữ số cũ.');
  if (!tkReady()) return `<div class="pane">${intro}<div class="box"><p>${A.data.site.tickets?.url && A.store ? 'Máy này đăng nhập từ trước khi nối sổ phiếu. Đăng xuất rồi đăng nhập lại để xem.' : 'Chưa nối sổ phiếu. Làm một lần theo hướng dẫn trong mục Tài khoản, sau đó web sẽ hiện nút xác nhận cho khách.'}</p><button class="btn add" type="button" data-goaccount>Mở mục Tài khoản</button></div></div>`;
  const { status: st, data: r, error } = A.tk;
  if (!r) return `<div class="pane">${intro}<div class="box">${st === 'error' ? `<p class="adm__status is-error">${esc(error)}</p><button class="btn add" type="button" data-tkday="${esc(A.tk.date || 'today')}">Thử lại</button>` : '<p class="adm__status">Đang tải phiếu...</p>'}</div></div>`;
  const isToday = r.date === r.today;
  const booked = r.tickets.filter((t) => t.booking).length;
  const list = [...r.tickets].sort((a, b) => (a.booking?.time || '99').localeCompare(b.booking?.time || '99')); // có hẹn lên trước, theo giờ
  const sum = r.tickets.reduce((n, t) => n + t.total, 0);
  const open = r.tickets.filter((t) => t.items.some((i) => finalPrice(t, i) == null)).length;
  const week = [...Array(7)].map((_, i) => new Date(Date.parse(r.today) - i * 864e5).toISOString().slice(0, 10));
  return `<div class="pane">${intro}
    <div class="box"><div class="box__head"><p class="tk__count"><strong>${r.tickets.length}</strong> khách ${isToday ? 'hôm nay' : `ngày ${dmy(r.date)}`}${booked ? `, ${booked} có đặt lịch` : ''}</p>
        <div class="adm__row"><input class="tk__date" type="date" data-tkdate value="${r.date}" aria-label="Chọn ngày"><button class="btn btn--sm btn--line" type="button" data-tkday="${r.date}"${st === 'loading' ? ' disabled' : ''}>${st === 'loading' ? 'Đang tải...' : 'Làm mới'}</button></div></div>
      ${st === 'error' ? `<p class="adm__status is-error">${esc(error)}</p>` : ''}
      <div class="filters">${week.map((d, i) => `<button type="button" class="chip${d === r.date ? ' is-on' : ''}" data-tkday="${d}">${i ? dmy(d).slice(0, 5) : 'Hôm nay'} <span class="chip__n">${r.counts[d] || 0}</span></button>`).join('')}</div>
      ${r.tickets.length ? `<p class="adm__muted">Tổng tiền <b>${sum.toLocaleString('vi-VN')}k</b>${open ? `, còn ${open} phiếu có ảnh khách chưa nhập giá` : ''}.</p>` : ''}</div>
    ${(r.version || 1) >= 3 ? upcomingBox(r) : UPDATE_BOX}
    ${list.map(ticketCard).join('') || `<div class="box"><p class="adm__muted">${isToday ? 'Hôm nay chưa có' : 'Ngày này không có'} phiếu nào.</p></div>`}</div>`;
}

function upcomingBox(r) {
  if (!r.upcoming.length) return '';
  return `<div class="box"><h2>Lịch hẹn sắp tới (${r.upcoming.length})</h2><ul class="tk__next">${r.upcoming.map((b) => `<li><button type="button" data-tkday="${esc(b.date)}"><b>${esc(b.time)}</b> ${b.date === r.today ? 'hôm nay' : esc(dmy(b.date).slice(0, 5))}</button><span>${esc(b.name)} · Phiếu ${esc(b.code)}</span><a class="link" href="tel:${esc(b.phone)}">${esc(b.phone)}</a></li>`).join('')}</ul></div>`;
}

// Sửa giá cần mã Google bản 2 trở lên, đặt lịch cần bản 3
const canPrice = () => (A.tk.data?.version || 1) >= 2;
const UPDATE_BOX = `<div class="box"><h2>Cập nhật mã Google để có đặt lịch</h2>
  <p>Mã trong Google của bạn là bản cũ nên khách chưa thấy nút đặt lịch. Làm một lần, trên máy tính, đúng thứ tự:</p>
  <ol class="steps">
    <li>Mở <a class="link" href="https://script.google.com/home" target="_blank" rel="noopener">Google Apps Script</a>, vào dự án đã tạo. Xoá hết mã cũ trong khung soạn thảo.</li>
    <li><button class="btn btn--sm btn--line" type="button" data-copycode>Sao chép mã</button> rồi dán vào, bấm nút lưu.</li>
    <li>Chọn hàm <b>caiDat</b>, bấm <b>Run</b> (Chạy) và cho phép thêm quyền Lịch, gửi email. Phải làm bước này trước bước 4, nếu không sổ phiếu sẽ ngừng nhận phiếu.</li>
    <li>Bấm <b>Deploy → Manage deployments</b> (Triển khai → Quản lý bản triển khai), bấm hình cây bút, ở ô <b>Version</b> (Phiên bản) chọn <b>New version</b> (Phiên bản mới), rồi bấm <b>Deploy</b>. Không chọn New deployment, vì đường dẫn sẽ đổi.</li>
    <li>Muốn thử thông báo: chọn hàm <b>thuThongBao</b>, bấm <b>Run</b>. Điện thoại sẽ có email ngay, và nhắc hẹn từ Google Calendar sau khoảng 5 phút.</li>
    <li>Quay lại đây bấm <b>Làm mới</b>. Phiếu cũ và mã quản lý giữ nguyên.</li>
  </ol></div>`;
const finalPrice = (t, i) => t.final?.p[i.key] ?? i.price ?? null;
const draftPrice = (t, i) => A.tk.draft[t.id]?.[i.key] ?? finalPrice(t, i) ?? '';
const draftTotal = (t) => t.items.reduce((n, i) => n + (Number(draftPrice(t, i)) || 0), 0);

// phiếu do khách gửi lên nên mọi chữ đều qua esc(), ảnh chỉ nhận ảnh trong web hoặc ảnh tải từ Drive
function ticketCard(t) {
  const menuImg = (p) => (/^(gallery|assets)\/[\w\-./]+$/.test(p || '') ? src(p) : /^https:\/\/lh3\.googleusercontent\.com\//.test(p || '') ? p : '');
  const priced = Object.keys(t.final?.p || {}).length > 0;
  const stale = priced && t.edits > t.final.e;
  return `<article class="box tk" data-tk="${esc(t.id)}"><div class="box__head"><h2>Phiếu ${esc(t.code)}</h2><p class="adm__muted">${t.booking ? `Đặt lúc ${esc(t.time)} ngày ${esc(dmy(t.sent).slice(0, 5))}` : `Xác nhận ${esc(t.time)}`}${t.updated ? `, sửa lúc ${esc(t.updated)}` : ''}</p>
      <button class="ibtn ibtn--del" type="button" data-tkdel="${esc(t.id)}" aria-label="Xoá phiếu ${esc(t.code)}">${ic('del')}</button></div>
    ${t.booking ? `<p class="tk__book"><b>Hẹn ${esc(t.booking.time)}</b> <span>${esc(t.booking.name)}</span> <a class="link" href="tel:${esc(t.booking.phone)}">Gọi ${esc(t.booking.phone)}</a> <a class="link" href="https://zalo.me/${esc(t.booking.phone)}" target="_blank" rel="noopener">Zalo</a></p>` : ''}
    ${stale ? '<p class="note tk__stale">Khách đã sửa phiếu sau khi bạn lưu giá. Kiểm tra lại giá rồi lưu lần nữa.</p>' : ''}
    <ul class="tk__items">${t.items.map((i) => {
      const url = i.kind === 'own' ? A.tk.photos.get(i.photo) : menuImg(i.img);
      const pic = url ? `<a href="${esc(url)}" target="_blank" rel="noopener" aria-label="Xem ảnh lớn"><img src="${esc(url)}" alt="" loading="lazy"></a>` : '<span></span>';
      const ref = i.kind === 'own' ? 'Khách mang theo' : `Giá menu ${Number(i.price) || 0}k`;
      return `<li><div class="tk__pic"${i.kind === 'own' ? ` data-ph="${esc(i.photo)}"` : ''}>${pic}</div><div>
        <p class="tk__kind">${i.kind === 'own' ? 'Ảnh khách mang theo' : `${i.kind === 'spa' ? 'Spa' : 'Nail'} · ${esc(i.group)}`}</p><p class="tk__name">${esc(i.name)}</p>
        ${i.lines.length ? `<p>${i.lines.map(([k, v]) => `${esc(k)}: ${esc(v)}`).join(' · ')}</p>` : ''}${i.note ? `<p class="note">${esc(i.note)}</p>` : ''}</div>
        ${canPrice() ? `<label class="tk__price"><span>${ref}</span><span class="tk__in"><input type="number" inputmode="numeric" min="0" max="99999" data-tkprice="${esc(i.key)}" value="${esc(draftPrice(t, i))}" placeholder="Giá" aria-label="Giá chốt ${esc(i.name)} (nghìn)">k</span></label>` : `<b>${i.kind === 'own' ? 'Giá tại tiệm' : `${Number(i.price) || 0}k`}</b>`}</li>`;
    }).join('')}</ul>
    ${canPrice() ? `<div class="tk__foot"><p>Tổng <strong data-tktotal>${draftTotal(t).toLocaleString('vi-VN')}k</strong></p><button class="btn btn--sm" type="button" data-tksave="${esc(t.id)}"${A.tk.draft[t.id] || stale || !priced ? '' : ' disabled'}>${priced && !stale && !A.tk.draft[t.id] ? 'Đã lưu giá' : 'Lưu giá'}</button></div>` : ''}</article>`;
}

function onPriceInput(el) {
  const card = el.closest('[data-tk]'), t = A.tk.data.tickets.find((x) => x.id === card.dataset.tk);
  (A.tk.draft[t.id] ??= {})[el.dataset.tkprice] = el.value;
  $('[data-tktotal]', card).textContent = `${draftTotal(t).toLocaleString('vi-VN')}k`;
  const b = $('[data-tksave]', card); b.disabled = false; b.textContent = 'Lưu giá';
}

async function saveTicketPrices(id) {
  const t = A.tk.data.tickets.find((x) => x.id === id);
  const prices = Object.fromEntries(t.items.map((i) => [i.key, draftPrice(t, i)]).filter(([, v]) => v !== ''));
  if (!Object.keys(prices).length) return toast('Nhập giá trước rồi lưu.');
  if (Object.values(prices).some((v) => !(Number(v) >= 0 && Number(v) < 100000))) return toast('Giá cần từ 0 đến 99999 (nghìn).');
  const ov = $('[data-saving]'); ov.hidden = false; $('[data-saving-text]').textContent = 'Đang lưu giá...';
  try {
    const r = await tkCall({ action: 'price', id, prices });
    Object.assign(t, { final: r.final, total: r.total });
    delete A.tk.draft[id];
    renderPane();
    toast(`Đã lưu giá phiếu ${t.code}`);
    if (r.final.e > t.edits) await loadTickets(A.tk.data.date); // khách vừa sửa phiếu trong lúc đang nhập giá
  } catch (e) { alert(`Chưa lưu được giá: ${e.message}`); } finally { ov.hidden = true; }
}

async function loadTickets(date) {
  if (!tkReady()) return;
  const k = A.tk, job = (k.job = {});
  if (k.data && date !== k.data.date) k.data = null;
  Object.assign(k, { status: 'loading', error: '' });
  if (A.tab === 'tickets') renderPane();
  try {
    const r = await tkCall({ action: 'list', date });
    if (k.job !== job) return; // đã chọn ngày khác trong lúc chờ
    // ngày hôm nay để trống: hôm sau mở lại trang vẫn ra đúng ngày mới
    Object.assign(k, { status: 'ok', data: r, date: r.date === r.today ? '' : r.date });
  } catch (e) { if (k.job !== job) return; Object.assign(k, { status: 'error', error: e.message }); }
  if (A.tab === 'tickets') renderPane();
  if (k.status === 'ok') loadTicketPhotos(job);
}

async function loadTicketPhotos(job) {
  for (const t of A.tk.data.tickets) for (const i of t.items) {
    if (i.kind !== 'own' || A.tk.photos.has(i.photo)) continue;
    if (A.tk.job !== job) return;
    const fill = (html) => $$(`[data-ph="${CSS.escape(i.photo)}"]`).forEach((el) => (el.innerHTML = html));
    try {
      const { data } = await tkCall({ action: 'photo', id: t.id, photo: i.photo });
      const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: 'image/jpeg' }));
      A.tk.photos.set(i.photo, url);
      fill(`<a href="${url}" target="_blank" rel="noopener" aria-label="Xem ảnh lớn"><img src="${url}" alt="Ảnh khách mang theo"></a>`);
    } catch { fill('Không tải được ảnh'); }
  }
}

async function deleteTicket(id) {
  const t = A.tk.data.tickets.find((x) => x.id === id);
  if (!t || !confirm(`Xoá phiếu ${t.code} ${t.booking ? `của ${t.booking.name}, hẹn ${t.booking.time} (xoá cả trên Google Calendar)` : `lúc ${t.time}`}? Phiếu không lấy lại được từ trang này.`)) return;
  const ov = $('[data-saving]'); ov.hidden = false; $('[data-saving-text]').textContent = 'Đang xoá phiếu...';
  try { await tkCall({ action: 'delete', id }); toast(`Đã xoá phiếu ${t.code}`); await loadTickets(A.tk.data.date); }
  catch (e) { alert(`Chưa xoá được: ${e.message}`); } finally { ov.hidden = true; }
}

async function copyCode() {
  try { if (!A.code) throw 0; await navigator.clipboard.writeText(A.code); toast('Đã sao chép mã. Dán vào Apps Script.'); }
  catch { open('https://github.com/mymy-nail-spa/nail-spa-page/blob/main/google/Code.gs', '_blank', 'noopener'); }
}

// ---------- Nhóm của mẫu nail ----------
const groupById = (id) => A.data.nail.groups.find((g) => g.id === id);
const groupNames = (it) => groupsOf(it).map((id) => groupById(id)?.name ?? id).join(', ');
const groupChips = (on, attr) => A.data.nail.groups.map((g) => `<button type="button" class="chip${on.includes(g.id) ? ' is-on' : ''}" aria-pressed="${on.includes(g.id)}" ${attr}="${esc(g.id)}">${esc(g.name)}</button>`).join('');
const toggled = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
function setChip(b, on) { b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); }
function filterChips() {
  const items = A.data.gallery.items;
  return [['all', 'Tất cả', items.length], ...A.data.nail.groups.map((g) => [g.id, g.name, items.filter((x) => inGroup(x, g.id)).length])]
    .map(([id, n, c]) => `<button type="button" class="chip${A.filter === id ? ' is-on' : ''}" data-filter="${esc(id)}">${esc(n)} <span class="chip__n">${c}</span></button>`).join('');
}
function toggleItemGroup(b) {
  const it = A.data.gallery.items[Number(b.dataset.item)];
  const next = toggled(groupsOf(it), b.dataset.itemgroup);
  if (!next.length) return toast('Mỗi mẫu cần ít nhất một nhóm. Chọn nhóm khác trước rồi bỏ nhóm này.');
  it.group = next[0]; it.groups = next;
  setChip(b, next.includes(b.dataset.itemgroup));
  $('[data-gnames]', b.closest('details')).textContent = groupNames(it);
  $('[data-filters]').innerHTML = filterChips();
  syncSave();
}

// ---------- Sự kiện trong khung ----------
function bindPane(m) {
  m.oninput = (e) => {
    const t = e.target;
    if (t.dataset.b != null && t.tagName !== 'SELECT') set(t.dataset.b, t.dataset.num != null ? Number(t.value || 0) : t.value);
    if (t.dataset.up) A.up[t.dataset.up] = t.value;
    if (t.dataset.tkprice) onPriceInput(t);
  };
  m.onchange = async (e) => {
    const t = e.target;
    if (t.dataset.tkdate != null && t.value) return loadTickets(t.value);
    if (t.tagName === 'SELECT' && t.dataset.b) set(t.dataset.b, t.value);
    if (t.dataset.bc) set(t.dataset.bc, t.checked);
    if (t.dataset.days) set(t.dataset.days, $$(`[data-days="${t.dataset.days}"]:checked`, m).map((x) => Number(x.value)));
    if (t.dataset.imgfor && t.files[0]) {
      try {
        const { blob } = await processImage(t.files[0], Number(t.dataset.max) || 1600);
        const path = `assets/uploads/${stamp()}.jpg`;
        A.staged.set(path, { blob, url: URL.createObjectURL(blob) });
        set(t.dataset.imgfor, path); renderPane(); toast('Đã chọn ảnh. Bấm "Lưu lên web" để đăng.');
      } catch { toast('Máy này không đọc được ảnh đó. Thử ảnh JPG hoặc chụp lại.'); }
    }
    if (t.dataset.file != null) { pickFile(t.files); t.value = ''; }
  };
  m.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.goaccount != null) { A.tab = 'account'; renderNav(); return renderPane(); }
    if (b.dataset.logoutInline != null) return $('[data-logout]').click();
    if (b.dataset.act) return listAct(b.dataset.act, b.dataset.path, Number(b.dataset.i), b.dataset.tpl);
    if (b.dataset.filter) { A.filter = b.dataset.filter; return renderPane(); }
    if (b.dataset.tkday) return loadTickets(b.dataset.tkday);
    if (b.dataset.tkdel) return deleteTicket(b.dataset.tkdel);
    if (b.dataset.tksave) return saveTicketPrices(b.dataset.tksave);
    if (b.dataset.copycode != null) return copyCode();
    if (b.dataset.upgroup) { A.up.groups = toggled(A.up.groups, b.dataset.upgroup); setChip(b, A.up.groups.includes(b.dataset.upgroup)); return syncUp(); }
    if (b.dataset.itemgroup) return toggleItemGroup(b);
    if (b.dataset.delitem != null) {
      const i = Number(b.dataset.delitem), it = A.data.gallery.items[i];
      if (!confirm(`Xoá ảnh "${it.name}" khỏi web?`)) return;
      A.data.gallery.items.splice(i, 1);
      if (/^gallery\//.test(it.src)) A.removed.add(it.src);
      syncSave(); renderPane(); return;
    }
    if (b.dataset.publish != null) publish();
  };
  if (A.tab === 'tickets' && !A.tk.status) loadTickets(A.tk.date);
  if (['account', 'tickets'].includes(A.tab) && !A.code) fetch('../google/Code.gs', { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '')).then((s) => (A.code = s)).catch(() => {});
  const drop = $('[data-drop]', m);
  if (drop) {
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('is-over'); };
    drop.ondragleave = () => drop.classList.remove('is-over');
    drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('is-over'); pickFile(e.dataTransfer.files); };
    syncUp();
  }
}

function listAct(act, path, i, tpl) {
  const arr = get(path);
  if (act === 'add') { const v = TPL[tpl](path); if (v === null) return; arr.push(v); }
  if (act === 'up' && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
  if (act === 'down' && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
  if (act === 'del') {
    if (path === 'nail.groups') { const n = A.data.gallery.items.filter((x) => inGroup(x, arr[i].id)).length; if (n) return alert(`Nhóm "${arr[i].name}" còn ${n} ảnh. Chuyển hoặc xoá các ảnh đó trước (mục Mẫu nail).`); }
    if (path === 'spa.categories') { const n = A.data.spa.services.filter((x) => x.cat === arr[i].id).length; if (n) return alert(`Nhóm "${arr[i].name}" còn ${n} dịch vụ. Chuyển hoặc xoá các dịch vụ đó trước.`); }
    if (!confirm('Xoá mục này?')) return;
    arr.splice(i, 1);
  }
  syncSave(); renderPane();
}

// ---------- Đăng ảnh nail ----------
const stamp = () => new Date().toISOString().replace(/\D/g, '').slice(0, 14) + Math.random().toString(36).slice(2, 5);
/** Cập nhật ảnh xem trước và nút đăng, không vẽ lại cả khung để khỏi mất chữ đang gõ. */
function syncUp() {
  const pic = $('[data-up-pic]'), btn = $('[data-publish]');
  if (!pic) return;
  const u = A.up, n = u.groups.length, first = groupById(u.groups[0]);
  pic.innerHTML = u.status === 'ready' ? `<img src="${u.url}" alt="Ảnh sắp đăng"><span>${u.w}×${u.h}, ${Math.round(u.blob.size / 1024)} KB. Chạm để đổi ảnh khác</span>`
    : u.status === 'work' ? '<b>Đang xử lý ảnh...</b>'
    : u.status === 'error' ? '<b>Không đọc được ảnh này</b><span>Chạm để chọn ảnh khác, hoặc thử ảnh JPG</span>'
    : '<b>Chạm để chọn ảnh</b><span>Mỗi lần đăng một ảnh</span>';
  $('[data-up="name"]').placeholder = first ? `Để trống: ${first.name}` : 'Ví dụ: Hồng sữa đính đá';
  $('[data-up="price"]').placeholder = first ? `Để trống: ${first.from}` : 'Ví dụ: 200';
  btn.disabled = u.status !== 'ready' || !n;
  btn.textContent = u.status === 'work' ? 'Đang xử lý ảnh...' : u.status !== 'ready' ? 'Chọn ảnh ở bước 1' : !n ? 'Chọn nhóm ở bước 2' : n === 1 ? `Đăng ảnh vào nhóm ${first.name}` : `Đăng ảnh vào ${n} nhóm`;
}

async function pickFile(files) {
  const file = [...files].find((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name));
  if (!file) return;
  const u = A.up, job = (u.job = {});
  u.status = 'work'; syncUp();
  try {
    const { blob, w, h } = await processImage(file, 1600);
    if (u.job !== job) return; // đã chọn ảnh khác trong lúc chờ
    Object.assign(u, { status: 'ready', blob, w, h, url: URL.createObjectURL(blob) });
  } catch { if (u.job !== job) return; u.status = 'error'; }
  syncUp();
}

async function publish() {
  const u = A.up, g = groupById(u.groups[0]);
  if (!g || u.status !== 'ready') return;
  const name = stamp(), path = `gallery/${g.id}/${name}.jpg`;
  const price = parseInt(String(u.price).replace(/\D/g, ''), 10);
  A.staged.set(path, { blob: u.blob, url: u.url });
  A.data.gallery.items.unshift({ id: `${g.id}-${name}`, group: g.id, groups: [...u.groups], src: path, w: u.w, h: u.h, name: u.name.trim() || g.name, price: Number.isFinite(price) ? price : g.from, added: new Date().toISOString(), hot: false });
  A.up = { status: '', groups: [], name: '', price: '' };
  A.filter = 'all';
  syncSave(); renderPane();
  await save();
}

// ---------- Lưu ----------
async function save() {
  const keys = dirtyKeys();
  if (!keys.length) return toast('Không có gì thay đổi');
  const texts = Object.fromEntries(keys.map((k) => [k, JSON.stringify(A.data[k], null, 2) + '\n']));
  const all = KEYS.map((k) => JSON.stringify(A.data[k])).join('\n');
  const imgs = [...A.staged].filter(([p]) => all.includes(p)).map(([path, s]) => ({ path, blob: s.blob }));
  const remove = [...A.removed].filter((p) => !all.includes(p));
  const names = { site: 'thông tin tiệm', nail: 'menu nail', spa: 'menu spa', gallery: 'mẫu nail' };
  const msg = `Cập nhật web: ${keys.map((k) => names[k]).join(', ')}${imgs.length ? ` (+${imgs.length} ảnh)` : ''}${remove.length ? ` (-${remove.length} ảnh)` : ''}`;

  const ov = $('[data-saving]'), tx = $('[data-saving-text]');
  ov.hidden = false; tx.textContent = 'Đang lưu...';
  try {
    if (A.demo) { for (let i = 0; i < imgs.length; i++) { tx.textContent = `Đang tải ảnh ${i + 1}/${imgs.length}`; await new Promise((r) => setTimeout(r, 300)); } }
    else await A.store.commit(msg, [...imgs, ...keys.map((k) => ({ path: FILES[k], text: texts[k] }))], remove, (s) => (tx.textContent = s));
    A.orig = Object.fromEntries(KEYS.map((k) => [k, JSON.stringify(A.data[k])]));
    if (!A.demo) A.staged.clear();
    A.removed.clear();
    syncSave(); renderPane();
    toast(A.demo ? 'Xem thử: đã lưu (không lưu thật)' : 'Đã lưu. Web cập nhật sau khoảng 1 đến 2 phút.');
  } catch (e) {
    alert(`Chưa lưu được: ${e.message}`);
  } finally { ov.hidden = true; }
}


// ---------- Tài khoản ----------
function guessRepo() {
  const gh = A.data?.site?.github || {};
  const host = location.hostname;
  if (host.endsWith('.github.io')) {
    const owner = host.split('.')[0];
    const seg = location.pathname.split('/').filter(Boolean)[0];
    return { owner: gh.owner || owner, repo: gh.repo || (seg && seg !== 'admin' ? seg : `${owner}.github.io`), branch: gh.branch || 'main' };
  }
  return { owner: gh.owner || '', repo: gh.repo || '', branch: gh.branch || 'main' };
}

async function onAccountSubmit(form) {
  const st = $(`[data-st="${form.dataset.form}"]`);
  const btn = form.querySelector('button[type="submit"]');
  btn.disabled = true;
  try {
    status(st, 'Đang kiểm tra mật khẩu...');
    const acc = await readAccount();
    const auth = await verify(acc, A.user, form.password.value);
    if (!auth) return status(st, 'Mật khẩu quản trị không đúng.', 'error');

    // token và mã quản lý đã lưu, kể cả khi phiên đăng nhập này mở từ trước khi có chúng
    const sealed = { ...A.cfg, ...(acc.vault ? await openVault(auth, acc.vault) : {}) };

    if (form.dataset.form === 'gg') {
      const url = form.url.value.trim(), ticketKey = form.key.value.trim() || sealed.ticketKey;
      if (!A.store) return status(st, 'Kết nối GitHub trước rồi nối sổ phiếu.', 'error');
      if (!/^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/.test(url)) return status(st, 'Đường dẫn cần bắt đầu bằng https://script.google.com/ và kết thúc bằng /exec.', 'error');
      if (!ticketKey) return status(st, 'Nhập mã quản lý.', 'error');
      if (dirtyKeys().length && !confirm('Các thay đổi chưa lưu sẽ bị bỏ khi kết nối. Tiếp tục?')) return status(st, '');
      status(st, 'Đang thử kết nối với Google...');
      await callTickets(url, { action: 'ping', key: ticketKey });
      status(st, 'Đang lưu kết nối...');
      const cfg = { ...sealed, ticketKey };
      const site = { ...(await A.store.readJSON(FILES.site)), tickets: { url } };
      const next = await makeAccount(acc.user, form.password.value, cfg);
      await A.store.commit('Kết nối sổ phiếu khách', [{ path: FILES.site, text: JSON.stringify(site, null, 2) + '\n' }, { path: 'data/admin.json', text: JSON.stringify(next, null, 2) + '\n' }]);
      writeSession({ user: acc.user, cfg });
      await connect(cfg, true);
      A.tab = 'tickets'; renderNav(); renderPane();
      toast('Đã nối sổ phiếu. Nút xác nhận hiện trên web sau 1 đến 2 phút.');
      return;
    }

    if (form.dataset.form === 'gh') {
      const cfg = { owner: form.owner.value.trim(), repo: form.repo.value.trim(), branch: form.branch.value.trim() || 'main', token: form.token.value.trim() || sealed.token, ticketKey: sealed.ticketKey };
      if (!cfg.token) return status(st, 'Nhập token GitHub.', 'error');
      const pass = form.fresh.value || form.password.value;
      if (form.fresh.value && form.fresh.value.length < 12) return status(st, 'Mật khẩu mới cần ít nhất 12 ký tự.', 'error');
      if (pass.length < 12 && !confirm('Mật khẩu hiện tại ngắn, dễ bị dò ra. Ai dò được sẽ lấy được token và sửa được web. Vẫn dùng mật khẩu này?')) return status(st, 'Nhập mật khẩu mới từ 12 ký tự rồi thử lại.', 'error');
      if (dirtyKeys().length && !confirm('Các thay đổi chưa lưu sẽ bị bỏ khi kết nối. Tiếp tục?')) return status(st, '');
      status(st, 'Đang kiểm tra token với GitHub...');
      const store = new GitHubStore(cfg);
      await store.check();
      status(st, 'Đang lưu token đã mã hoá...');
      const next = await makeAccount(acc.user, pass, cfg);
      await store.commit('Cập nhật kết nối trang quản trị', [{ path: 'data/admin.json', text: JSON.stringify(next, null, 2) + '\n' }]);
      writeSession({ user: acc.user, cfg });
      await connect(cfg);
      A.tab = 'account'; renderNav(); renderPane();
      toast('Đã kết nối GitHub. Lần sau chỉ cần tên đăng nhập và mật khẩu.');
      return;
    }

    // đổi tên đăng nhập, mật khẩu
    const user = form.user.value.trim();
    if (!user) return status(st, 'Nhập tên đăng nhập.', 'error');
    if (form.next.value.length < 6) return status(st, 'Mật khẩu mới cần ít nhất 6 ký tự.', 'error');
    if (form.next.value !== form.again.value) return status(st, 'Hai lần nhập mật khẩu mới không giống nhau.', 'error');
    if (!A.store) return status(st, 'Kết nối GitHub trước để lưu mật khẩu mới.', 'error');
    status(st, 'Đang lưu...');
    const next = await makeAccount(user, form.next.value, sealed);
    await A.store.commit('Đổi mật khẩu trang quản trị', [{ path: 'data/admin.json', text: JSON.stringify(next, null, 2) + '\n' }]);
    A.user = user;
    A.cfg = sealed;
    writeSession({ user, cfg: sealed });
    form.password.value = form.next.value = form.again.value = '';
    status(st, 'Đã đổi. Mật khẩu mới có hiệu lực sau khoảng 1 đến 2 phút.', 'ok');
  } catch (e) {
    status(st, e.message, 'error');
  } finally { if (btn.isConnected) btn.disabled = form.dataset.form === 'pw' && !A.store; }
}

// ---------- Tiện ích ----------
function status(el, msg, kind = '') { el.textContent = msg; el.classList.toggle('is-error', kind === 'error'); el.classList.toggle('is-ok', kind === 'ok'); }
let toastT;
function toast(msg) { const el = $('[data-toast]'); el.textContent = msg; el.classList.add('is-on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('is-on'), 2600); }
