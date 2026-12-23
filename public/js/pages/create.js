import { S, bus } from '../state.js';
import { api } from '../api.js';
import { html, icon, toast, copyText, on, confirmBox } from '../lib/dom.js';
import { shell } from '../shell.js';
import { startCountdown } from '../lib/countdown.js';
import { go } from '../router.js';

const LABEL = { 15: '15 دقيقة', 30: '30 دقيقة', 60: 'ساعة', 120: 'ساعتان', 240: '4 ساعات' };

export function mount(el) {
  let duration = 30; let stop = null;
  const pick = () => html`
    <div class="card" style="max-width:560px;margin:auto"><h1 class="h2">جلسة خاصة جديدة</h1><p class="muted" style="margin:6px 0 18px">اختر المدة، وتبدأ من لحظة انضمام الطرف الآخر.</p>
      <div class="row wrap" id="chips">${(S.config?.durations || [15, 30, 60, 120, 240]).map((d) => html`<button class="chip ${d === duration ? 'active' : ''}" data-d="${d}">${icon('clock')}${LABEL[d] || `${d} د`}</button>`)}</div>
      <p class="error-text" id="err" role="alert" style="margin-top:12px"></p>
      <button class="btn btn-primary btn-block" id="go" style="margin-top:8px">إنشاء الجلسة والحصول على الكود</button></div>`;
  const waiting = () => {
    const s = S.session;
    return html`<div class="card center" style="max-width:560px;margin:auto"><h1 class="h2">أرسل هذا الكود</h1><p class="muted" style="margin:6px 0 18px">يدخل الطرف الآخر بعد تسجيل الدخول من «الانضمام بكود».</p>
      <div class="code-box" id="code">${s.code}</div>
      <div class="row wrap" style="justify-content:center;margin-top:16px"><button class="btn btn-primary" data-copy>${icon('copy')}نسخ</button><button class="btn" data-share>${icon('share')}مشاركة</button></div>
      <p class="muted" style="margin-top:18px">بانتظار الطرف الآخر… الكود صالح لمدة <span class="countdown" id="cd">--:--</span></p>
      <p class="hint">مدة الجلسة: ${LABEL[s.durationMin] || s.durationMin + ' د'}</p>
      <button class="btn btn-danger btn-sm" data-cancel style="margin-top:14px">إلغاء الجلسة</button></div>`;
  };
  const draw = () => {
    stop?.();
    const waitingMode = S.session?.status === 'pending' && S.session.isOwner;
    el.innerHTML = shell('home', waitingMode ? waiting() : pick()).s;
    if (waitingMode) stop = startCountdown(el.querySelector('#cd'), S.session.inviteExpiresAt, { onEnd: () => toast('انتهت صلاحية الكود') });
  };
  if (S.session?.status === 'active') { go('/space'); return {}; }
  draw();
  on(el, 'click', '[data-d]', (b) => { duration = +b.dataset.d; draw(); });
  on(el, 'click', '#go', async (b) => {
    b.disabled = true;
    try { const { session } = await api.post('/api/sessions', { durationMin: duration }); S.session = session; bus.emit('session', session); draw(); }
    catch (e) { el.querySelector('#err').textContent = e.message; b.disabled = false; }
  });
  on(el, 'click', '[data-copy]', () => copyText(S.session.code));
  on(el, 'click', '[data-share]', async () => {
    const text = `انضم إلى جلستنا الخاصة في LOVE SPACE بالكود: ${S.session.code}`;
    if (navigator.share) { try { await navigator.share({ title: 'LOVE SPACE', text }); } catch { /* أُلغيت */ } } else copyText(text);
  });
  on(el, 'click', '[data-cancel]', async () => {
    if (!(await confirmBox('إلغاء الجلسة؟', 'سيتوقف الكود عن العمل.', { ok: 'إلغاء الجلسة', danger: true }))) return;
    try { await api.post(`/api/sessions/${S.session.id}/end`); S.session = null; go('/home'); } catch (e) { toast(e.message, 'bad'); }
  });
  const off = bus.on('session:started', () => go('/space'));
  return { destroy: () => { stop?.(); off(); } };
}
