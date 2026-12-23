import { S } from '../state.js';
import { api } from '../api.js';
import { html, icon, toast, on, confirmBox } from '../lib/dom.js';
import { shell } from '../shell.js';
import { THEMES, applyTheme, applyPerf } from '../theme.js';
import { setLang, t } from '../i18n.js';
import { disconnectSocket } from '../socket.js';
import { go, render } from '../router.js';

export function mount(el) {
  const s = S.settings;
  const save = async (patch) => {
    try { const r = await api.patch('/api/settings', patch); S.settings = r.settings; return r; } catch (e) { toast(e.message, 'bad'); }
  };
  const draw = () => {
    const p = S.settings.privacy;
    el.innerHTML = shell('settings', html`<div class="col" style="gap:16px;max-width:760px;margin:auto">
      <h1 class="h1">${t('الإعدادات')}</h1>
      <div class="card"><h2 class="h3">${t('المظهر')}</h2><div class="theme-grid" style="margin-top:12px">${THEMES.map((th) => html`<div class="theme-swatch ${S.settings.theme === th.id ? 'active' : ''}" data-theme="${th.id}" style="background:linear-gradient(135deg, ${th.from}, ${th.to})">${th.name}</div>`)}</div></div>
      <div class="card"><h2 class="h3">${t('الأداء')}</h2><p class="muted">يُحدَّد تلقائيًا حسب جهازك، ويمكنك تغييره يدويًا.</p>
        <div class="row wrap" style="margin-top:12px">${[['auto', 'تلقائي'], ['ultra', 'Ultra'], ['balanced', 'Balanced'], ['lite', 'Lite']].map(([k, n]) => html`<button class="chip ${S.settings.perf_mode === k ? 'active' : ''}" data-perf="${k}">${n}</button>`)}</div>
        <p class="hint" style="margin-top:8px">الوضع الحالي: <b>${document.documentElement.dataset.perf}</b></p></div>
      <div class="card"><h2 class="h3">${t('اللغة')}</h2><div class="row" style="margin-top:12px">${[['ar', 'العربية'], ['en', 'English']].map(([k, n]) => html`<button class="chip ${S.settings.language === k ? 'active' : ''}" data-lang="${k}">${n}</button>`)}</div><p class="hint" style="margin-top:8px">الواجهة الأساسية تُترجم، أما نصوص الألعاب فتبقى عربية.</p></div>
      <div class="card"><h2 class="h3">${t('الخصوصية')}</h2><p class="muted">ما يراه الطرف الآخر في جلستكما من ملفك.</p>
        ${[['show_bio', 'إظهار النبذة الشخصية'], ['show_stats', 'إظهار إحصائيات الألعاب'], ['show_achievements', 'إظهار الإنجازات']].map(([k, n]) => html`<div class="setting-row"><span class="spacer">${n}</span><label class="switch"><input type="checkbox" data-priv="${k}" ${p[k] !== false ? 'checked' : ''}><span></span></label></div>`)}
        <div class="setting-row"><span class="spacer">أصوات التنبيه</span><label class="switch"><input type="checkbox" data-sound ${S.settings.sound ? 'checked' : ''}><span></span></label></div></div>
      <div class="card"><button class="btn btn-danger" data-logout>${icon('logout')} ${t('تسجيل الخروج')}</button></div></div>`).s;
  };
  draw();
  on(el, 'click', '[data-theme]', async (b, e) => { applyTheme(b.dataset.theme, e); S.settings.theme = b.dataset.theme; await save({ theme: b.dataset.theme }); el.querySelectorAll('[data-theme]').forEach((x) => x.classList.toggle('active', x === b)); });
  on(el, 'click', '[data-perf]', async (b) => { applyPerf(b.dataset.perf); await save({ perf_mode: b.dataset.perf }); draw(); });
  on(el, 'click', '[data-lang]', async (b) => { setLang(b.dataset.lang); await save({ language: b.dataset.lang }); render(); });
  on(el, 'change', '[data-priv]', async (i) => { const privacy = { ...S.settings.privacy, [i.dataset.priv]: i.checked }; await save({ privacy }); });
  on(el, 'change', '[data-sound]', async (i) => { await save({ sound: i.checked ? 1 : 0 }); });
  on(el, 'click', '[data-logout]', async () => {
    if (!(await confirmBox('تسجيل الخروج؟', 'يمكنك العودة في أي وقت.', { ok: 'خروج' }))) return;
    await api.post('/api/auth/logout'); disconnectSocket(); S.user = null; S.session = null; go('/');
  });
}
