// Ghi dữ liệu và ảnh vào repo GitHub bằng Git Data API: mọi thay đổi trong MỘT commit.
// Token: fine-grained, chỉ chọn repo của web, quyền "Contents: Read and write".

const API = 'https://api.github.com';

export class GitHubStore {
  constructor({ owner, repo, branch = 'main', token }) { Object.assign(this, { owner, repo, branch, token }); }

  async req(path, opts = {}) {
    const res = await fetch(`${API}/repos/${this.owner}/${this.repo}${path}`, {
      ...opts,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${this.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
    if (!res.ok) {
      let msg = ''; try { msg = (await res.json()).message; } catch {}
      const err = new Error(explain(res.status, msg)); err.status = res.status; throw err;
    }
    return res.status === 204 ? null : res.json();
  }

  async check() {
    const r = await this.req('');
    if (!r.permissions?.push) throw new Error('Token này chỉ đọc được repo. Cấp thêm quyền "Contents: Read and write".');
    await this.req(`/branches/${encodeURIComponent(this.branch)}`);
    return r;
  }

  async readJSON(path) {
    const r = await this.req(`/contents/${path}?ref=${encodeURIComponent(this.branch)}&t=${Date.now()}`);
    const bytes = Uint8Array.from(atob(r.content.replace(/\n/g, '')), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  }

  /**
   * @param {string} message
   * @param {{path:string, text?:string, blob?:Blob}[]} files
   * @param {string[]} remove  đường dẫn file cần xoá
   */
  async commit(message, files, remove = [], onStep = () => {}) {
    const tree = [];
    let n = 0;
    const imgs = files.filter((f) => f.blob);
    for (const f of imgs) {
      onStep(`Đang tải ảnh ${++n}/${imgs.length}`);
      const b = await this.req('/git/blobs', { method: 'POST', body: JSON.stringify({ content: await toBase64(f.blob), encoding: 'base64' }) });
      tree.push({ path: f.path, mode: '100644', type: 'blob', sha: b.sha });
    }
    for (const f of files.filter((x) => x.text != null)) tree.push({ path: f.path, mode: '100644', type: 'blob', content: f.text });
    for (let attempt = 0; attempt < 3; attempt++) {
      onStep('Đang lưu thay đổi');
      const ref = await this.req(`/git/ref/heads/${encodeURIComponent(this.branch)}`);
      const head = ref.object.sha;
      const base = await this.req(`/git/commits/${head}`);
      const existing = remove.length ? await this.listPaths(base.tree.sha) : new Set();
      const t = [...tree, ...remove.filter((p) => existing.has(p)).map((path) => ({ path, mode: '100644', type: 'blob', sha: null }))];
      const nt = await this.req('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: base.tree.sha, tree: t }) });
      const c = await this.req('/git/commits', { method: 'POST', body: JSON.stringify({ message, tree: nt.sha, parents: [head] }) });
      try {
        await this.req(`/git/refs/heads/${encodeURIComponent(this.branch)}`, { method: 'PATCH', body: JSON.stringify({ sha: c.sha }) });
        return c.sha;
      } catch (e) { if (e.status !== 422 || attempt === 2) throw e; }
    }
  }

  async listPaths(treeSha) {
    const r = await this.req(`/git/trees/${treeSha}?recursive=1`);
    return new Set(r.tree.filter((x) => x.type === 'blob').map((x) => x.path));
  }

  rawUrl(path) { return `https://raw.githubusercontent.com/${this.owner}/${this.repo}/${this.branch}/${path}`; }
}

async function toBase64(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return btoa(s);
}

function explain(status, msg) {
  if (status === 401) return 'Token không đúng hoặc đã hết hạn. Tạo token mới rồi nhập lại.';
  if (status === 403) return `GitHub từ chối quyền ghi (${msg || 'thiếu quyền'}). Kiểm tra token có quyền "Contents: Read and write".`;
  if (status === 404) return 'Không tìm thấy repo, nhánh hoặc file. Kiểm tra tên tài khoản, tên repo và nhánh.';
  if (status === 409) return 'Repo đang trống. Đẩy mã nguồn web lên trước rồi mới lưu.';
  return `GitHub báo lỗi ${status}${msg ? `: ${msg}` : ''}.`;
}

// ---------- Xử lý ảnh trên điện thoại: xoay đúng chiều, thu nhỏ, nén JPG ----------
export async function processImage(file, maxEdge = 1600, quality = 0.85) {
  let src;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch {
    const url = URL.createObjectURL(file);
    try { src = new Image(); src.src = url; await src.decode(); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
  const sw = src.width || src.naturalWidth, sh = src.height || src.naturalHeight;
  const k = Math.min(1, maxEdge / Math.max(sw, sh));
  const w = Math.round(sw * k), h = Math.round(sh * k);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(src, 0, 0, w, h);
  src.close?.();
  const blob = await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), 'image/jpeg', quality));
  return { blob, w, h };
}
