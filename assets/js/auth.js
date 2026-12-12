// Đăng nhập trang quản trị trên web tĩnh (không có server).
// - Mật khẩu không lưu ở đâu cả: chỉ lưu "check" = một nửa kết quả PBKDF2(mật khẩu, salt).
// - Nửa còn lại làm khoá AES-GCM để mã hoá token GitHub ("vault") trong data/admin.json.
// => Chỉ người biết mật khẩu mới mở được token. Mật khẩu càng dài, càng khó đoán.

const te = new TextEncoder(), td = new TextDecoder();
const b64 = (u) => btoa(String.fromCharCode(...new Uint8Array(u)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function derive(password, saltB64, iter = 150000) {
  const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const base = await crypto.subtle.importKey('raw', te.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, 512));
  const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { key, check: b64(bits.slice(32)), salt: b64(salt), iter };
}

/** Trả về khoá nếu đúng tên đăng nhập và mật khẩu, ngược lại null. */
export async function verify(account, user, password) {
  if (!account || user.trim().toLowerCase() !== String(account.user).toLowerCase()) return null;
  const a = await derive(password, account.salt, account.iter);
  return a.check === account.check ? a : null;
}

export async function openVault(auth, vault) {
  const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(vault.iv) }, auth.key, unb64(vault.data));
  return JSON.parse(td.decode(data));
}

async function seal(auth, cfg) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, auth.key, te.encode(JSON.stringify(cfg)));
  return { iv: b64(iv), data: b64(data) };
}

/** Tạo nội dung data/admin.json mới (salt mới). cfg = {owner, repo, branch, token} hoặc null. */
export async function makeAccount(user, password, cfg) {
  const a = await derive(password);
  return { user: user.trim(), salt: a.salt, iter: a.iter, check: a.check, vault: cfg ? await seal(a, cfg) : null };
}
