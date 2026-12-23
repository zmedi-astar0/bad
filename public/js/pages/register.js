import { html } from '../lib/dom.js';
import { api } from '../api.js';
import { go } from '../router.js';
import { setBootstrap } from '../main.js';
import { connectSocket } from '../socket.js';
import { authLayout, pwField, bindForm, strength } from './authKit.js';
import { t } from '../i18n.js';

export function mount(el) {
  el.innerHTML = authLayout(t('إنشاء حساب'), 'ابدأ مساحتك الخاصة خلال دقيقة', html`
    <form novalidate>
      <div class="field"><label for="displayName">${t('اسم العرض')}</label><input class="input" id="displayName" name="displayName" required minlength="2" maxlength="30" autocomplete="nickname"></div>
      <div class="field"><label for="email">${t('البريد الإلكتروني')}</label><input class="input" id="email" name="email" type="email" required dir="ltr" autocomplete="email"></div>
      ${pwField('password', 'كلمة المرور', 'new-password')}
      <div class="strength"><i id="bar"></i></div><p class="hint" style="margin:6px 0 12px">8 أحرف على الأقل، مع حروف وأرقام</p>
      <p class="error-text" role="alert"></p>
      <button class="btn btn-primary btn-block" type="submit">${t('إنشاء حساب')}</button>
    </form>`, html`لديك حساب؟ <a class="grad-text" href="#/login"><b>${t('تسجيل الدخول')}</b></a>`).s;
  const bar = el.querySelector('#bar');
  el.querySelector('#password').addEventListener('input', (e) => {
    const s = strength(e.target.value);
    bar.style.width = `${s * 25}%`;
    bar.style.background = ['var(--bad)', 'var(--bad)', 'var(--warn)', 'var(--good)', 'var(--good)'][s];
  });
  bindForm(el, async (d) => {
    const b = await api.post('/api/auth/register', d);
    setBootstrap(b); await connectSocket(); go('/home');
  });
}
