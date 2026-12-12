// Phần dùng chung cho các trang: header, footer, nút nổi, phiếu chọn, thông báo, hiệu ứng.
import { imageUrl, fmtK, esc } from './data.js';

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const ICON = {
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
  el.textContent = msg; el.classList.add('is-on');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('is-on'), 2400);
}

// ---------- Phiếu chọn (dùng chung nail + spa) ----------
const STORE = 'mymy-ticket-v1';
export const ticket = {
  data: null, // dữ liệu web
  state: { code: '', items: [] },
  load() { try { const t = JSON.parse(localStorage.getItem(STORE)); if (t?.items) this.state = t; } catch {} return this; },
  save() { try { localStorage.setItem(STORE, JSON.stringify(this.state)); } catch {} this.sync(); },
  add(entry) {
    if (!this.state.code) this.state.code = newCode();
    this.state.items.push({ key: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), ...entry });
    this.save();
  },
  has(kind, id) { return this.state.items.some((t) => t.kind === kind && (t.itemId === id || t.serviceId === id)); },
  remove(key) { this.state.items = this.state.items.filter((t) => t.key !== key); if (!this.state.items.length) this.state.code = ''; this.save(); },
  sync() {
    const n = this.state.items.length;
    $$('[data-count]').forEach((el) => { el.textContent = n; el.hidden = !n; });
    document.dispatchEvent(new CustomEvent('ticket:change'));
  },
};
function newCode() { const L = 'ABCDEFGHKMNPRSTUVXY'; return L[Math.floor(Math.random() * L.length)] + (Math.floor(Math.random() * 90) + 10); }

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
  ticket.state.items = ticket.state.items.filter((t) => (t.kind === 'spa' ? svcById.has(t.serviceId) : byId.has(t.itemId)));

  const d = document.createElement('dialog');
  d.className = 'ticket'; d.setAttribute('aria-labelledby', 'ticket-title');
  d.innerHTML = `<div class="ticket__in">
    <div class="ticket__head"><div class="wrap"><span class="logo"><span class="logo__name">${esc(data.site.short)}</span><span class="logo__sub">Nail &amp; Spa</span></span>
      <button class="round" type="button" data-t-close aria-label="Đóng phiếu">${svg('close')}</button></div></div>
    <div class="wrap ticket__body" data-t-body></div></div>`;
  document.body.append(d);

  const groupName = (id) => data.nail.groups.find((g) => g.id === id)?.name ?? '';
  const groupFrom = (id) => data.nail.groups.find((g) => g.id === id)?.from ?? 0;

  function render() {
    const t = ticket.state;
    const body = $('[data-t-body]', d);
    if (!t.items.length) {
      body.innerHTML = `<div class="ticket__empty"><span class="script">Phiếu đang trống</span><p>Chạm vào một mẫu nail hoặc dịch vụ spa để thêm vào phiếu, rồi đưa màn hình này cho nhân viên.</p>
        <div class="ticket__acts"><a class="btn" href="nail.html">Xem menu Nail</a><a class="btn btn--line" href="spa.html">Xem menu Spa</a></div></div>`;
      return;
    }
    let total = 0;
    const rows = t.items.map((e) => {
      if (e.kind === 'spa') {
        const s = svcById.get(e.serviceId); total += s.price;
        const cat = data.spa.categories.find((c) => c.id === s.cat)?.name ?? 'Spa';
        return `<li class="titem titem--spa"><div class="img">${s.image ? `<img src="${esc(imageUrl(s.image))}" alt="">` : ''}</div><div class="titem__body">
          <p class="titem__kind">Spa · ${esc(cat)}</p><h3 class="titem__name">${esc(s.name)}</h3>
          <dl><div><dt>Thời gian</dt><dd>${s.duration} phút</dd></div></dl>
          ${e.note ? `<p class="titem__note">${esc(e.note)}</p>` : ''}
          <p class="titem__price">Giá: <b>${fmtK(s.price)}</b></p>
          <div class="titem__acts"><button type="button" data-t-remove="${e.key}">Bỏ dịch vụ này</button></div></div></li>`;
      }
      const it = byId.get(e.itemId);
      const p = nailPrice(data.nail, it, groupFrom(it.group), e.opts); total += p;
      const extras = (e.opts.extras || []).map((x) => labelOf(data.nail, 'extras', x)).join(', ');
      const dl = nailOptions(data.nail).filter((o) => o.type !== 'multi').map((o) => [o.label, labelOf(data.nail, o.id, e.opts[o.id])]).filter(([, v]) => v);
      if (extras) dl.push(['Làm thêm', extras]);
      return `<li class="titem"><div class="img"><img src="${esc(imageUrl(it))}" alt=""></div><div class="titem__body">
        <p class="titem__kind">Nail · ${esc(groupName(it.group))}</p><h3 class="titem__name">${esc(it.name)}</h3>
        <dl>${dl.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
        ${e.note ? `<p class="titem__note">${esc(e.note)}</p>` : ''}
        <p class="titem__price">Khoảng <b>${fmtK(p)}</b></p>
        <div class="titem__acts">${onEdit ? `<button type="button" data-t-edit="${e.key}">Sửa lựa chọn</button>` : ''}<button type="button" data-t-remove="${e.key}">Bỏ mẫu này</button></div></div></li>`;
    }).join('');
    body.innerHTML = `<div class="ticket__title"><div><h2 id="ticket-title">Phiếu chọn của bạn</h2><p>${t.items.length} mục, ${new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' })}. Đưa màn hình này cho nhân viên.</p></div>
      <span class="ticket__code" aria-label="Mã phiếu">${esc(t.code)}</span></div>
      <ol class="titems">${rows}</ol>
      <div class="ticket__sum"><p>Tổng tham khảo</p><strong>${fmtK(total)}</strong><small>Giá chốt tại tiệm sau khi nhân viên tư vấn.</small></div>
      <div class="ticket__acts"><a class="btn" href="nail.html">Chọn thêm nail</a><a class="btn btn--line" href="spa.html">Chọn thêm spa</a><button class="btn btn--line" type="button" data-t-clear>Xoá phiếu</button></div>`;
  }

  let wake = null;
  const keepAwake = async (on) => { try { if (on && 'wakeLock' in navigator) wake = await navigator.wakeLock.request('screen'); else if (!on && wake) { await wake.release(); wake = null; } } catch {} };
  const open = () => { render(); d.showModal(); keepAwake(true); };
  document.addEventListener('click', (e) => { if (e.target.closest('[data-open-ticket]')) open(); });
  d.addEventListener('close', () => keepAwake(false));
  d.addEventListener('click', (e) => {
    if (e.target.closest('[data-t-close]')) d.close();
    const rm = e.target.closest('[data-t-remove]'); if (rm) { ticket.remove(rm.dataset.tRemove); render(); }
    const ed = e.target.closest('[data-t-edit]'); if (ed) { d.close(); onEdit(ticket.state.items.find((x) => x.key === ed.dataset.tEdit)); }
    if (e.target.closest('[data-t-clear]') && confirm('Xoá hết các mục trong phiếu?')) { ticket.state = { code: '', items: [] }; ticket.save(); render(); }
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
