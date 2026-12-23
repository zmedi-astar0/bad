import { html, esc } from '../lib/dom.js';
import { makeClock } from './kit.js';

export default {
  mount(el, { me, partner, send }) {
    const clock = makeClock();
    el.innerHTML = '<div class="gm-center" id="t"></div>';
    const root = el.firstChild; let round = 0; let prog = {}; let phase = ''; let lastSent = 0; let tmr;
    function paint(v) {
      const text = v.text;
      root.innerHTML = html`<p class="muted">الجولة ${v.round} من ${v.rounds}</p>
        ${v.phase === 'countdown' ? html`<div class="big-count" id="cnt">3</div><p class="muted">استعدا… تظهر الجملة عند البدء</p>` : html`
          <div class="card tight type-text" dir="rtl" id="tt">${text}</div>
          <textarea class="input" id="ti" rows="2" placeholder="اكتب الجملة هنا" ${v.phase === 'typing' && v.times[me.id] === null ? '' : 'disabled'} autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
          <div class="type-bars"><div><span>أنت</span><div class="progress"><i id="p-me" style="width:0"></i></div></div><div><span>${partner.displayName}</span><div class="progress"><i id="p-pa" style="width:0"></i></div></div></div>`}
        ${v.phase === 'between' ? html`<div class="card tight"><b>${v.roundWinner ? (v.roundWinner === me.id ? 'فزت بالجولة' : `${partner.displayName} أسرع`) : 'لا أحد أنهى الجملة'}</b>
          <p class="muted">${[me, partner].map((p) => (v.times[p.id] ? `${p.displayName === me.displayName ? 'أنت' : p.displayName}: ${(v.times[p.id] / 1000).toFixed(1)} ث · ${Math.round((v.text.length / 5) / (v.times[p.id] / 60000))} كلمة/د` : '')).filter(Boolean).join(' — ')}</p></div>` : ''}`.s;
      const ti = root.querySelector('#ti');
      if (ti) {
        ti.addEventListener('paste', (e) => e.preventDefault()); // لا لصق
        ti.addEventListener('input', () => {
          const ok = v.text.startsWith(ti.value);
          ti.style.borderColor = ok ? '' : 'var(--bad)';
          const len = ok ? ti.value.length : 0;
          if (Date.now() - lastSent > 150) { lastSent = Date.now(); send({ type: 'progress', len }); }
          setBar('p-me', len / v.text.length);
          if (ti.value.trim() === v.text) send({ type: 'submit', text: ti.value });
        });
        if (v.phase === 'typing') ti.focus();
      }
      setBar('p-pa', (prog[partner.id] || 0) / (v.text?.length || 1));
    }
    const setBar = (id, f) => { const b = root.querySelector(`#${id}`); if (b) b.style.width = `${Math.min(100, f * 100)}%`; };
    let cur;
    return {
      update(v, room) {
        clock.sync(room); cur = v;
        if (v.round !== round || v.phase !== phase) { if (v.round !== round) prog = {}; round = v.round; phase = v.phase; paint(v); }
        else paint2(v);
        clearInterval(tmr);
        if (v.phase === 'countdown') tmr = setInterval(() => { const c = root.querySelector('#cnt'); if (c) c.textContent = Math.max(1, Math.ceil((v.startAt - clock.now()) / 1000)); }, 150);
      },
      event(ev) { if (ev.type === 'progress' && ev.uid === partner.id) { prog[ev.uid] = ev.len; setBar('p-pa', ev.len / (cur?.text?.length || 1)); } },
      destroy() { clearInterval(tmr); },
    };
    function paint2(v) { const ti = root.querySelector('#ti'); if (ti && v.times[me.id] !== null) { ti.disabled = true; ti.style.borderColor = 'var(--good)'; } }
  },
};
