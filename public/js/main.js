// نقطة بدء الواجهة: الإعدادات، الجلسة، الثيم، الاتصال، ثم الراوتر
import './music.js';
import { S } from './state.js';
import { api } from './api.js';
import { route, startRouter, render } from './router.js';
import { initThemeFromStorage, applyTheme, applyPerf } from './theme.js';
import { setLang } from './i18n.js';
import { connectSocket } from './socket.js';
import { toast } from './lib/dom.js';
import { config } from './config.js';

initThemeFromStorage();

addEventListener('unhandledrejection', (e) => { console.error(e.reason); if (e.reason?.message) toast(e.reason.message, 'bad'); });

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
  const requestedHash = location.hash;
  if (requestedHash && requestedHash !== '#/') location.hash = '#/';
  await startRouter();

  fetch('assets/icons.svg')
    .then((response) => {
      if (!response.ok) throw new Error(`تعذّر تحميل الأيقونات (${response.status})`);
      return response.text();
    })
    .then((icons) => document.body.insertAdjacentHTML('afterbegin', icons))
    .catch((error) => console.warn('Could not load optional SVG icons.', error));

  if (config.isPages && (!config.supabaseUrl || !config.supabaseAnonKey)) {
    toast('إعدادات Supabase غير مهيأة؛ يمكنك استعراض الصفحة الرئيسية فقط', 'bad');
    if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
    return;
  }

  void (async () => {
    try { S.config = await api.get('/api/config'); }
    catch (error) { console.warn('Could not load server configuration; the public pages remain available.', error); }
    try {
      setBootstrap(await api.get('/api/auth/me'));
      if (requestedHash && requestedHash !== '#/' && location.hash === '#/') location.hash = requestedHash;
      else await render();
      Promise.resolve(connectSocket()).catch((error) => console.error('Realtime connection failed.', error));
    } catch (error) {
      S.user = null;
      S.session = null;
      if (requestedHash && requestedHash !== '#/' && location.hash === '#/') location.hash = requestedHash;
      if (error.code !== 'unauthorized') toast('تعذّر الاتصال بالخدمات؛ يمكنك استعراض الصفحة الرئيسية والمحاولة لاحقًا', 'bad');
      console.warn('Could not restore the signed-in session; the public pages remain available.', error);
    }
  })();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();
