import { html } from '../lib/dom.js';
import { api } from '../api.js';
import { authLayout, bindForm } from './authKit.js';
import { toast } from '../lib/dom.js';

export function mount(el) {
  el.innerHTML = authLayout('استعادة كلمة المرور', 'سنرسل لك رابطًا لتعيين كلمة مرور جديدة', html`
    <form novalidate>
      <div class="field"><label for="email">البريد الإلكتروني</label><input class="input" id="email" name="email" type="email" required dir="ltr"></div>
      <p class="error-text" role="alert"></p>
      <button class="btn btn-primary btn-block" type="submit">إرسال الرابط</button>
    </form><div id="done" hidden></div>`, html`<a href="#/login" class="muted">العودة لتسجيل الدخول</a>`).s;
  bindForm(el, async (d) => {
    const r = await api.post('/api/auth/forgot', d);
    el.querySelector('form').hidden = true;
    const done = el.querySelector('#done');
    done.hidden = false;
    done.innerHTML = html`<p class="center">إذا كان البريد مسجّلًا فقد أُرسل إليه رابط الاستعادة.</p>
      ${r.devLink ? html`<p class="hint center" style="margin-top:12px">الوضع المحلي لا يرسل بريدًا. استخدم هذا الرابط (يظهر أيضًا في طرفية الخادم):</p><a class="btn btn-block" style="margin-top:8px" href="${r.devLink}">فتح رابط الاستعادة</a>` : ''}`.s;
    toast('تم إرسال الطلب', 'good');
  });
}
