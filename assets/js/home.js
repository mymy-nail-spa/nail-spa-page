import { loadData, imageUrl, fmtK, esc } from './data.js';
import { inGroup } from './groups.js';
import { $, $$, svg, secTitle, renderChrome, initTicket, bindReveal, openState, todayHours, reduce, failPage } from './ui.js';

const img = (src, alt = '', eager = false) => `<img src="${esc(imageUrl(src))}" alt="${esc(alt)}"${eager ? '' : ' loading="lazy"'} decoding="async">`;

loadData().then((data) => {
  renderChrome(data, 'home');
  initTicket(data);
  hero(data);
  quick(data);
  entries(data);
  frames(data);
  spaHot(data);
  about(data);
  reasons(data);
  space(data);
  contact(data);
  bindReveal();
}).catch(failPage);

function hero({ site }) {
  const slides = site.hero || [];
  const box = $('[data-hero]');
  box.insertAdjacentHTML('afterbegin', slides.map((s, i) => `<div class="hero__slide${i ? '' : ' is-on'}">${img(s.image, '', i === 0)}</div>`).join(''));
  const content = $('[data-hero-box]');
  const dots = $('[data-hero-dots]');
  dots.innerHTML = slides.length > 1 ? slides.map((_, i) => `<button type="button" aria-label="Ảnh ${i + 1}" aria-current="${i === 0}"></button>`).join('') : '';
  let cur = 0, timer;
  const show = (i) => {
    cur = (i + slides.length) % slides.length;
    $$('.hero__slide', box).forEach((el, k) => el.classList.toggle('is-on', k === cur));
    $$('button', dots).forEach((b, k) => b.setAttribute('aria-current', String(k === cur)));
    const s = slides[cur];
    const Tag = cur === 0 ? 'h1' : 'p';
    content.classList.remove('is-in');
    content.innerHTML = `<span class="hero__script">${esc(s.script)}</span><${Tag} class="hero__title">${esc(s.title)}</${Tag}><p class="hero__text">${esc(s.text)}</p>
      <div class="hero__actions"><a class="btn btn--gold" href="nail.html">Xem menu Nail</a><a class="btn btn--ghost" href="spa.html">Xem menu Spa</a></div>`;
    requestAnimationFrame(() => requestAnimationFrame(() => content.classList.add('is-in')));
  };
  const auto = () => { clearInterval(timer); if (!reduce && slides.length > 1) timer = setInterval(() => show(cur + 1), 6000); };
  dots.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { show([...dots.children].indexOf(b)); auto(); } });
  let x0 = null;
  box.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) { show(cur + (dx < 0 ? 1 : -1)); auto(); } x0 = null; });
  show(0); auto();
}

function quick({ site }) {
  const t = todayHours(site);
  const os = openState(site);
  $('[data-quick]').innerHTML = [
    ['clock', os.open ? 'Đang mở cửa' : 'Giờ mở cửa', t ? `${t.open} đến ${t.close}` : 'Hôm nay nghỉ'],
    ['pin', 'Địa chỉ', `${site.street}, ${(site.district || '').split(',')[0]}`],
    ['phone', 'Hotline, Zalo', site.phone],
  ].map(([i, l, v]) => `<div class="quick__item"><span class="quick__icon">${svg(i)}</span><div><p class="quick__label">${esc(l)}</p><p class="quick__value">${esc(v)}</p></div></div>`).join('');
}

function entries({ nail, spa, items }) {
  $('[data-menus-title]').innerHTML = secTitle('Menu dịch vụ', 'Chọn điều bạn yêu thích', 'Hai menu riêng cho nail và spa. Chạm vào mẫu hoặc dịch vụ để thêm vào phiếu, đến tiệm đưa My xem.');
  $('[data-entries]').innerHTML = `
    <a class="entry reveal" href="nail.html">${img('assets/photos/site/hero-hands.jpg')}<div class="entry__body"><span class="script">Bộ sưu tập</span><h3>Menu Nail</h3>
      <ul>${nail.groups.slice(0, 6).map((g) => `<li>${esc(g.name)}</li>`).join('')}</ul><span class="btn btn--cream">Xem ${items.length} mẫu nail</span></div></a>
    <a class="entry reveal" href="spa.html">${img('assets/photos/spa/da-nong.jpg')}<div class="entry__body"><span class="script">Thư giãn</span><h3>Menu Spa</h3>
      <ul>${spa.categories.map((c) => `<li>${esc(c.name)}</li>`).join('')}</ul><span class="btn btn--cream">Xem ${spa.services.length} dịch vụ spa</span></div></a>`;
}

function frames({ nail, items }) {
  $('[data-nail-title]').innerHTML = secTitle('Mẫu nail theo nhóm', 'Đẹp tinh tế', 'Mỗi nhóm có nhiều mẫu để bạn chọn, giá tham khảo đã gồm công sơn.');
  $('[data-frames]').innerHTML = nail.groups.map((g) => {
    const pics = items.filter((i) => inGroup(i, g.id)).slice(0, 3);
    if (!pics.length) return '';
    while (pics.length < 3) pics.push(pics[0]);
    return `<a class="frame reveal" href="nail.html#${g.id}"><div class="frame__pics">${pics.map((p) => `<div class="img">${img(p, p.name)}</div>`).join('')}</div>
      <p class="frame__name">${esc(g.name)}</p><p class="frame__from">Từ ${fmtK(g.from)}</p></a>`;
  }).join('');
}

export function spaCard(s, { picked = false } = {}) {
  const off = s.old > s.price ? Math.round((1 - s.price / s.old) * 100) : 0;
  return `<article class="svc reveal${picked ? ' is-picked' : ''}" data-svc="${esc(s.id)}">
    ${off ? `<span class="svc__badge">-${off}%</span>` : ''}${s.hot ? '<span class="svc__hot">Bán chạy</span>' : ''}
    <div class="img">${s.image ? img(s.image, s.name) : ''}</div>
    <div class="svc__body"><h3 class="svc__name">${esc(s.name)}</h3><span class="pill">${svg('clock')} ${s.duration} phút</span>
      <p class="svc__desc">${esc(s.desc || '')}</p>
      <p class="price"><strong>${fmtK(s.price)}</strong>${off ? `<s>${fmtK(s.old)}</s>` : ''}</p></div>
    <div class="svc__foot"><a class="btn btn--sm btn--block" href="spa.html#${esc(s.cat)}">Xem trong menu spa</a></div></article>`;
}

function spaHot({ spa }) {
  $('[data-spa-title]').innerHTML = secTitle('Dịch vụ spa nổi bật', 'Thư giãn trọn vẹn');
  const list = spa.services.filter((s) => s.hot).slice(0, 4);
  $('[data-spa-hot]').innerHTML = (list.length ? list : spa.services.slice(0, 4)).map((s) => spaCard(s)).join('');
}

function about({ site, items, spa }) {
  const a = site.about || {};
  $('[data-about]').innerHTML = `<div class="about__pic reveal"><div class="img">${img(a.image, 'Không gian MyMy')}</div></div>
    <div class="about__text reveal">${secTitle(a.title || 'Về MyMy', 'Câu chuyện của')}
      <p>${esc(a.text || '')}</p>
      <div class="about__facts"><div><strong>${items.length}+</strong><span>mẫu nail</span></div><div><strong>${spa.services.length}</strong><span>dịch vụ spa</span></div><div><strong>7</strong><span>ngày mỗi tuần</span></div></div>
      <p><a class="btn" href="#lien-he">Ghé tiệm</a></p></div>`;
}

function reasons({ site }) {
  $('[data-reasons-title]').innerHTML = secTitle('Tại sao chọn MyMy', 'Yên tâm làm đẹp');
  $('[data-reasons]').innerHTML = (site.reasons || []).map((r) => `<div class="reason reveal"><div class="img">${img(r.image, '')}</div><h3>${esc(r.title)}</h3><p>${esc(r.text)}</p></div>`).join('');
}

function space({ site }) {
  $('[data-space-title]').innerHTML = secTitle('Không gian tiệm', 'Hình ảnh');
  $('[data-space]').innerHTML = (site.space || []).slice(0, 6).map((s) => `<div class="img reveal">${img(s, 'Không gian tiệm')}</div>`).join('');
}

function contact({ site }) {
  $('[data-contact-title]').innerHTML = secTitle('Ghé thăm MyMy', 'Hẹn gặp bạn');
  const today = new Date().getDay();
  $('[data-contact]').innerHTML = `
    <div class="card reveal"><h3>Thông tin tiệm</h3>
      <ul class="lines"><li>${svg('pin')}<span>${esc(site.street)}, ${esc(site.district)}</span></li><li>${svg('phone')}<a href="tel:${esc(site.phone.replace(/[^\d+]/g, ''))}">${esc(site.phone)}</a></li><li>${svg('clock')}<span>${esc(openState(site).text)}</span></li></ul>
      <div class="contact__btns">${site.links?.maps ? `<a class="btn" href="${esc(site.links.maps)}" target="_blank" rel="noopener">Chỉ đường</a>` : ''}${site.links?.zalo ? `<a class="btn btn--line" href="${esc(site.links.zalo)}" target="_blank" rel="noopener">Nhắn Zalo</a>` : ''}</div></div>
    <div class="card reveal"><h3>Giờ mở cửa</h3><dl class="hours">${(site.hours || []).map((h) => `<div class="${h.days.includes(today) ? 'is-today' : ''}"><dt>${esc(h.label)}</dt><dd>${esc(h.open)} đến ${esc(h.close)}</dd></div>`).join('')}</dl></div>`;
}
