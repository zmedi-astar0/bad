import { S, bus } from '../state.js';
import { api } from '../api.js';
import { html, icon, confirmBox, toast, on } from '../lib/dom.js';
import { shell } from '../shell.js';
import { startCountdown } from '../lib/countdown.js';
import { go } from '../router.js';
import { t } from '../i18n.js';

export async function mount(el) {
  const draw = (prof) => {
    const s = S.session;
    const st = prof.stats;
    const earned = prof.achievements.filter((a) => a.earnedAt);
    el.innerHTML = shell('home', html`
      <div class="col" style="gap:20px">
        <div><h1 class="h1">أهلًا <span class="grad-text">${S.user.displayName}</span></h1><p class="muted">مساحتكما الخاصة جاهزة متى أردتما.</p></div>
        ${s ? html`<div class="card"><div class="row wrap">
            <div class="spacer"><b class="h3">${s.status === 'active' ? 'جلستك الحالية' : 'جلسة بانتظار الطرف الآخر'}</b>
              <p class="muted">${s.status === 'active' ? html`مع ${s.partner?.displayName}` : 'شارك الكود ليدخل'}</p></div>
            ${s.status === 'active' ? html`<span class="countdown" id="cd">--:--</span>` : ''}
            <a class="btn btn-primary" href="${s.status === 'active' ? '#/space' : '#/create'}">${t('استمرار الجلسة')}</a>
            <button class="btn btn-danger btn-sm" data-end>${t('إنهاء الجلسة')}</button></div></div>`
        : html`<div class="dash-grid">
            <a class="card action-card" href="#/create"><span class="big-icon">${icon('plus')}</span><div><b class="h3">${t('إنشاء جلسة خاصة')}</b><p class="muted">اختر المدة واحصل على كود دعوة فريد.</p></div></a>
            <a class="card action-card" href="#/join"><span class="big-icon">${icon('key')}</span><div><b class="h3">${t('الانضمام بكود')}</b><p class="muted">وصلك كود من الطرف الآخر؟ اكتبه هنا.</p></div></a></div>`}
        <a class="card action-card" href="#/solo"><span class="big-icon">${icon('gamepad')}</span><div><b class="h3">اللعب الفردي</b><p class="muted">استمتع بالألعاب بمفردك دون إنشاء جلسة.</p></div></a>
        <div class="dash-grid">
          <div class="card"><b class="h3">إحصائيات الألعاب</b><div class="stat-grid" style="margin-top:14px">
            <div class="stat"><b>${st.played}</b><span>لُعبت</span></div><div class="stat"><b>${st.wins}</b><span>فوز</span></div><div class="stat"><b>${st.losses}</b><span>خسارة</span></div></div></div>
          <div class="card"><b class="h3">آخر الإنجازات</b>
            ${earned.length ? html`<div class="row wrap" style="margin-top:12px">${earned.slice(-4).map((a) => html`<span class="chip">${icon(a.icon)}${a.title}</span>`)}</div>` : html`<p class="muted" style="margin-top:8px">العبا أو أرسلا بطاقة لتحصلا على أول إنجاز.</p>`}</div>
          <div class="card"><b class="h3">جلسات سابقة</b>
            ${prof.history.length ? html`<div class="col" style="margin-top:10px">${prof.history.slice(0, 4).map((h) => html`<div class="row muted"><span class="spacer">${new Date(h.startedAt || h.endedAt).toLocaleDateString()}</span><span>${h.durationMin} دقيقة</span></div>`)}</div>` : html`<p class="muted" style="margin-top:8px">لا توجد جلسات سابقة بعد.</p>`}</div>
        </div></div>`).s;
    const cd = el.querySelector('#cd');
    stop = cd && s?.expiresAt ? startCountdown(cd, s.expiresAt) : null;
  };
  let stop = null;
  el.innerHTML = '<div class="spinner"></div>';
  const prof = await api.get('/api/profile');
  draw(prof);
  on(el, 'click', '[data-end]', async () => {
    if (!(await confirmBox('إنهاء الجلسة؟', 'سيُغلق الكود وتُحذف رسائل الجلسة وملفاتها المؤقتة. حساباتكما وإنجازاتكما تبقى.', { ok: 'إنهاء', danger: true }))) return;
    try { await api.post(`/api/sessions/${S.session.id}/end`); } catch (e) { toast(e.message, 'bad'); }
  });
  const off = bus.on('session', () => draw(prof));
  return { destroy: () => { stop?.(); off(); } };
}
