import { html } from '../lib/dom.js';
import { makeClock } from './kit.js';

export default {
  mount(el, { me, partner, send }) {
    const clock = makeClock();
    el.innerHTML = html`<div class="gm-center"><div class="muted" id="info"></div><canvas id="c" class="game-canvas tall" width="400" height="640"></canvas><p class="hint">حرّك مضربك بالإصبع أو الماوس داخل نصفك السفلي</p></div>`.s;
    const cv = el.querySelector('#c'); const ctx = cv.getContext('2d'); const info = el.querySelector('#info');
    let v = null; let raf; let flip = false; let last = 0;
    const disp = { x: 200, y: 320 }; const dp = {};
    cv.style.touchAction = 'none';
    const move = (e) => {
      if (!v || e.buttons === 0 && e.pointerType === 'mouse' && false) return;
      const now = performance.now(); if (now - last < 25) return; last = now;
      const r = cv.getBoundingClientRect();
      send({ type: 'move', x: ((e.clientX - r.left) / r.width) * 400, y: ((e.clientY - r.top) / r.height) * 640 });
    };
    cv.addEventListener('pointermove', move); cv.addEventListener('pointerdown', move);
    function frame() {
      raf = requestAnimationFrame(frame);
      if (!v) return;
      const css = getComputedStyle(document.documentElement);
      const acc = css.getPropertyValue('--accent').trim(); const o3 = css.getPropertyValue('--orb3').trim();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#0b1424'; ctx.fillRect(0, 0, 400, 640);
      if (flip) { ctx.translate(400, 640); ctx.rotate(Math.PI); }
      ctx.strokeStyle = 'rgba(120,200,255,.35)'; ctx.lineWidth = 3; ctx.strokeRect(2, 2, 396, 636);
      ctx.beginPath(); ctx.moveTo(0, 320); ctx.lineTo(400, 320); ctx.stroke(); ctx.beginPath(); ctx.arc(200, 320, 60, 0, 6.3); ctx.stroke();
      ctx.strokeStyle = '#ff4f7a'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(125, 2); ctx.lineTo(275, 2); ctx.moveTo(125, 638); ctx.lineTo(275, 638); ctx.stroke();
      disp.x += (v.puck.x - disp.x) * 0.55; disp.y += (v.puck.y - disp.y) * 0.55;
      for (const id of v.players) {
        const p = v.paddles[id]; const d = (dp[id] ||= { x: p.x, y: p.y });
        d.x += (p.x - d.x) * 0.6; d.y += (p.y - d.y) * 0.6;
        const g = ctx.createRadialGradient(d.x - 8, d.y - 8, 4, d.x, d.y, v.pr);
        g.addColorStop(0, '#fff'); g.addColorStop(1, id === me.id ? acc : o3);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(d.x, d.y, v.pr, 0, 6.3); ctx.fill();
      }
      ctx.fillStyle = '#fff'; ctx.shadowColor = '#fff'; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(disp.x, disp.y, v.ur, 0, 6.3); ctx.fill(); ctx.shadowBlur = 0;
      if (v.phase === 'countdown') { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#fff'; ctx.font = 'bold 54px system-ui'; ctx.textAlign = 'center'; ctx.fillText('استعد', 200, 330); }
    }
    raf = requestAnimationFrame(frame);
    return {
      update(s, room) {
        clock.sync(room); v = s; flip = s.players[1] === me.id;
        info.textContent = `أنت ${s.scores[me.id]} - ${s.scores[partner.id]} ${partner.displayName} · الأول إلى ${s.target}`;
      },
      destroy() { cancelAnimationFrame(raf); },
    };
  },
};
