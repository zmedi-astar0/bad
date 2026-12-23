import { html, icon } from '../lib/dom.js';
import { t } from '../i18n.js';

export const authLayout = (title, sub, body, footer = '') => html`
  <div class="auth-wrap"><div class="card auth-card">
    <a href="#/" class="logo"><span class="mark">${icon('heart')}</span><span>LOVE SPACE</span></a>
    <h1 class="h2 center">${title}</h1><p class="muted center" style="margin:6px 0 22px">${sub}</p>
    ${body}<p class="center muted" style="margin-top:18px">${footer}</p>
  </div></div>`;

export function pwField(id = 'password', label = 'كلمة المرور', autocomplete = 'current-password') {
  return html`<div class="field"><label for="${id}">${t(label)}</label>
    <div class="pw-wrap"><input class="input" id="${id}" name="${id}" type="password" autocomplete="${autocomplete}" required minlength="8" maxlength="100">
    <button type="button" class="btn btn-icon btn-ghost" data-toggle="${id}" aria-label="إظهار">${icon('eye')}</button></div></div>`;
}
export function bindForm(root, handler) {
  root.querySelectorAll('[data-toggle]').forEach((b) => b.addEventListener('click', () => { const i = root.querySelector(`#${b.dataset.toggle}`); i.type = i.type === 'password' ? 'text' : 'password'; }));
  const form = root.querySelector('form');
  const err = root.querySelector('.error-text');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('[type=submit]');
    btn.disabled = true; err.textContent = '';
    try { await handler(Object.fromEntries(new FormData(form))); } catch (ex) { err.textContent = ex.message; }
    btn.disabled = false;
  });
}
export function strength(pw) {
  let s = 0;
  if (pw.length >= 8) s++; if (pw.length >= 12) s++; if (/[A-Za-z\u0600-\u06FF]/.test(pw) && /\d/.test(pw)) s++; if (/[^\w\u0600-\u06FF]/.test(pw)) s++;
  return s;
}
