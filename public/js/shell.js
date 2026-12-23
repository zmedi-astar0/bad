// الهيكل المشترك للصفحات بعد تسجيل الدخول: الشريط العلوي والتنقل السفلي
import { S, bus } from './state.js';
import { html, icon, raw, avatar } from './lib/dom.js';
import { t } from './i18n.js';

const NAV = [
  { id: 'home', href: '#/home', icon: 'home', label: 'الرئيسية' },
  { id: 'space', href: '#/space', icon: 'heart', label: 'مساحتنا' },
  { id: 'profile', href: '#/profile', icon: 'user', label: 'الملف الشخصي' },
  { id: 'settings', href: '#/settings', icon: 'settings', label: 'الإعدادات' },
];
export function shell(active, content, { wide = false } = {}) {
  const links = NAV.map((n) => html`<a href="${n.href}" class="${n.id === active ? 'active' : ''}">${icon(n.icon)}${t(n.label)}</a>`);
  const bottom = NAV.map((n) => html`<a href="${n.href}" class="${n.id === active ? 'active' : ''}">${icon(n.icon)}<span>${t(n.label)}</span></a>`);
  return html`
    <header class="topbar">
      <a href="#/home" class="logo"><span class="mark">${icon('heart')}</span><span>LOVE SPACE</span></a>
      <nav class="nav-links">${links}</nav>
      <span class="spacer"></span>
      <a href="#/notifications" class="btn btn-icon btn-ghost" style="position:relative" aria-label="${t('الإشعارات')}">${icon('bell')}<span class="badge" data-unread style="position:absolute;top:2px;inset-inline-end:2px" ${S.unread ? '' : 'hidden'}>${S.unread}</span></a>
      <a href="#/profile">${avatar({ ...S.user }, { size: 'sm' })}</a>
    </header>
    <main class="page ${wide ? 'wide' : ''}" id="page">${content}</main>
    <nav class="bottom-nav">${bottom}</nav>`;
}
// يحدّث شارة الإشعارات تلقائيًا
bus.on('unread', () => {
  document.querySelectorAll('[data-unread]').forEach((b) => { b.textContent = S.unread; b.hidden = !S.unread; });
});
