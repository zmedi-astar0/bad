// أدوات مشتركة لواجهات الألعاب
export function makeClock() {
  let off = 0;
  return { sync(room) { if (room?.serverTime) off = room.serverTime - Date.now(); }, now: () => Date.now() + off };
}
// يحدّث عنصرًا بالثواني المتبقية حتى موعد معيّن (بتوقيت الخادم)
export function tickTo(el, getTarget, clock, { bar } = {}) {
  const id = setInterval(() => {
    const t = getTarget();
    if (!t) { el.textContent = ''; return; }
    const left = Math.max(0, Math.ceil((t - clock.now()) / 1000));
    el.textContent = left;
    if (bar) bar.style.width = `${Math.min(100, (left / bar.dataset.total) * 100)}%`;
  }, 200);
  return () => clearInterval(id);
}
export const SHAPES = {
  rock: '<path d="M5 15l2-7 5-3 6 3 2 7-4 4H9z"/><path d="M9 11l3 2 3-3"/>',
  paper: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  scissors: '<circle cx="6" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M8.500 8.500 20 18M8.500 15.500 20 6"/>',
};
export const shapeSvg = (n, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${SHAPES[n]}</svg>`;
export const keyDir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
// اتجاه السحب باللمس
export function swipeDir(el, cb) {
  let x0; let y0;
  el.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - x0; const dy = e.changedTouches[0].clientY - y0;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    cb(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  }, { passive: true });
}
