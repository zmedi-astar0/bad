// راوتر hash بسيط. كل صفحة: { mount(el, params) -> { destroy?, update?(params) } }
import { S } from './state.js';
const routes = [];
let seq = 0;
let current = null; // { key, inst }
export const route = (pattern, loader, opts = {}) => routes.push({ re: new RegExp(`^${pattern.replace(/:\w+/g, '([^/]+)')}$`), names: [...pattern.matchAll(/:(\w+)/g)].map((m) => m[1]), loader, ...opts });
export const go = (path) => { if (location.hash === `#${path}`) render(); else location.hash = path; };

export async function render() {
  const app = document.getElementById('app');
  const path = (location.hash.replace(/^#/, '') || '/').split('?')[0];
  const r = routes.find((x) => x.re.test(path));
  if (!r) return go('/');
  const params = {};
  const m = r.re.exec(path);
  r.names.forEach((n, i) => { params[n] = decodeURIComponent(m[i + 1]); });
  if (r.auth && !S.user) return go('/login');
  if (r.guest && S.user) return go('/home');
  if (r.needSession && !S.session) return go('/home');
  const key = r.key || path;
  if (current && current.key === key && current.inst?.update) return current.inst.update(params);
  current?.inst?.destroy?.();
  current = null;
  const turn = ++seq;
  app.innerHTML = '<div class="spinner"></div>';
  const host = document.createElement('div'); // حاوية جديدة لكل صفحة: لا تتراكم مستمعات الأحداث
  let inst;
  try {
    const mod = await r.loader();
    if (turn !== seq) return;
    app.replaceChildren(host);
    host.innerHTML = '<div class="spinner"></div>';
    inst = (await mod.mount(host, params)) || {};
  } catch (e) {
    if (turn !== seq) return;
    app.innerHTML = '<div class="card" style="margin:40px auto;max-width:420px;text-align:center"><p></p><button class="btn btn-primary">إعادة المحاولة</button> <a class="btn" href="#/home">الرئيسية</a></div>';
    app.querySelector('p').textContent = `تعذّر فتح الصفحة: ${e.message}`;
    app.querySelector('button').onclick = render;
    return;
  }
  if (turn !== seq) return inst.destroy?.();
  current = { key, inst };
  window.scrollTo(0, 0);
}
export const startRouter = () => { addEventListener('hashchange', render); return render(); };
