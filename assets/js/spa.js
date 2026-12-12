import { loadData, imageUrl, fmtK, esc } from './data.js';
import { $, $$, svg, secTitle, renderChrome, initTicket, bindReveal, ticket, toast, failPage, centerChip } from './ui.js';

let data;
loadData().then((d) => {
  data = d;
  renderChrome(d, 'spa');
  initTicket(d);
  render(); bindReveal(); spy();
  document.addEventListener('ticket:change', refreshButtons);
}).catch(failPage);

function card(s) {
  const off = s.old > s.price ? Math.round((1 - s.price / s.old) * 100) : 0;
  return `<article class="svc reveal" data-svc="${esc(s.id)}">
    ${off ? `<span class="svc__badge">-${off}%</span>` : ''}${s.hot ? '<span class="svc__hot">Bán chạy</span>' : ''}
    <div class="img">${s.image ? `<img src="${esc(imageUrl(s.image))}" alt="${esc(s.name)}" loading="lazy" decoding="async">` : ''}</div>
    <div class="svc__body"><h3 class="svc__name">${esc(s.name)}</h3><span class="pill">${svg('clock')} ${s.duration} phút</span>
      <p class="svc__desc">${esc(s.desc || '')}</p><p class="price"><strong>${fmtK(s.price)}</strong>${off ? `<s>${fmtK(s.old)}</s>` : ''}</p></div>
    <div class="svc__foot"><button class="btn btn--sm btn--block" type="button" data-pick="${esc(s.id)}"></button></div></article>`;
}

function render() {
  const { categories, services } = data.spa;
  const cats = categories.filter((c) => services.some((s) => s.cat === c.id));
  $('[data-cats]').innerHTML = cats.map((c, i) => `<a class="chip${i ? '' : ' is-on'}" href="#${c.id}">${esc(c.name)} <span class="chip__n">${services.filter((s) => s.cat === c.id).length}</span></a>`).join('');
  $('[data-spa]').innerHTML = cats.map((c) => `<div class="spa-cat" id="${c.id}">${secTitle(c.name, '', c.desc)}
    <div class="svc-grid">${services.filter((s) => s.cat === c.id).map(card).join('')}</div></div>`).join('');
  $('[data-spa]').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pick]');
    if (!b) return;
    const id = b.dataset.pick, s = services.find((x) => x.id === id);
    const had = ticket.state.items.find((t) => t.kind === 'spa' && t.serviceId === id);
    if (had) { ticket.remove(had.key); toast(`Đã bỏ "${s.name}" khỏi phiếu`); }
    else { ticket.add({ kind: 'spa', serviceId: id }); toast(`Đã thêm "${s.name}" vào phiếu`); }
  });
  refreshButtons();
}

function refreshButtons() {
  $$('[data-pick]').forEach((b) => {
    const on = ticket.has('spa', b.dataset.pick);
    b.innerHTML = on ? `${svg('check')} Đã chọn, bấm để bỏ` : 'Chọn dịch vụ này';
    b.classList.toggle('btn--line', on);
    b.closest('.svc').classList.toggle('is-picked', on);
  });
}

// đánh dấu nhóm đang xem trên thanh chip
function spy() {
  const chips = $$('[data-cats] .chip');
  const cats = $$('.spa-cat');
  let cur = '', tick = false;
  const update = () => {
    tick = false;
    const line = $('.chips-bar').getBoundingClientRect().bottom + 40;
    let id = cats[0]?.id;
    for (const c of cats) if (c.getBoundingClientRect().top <= line) id = c.id;
    if (id === cur) return;
    cur = id;
    chips.forEach((c) => c.classList.toggle('is-on', c.getAttribute('href') === `#${id}`));
    centerChip($(`[data-cats] [href="#${id}"]`));
  };
  addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(update); } }, { passive: true });
  update();
}
