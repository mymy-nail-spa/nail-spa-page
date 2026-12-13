// Phần dùng chung cho các trang: header, footer, nút nổi, phiếu chọn, thông báo, hiệu ứng.
import { imageUrl, fmtK, esc } from './data.js';
import { processImage } from './image.js';
import { callTickets, vnDay } from './tickets.js';

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const ICON = {
  photo: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M4 18l5-4 3 2 4-4 4 4"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  prev: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  fb: '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z"/>',
};
export const svg = (name, cls = '') => `<svg viewBox="0 0 24 24" aria-hidden="true"${cls ? ` class="${cls}"` : ''}>${ICON[name]}</svg>`;
export const ORNAMENT = '<span class="ornament"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 3 6 7 7-4 1-6 3-7 7-1-4-3-6-7-7 4-1 6-3 7-7z"/><circle cx="12" cy="20" r="1.6"/></svg></span>';

export function secTitle(title, script = '', text = '') {
  return `<div class="sec-title reveal">${script ? `<span class="script">${esc(script)}</span>` : ''}<h2>${esc(title)}</h2>${ORNAMENT}${text ? `<p>${esc(text)}</p>` : ''}</div>`;
}

const toMin = (hm) => { const [h, m] = String(hm).split(':').map(Number); return h * 60 + m; };
export function todayHours(site, offset = 0) { return site.hours?.find((h) => h.days.includes((new Date().getDay() + offset) % 7)); }
export function openState(site) {
  const t = todayHours(site);
  if (!t) return { open: false, text: 'Hôm nay nghỉ' };
  const d = new Date(), now = d.getHours() * 60 + d.getMinutes();
  if (now >= toMin(t.open) && now < toMin(t.close)) return { open: true, text: `Đang mở cửa, đến ${t.close}` };
  if (now < toMin(t.open)) return { open: false, text: `Hôm nay mở từ ${t.open}` };
  return { open: false, text: `Đã đóng cửa, mai mở ${todayHours(site, 1)?.open ?? ''}` };
}
const telHref = (p = '') => `tel:${p.replace(/[^\d+]/g, '')}`;

// ---------- Khung trang ----------
export function renderChrome(data, page) {
  const s = data.site;
  const logo = `<span class="logo"><span class="logo__name">${esc(s.short || s.name)}</span><span class="logo__sub">Nail &amp; Spa</span></span>`;
  const link = (href, label, key) => `<a class="nav__link" href="${href}"${page === key ? ' aria-current="page"' : ''}>${label}</a>`;
  const os = openState(s);

  $('[data-chrome="top"]').innerHTML = `
    <div class="topbar"><div class="wrap">
      <div class="topbar__info">
        <span>${svg('pin')} ${esc(s.street)}, ${esc((s.district || '').split(',')[0])}</span>
        <a href="${telHref(s.phone)}">${svg('phone')} ${esc(s.phone)}</a>
        <span class="topbar__open">${svg('clock')} ${esc(os.text)}</span>
      </div>
      <div class="topbar__social">${s.links?.facebook ? `<a href="${esc(s.links.facebook)}" target="_blank" rel="noopener">Facebook</a>` : ''}</div>
    </div></div>
    <header class="header" data-header><div class="wrap">
      <nav class="nav nav--left" aria-label="Chính">${link('./', 'Trang chủ', 'home')}${link('nail.html', 'Menu Nail', 'nail')}${link('spa.html', 'Menu Spa', 'spa')}</nav>
      <button class="menu-btn" type="button" aria-label="Mở menu" aria-expanded="false" data-open-drawer>${svg('menu')}</button>
      <a href="./" aria-label="${esc(s.name)}, về trang chủ">${logo}</a>
      <div class="nav nav--right">${link('./#lien-he', 'Liên hệ', 'contact')}
        <button class="btn btn--sm" type="button" data-open-ticket>${svg('list')}<span class="btn__label">Phiếu chọn</span> <span class="count" data-count hidden>0</span></button>
      </div>
    </div></header>`;

  $('[data-chrome="foot"]').innerHTML = `
    <footer class="footer"><div class="wrap">
      <div class="footer__grid">
        <div>${logo}<p>${esc(s.tagline || '')}</p><p style="margin-top:10px">${esc(s.street)}, ${esc(s.district)}</p></div>
        <div><h4>Giờ mở cửa</h4><ul>${(s.hours || []).map((h) => `<li>${esc(h.label)}: ${esc(h.open)} đến ${esc(h.close)}</li>`).join('')}</ul></div>
        <div><h4>Liên hệ</h4><ul>
          <li><a href="${telHref(s.phone)}">Hotline ${esc(s.phone)}</a></li>
          ${s.links?.zalo ? `<li><a href="${esc(s.links.zalo)}" target="_blank" rel="noopener">Nhắn Zalo</a></li>` : ''}
          ${s.links?.facebook ? `<li><a href="${esc(s.links.facebook)}" target="_blank" rel="noopener">Facebook</a></li>` : ''}
          ${s.links?.maps ? `<li><a href="${esc(s.links.maps)}" target="_blank" rel="noopener">Chỉ đường Google Maps</a></li>` : ''}
          <li><a href="nail.html">Menu Nail</a> · <a href="spa.html">Menu Spa</a></li>
        </ul></div>
      </div>
      <div class="footer__bottom"><span>© ${new Date().getFullYear()} ${esc(s.name)}. Giá trên web là giá tham khảo.</span><span>Ảnh mẫu minh hoạ: Unsplash</span></div>
    </div></footer>
    <div class="float">
      <button class="float__ticket" type="button" data-open-ticket aria-label="Mở phiếu chọn">${svg('list')}<span class="count" data-count hidden>0</span></button>
      ${s.links?.zalo ? `<a class="float__zalo" href="${esc(s.links.zalo)}" target="_blank" rel="noopener" aria-label="Nhắn Zalo">Zalo</a>` : ''}
      ${s.phone ? `<a class="float__call" href="${telHref(s.phone)}" aria-label="Gọi ${esc(s.phone)}">${svg('phone')}</a>` : ''}
    </div>
    <div class="toast" role="status" aria-live="polite" data-toast></div>`;

  // menu điện thoại
  $('[data-open-drawer]').addEventListener('click', (e) => openDrawer(data, page, e.currentTarget));
  // bóng header khi cuộn
  const h = $('[data-header]');
  const onScroll = () => h.classList.toggle('is-stuck', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
}

function openDrawer(data, page, btn) {
  const s = data.site;
  const el = document.createElement('div');
  el.className = 'drawer';
  el.innerHTML = `<button class="drawer__shade" aria-label="Đóng menu"></button>
    <nav class="drawer__panel" aria-label="Menu">
      <button class="drawer__close" type="button" aria-label="Đóng menu">${svg('close')}</button>
      <span class="logo"><span class="logo__name">${esc(s.short)}</span><span class="logo__sub">Nail &amp; Spa</span></span>
      <a href="./">Trang chủ</a><a href="nail.html">Menu Nail</a><a href="spa.html">Menu Spa</a><a href="./#lien-he">Liên hệ</a>
      <div class="drawer__meta"><span>${esc(s.street)}, ${esc(s.district)}</span><a href="${telHref(s.phone)}">Hotline ${esc(s.phone)}</a></div>
    </nav>`;
  document.body.append(el);
  btn.setAttribute('aria-expanded', 'true');
  const close = () => { el.remove(); btn.setAttribute('aria-expanded', 'false'); btn.focus(); };
  el.addEventListener('click', (e) => { if (e.target.closest('.drawer__shade, .drawer__close, a')) close(); });
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  $('.drawer__close', el).focus();
}

export function centerChip(el) {
  const bar = el?.parentElement; if (!bar) return;
  bar.scrollTo({ left: el.offsetLeft - (bar.clientWidth - el.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
}

// ---------- Hiện dần khi cuộn ----------
export function bindReveal(root = document) {
  const els = $$('.reveal:not(.is-in)', root);
  if (reduce || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('is-in')); return; }
  const io = new IntersectionObserver((ents) => ents.forEach((e) => {
    if (!e.isIntersecting) return;
    const sibs = [...e.target.parentElement.children].filter((x) => x.classList.contains('reveal'));
    const i = Math.max(0, sibs.indexOf(e.target));
    setTimeout(() => e.target.classList.add('is-in'), Math.min(i, 6) * 70);
    io.unobserve(e.target);
  }), { rootMargin: '0px 0px -8% 0px' });
  els.forEach((e) => io.observe(e));
}

// ---------- Thông báo ----------
let toastT;
export function toast(msg) {
  const el = $('[data-toast]');
  if (!el) return;
  ($('dialog[open]') || document.body).append(el); // hộp thoại đang mở che mọi thứ bên ngoài nó
  el.textContent = msg; el.classList.add('is-on');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('is-on'), 2400);
}

// ---------- Phiếu chọn (dùng chung nail + spa) ----------
const STORE = 'mymy-ticket-v1';
const MAX_OWN = 3; // số ảnh mẫu riêng tối đa, khớp với google/Code.gs
export const ticket = {
  data: null, // dữ liệu web
  state: { code: '', items: [] }, // sau khi xác nhận có thêm: id, confirmed { day, sig }, booking { date, time, name, phone }
  load() { try { const t = JSON.parse(localStorage.getItem(STORE)); if (t?.items) this.state = t; } catch {} this.newDay(); return this; },
  persist() { try { localStorage.setItem(STORE, JSON.stringify(this.state)); return true; } catch { return false; } },
  save() { const ok = this.persist(); this.sync(); return ok; },
  add(entry) {
    if (!this.state.code) this.state.code = newCode();
    const key = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    this.state.items.push({ key, ...entry });
    return this.save() ? key : (this.remove(key), null);
  },
  has(kind, id) { return this.state.items.some((t) => t.kind === kind && (t.itemId === id || t.serviceId === id)); },
  // phiếu đã xác nhận giữ nguyên số dù khách bỏ hết để chọn lại, để không thành hai phiếu
  remove(key) { this.state.items = this.state.items.filter((t) => t.key !== key); if (!this.state.items.length && !this.state.id) this.state.code = ''; this.save(); },
  clear() { this.state = { code: '', items: [] }; this.save(); },
  own() { return this.state.items.filter((t) => t.kind === 'own'); },
  /** Nội dung phiếu, không kèm dữ liệu ảnh, để biết khách có sửa sau khi xác nhận không. */
  sig() { return JSON.stringify(this.state.items.map(({ data, ...t }) => t)); },
  status() { const c = this.state.confirmed; return !c ? 'new' : c.sig === this.sig() ? 'ok' : 'changed'; },
  /** Sang ngày khác thì là lượt khách mới: giữ các mục đã chọn nhưng lấy số phiếu mới. Phiếu đặt lịch giữ số đến hết ngày hẹn. */
  newDay() {
    const c = this.state.confirmed;
    if (!c || vnDay() <= (this.state.booking?.date ?? c.day)) return;
    this.state = { code: this.state.items.length ? newCode() : '', items: this.state.items };
    this.persist();
  },
  sync() {
    const n = this.state.items.length;
    $$('[data-count]').forEach((el) => { el.textContent = n; el.hidden = !n; });
    document.dispatchEvent(new CustomEvent('ticket:change'));
  },
};
// mã bí mật của phiếu, chỉ máy khách này biết, nên người khác không sửa được phiếu
const newId = () => [...crypto.getRandomValues(new Uint8Array(18))].map((b) => b.toString(16).padStart(2, '0')).join('');
function newCode() { const L = 'ABCDEFGHKMNPRSTUVXY'; return L[Math.floor(Math.random() * L.length)] + (Math.floor(Math.random() * 900) + 100); }

// ---------- Ảnh mẫu khách mang theo ----------
async function addOwn(file) {
  if (!file) return;
  if (ticket.own().length >= MAX_OWN) return toast(`Mỗi phiếu tối đa ${MAX_OWN} ảnh của bạn`);
  toast('Đang xử lý ảnh...');
  try {
    let img = await processImage(file, 1200, 0.8);
    if (img.blob.size > 450e3) img = await processImage(file, 1000, 0.6);
    const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(img.blob); });
    const photo = Math.random().toString(36).slice(2, 10).padEnd(8, '0');
    toast(ticket.add({ kind: 'own', photo, data, note: '' }) ? 'Đã thêm ảnh của bạn vào phiếu' : 'Máy không còn chỗ lưu ảnh. Bỏ bớt ảnh khác rồi thử lại.');
  } catch { toast('Không đọc được ảnh này. Thử ảnh khác hoặc chụp màn hình ảnh đó.'); }
}
const ownButton = (label, cls = '') => `<label class="btn ${cls} pick">${svg('photo')}<span>${label}</span><input type="file" accept="image/*" data-own-file></label>`;

function renderOwn() {
  const box = $('[data-own]');
  if (!box) return;
  const own = ticket.own();
  box.innerHTML = `<div class="own"><div class="own__text"><span class="script">Mẫu của riêng bạn</span><h2>Bạn đã có mẫu ưng ý?</h2>
      <p>Thêm ảnh từ điện thoại vào phiếu, có thể chọn cùng mẫu trong menu. Giá My báo tại tiệm.</p></div>
    <div class="own__side">${own.length ? `<ul class="own__pics">${own.map((t, i) => `<li><img src="${t.data}" alt="Ảnh mẫu ${i + 1} của bạn"><button type="button" data-own-del="${t.key}" aria-label="Bỏ ảnh mẫu ${i + 1}">${svg('close')}</button></li>`).join('')}</ul>` : ''}
      ${own.length < MAX_OWN ? ownButton(own.length ? 'Thêm ảnh nữa' : 'Thêm ảnh của bạn') : ''}${own.length ? '<button class="btn btn--line" type="button" data-open-ticket>Xem phiếu</button>' : ''}</div></div>`;
}

export function nailOptions(nail) { return nail.options || []; }
export function nailPrice(nail, item, groupFrom, opts) {
  let total = item.price ?? groupFrom ?? 0;
  for (const o of nailOptions(nail)) {
    const sel = o.type === 'multi' ? opts[o.id] || [] : [opts[o.id]];
    for (const c of o.choices) if (sel.includes(c.id)) total += c.add || 0;
  }
  return total;
}
const labelOf = (nail, optId, cid) => nailOptions(nail).find((o) => o.id === optId)?.choices.find((c) => c.id === cid)?.label ?? '';

export function initTicket(data, { onEdit } = {}) {
  ticket.data = data;
  ticket.load();
  const byId = new Map(data.items.map((i) => [i.id, i]));
  const svcById = new Map((data.spa.services || []).map((s) => [s.id, s]));
  ticket.state.items = ticket.state.items.filter((t) => (t.kind === 'own' ? t.data : t.kind === 'spa' ? svcById.has(t.serviceId) : byId.has(t.itemId)));
  const url = data.site.tickets?.url; // chưa nối sổ phiếu thì không hiện nút xác nhận

  const d = document.createElement('dialog');
  d.className = 'ticket'; d.setAttribute('aria-labelledby', 'ticket-title');
  d.innerHTML = `<div class="ticket__in">
    <div class="ticket__head"><div class="wrap"><span class="logo"><span class="logo__name">${esc(data.site.short)}</span><span class="logo__sub">Nail &amp; Spa</span></span>
      <button class="round" type="button" data-t-close aria-label="Đóng phiếu">${svg('close')}</button></div></div>
    <div class="wrap ticket__body" data-t-body></div></div>`;
  document.body.append(d);

  const group = (id) => data.nail.groups.find((g) => g.id === id);

  /** Nội dung một mục, dùng cho cả màn hình phiếu và bản gửi về tiệm. */
  function describe(e) {
    if (e.kind === 'own') return { kind: 'own', name: `Ảnh mẫu ${ticket.own().indexOf(e) + 1} của bạn`, group: '', lines: [], note: e.note, photo: e.photo };
    if (e.kind === 'spa') {
      const s = svcById.get(e.serviceId);
      return { kind: 'spa', name: s.name, group: data.spa.categories.find((c) => c.id === s.cat)?.name ?? 'Spa', price: s.price, lines: [['Thời gian', `${s.duration} phút`]], note: e.note, img: imageUrl(s.image) };
    }
    const it = byId.get(e.itemId);
    const lines = nailOptions(data.nail).filter((o) => o.type !== 'multi').map((o) => [o.label, labelOf(data.nail, o.id, e.opts[o.id])]).filter(([, v]) => v);
    const extras = (e.opts.extras || []).map((x) => labelOf(data.nail, 'extras', x)).join(', ');
    if (extras) lines.push(['Làm thêm', extras]);
    return { kind: 'nail', name: it.name, group: group(it.group)?.name ?? '', price: nailPrice(data.nail, it, group(it.group)?.from ?? 0, e.opts), lines, note: e.note, img: imageUrl(it) };
  }

  function row(e) {
    const x = describe(e);
    if (x.kind === 'own') return `<li class="titem"><div class="img"><img src="${e.data}" alt="${esc(x.name)}"></div><div class="titem__body">
      <p class="titem__kind">Mẫu của bạn</p><h3 class="titem__name">${esc(x.name)}</h3>
      <label class="field"><span class="field__label">Ghi chú cho My</span><textarea rows="2" maxlength="160" data-own-note="${e.key}" placeholder="Ví dụ: làm giống ảnh, đổi sang màu hồng">${esc(e.note)}</textarea></label>
      <p class="titem__price">Giá: <b>báo tại tiệm</b></p>
      <div class="titem__acts"><button type="button" data-t-remove="${e.key}">Bỏ ảnh này</button></div></div></li>`;
    const spa = x.kind === 'spa';
    return `<li class="titem${spa ? ' titem--spa' : ''}"><div class="img">${x.img ? `<img src="${esc(x.img)}" alt="">` : ''}</div><div class="titem__body">
      <p class="titem__kind">${spa ? 'Spa' : 'Nail'} · ${esc(x.group)}</p><h3 class="titem__name">${esc(x.name)}</h3>
      <dl>${x.lines.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      ${x.note ? `<p class="titem__note">${esc(x.note)}</p>` : ''}
      <p class="titem__price">${spa ? 'Giá:' : 'Khoảng'} <b>${fmtK(x.price)}</b></p>
      <div class="titem__acts">${!spa && onEdit ? `<button type="button" data-t-edit="${e.key}">Sửa lựa chọn</button>` : ''}<button type="button" data-t-remove="${e.key}">${spa ? 'Bỏ dịch vụ này' : 'Bỏ mẫu này'}</button></div></div></li>`;
  }

  function render() {
    const t = ticket.state;
    const body = $('[data-t-body]', d);
    const own = ticket.own().length;
    if (!t.items.length) {
      body.innerHTML = `<div class="ticket__empty"><span class="script">Phiếu đang trống</span><p>Chạm vào một mẫu nail hoặc dịch vụ spa để thêm vào phiếu, hoặc thêm ảnh mẫu của bạn, rồi đưa màn hình này cho My.</p>
        <div class="ticket__acts"><a class="btn" href="nail.html">Xem menu Nail</a><a class="btn btn--line" href="spa.html">Xem menu Spa</a>${ownButton('Thêm ảnh của bạn', 'btn--line')}</div></div>`;
      return;
    }
    const total = t.items.reduce((n, e) => n + (describe(e).price || 0), 0);
    body.innerHTML = `<div class="ticket__title"><div><h2 id="ticket-title">Phiếu chọn của bạn</h2><p>${t.items.length} mục, ${new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' })}. Đưa màn hình này cho My.</p></div>
      <span class="ticket__code" aria-label="Số phiếu">${esc(t.code)}</span></div>
      <ol class="titems">${t.items.map(row).join('')}</ol>
      <div class="ticket__sum"><p>Tổng tham khảo</p><strong>${own === t.items.length ? 'Báo giá tại tiệm' : fmtK(total)}</strong><small>${own && own < t.items.length ? `Chưa gồm ${own} ảnh mẫu của bạn. ` : ''}Giá chốt tại tiệm sau khi My tư vấn.</small></div>
      ${url ? `<div class="ticket__confirm"><button class="btn btn--block" type="button" data-t-confirm></button><div data-t-book></div><p role="status" data-t-msg></p></div>` : ''}
      <div class="ticket__acts"><a class="btn btn--line" href="nail.html">Chọn thêm nail</a><a class="btn btn--line" href="spa.html">Chọn thêm spa</a>${own < MAX_OWN ? ownButton('Thêm ảnh của bạn', 'btn--line') : ''}<button class="btn btn--line" type="button" data-t-clear>${t.confirmed ? 'Lập phiếu mới' : 'Xoá phiếu'}</button></div>`;
    renderBook(); syncConfirm();
  }

  // ---------- Xác nhận phiếu ----------
  let sending = false;
  function syncConfirm(error = '') {
    const b = $('[data-t-confirm]', d);
    if (!b) return;
    const t = ticket.state, st = ticket.status();
    b.classList.toggle('is-ok', st === 'ok' && !sending);
    const booked = t.booking;
    b.hidden = bookOpen;
    b.disabled = sending || st === 'ok';
    b.innerHTML = sending ? 'Đang gửi...' : st === 'ok' ? `${svg('check')} ${booked ? 'Đã đặt lịch' : 'Đã xác nhận'}` : st === 'changed' ? 'Xác nhận thay đổi' : 'Xác nhận phiếu';
    $('[data-t-clear]', d).textContent = st === 'new' ? 'Xoá phiếu' : 'Lập phiếu mới';
    const bs = $('[data-book-send]', d);
    if (bs) { bs.disabled = sending; bs.textContent = sending ? 'Đang gửi...' : booked ? 'Lưu lịch hẹn mới' : 'Xác nhận đặt lịch'; }
    const m = $('[data-t-msg]', d);
    m.classList.toggle('is-error', !!error);
    m.textContent = error || (bookOpen ? 'Phiếu, tên và số điện thoại của bạn được gửi cho tiệm.' : st === 'ok' ? (booked ? 'My sẽ liên hệ để xác nhận lịch hẹn.' : '') : st === 'changed' ? 'Bạn vừa sửa phiếu. Bấm xác nhận để My nhận nội dung mới.' : 'Khi xác nhận, nội dung phiếu và ảnh của bạn được gửi cho tiệm.');
  }
  async function confirmTicket(newBooking = null) {
    if (sending || !ticket.state.items.length) return;
    const before = ticket.state.code;
    ticket.newDay();
    const t = ticket.state;
    if (t.code !== before) render();
    if (!t.id) { t.id = newId(); ticket.persist(); }
    const sig = ticket.sig();
    const booking = newBooking || t.booking;
    sending = true; syncConfirm();
    let error = '';
    try {
      await callTickets(url, { action: booking ? 'book' : 'confirm', id: t.id, code: t.code, items: t.items.map((e) => ({ key: e.key, ...describe(e) })), photos: ticket.own().map((o) => ({ id: o.photo, data: o.data.split(',')[1] })), ...(booking ? { booking } : {}) });
      t.confirmed = { day: vnDay(), sig };
      if (booking) t.booking = booking;
      if (newBooking) { bookOpen = false; draft = null; }
      if (ticket.state === t) ticket.save();
    } catch (e) { error = `Chưa gửi được phiếu. ${e.message}`; }
    sending = false;
    if (!error) renderBook();
    syncConfirm(error);
  }

  // ---------- Đặt lịch ----------
  let bookOpen = false, draft = null, canBook = sessionStorage.getItem('mymy-can-book') === '1';
  /** Chỉ hiện nút đặt lịch khi mã Google của tiệm đã có chức năng này (bản 3). */
  async function checkBook() {
    if (!url || canBook) return;
    try {
      const r = await fetch(url).then((x) => x.json());
      if (!(r.version >= 3)) return;
      canBook = true; sessionStorage.setItem('mymy-can-book', '1'); renderBook();
    } catch {} // không đặt lịch được thì phiếu vẫn dùng như thường
  }
  const hoursOf = (date) => data.site.hours?.find((h) => h.days.includes(new Date(`${date}T00:00:00Z`).getUTCDay()));
  const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  /** Các giờ hẹn cách nhau 30 phút trong giờ mở cửa; hôm nay thì chỉ còn giờ chưa qua. */
  function slots(date) {
    const h = date && hoursOf(date);
    if (!h) return [];
    const now = date === vnDay() ? mins(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit' }).format()) + 30 : 0;
    const out = [];
    for (let m = Math.ceil(mins(h.open) / 30) * 30; m <= mins(h.close) - 30; m += 30) if (m >= now) out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
    return out;
  }
  const dayText = (date) => new Date(`${date}T00:00:00Z`).toLocaleDateString('vi-VN', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'numeric' });
  const maxDay = () => vnDay(new Date(Date.now() + 59 * 864e5));
  function timeOptions() {
    const list = slots(draft.date);
    if (!list.includes(draft.time)) draft.time = '';
    return `<option value="">${!draft.date ? 'Chọn ngày trước' : list.length ? 'Chọn giờ' : hoursOf(draft.date) ? 'Hết giờ trong ngày' : 'Ngày này tiệm nghỉ'}</option>${list.map((x) => `<option${x === draft.time ? ' selected' : ''}>${x}</option>`).join('')}`;
  }
  function renderBook() {
    const box = $('[data-t-book]', d);
    if (!box) return;
    const bk = ticket.state.booking;
    if (bookOpen) {
      box.innerHTML = `<form class="book" data-book-form><h3>${bk ? 'Đổi lịch hẹn' : 'Đặt lịch'}</h3>
        <div class="book__row"><label class="field"><span class="field__label">Ngày hẹn</span><input type="date" name="date" min="${vnDay()}" max="${maxDay()}" value="${esc(draft.date)}" required></label>
          <label class="field"><span class="field__label">Giờ hẹn</span><select name="time" required>${timeOptions()}</select></label></div>
        <label class="field"><span class="field__label">Tên của bạn</span><input name="name" maxlength="60" autocomplete="name" value="${esc(draft.name)}" required></label>
        <label class="field"><span class="field__label">Số điện thoại</span><input type="tel" name="phone" inputmode="numeric" autocomplete="tel-national" pattern="[0-9]{9,11}" title="Từ 9 đến 11 số" value="${esc(draft.phone)}" required></label>
        <button class="btn btn--block" type="submit" data-book-send></button>
        <button class="book__close" type="button" data-book-close>${bk ? 'Giữ lịch cũ' : 'Không đặt lịch nữa'}</button></form>`;
    } else if (bk) {
      box.innerHTML = `<div class="book book--done"><div><h3>${bk.time}, ${esc(dayText(bk.date))}</h3><p>${esc(bk.name)} · ${esc(bk.phone)}</p></div><button class="btn btn--sm btn--line" type="button" data-book-open>Đổi lịch</button></div>`;
    } else box.innerHTML = canBook ? `<button class="btn btn--line btn--block" type="button" data-book-open>${svg('clock')} Đặt lịch hẹn</button>` : '';
  }
  function toggleBook(on) {
    bookOpen = on;
    if (on) draft = { date: '', time: '', name: '', phone: '', ...ticket.state.booking };
    renderBook(); syncConfirm();
    if (on) $('[data-book-form]', d).scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  }
  d.addEventListener('input', (e) => {
    const f = e.target.closest('[data-book-form]');
    if (!f) return;
    if (e.target.name === 'phone') e.target.value = e.target.value.replace(/\D/g, '').slice(0, 11);
    draft[e.target.name] = e.target.value;
    if (e.target.name === 'date') f.time.innerHTML = timeOptions();
  });
  d.addEventListener('submit', (e) => {
    if (!e.target.closest('[data-book-form]')) return;
    e.preventDefault();
    draft.name = draft.name.trim();
    if (!draft.name) return syncConfirm('Bạn nhập tên giúp My nhé.');
    if (!slots(draft.date).includes(draft.time)) { renderBook(); return syncConfirm('Giờ này đã qua hoặc tiệm nghỉ. Bạn chọn giờ khác nhé.'); }
    confirmTicket({ date: draft.date, time: draft.time, name: draft.name, phone: draft.phone });
  });

  let wake = null;
  const keepAwake = async (on) => { try { if (on && 'wakeLock' in navigator) wake = await navigator.wakeLock.request('screen'); else if (!on && wake) { await wake.release(); wake = null; } } catch {} };
  const open = () => { ticket.newDay(); if (!ticket.state.items.length) bookOpen = false; render(); checkBook(); if (!d.open) d.showModal(); keepAwake(true); };
  document.addEventListener('ticket:open', open);
  document.addEventListener('ticket:change', renderOwn);
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-open-ticket]')) open();
    const del = e.target.closest('[data-own-del]'); if (del) ticket.remove(del.dataset.ownDel);
  });
  document.addEventListener('change', async (e) => {
    if (e.target.dataset.ownFile == null) return;
    const file = e.target.files[0]; e.target.value = '';
    await addOwn(file);
    if (d.open) render();
  });
  d.addEventListener('close', () => keepAwake(false));
  d.addEventListener('input', (e) => {
    const it = ticket.state.items.find((x) => x.key === e.target.dataset.ownNote);
    if (it) { it.note = e.target.value; ticket.persist(); syncConfirm(); }
  });
  d.addEventListener('click', (e) => {
    if (e.target.closest('[data-t-close]')) d.close();
    if (e.target.closest('[data-t-confirm]')) confirmTicket();
    if (e.target.closest('[data-book-open]')) toggleBook(true);
    if (e.target.closest('[data-book-close]') && !sending) toggleBook(false);
    const rm = e.target.closest('[data-t-remove]'); if (rm) { ticket.remove(rm.dataset.tRemove); render(); }
    const ed = e.target.closest('[data-t-edit]'); if (ed) { d.close(); onEdit(ticket.state.items.find((x) => x.key === ed.dataset.tEdit)); }
    if (e.target.closest('[data-t-clear]') && confirm(ticket.state.confirmed ? `Lập phiếu mới cho khách khác? Phiếu ${ticket.state.code} đã xác nhận vẫn được giữ ở tiệm.` : 'Xoá hết các mục trong phiếu?')) { bookOpen = false; ticket.clear(); render(); }
  });
  document.addEventListener('visibilitychange', () => { if (d.open && document.visibilityState === 'visible') keepAwake(true); });
  if (location.hash === '#phieu') setTimeout(open, 50);
  ticket.sync();
  return { open, render };
}

export function failPage(err) {
  console.error(err);
  const m = $('main');
  if (m) m.insertAdjacentHTML('afterbegin', `<p class="empty" style="margin:40px">Chưa tải được dữ liệu. Kiểm tra kết nối mạng rồi tải lại trang.</p>`);
}
