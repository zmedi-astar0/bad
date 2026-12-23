import { S, bus } from '../state.js';
import { api } from '../api.js';
import { html, icon } from '../lib/dom.js';
import { shell } from '../shell.js';
import { go } from '../router.js';

export function mount(el) {
  el.innerHTML = shell('home', html`
    <div class="card" style="max-width:480px;margin:auto"><h1 class="h2">الانضمام بكود</h1><p class="muted" style="margin:6px 0 18px">اكتب الكود الذي أرسله لك الطرف الآخر.</p>
      <form novalidate><div class="field"><input class="input center" id="code" dir="ltr" maxlength="9" placeholder="XXXX-XXXX" autocomplete="off" autocapitalize="characters" style="font-size:1.8rem;letter-spacing:.14em;font-weight:800"></div>
      <p class="error-text" role="alert" id="err"></p><button class="btn btn-primary btn-block" type="submit">${icon('key')} دخول</button></form></div>`).s;
  const input = el.querySelector('#code');
  input.addEventListener('input', () => {
    const c = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    input.value = c.length > 4 ? `${c.slice(0, 4)}-${c.slice(4)}` : c;
  });
  el.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = el.querySelector('#err'); err.textContent = '';
    try { const { session } = await api.post('/api/sessions/join', { code: input.value }); S.session = session; bus.emit('session', session); go('/space'); }
    catch (ex) { err.textContent = ex.message; }
  });
  input.focus();
}
