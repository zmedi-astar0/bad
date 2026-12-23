// أدوات DOM: قالب html يهرّب كل القيم تلقائيًا (حماية XSS)، أيقونات، نوافذ، تنبيهات.
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Safe(String(s));
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (v) => (v instanceof Safe ? v.s : Array.isArray(v) ? v.map(fmt).join('') : v == null || v === false ? '' : esc(v));
export function html(strings, ...vals) {
  let out = '';
  strings.forEach((s, i) => { out += s; if (i < vals.length) out += fmt(vals[i]); });
  return new Safe(out);
}
export const mount = (el, safe) => { el.innerHTML = safe.s; return el; };
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const icon = (id, cls = '') => raw(`<svg class="icon ${esc(cls)}" aria-hidden="true"><use href="#${esc(id)}"/></svg>`);
export const art = (id, cls = '') => raw(`<svg class="art ${esc(cls)}" viewBox="0 0 64 64" aria-hidden="true"><use href="#${esc(id)}"/></svg>`);

// تفويض الأحداث: on(root, 'click', '[data-act]', (el, ev) => ...)
export function on(root, type, sel, fn) {
  root.addEventListener(type, (e) => { const el = e.target.closest(sel); if (el && root.contains(el)) fn(el, e); });
}

export function avatar(p, { size = '', badge = true } = {}) {
  const name = (p?.displayName || '?').trim();
  const frame = p?.equipped?.frame;
  return html`<span class="avatar ${size}">
    <span class="pic">${p?.avatarUrl ? raw(`<img src="${esc(p.avatarUrl)}" alt="">`) : name[0]}</span>
    ${frame ? raw(`<svg class="frame" viewBox="0 0 64 64"><use href="#${esc(frame.art)}"/></svg>`) : ''}
    ${p && 'online' in p ? raw(`<i class="on-dot ${p.online ? 'on' : ''}"></i>`) : ''}</span>`;
}
export const nameWithBadge = (p) => html`${p.displayName}${p.equipped?.badge ? raw(`<svg class="mini-badge" viewBox="0 0 64 64"><use href="#${esc(p.equipped.badge.art)}"/></svg>`) : ''}`;

export function toast(message, type = '') {
  const box = $('#toasts');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<svg class="icon"><use href="#${type === 'bad' ? 'x' : type === 'good' ? 'check' : 'bell'}"/></svg><span></span>`;
  el.lastChild.textContent = message;
  box.appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, type === 'bad' ? 4500 : 3200);
}

export function modal(content, { onClose } = {}) {
  const back = document.createElement('div');
  back.className = 'modal-backdrop';
  const box = document.createElement('div');
  box.className = 'modal glass';
  box.setAttribute('role', 'dialog');
  box.innerHTML = content.s;
  back.appendChild(box);
  const close = () => { back.remove(); document.removeEventListener('keydown', key); onClose?.(); };
  const key = (e) => { if (e.key === 'Escape') close(); };
  back.addEventListener('mousedown', (e) => { if (e.target === back) close(); });
  document.addEventListener('keydown', key);
  document.body.appendChild(back);
  return { el: box, close };
}
export function confirmBox(title, text, { ok = 'تأكيد', danger = false } = {}) {
  return new Promise((resolve) => {
    const m = modal(html`<h3>${title}</h3><p class="muted">${text}</p><div class="row" style="margin-top:20px"><button class="btn ${danger ? 'btn-danger' : 'btn-primary'} spacer" data-ok>${ok}</button><button class="btn spacer" data-no>إلغاء</button></div>`, { onClose: () => resolve(false) });
    m.el.querySelector('[data-ok]').onclick = () => { resolve(true); m.close(); };
    m.el.querySelector('[data-no]').onclick = () => m.close();
  });
}
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); } catch {
    const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
  }
  toast('تم النسخ', 'good');
}
export const timeFmt = (iso) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now());
