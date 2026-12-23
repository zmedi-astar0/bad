import { html, icon, raw } from '../lib/dom.js';
import { t } from '../i18n.js';

export function mount(el) {
  const letters = [...'LOVE'].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('') + '<span class="gap"></span>' + [...'SPACE'].map((c, i) => `<span style="--i:${i + 4}">${c}</span>`).join('');
  el.innerHTML = html`
    <section class="landing">
      <div class="hero-stage" id="stage"><div class="hero-heart">
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <defs><linearGradient id="hg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent2)"/></linearGradient>
          <radialGradient id="hs" cx=".3" cy=".25" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
          <path d="M100 178S18 128 18 70a42 42 0 0 1 82-12 42 42 0 0 1 82 12c0 58-82 108-82 108z" fill="url(#hg)"/>
          <path class="layer2" d="M100 178S18 128 18 70a42 42 0 0 1 82-12 42 42 0 0 1 82 12c0 58-82 108-82 108z" fill="url(#hs)"/>
          <path d="M44 62c4-14 20-20 34-12" stroke="#fff" stroke-opacity=".7" stroke-width="7" stroke-linecap="round" fill="none"/>
        </svg></div></div>
      <h1 class="brand-word" aria-label="LOVE SPACE">${raw(letters)}</h1>
      <p class="tagline">${t('شات وألعاب ورسائل وهدايا في مكان واحد، بلا غرباء وبلا ضجيج.')}</p>
      <div class="row wrap" style="justify-content:center">
        <a class="btn btn-primary" href="#/register">${t('إنشاء حساب')}</a>
        <a class="btn" href="#/login">${t('تسجيل الدخول')}</a>
      </div>
      <div class="features">
        <div class="card feature">${icon('lock')}<b>خاصة بالكامل</b><span class="muted">جلسة لشخصين فقط بكود دعوة فريد، ولا أحد يدخل غيركما.</span></div>
        <div class="card feature">${icon('chat')}<b>شات حي</b><span class="muted">رسائل وصور وتسجيلات صوتية وملصقات وردود.</span></div>
        <div class="card feature">${icon('gamepad')}<b>17 لعبة لاثنين</b><span class="muted">رسم وأسئلة وتحديات وسباقات بنتائج محفوظة.</span></div>
        <div class="card feature">${icon('clock')}<b>تنتهي في وقتها</b><span class="muted">تختاران مدة الجلسة، وبعدها تُحذف رسائلها وملفاتها المؤقتة.</span></div>
      </div>
    </section>`.s;
  const stage = el.querySelector('#stage');
  const heart = el.querySelector('.hero-heart');
  const move = (e) => {
    const r = stage.getBoundingClientRect();
    heart.style.setProperty('--rx', (((e.clientX - r.left) / r.width - 0.5) * 40).toFixed(1));
    heart.style.setProperty('--ry', (((e.clientY - r.top) / r.height - 0.5) * -40).toFixed(1));
  };
  addEventListener('pointermove', move);
  return { destroy: () => removeEventListener('pointermove', move) };
}
