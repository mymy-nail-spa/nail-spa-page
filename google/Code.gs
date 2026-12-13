/**
 * Sổ phiếu khách của MyMy Nail & Spa (Google Apps Script).
 * Web gửi phiếu khách đã xác nhận tới đây. Phiếu vào Google Sheet, ảnh khách vào Google Drive,
 * cả hai nằm trong tài khoản Google của bạn và chỉ bạn xem được.
 * Khách đặt lịch thì có thêm lịch hẹn trong Google Calendar và một email báo.
 *
 * Cài một lần:
 *  1. Chọn hàm caiDat ở thanh trên, bấm Run, cho phép quyền.
 *  2. Copy "Mã quản lý" trong Execution log.
 *  3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 *  4. Dán đường dẫn web app và mã quản lý vào trang quản trị > Tài khoản > Sổ phiếu khách.
 *
 * Cập nhật mã về sau: dán mã mới, lưu, chạy lại caiDat để cấp quyền mới (nếu có),
 * rồi Deploy > Manage deployments > bút chì > Version: New version > Deploy.
 */
const TZ = 'Asia/Ho_Chi_Minh';
const VERSION = 3;        // trang quản trị dựa vào số này để nhắc cập nhật mã
const HEAD = ['Mã phiếu', 'Số phiếu', 'Ngày', 'Giờ xác nhận', 'Cập nhật lúc', 'Số lần xác nhận', 'Nội dung', 'Tổng (nghìn)', 'Dữ liệu', 'Ảnh', 'Giá chốt', 'Lịch hẹn', 'Ngày gửi'];
const MAX_DAY = 200;      // số phiếu tối đa một ngày, để người lạ không làm đầy Drive
const MAX_BOOK = 40;      // số lịch hẹn mới tối đa một ngày (Gmail giới hạn 100 email mỗi ngày)
const BOOK_DAYS = 60;     // đặt trước tối đa bao nhiêu ngày
const BOOK_MINUTES = 60;  // độ dài một lịch hẹn trên Calendar
const REMIND = [60, 1440]; // nhắc trước bao nhiêu phút: 1 giờ và 1 ngày
const MAX_EDITS = 30;     // số lần xác nhận tối đa của một phiếu
const MAX_PHOTOS = 3;
const MAX_PHOTO = 900000; // ký tự base64, khoảng 650 KB

function caiDat() {
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('SHEET')) {
    const ss = SpreadsheetApp.create('MyMy - Phiếu khách');
    const sh = ss.getSheets()[0];
    sh.setName('Phieu');
    sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold');
    sh.setFrozenRows(1);
    p.setProperty('SHEET', ss.getId());
  }
  if (!p.getProperty('FOLDER')) p.setProperty('FOLDER', DriveApp.createFolder('MyMy - Ảnh mẫu của khách').getId());
  if (!p.getProperty('KEY')) p.setProperty('KEY', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  console.log('Mã quản lý (không gửi cho ai): ' + p.getProperty('KEY'));
  console.log('Sheet phiếu khách: ' + SpreadsheetApp.openById(p.getProperty('SHEET')).getUrl());
}

/** Thử thông báo: tạo lịch hẹn giả sau 10 phút (nhắc trước 5 phút) và gửi một email. Xoá lịch giả sau khi thử. */
function thuThongBao() {
  const start = new Date(Date.now() + 10 * 60000);
  const ev = CalendarApp.getDefaultCalendar().createEvent('THỬ: Nail · A000 · Tên khách · 0900000000', start, new Date(start.getTime() + BOOK_MINUTES * 60000));
  ev.removeAllReminders();
  ev.addPopupReminder(5);
  notify('THỬ: khách đặt lịch', 'Nếu điện thoại báo email này thì bạn sẽ biết ngay khi có khách đặt lịch.');
  console.log('Đã gửi email thử. Khoảng 5 phút nữa điện thoại sẽ hiện nhắc hẹn từ Google Calendar.');
}

function doGet() { return reply({ ok: true, name: 'MyMy', version: VERSION }); }

function doPost(e) {
  try {
    const q = JSON.parse(e.postData.contents);
    if (q.action === 'confirm' || q.action === 'book') return reply(locked(() => confirmTicket(q)));
    const key = PropertiesService.getScriptProperties().getProperty('KEY');
    if (!key || q.key !== key) throw new Error('Mã quản lý không đúng.');
    if (q.action === 'ping') return reply({ ok: true, sheet: SpreadsheetApp.openById(prop('SHEET')).getUrl() });
    if (q.action === 'list') return reply(listTickets(q));
    if (q.action === 'photo') return reply(readPhoto(q));
    if (q.action === 'price') return reply(locked(() => savePrices(q)));
    if (q.action === 'delete') return reply(locked(() => deleteTicket(q)));
    throw new Error('Yêu cầu không hợp lệ.');
  } catch (err) {
    return reply({ ok: false, error: String(err.message || err) });
  }
}

// ---------- Khách xác nhận phiếu: cùng mã phiếu thì ghi đè bằng nội dung mới nhất ----------
function confirmTicket(q) {
  if (!/^[0-9a-f-]{36}$/.test(String(q.id)) || !/^[A-Z]\d{2,3}$/.test(String(q.code))) throw new Error('Phiếu không hợp lệ.');
  if (!Array.isArray(q.items) || !q.items.length || q.items.length > 40) throw new Error('Phiếu trống hoặc quá dài.');
  const items = withKeys(q.items.map(cleanItem));
  const json = JSON.stringify(items);
  if (json.length > 45000) throw new Error('Phiếu quá dài.');

  const sh = sheet();
  const now = new Date();
  const today = day(now);
  const old = findRow(sh, q.id);
  const edits = old ? Number(old.values[5]) + 1 : 1;
  const oldBook = old && old.values[11] ? JSON.parse(old.values[11]) : null;
  const book = q.action === 'book' ? cleanBooking(q.booking, oldBook, now) : oldBook;
  if (edits > MAX_EDITS) throw new Error('Phiếu này đã sửa quá nhiều lần. Bạn báo My giúp nhé.');
  if (!old && column(sh, 13).filter((d) => d === today).length >= MAX_DAY) throw new Error('Hôm nay tiệm đã nhận đủ phiếu. Bạn báo My giúp nhé.');
  if (book && !oldBook) {
    const sentDays = column(sh, 13), books = column(sh, 12);
    if (books.filter((b, i) => b && sentDays[i] === today).length >= MAX_BOOK) throw new Error('Hôm nay tiệm đã nhận đủ lịch hẹn. Bạn gọi My giúp nhé.');
  }

  // ảnh: giữ ảnh đã có, thêm ảnh mới, bỏ ảnh khách đã xoá khỏi phiếu
  const had = old ? JSON.parse(old.values[9] || '{}') : {};
  const sent = {};
  (Array.isArray(q.photos) ? q.photos.slice(0, MAX_PHOTOS) : []).forEach((p) => { sent[p.id] = String(p.data || ''); });
  const want = items.filter((i) => i.kind === 'own').map((i) => i.photo);
  if (want.length > MAX_PHOTOS) throw new Error('Mỗi phiếu tối đa ' + MAX_PHOTOS + ' ảnh của khách.');
  const photos = {};
  want.forEach((id) => {
    if (had[id]) { photos[id] = had[id]; return; }
    const data = sent[id] || '';
    if (data.indexOf('/9j/') !== 0 || data.length > MAX_PHOTO) throw new Error('Ảnh không hợp lệ hoặc quá lớn.');
    const blob = Utilities.newBlob(Utilities.base64Decode(data), 'image/jpeg', today + '-' + q.code + '-' + id + '.jpg');
    photos[id] = DriveApp.getFolderById(prop('FOLDER')).createFile(blob).getId();
  });

  // giá My đã chốt được giữ lại cho những mục vẫn còn trong phiếu
  const final = readFinal(old && old.values[10]);
  Object.keys(final.p).filter((k) => !items.some((i) => i.key === k)).forEach((k) => { delete final.p[k]; });

  const text = summary(items, final.p, book);
  if (book) book.event = saveEvent(book, kindOf(items) + ' · ' + q.code, text);

  const row = [q.id, q.code, book ? book.date : old ? old.values[2] : today, old ? old.values[3] : time(now), old ? time(now) : '', String(edits), text, String(totalOf(items, final.p)), json, JSON.stringify(photos), JSON.stringify(final), book ? JSON.stringify(book) : '', (old && (old.values[12] || old.values[2])) || today];
  let n = old && old.row;
  if (!n) { n = sh.getLastRow() + 1; if (n > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 200); }
  writeHead(sh);
  sh.getRange(n, 1, 1, row.length).setNumberFormat('@').setValues([row]);
  Object.keys(had).filter((id) => !photos[id]).forEach((id) => trash(had[id]));
  if (book && !sameBooking(book, oldBook)) {
    try { notify((oldBook ? 'Khách đổi lịch: ' : 'Khách đặt lịch: ') + kindOf(items) + ' · ' + q.code + ' · ' + when(book), book.name + ' · ' + book.phone + '\n\n' + text); } catch (e) { console.warn(e); }
  }
  return { ok: true, code: q.code, booked: !!book };
}

// ---------- Đặt lịch ----------
function cleanBooking(b, old, now) {
  const out = { date: String(b && b.date), time: String(b && b.time), name: String((b && b.name) || '').replace(/\s+/g, ' ').trim().slice(0, 60), phone: String((b && b.phone) || '') };
  const start = startOf(out);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(out.date) || !/^\d{2}:\d{2}$/.test(out.time) || isNaN(start) || day(start) !== out.date) throw new Error('Ngày giờ hẹn không hợp lệ.');
  if (!out.name) throw new Error('Bạn nhập tên giúp My nhé.');
  if (!/^\d{9,11}$/.test(out.phone)) throw new Error('Số điện thoại cần từ 9 đến 11 số.');
  // khách sửa món sau giờ hẹn thì vẫn cho, miễn không đổi sang giờ đã qua
  if (!(old && old.date === out.date && old.time === out.time) && (start <= now || start - now > BOOK_DAYS * 864e5)) throw new Error('Ngày giờ hẹn đã qua hoặc quá xa. Bạn chọn lại nhé.');
  if (old && old.event) out.event = old.event;
  return out;
}
function startOf(b) { return new Date(b.date + 'T' + b.time + ':00+07:00'); }
function when(b) { return b.date.slice(8) + '/' + b.date.slice(5, 7) + ' ' + b.time; }
function sameBooking(a, b) { return !!b && ['date', 'time', 'name', 'phone'].every((k) => a[k] === b[k]); }
function kindOf(items) { const spa = items.some((i) => i.kind === 'spa'), nail = items.some((i) => i.kind !== 'spa'); return spa && nail ? 'Nail + Spa' : spa ? 'Spa' : 'Nail'; }

function saveEvent(b, label, text) {
  const title = [label, b.name, b.phone, when(b)].join(' · ');
  const start = startOf(b), end = new Date(start.getTime() + BOOK_MINUTES * 60000);
  let ev = null;
  if (b.event) { try { ev = CalendarApp.getDefaultCalendar().getEventById(b.event); } catch (e) { console.warn(e); } }
  if (ev) { ev.setTitle(title); ev.setTime(start, end); ev.setDescription(text); return b.event; }
  ev = CalendarApp.getDefaultCalendar().createEvent(title, start, end, { description: text });
  ev.removeAllReminders();
  REMIND.forEach((m) => ev.addPopupReminder(m));
  return ev.getId();
}
function dropEvent(id) { try { const ev = CalendarApp.getDefaultCalendar().getEventById(id); if (ev) ev.deleteEvent(); } catch (e) { console.warn(e); } }
function notify(subject, body) { MailApp.sendEmail(Session.getEffectiveUser().getEmail(), subject, body); }

function cleanItem(i) {
  const s = (v, n) => String(v == null ? '' : v).slice(0, n);
  const kind = ['nail', 'spa', 'own'].indexOf(i.kind) >= 0 ? i.kind : 'nail';
  const price = Number(i.price);
  const out = { kind: kind, name: s(i.name, 120), group: s(i.group, 160), note: s(i.note, 300) };
  out.lines = (Array.isArray(i.lines) ? i.lines : []).slice(0, 12).map((l) => [s(l[0], 60), s(l[1], 200)]);
  if (/^[a-z0-9]{4,20}$/.test(String(i.key))) out.key = i.key;
  if (kind === 'own') {
    if (!/^[a-z0-9]{6,20}$/.test(String(i.photo))) throw new Error('Ảnh không hợp lệ.');
    out.photo = i.photo;
  } else {
    out.price = price >= 0 && price < 100000 ? Math.round(price) : 0;
    out.img = s(i.img, 300);
  }
  return out;
}

// ---------- Giá chốt: { e: số lần khách xác nhận lúc chốt, p: { mã mục: giá } } ----------
function withKeys(items) { items.forEach((i, n) => { i.key = i.key || i.photo || 'muc' + n; }); return items; }
function readFinal(s) { const f = s ? JSON.parse(s) : {}; return { e: f.e || 0, p: f.p || {} }; }
function priceOf(i, p) { return p[i.key] != null ? p[i.key] : i.price; }
function totalOf(items, p) { return items.reduce((t, i) => t + (priceOf(i, p) || 0), 0); }
function writeHead(sh) { const r = sh.getRange(1, 1, 1, HEAD.length); if (!r.getDisplayValues()[0][HEAD.length - 1]) r.setValues([HEAD]); }

function savePrices(q) {
  const sh = sheet();
  const r = findRow(sh, q.id);
  if (!r) throw new Error('Không tìm thấy phiếu. Có thể phiếu đã bị xoá.');
  const items = withKeys(JSON.parse(r.values[8]));
  const p = {};
  items.forEach((i) => {
    const v = (q.prices || {})[i.key];
    if (v == null || v === '') return;
    if (!(Number(v) >= 0 && Number(v) < 100000)) throw new Error('Giá không hợp lệ.');
    p[i.key] = Math.round(Number(v));
  });
  const final = { e: Number(r.values[5]), p: p };
  const total = totalOf(items, p);
  writeHead(sh);
  sh.getRange(r.row, 7, 1, 2).setNumberFormat('@').setValues([[summary(items, p, r.values[11] ? JSON.parse(r.values[11]) : null), String(total)]]);
  sh.getRange(r.row, 11, 1, 1).setNumberFormat('@').setValues([[JSON.stringify(final)]]);
  return { ok: true, final: final, total: total };
}

function summary(items, p, book) {
  return (book ? 'Hẹn ' + when(book) + ' | ' + book.name + ' | ' + book.phone + '\n' : '') + items.map((i, n) => (n + 1) + ') ' + [i.kind === 'spa' ? 'Spa' : 'Nail', i.name].concat(i.lines.map((l) => l[0] + ': ' + l[1]), i.note ? ['Ghi chú: ' + i.note] : [], priceOf(i, p) == null ? ['giá báo tại tiệm'] : [priceOf(i, p) + 'k']).join(' | ')).join('\n');
}

// ---------- Trang quản trị ----------
function listTickets(q) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(q.date)) ? q.date : day(new Date());
  const sh = sheet();
  const days = column(sh, 3);
  const today = day(new Date());
  const counts = {};
  days.forEach((d) => { if (d) counts[d] = (counts[d] || 0) + 1; });
  const codes = column(sh, 2);
  const upcoming = column(sh, 12).map((b, i) => (b && days[i] >= today ? Object.assign(publicBooking(b), { code: codes[i] }) : null)).filter(Boolean)
    .sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
  const tickets = [];
  const first = days.indexOf(date), last = days.lastIndexOf(date);
  if (first >= 0) {
    sh.getRange(first + 2, 1, last - first + 1, HEAD.length).getDisplayValues().forEach((v) => {
      if (v[2] === date) tickets.push({ id: v[0], code: v[1], time: v[3], updated: v[4], edits: Number(v[5]), total: Number(v[7]), items: withKeys(JSON.parse(v[8])), final: readFinal(v[10]), booking: v[11] ? publicBooking(v[11]) : null, sent: v[12] });
    });
  }
  return { ok: true, version: VERSION, today: today, date: date, counts: counts, upcoming: upcoming, tickets: tickets.reverse() };
}
function publicBooking(s) { const b = JSON.parse(s); return { date: b.date, time: b.time, name: b.name, phone: b.phone }; }

function readPhoto(q) {
  const r = findRow(sheet(), q.id);
  const file = r && JSON.parse(r.values[9] || '{}')[q.photo];
  if (!file) throw new Error('Không tìm thấy ảnh.');
  return { ok: true, data: Utilities.base64Encode(DriveApp.getFileById(file).getBlob().getBytes()) };
}

function deleteTicket(q) {
  const sh = sheet();
  const r = findRow(sh, q.id);
  if (!r) return { ok: true };
  const photos = JSON.parse(r.values[9] || '{}');
  Object.keys(photos).forEach((id) => trash(photos[id]));
  const book = r.values[11] ? JSON.parse(r.values[11]) : null;
  if (book && book.event) dropEvent(book.event);
  sh.deleteRow(r.row);
  return { ok: true };
}

// ---------- Tiện ích ----------
function prop(k) { const v = PropertiesService.getScriptProperties().getProperty(k); if (!v) throw new Error('Chưa chạy hàm caiDat.'); return v; }
function sheet() { return SpreadsheetApp.openById(prop('SHEET')).getSheetByName('Phieu'); }
function column(sh, c) { const n = sh.getLastRow() - 1; return n > 0 ? sh.getRange(2, c, n, 1).getDisplayValues().map((r) => r[0]) : []; }
function findRow(sh, id) {
  const i = column(sh, 1).indexOf(String(id));
  return i < 0 ? null : { row: i + 2, values: sh.getRange(i + 2, 1, 1, HEAD.length).getDisplayValues()[0] };
}
function trash(id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { console.warn(e); } }
function day(d) { return Utilities.formatDate(d, TZ, 'yyyy-MM-dd'); }
function time(d) { return Utilities.formatDate(d, TZ, 'HH:mm'); }
function locked(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { const r = fn(); SpreadsheetApp.flush(); return r; } finally { lock.releaseLock(); }
}
function reply(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
