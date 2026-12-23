// عميل REST: يعيد البيانات أو يرمي Error برسالة عربية جاهزة للعرض
import { config } from './config.js';
import { upload } from './chatBackend.js';
import { handle } from './backend.js';
export class ApiError extends Error { constructor(msg, code, status) { super(msg); this.code = code; this.status = status; } }

const pending = new Map(); // دمج طلبات GET المتطابقة
const limit = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('انتهت مهلة الاتصال، حاول مرة أخرى')), ms); })]).finally(() => clearTimeout(t)); };
function request(method, url, body, isForm) {
  if (method !== 'GET') return send(method, url, body, isForm);
  if (!pending.has(url)) pending.set(url, send(method, url).finally(() => pending.delete(url)));
  return pending.get(url);
}
async function send(method, url, body, isForm = false) {
  if (config.isPages && (!config.supabaseUrl || !config.supabaseAnonKey)) {
    throw new ApiError('إعدادات Supabase غير مهيأة لهذا الموقع', 'configuration', 0);
  }
  if (config.supabaseUrl) {
    try { return await limit(handle(method, url, body), isForm ? 60000 : 15000); } catch (e) { throw new ApiError(e.message, e.code, e.code === 'unauthorized' ? 401 : 400); }
  }
  let res;
  try {
    res = await fetch(url, { method, signal: AbortSignal.timeout(isForm ? 60000 : 15000), credentials: 'same-origin', headers: body && !isForm ? { 'Content-Type': 'application/json' } : {}, body: body ? (isForm ? body : JSON.stringify(body)) : undefined });
  } catch { throw new ApiError('تعذّر الاتصال بالخادم. تحقق من الإنترنت', 'network', 0); }
  let data = null;
  try { data = await res.json(); } catch { /* لا محتوى */ }
  if (!res.ok) throw new ApiError(data?.error?.message || 'حدث خطأ غير متوقع', data?.error?.code, res.status);
  return data;
}
export const api = {
  get: (u) => request('GET', u),
  post: (u, b = {}) => request('POST', u, b),
  patch: (u, b) => request('PATCH', u, b),
  upload(u, file, extra = {}) {
    const chat = config.supabaseUrl && u.match(/^\/api\/sessions\/([\w-]+)\/upload$/);
    if (chat) return upload(chat[1], file, extra);
    const img = config.supabaseUrl && u.match(/^\/api\/profile\/(avatar|cover)$/);
    if (img) return request('POST', u, { file }, true);
    const fd = new FormData();
    fd.append('file', file);
    Object.entries(extra).forEach(([k, v]) => fd.append(k, v));
    return request('POST', u, fd, true);
  },
};
