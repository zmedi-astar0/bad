import { html } from '../lib/dom.js';
import { api } from '../api.js';
import { go } from '../router.js';
import { setBootstrap } from '../main.js';
import { connectSocket } from '../socket.js';
import { authLayout, pwField, bindForm } from './authKit.js';
import { t } from '../i18n.js';

export function mount(el) {
  el.innerHTML = authLayout(t('تسجيل الدخول'), 'أهلًا بعودتك', html`
    <form novalidate>
      <div class="field"><label for="email">${t('البريد الإلكتروني')}</label><input class="input" id="email" name="email" type="email" autocomplete="email" required dir="ltr"></div>
      ${pwField()}
      <p class="error-text" role="alert"></p>
      <button class="btn btn-primary btn-block" type="submit">${t('تسجيل الدخول')}</button>
      <p class="center" style="margin-top:12px"><a class="muted" href="#/forgot">${t('نسيت كلمة المرور؟')}</a></p>
    </form>`, html`ليس لديك حساب؟ <a class="grad-text" href="#/register"><b>${t('إنشاء حساب')}</b></a>`).s;
  bindForm(el, async (d) => {
    const b = await api.post('/api/auth/login', d);
    setBootstrap(b); await connectSocket(); go('/home');
  });
}
