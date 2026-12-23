// نقطة بدء الواجهة: الإعدادات، الجلسة، الثيم، الاتصال، ثم الراوتر
import './music.js';
import { S } from './state.js';
import { api } from './api.js';
import { route, startRouter, go } from './router.js';
import { initThemeFromStorage, applyTheme, applyPerf } from './theme.js';
import { setLang } from './i18n.js';
import { connectSocket } from './socket.js';
import { toast } from './lib/dom.js';
import { config } from './config.js';

initThemeFromStorage();

export function applyUserSettings(settings) {
  S.settings = settings;
  applyPerf(settings.perf_mode);
  applyTheme(settings.theme);
  setLang(settings.language || 'ar');
}
export function setBootstrap(b) {
  S.user = b.user; S.session = b.session; S.unread = b.unread ?? S.unread;
  applyUserSettings(b.settings);
}

async function boot() {
  if (config.isPages && (!config.supabaseUrl || !config.supabaseAnonKey)) {
    document.getElementById('app').innerHTML = `
      <div class="card" style="max-width:620px;margin:40px auto;text-align:center">
        <h1 class="h2">إعدادات الاستضافة غير مكتملة</h1>
        <p class="muted" style="margin-top:12px">أضف متغيري المستودع SUPABASE_URL وSUPABASE_ANON_KEY في إعدادات GitHub Actions، ثم أعد تشغيل النشر.</p>
      </div>`;
    return;
  }
  try { S.config = await api.get('/api/config'); } catch { /* يعاد المحاولة عند أول طلب */ }
  try { document.body.insertAdjacentHTML('afterbegin', await (await fetch('assets/icons.svg')).text()); } catch { /* الأيقونات اختيارية */ }
  try { setBootstrap(await api.get('/api/auth/me')); connectSocket(); } catch { S.user = null; }

  const L = (p) => () => import(p);
  route('/', L('./pages/landing.js'), { guest: true });
  route('/login', L('./pages/login.js'), { guest: true });
  route('/register', L('./pages/register.js'), { guest: true });
  route('/forgot', L('./pages/forgot.js'), { guest: true });
  route('/reset', L('./pages/reset.js'));
  route('/home', L('./pages/home.js'), { auth: true });
  route('/create', L('./pages/create.js'), { auth: true });
  route('/join', L('./pages/join.js'), { auth: true });
  route('/space', L('./pages/space.js'), { auth: true, needSession: true, key: 'space' });
  route('/space/:tab', L('./pages/space.js'), { auth: true, needSession: true, key: 'space' });
  route('/profile', L('./pages/profile.js'), { auth: true });
  route('/solo', L('./pages/soloGames.js'), { auth: true });
  route('/settings', L('./pages/settings.js'), { auth: true });
  route('/notifications', L('./pages/notifications.js'), { auth: true });
  await startRouter();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
addEventListener('unhandledrejection', (e) => { console.error(e.reason); if (e.reason?.message) toast(e.reason.message, 'bad'); });
boot();
