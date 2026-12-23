import { html } from '../lib/dom.js';
import { api } from '../api.js';
import { go } from '../router.js';
import { toast } from '../lib/dom.js';
import { authLayout, pwField, bindForm } from './authKit.js';

export function mount(el) {
  const token = new URLSearchParams(location.hash.split('?')[1] || '').get('token') || '';
  el.innerHTML = authLayout('كلمة مرور جديدة', 'اختر كلمة مرور قوية', html`
    <form novalidate>${pwField('password', 'كلمة المرور الجديدة', 'new-password')}
      <p class="error-text" role="alert"></p><button class="btn btn-primary btn-block" type="submit">حفظ</button></form>`).s;
  bindForm(el, async (d) => {
    await api.post('/api/auth/reset', { token, password: d.password });
    toast('تم تغيير كلمة المرور. سجّل الدخول', 'good');
    go('/login');
  });
}
