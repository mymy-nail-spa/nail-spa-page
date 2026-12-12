// Đọc dữ liệu web. Mọi ảnh đi qua imageUrl(), nên đổi nơi lưu ảnh (GitHub -> Google Drive...) chỉ sửa ở đây.

export const FILES = { site: 'data/site.json', nail: 'data/nail.json', spa: 'data/spa.json', gallery: 'data/gallery.json' };

async function getJSON(path) {
  const res = await fetch(`${path}?v=${Date.now().toString(36)}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Không tải được ${path} (${res.status})`);
  return res.json();
}

export async function loadData(base = '') {
  const entries = await Promise.all(Object.entries(FILES).map(async ([k, p]) => [k, await getJSON(base + p)]));
  const d = Object.fromEntries(entries);
  d.items = (d.gallery.items || []).slice().sort((a, b) => (b.added || '').localeCompare(a.added || ''));
  return d;
}

/**
 * URL hiển thị của một ảnh. Chấp nhận:
 *  - chuỗi đường dẫn trong repo ("assets/photos/a.jpg") hoặc URL đầy đủ ("https://...")
 *  - mục ảnh { src } hoặc { drive: "<id file Google Drive>" }
 */
export function imageUrl(x, { base = '', width = 1200 } = {}) {
  if (!x) return '';
  if (typeof x === 'string') return /^(https?:|blob:|data:)/.test(x) ? x : base + x;
  if (x.preview) return x.preview;
  if (x.drive) return `https://lh3.googleusercontent.com/d/${encodeURIComponent(x.drive)}=w${width}`;
  return imageUrl(x.src, { base });
}

export const fmtK = (n) => `${Math.round(n || 0).toLocaleString('vi-VN')}k`;
export const fmtVND = (n) => `${(Math.round(n || 0) * 1000).toLocaleString('vi-VN')}đ`;
export const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
