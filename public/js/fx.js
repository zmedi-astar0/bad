// تأثيرات بصرية: قلوب، بتلات، قصاصات، نجوم + نافذة استلام الهدية
import { S } from './state.js';
import { html, raw, esc } from './lib/dom.js';

const COLORS = ['#ff5fa2', '#ffd36b', '#6ad7ff', '#9b7bff', '#5fe3a1', '#ff7a59'];
export function playEffect(kind = 'hearts', count) {
  const overlay = document.getElementById('overlay');
  const lite = document.documentElement.dataset.perf === 'lite';
  const n = count || (lite ? 14 : document.documentElement.dataset.perf === 'balanced' ? 26 : 44);
  for (let i = 0; i < n; i++) {
    const el = document.createElement('div');
    el.className = 'fx';
    const c = COLORS[i % COLORS.length];
    const shape = kind === 'confetti'
      ? `<svg viewBox="0 0 10 14"><rect width="10" height="14" rx="2" fill="${c}"/></svg>`
      : `<svg viewBox="0 0 24 24" fill="${kind === 'petals' ? '#ff8fb5' : c}"><use href="#${kind === 'stars' ? 'star' : kind === 'petals' ? 'flower' : 'heart'}"/></svg>`;
    el.innerHTML = shape;
    const size = 16 + Math.random() * 24;
    el.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size}px;--dx:${(Math.random() - 0.5) * 160}px;--rot:${(Math.random() - 0.5) * 720}deg;animation-duration:${2.4 + Math.random() * 2.4}s;animation-delay:${Math.random() * 0.8}s`;
    overlay.appendChild(el);
    setTimeout(() => el.remove(), 6500);
  }
}
export function giftPop({ gift, from, effect }) {
  const el = document.createElement('button');
  el.className = 'gift-3d';
  el.innerHTML = html`<div class="box"><div class="lid"></div><svg viewBox="0 0 64 64"><use href="#${gift.art}"/></svg></div><b>هدية من ${from} إلى ${S.user?.displayName || 'حبيبك'}</b><span>اضغط لفتحها</span>`.s;
  document.body.appendChild(el);
  el.onclick = () => {
    if (el.classList.contains('open')) return el.remove();
    el.classList.add('open');
    el.querySelector('span').textContent = gift.name;
    playEffect(effect || 'hearts');
    setTimeout(() => el.remove(), 4000);
  };
}
let ctx;
export function beep(freq = 740) {
  if (!S.settings?.sound) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.value = freq; o.type = 'sine';
    g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
    o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.26);
  } catch { /* الصوت اختياري */ }
}
