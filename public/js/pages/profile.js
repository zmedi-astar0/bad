import { S } from '../state.js';
import { api } from '../api.js';
import { html, icon, avatar, nameWithBadge, toast, on } from '../lib/dom.js';
import { shell } from '../shell.js';
import { GAME_META } from '../games/meta.js';

export async function mount(el) {
  let prof = await api.get('/api/profile');
  const draw = () => {
    const u = prof.user; const st = prof.stats;
    el.innerHTML = shell('profile', html`
      <div class="profile-cover" style="${u.coverUrl ? `background-image:url('${u.coverUrl}')` : ''}"><label class="btn btn-sm" style="position:absolute;z-index:2;top:12px;inset-inline-end:12px">${icon('camera')} تغيير الغلاف<input type="file" accept="image/*" data-up="cover" hidden></label></div>
      <div class="profile-head"><label style="cursor:pointer" title="تغيير الصورة">${avatar(u, { size: 'xl' })}<input type="file" accept="image/*" data-up="avatar" hidden></label>
        <div class="spacer"><h1 class="h1">${nameWithBadge(u)}</h1><p class="muted">${u.email}</p></div></div>
      <div class="col" style="margin-top:20px;gap:16px">
        <form class="card" id="pf"><h2 class="h3">بياناتي</h2>
          <div class="field" style="margin-top:12px"><label>اسم العرض</label><input class="input" name="displayName" value="${u.displayName}" maxlength="30"></div>
          <div class="field"><label>النبذة الشخصية</label><textarea class="input" name="bio" maxlength="200">${u.bio}</textarea></div>
          <p class="error-text" id="perr"></p><button class="btn btn-primary" type="submit">حفظ</button></form>
        <div class="card"><h2 class="h3">إحصائيات الألعاب</h2><div class="stat-grid" style="margin:12px 0"><div class="stat"><b>${st.played}</b><span>لُعبت</span></div><div class="stat"><b>${st.wins}</b><span>فوز</span></div><div class="stat"><b>${st.draws}</b><span>تعادل</span></div></div>
          ${Object.entries(st.byGame).map(([k, g]) => html`<div class="row"><span class="spacer">${GAME_META[k]?.name || k}</span><span class="muted">${g.wins} فوز من ${g.played}</span></div>`)}</div>
        <div class="card"><h2 class="h3">الإنجازات والشارات</h2><div class="ach-grid" style="margin-top:12px">${prof.achievements.map((a) => html`<div class="ach ${a.earnedAt ? '' : 'locked'}">${icon(a.icon)}<b>${a.title}</b><div class="hint">${a.description}</div></div>`)}</div></div>
      </div>`).s;
  };
  draw();
  on(el, 'change', '[data-up]', async (input) => {
    const f = input.files[0]; if (!f) return;
    try { prof = await api.upload(`/api/profile/${input.dataset.up}`, f); S.user = { ...S.user, ...prof.user }; toast('تم التحديث', 'good'); draw(); } catch (e) { toast(e.message, 'bad'); }
  });
  el.addEventListener('submit', async (e) => {
    if (e.target.id !== 'pf') return;
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    try { prof = await api.patch('/api/profile', d); S.user = { ...S.user, ...prof.user }; toast('تم الحفظ', 'good'); draw(); } catch (ex) { el.querySelector('#perr').textContent = ex.message; }
  });
}
