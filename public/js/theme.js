// الثيمات وأوضاع الأداء. الألوان نفسها في css/themes/*.css
export const THEMES = [
  { id: 'midnight', name: 'Midnight Love', from: '#2a1450', to: '#ff5fa2' },
  { id: 'galaxy', name: 'Galaxy Dream', from: '#140b33', to: '#b36bff' },
  { id: 'rose', name: 'Rose Luxury', from: '#4a1130', to: '#ff9a8b' },
  { id: 'ocean', name: 'Ocean Neon', from: '#06304a', to: '#21d4ff' },
  { id: 'emerald', name: 'Emerald', from: '#0a2e20', to: '#2fe69a' },
  { id: 'pearl', name: 'Pearl White', from: '#e6eef9', to: '#e0488a' },
];
const root = document.documentElement;
const meta = document.querySelector('meta[name="theme-color"]');
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function detectPerf() {
  const mem = navigator.deviceMemory || 4;
  const cores = navigator.hardwareConcurrency || 4;
  if (reduced() || mem <= 2 || cores <= 2) return 'lite';
  if (mem <= 4 || cores <= 4 || matchMedia('(max-width: 600px)').matches) return 'balanced';
  return 'ultra';
}
export function applyPerf(mode) {
  const eff = !mode || mode === 'auto' ? detectPerf() : mode;
  root.dataset.perf = eff;
  localStorage.setItem('ls_perf', mode || 'auto');
  return eff;
}
export function applyTheme(id, ev) {
  if (!THEMES.some((t) => t.id === id)) id = 'midnight';
  if (root.dataset.theme === id) return;
  const swap = () => { root.dataset.theme = id; meta?.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg1').trim() || '#0c0a22'); };
  localStorage.setItem('ls_theme', id);
  if (root.dataset.perf === 'lite' || reduced()) return swap();
  if (document.startViewTransition && root.dataset.perf === 'ultra') {
    root.style.setProperty('--tx', `${ev?.clientX ?? innerWidth / 2}px`);
    root.style.setProperty('--ty', `${ev?.clientY ?? 0}px`);
    document.startViewTransition(swap);
  } else {
    root.classList.add('theme-switching');
    swap();
    setTimeout(() => root.classList.remove('theme-switching'), 800);
  }
}
export function initThemeFromStorage() {
  root.dataset.theme = localStorage.getItem('ls_theme') || 'midnight';
  applyPerf(localStorage.getItem('ls_perf') || 'auto');
}
