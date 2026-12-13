import { loadData, imageUrl, fmtK, esc } from './data.js';
import { groupsOf, inGroup } from './groups.js';
import { $, $$, svg, secTitle, renderChrome, initTicket, bindReveal, ticket, toast, nailPrice, reduce, failPage, centerChip } from './ui.js';

const S = { data: null, group: 'all', list: [], index: 0, editing: null };
const groupOf = (id) => S.data.nail.groups.find((g) => g.id === id);

loadData().then((data) => {
  S.data = data;
  renderChrome(data, 'nail');
  initTicket(data, { onEdit: (entry) => openDetail(entry.itemId, [data.items.find((i) => i.id === entry.itemId)], entry) });
  const fromHash = location.hash.slice(1);
  if (data.nail.groups.some((g) => g.id === fromHash)) S.group = fromHash;
  tabs(); grid(); prices(); bindDetail(); bindReveal();
  document.addEventListener('ticket:change', grid);
  if (S.group !== 'all') setTimeout(() => { scrollTo(0, designsTop()); centerChip($(`[data-g="${S.group}"]`)); }, 60);
}).catch(failPage);

function itemsOf(g) { return g === 'all' ? S.data.items : S.data.items.filter((i) => inGroup(i, g)); }

const designsTop = () => $('#mau').getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle($('.chips-bar')).top) - $('.chips-bar').offsetHeight;

function tabs() {
  const all = [{ id: 'all', name: 'Tất cả' }, ...S.data.nail.groups];
  const el = $('[data-tabs]');
  el.innerHTML = all.map((g) => `<button class="chip" type="button" role="tab" data-g="${g.id}" aria-selected="${g.id === S.group}">${esc(g.name)} <span class="chip__n">${itemsOf(g.id).length}</span></button>`).join('');
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-g]');
    if (!b) return;
    S.group = b.dataset.g;
    $$('.chip', el).forEach((c) => c.setAttribute('aria-selected', String(c === b)));
    centerChip(b);
    history.replaceState(null, '', S.group === 'all' ? location.pathname : `#${S.group}`);
    grid();
    const top = designsTop();
    if (scrollY > top + 10 || scrollY < top - 400) scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
  });
}

function grid() {
  const g = groupOf(S.group);
  $('[data-group-title]').textContent = g ? g.name : 'Tất cả mẫu';
  $('[data-group-desc]').textContent = g ? `${g.desc} Giá từ ${fmtK(g.from)}.` : `${S.data.items.length} mẫu, mẫu mới nhất ở đầu. Chọn nhóm ở trên để lọc.`;
  const list = itemsOf(S.group);
  const weekAgo = Date.now() - 7 * 864e5;
  $('[data-designs]').innerHTML = list.length ? list.map((it) => {
    const tag = it.hot ? '<span class="design__tag">Hot</span>' : Date.parse(it.added) > weekAgo ? '<span class="design__tag design__tag--new">Mới</span>' : '';
    return `<button class="design reveal" type="button" data-id="${esc(it.id)}">
      ${tag}${ticket.has('nail', it.id) ? `<span class="design__picked" aria-label="Đã chọn">${svg('check')}</span>` : ''}
      <span class="img"><img src="${esc(imageUrl(it))}" alt="${esc(it.name)}" loading="lazy" decoding="async"></span>
      <span class="design__body"><span class="design__name">${esc(it.name)}</span><span class="design__price">Từ <b>${fmtK(it.price ?? groupOf(it.group)?.from)}</b></span></span>
    </button>`;
  }).join('') : '<p class="empty" style="grid-column:1/-1">Nhóm này chưa có ảnh mẫu. Tiệm sẽ cập nhật sớm.</p>';
  $('[data-designs]').onclick = (e) => { const c = e.target.closest('[data-id]'); if (c) openDetail(c.dataset.id, list); };
  bindReveal($('[data-designs]'));
}

function prices() {
  $('[data-price-title]').innerHTML = secTitle('Bảng giá nail', 'Giá tham khảo', 'Giá tính theo nghìn đồng, chưa gồm vẽ và đính đá theo mẫu. Giá chốt tại tiệm.');
  $('[data-prices]').innerHTML = (S.data.nail.prices || []).map((p) => `<div class="pricecol"><h3>${esc(p.name)}</h3><ul>${p.items.map((i) => `<li><span>${esc(i.name)}</span><i></i><b>${fmtK(i.price)}</b></li>`).join('')}</ul></div>`).join('');
}

// ---------- Sheet chi tiết ----------
const dlg = () => $('#detail');
const defaults = () => Object.fromEntries(S.data.nail.options.map((o) => [o.id, o.type === 'multi' ? [] : o.choices[0]?.id]));

function openDetail(id, list, editing = null) {
  S.list = list?.length ? list : S.data.items;
  S.index = Math.max(0, S.list.findIndex((x) => x.id === id));
  S.editing = editing;
  fill(editing?.opts, editing?.note);
  if (!dlg().open) dlg().showModal();
}

function fill(opts, note = '') {
  const it = S.list[S.index];
  const g = groupOf(it.group);
  const img = $('[data-d-img]');
  img.classList.remove('swap'); void img.offsetWidth; img.classList.add('swap');
  img.src = imageUrl(it); img.alt = it.name;
  $('[data-d-group]').textContent = groupsOf(it).map((id) => groupOf(id)?.name).filter(Boolean).join(', ');
  $('[data-d-title]').textContent = it.name;
  $('[data-d-price]').innerHTML = `Giá mẫu từ <b>${fmtK(it.price ?? g?.from)}</b>`;
  const o = opts || defaults();
  $('[data-d-opts]').innerHTML = S.data.nail.options.map((op) => `<fieldset class="opt"><legend>${esc(op.label)}</legend><div class="opt__list">${op.choices.map((c) => {
    const on = op.type === 'multi' ? (o[op.id] || []).includes(c.id) : o[op.id] === c.id;
    return `<label class="opt__c"><input type="${op.type === 'multi' ? 'checkbox' : 'radio'}" name="${op.id}" value="${c.id}"${on ? ' checked' : ''}><span>${esc(c.label)}${c.add ? ` <small>+${c.add}k</small>` : ''}</span></label>`;
  }).join('')}</div></fieldset>`).join('');
  $('[data-form]').note.value = note || '';
  $$('[data-step]').forEach((b) => (b.hidden = S.list.length < 2 || !!S.editing));
  $('[data-d-submit]').textContent = S.editing ? 'Lưu thay đổi' : ticket.has('nail', it.id) ? 'Thêm lần nữa' : 'Thêm vào phiếu';
  total();
  $('.sheet__body').scrollTop = 0;
}

function read() {
  const f = $('[data-form]');
  return Object.fromEntries(S.data.nail.options.map((o) => [o.id, o.type === 'multi' ? $$(`input[name="${o.id}"]:checked`, f).map((i) => i.value) : $(`input[name="${o.id}"]:checked`, f)?.value ?? null]));
}
function total() { const it = S.list[S.index]; $('[data-d-total]').textContent = fmtK(nailPrice(S.data.nail, it, groupOf(it.group)?.from, read())); }
function step(d) { if (S.list.length < 2 || S.editing) return; S.index = (S.index + d + S.list.length) % S.list.length; fill(read(), $('[data-form]').note.value); }

function bindDetail() {
  const d = dlg(), f = $('[data-form]');
  f.addEventListener('change', total);
  $$('[data-step]').forEach((b) => b.addEventListener('click', () => step(+b.dataset.step)));
  $('[data-close]').addEventListener('click', () => d.close());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('keydown', (e) => { if (e.target.tagName === 'TEXTAREA') return; if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
  const m = $('.sheet__media'); let x0 = null, y0 = null;
  m.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  m.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1); x0 = null; });
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const it = S.list[S.index];
    const entry = { kind: 'nail', itemId: it.id, opts: read(), note: f.note.value.trim() };
    if (S.editing) { Object.assign(ticket.state.items.find((t) => t.key === S.editing.key), entry); ticket.save(); d.close(); toast('Đã lưu thay đổi'); document.dispatchEvent(new CustomEvent('ticket:open')); return; }
    ticket.add(entry); d.close(); toast(`Đã thêm "${it.name}" vào phiếu`);
  });
}
