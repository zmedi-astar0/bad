import { S } from '../state.js';
import { api } from '../api.js';
import { html, icon } from '../lib/dom.js';
import { shell } from '../shell.js';
import { bus } from '../state.js';

const ICON = { session: 'heart', game: 'gamepad', card: 'mail', gift: 'gift', achievement: 'trophy' };
export async function mount(el) {
  const { notifications } = await api.get('/api/notifications');
  el.innerHTML = shell('home', html`<div style="max-width:680px;margin:auto"><div class="row"><h1 class="h1 spacer">الإشعارات</h1><button class="btn btn-sm" data-read>تحديد الكل كمقروء</button></div>
    <div style="margin-top:16px">${notifications.length ? notifications.map((n) => html`<div class="notif ${n.read ? '' : 'unread'}">${icon(ICON[n.type] || 'bell')}<div class="spacer"><b>${n.title}</b><div class="muted">${n.body}</div></div><span class="hint">${new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></div>`) : html`<div class="empty">لا توجد إشعارات.</div>`}</div></div>`).s;
  el.querySelector('[data-read]').onclick = async () => { await api.post('/api/notifications/read'); S.unread = 0; bus.emit('unread'); el.querySelectorAll('.notif').forEach((n) => n.classList.remove('unread')); };
}
