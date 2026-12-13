// Gửi và đọc phiếu khách qua web app Google Apps Script (mã nguồn: google/Code.gs).

/** Ngày theo giờ Việt Nam, dạng 2026-12-13. */
export const vnDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

export async function callTickets(url, body) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 60000);
  let r;
  try {
    // text/plain: Apps Script không trả lời yêu cầu kiểm tra CORS (preflight)
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctl.signal });
    r = await res.json();
  } catch { throw new Error('Không kết nối được sổ phiếu. Kiểm tra mạng rồi thử lại.'); } finally { clearTimeout(t); }
  if (!r.ok) throw new Error(r.error || 'Sổ phiếu báo lỗi.');
  return r;
}
