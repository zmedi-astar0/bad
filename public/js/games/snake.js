import { html } from '../lib/dom.js';
import { keyDir, swipeDir, makeClock } from './kit.js';

export default {
  mount(el, { me, partner, send }) {
    const clock = makeClock();
    el.innerHTML = html`<div class="gm-center"><div class="muted" id="info"></div><canvas id="c" class="game-canvas" width="600" height="400"></canvas>
      <div class="dpad"><button data-d="up" aria-label="أعلى">▲</button><div><button data-d="left" aria-label="يسار">◀</button><button data-d="down" aria-label="أسفل">▼</button><button data-d="right" aria-label="يمين">▶</button></div></div>
      <p class="hint">الأسهم أو WASD أو السحب على الشاشة</p></div>`.s;
    const cv = el.querySelector('#c'); const ctx = cv.getContext('2d'); const info = el.querySelector('#info');
    let v = null; let cd;
    const dir = (d) => send({ type: 'dir', d });
    const key = (e) => { const d = keyDir[e.key]; if (d) { e.preventDefault(); dir(d); } };
    addEventListener('keydown', key); swipeDir(cv, dir);
    el.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => dir(b.dataset.d)));
    const cs = cv.width / 30;
    function draw() {
      if (!v) return;
      const css = getComputedStyle(document.documentElement);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.strokeStyle = 'rgba(255,255,255,.05)';
      for (let i = 0; i <= 30; i++) { ctx.beginPath(); ctx.moveTo(i * cs, 0); ctx.lineTo(i * cs, cv.height); ctx.stroke(); }
      for (let i = 0; i <= 20; i++) { ctx.beginPath(); ctx.moveTo(0, i * cs); ctx.lineTo(cv.width, i * cs); ctx.stroke(); }
      ctx.fillStyle = '#ffd36b';
      v.foods.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x * cs + cs / 2, y * cs + cs / 2, cs / 2.6, 0, 6.3); ctx.fill(); });
      for (const id of v.players) {
        const s = v.snakes[id]; const mine = id === me.id;
        s.body.forEach(([x, y], i) => {
          ctx.globalAlpha = s.alive ? 1 : 0.35;
          ctx.fillStyle = mine ? css.getPropertyValue('--accent').trim() : css.getPropertyValue('--orb3').trim();
          ctx.beginPath(); ctx.roundRect(x * cs + 1, y * cs + 1, cs - 2, cs - 2, i === 0 ? 8 : 5); ctx.fill();
        });
        ctx.globalAlpha = 1;
      }
      if (v.phase === 'countdown') {
        const n = Math.max(1, Math.ceil((v.startAt - clock.now()) / 1000));
        ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 90px system-ui'; ctx.textAlign = 'center'; ctx.fillText(n, cv.width / 2, cv.height / 2 + 30);
      }
    }
    cd = setInterval(draw, 100);
    return {
      update(s, room) {
        clock.sync(room); v = s;
        const w = s.roundWinner;
        info.textContent = `جولة ${s.round} · الأول إلى ${s.target} · أنت ${s.scores[me.id]} - ${s.scores[partner.id]} ${partner.displayName}${s.phase === 'roundEnd' ? (w ? (w === me.id ? ' · فزت بالجولة' : ' · خسرت الجولة') : ' · تعادل') : ''}`;
        draw();
      },
      destroy() { removeEventListener('keydown', key); clearInterval(cd); },
    };
  },
};
