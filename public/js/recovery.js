import { config } from './config.js';

// صفحة استعادة كلمة المرور في وضع Supabase تستخدم anon key فقط.
const params = new URLSearchParams(location.hash.slice(1));
const token = params.get('access_token');
const err = document.getElementById('e');
const form = document.getElementById('f');
const directSupabase = !!(config.supabaseUrl && config.supabaseAnonKey);
if (config.isPages && !directSupabase) {
  err.textContent = 'إعدادات Supabase غير متاحة. تواصل مع مالك الموقع.';
  form.querySelector('button').disabled = true;
} else if (!token) {
  err.textContent = 'رابط الاستعادة غير صالح أو منتهي';
  form.querySelector('button').disabled = true;
}
document.getElementById('f').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  err.textContent = '';
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    const res = directSupabase
      ? await fetch(`${config.supabaseUrl}/auth/v1/user`, {
        method: 'PUT',
        headers: {
          apikey: config.supabaseAnonKey,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password: document.getElementById('p').value }),
      })
      : await fetch('/api/auth/reset-supabase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken: token, password: document.getElementById('p').value }),
      });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.message || data?.msg || data?.error?.message || data?.error_description || 'تعذّر تغيير كلمة المرور');
    location.href = './#/login';
  } catch (e) {
    err.textContent = e.message || 'تعذّر تغيير كلمة المرور';
    button.disabled = false;
  }
});
