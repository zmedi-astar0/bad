import { S } from '../state.js';
import { api } from '../api.js';
import { html, icon, avatar, nameWithBadge, on, raw } from '../lib/dom.js';
import { GAME_META } from '../games/meta.js';

export async function mount(el) {
  const s = S.session; const p = s.partner;
  const [{ drawings }, { results }] = await Promise.all([api.get(`/api/sessions/${s.id}/drawings`), api.get('/api/games/results')]);
  el.innerHTML = html`
    <div class="col" style="gap:16px">
      <div class="card"><div class="row wrap">${avatar(p, { size: 'lg' })}<div class="spacer"><h2 class="h2">${nameWithBadge(p)}</h2><p class="muted">${p.bio || 'لم يكتب نبذة بعد'}</p></div></div>
        ${p.stats ? html`<div class="stat-grid" style="margin-top:16px"><div class="stat"><b>${p.stats.played}</b><span>ألعاب</span></div><div class="stat"><b>${p.stats.wins}</b><span>انتصارات</span></div><div class="stat"><b>${p.achievements?.length ?? 0}</b><span>إنجازات</span></div></div>` : ''}</div>
      <div class="dash-grid">
        <a class="card action-card" href="#/space/games"><span class="big-icon">${icon('gamepad')}</span><div><b class="h3">العبا معًا</b><p class="muted">17 لعبة لاثنين بنتائج محفوظة.</p></div></a>
        <a class="card action-card" href="#/space/cards"><span class="big-icon">${icon('mail')}</span><div><b class="h3">بطاقة حب</b><p class="muted">اكتب رسالة وزيّنها وأرسلها.</p></div></a>
        <a class="card action-card" href="#/space/gifts"><span class="big-icon">${icon('gift')}</span><div><b class="h3">أهدِ شيئًا</b><p class="muted">ورود وصناديق وإطارات مجانية.</p></div></a>
      </div>
      <div class="card"><b class="h3">آخر نتائج الألعاب</b>
        ${results.length ? html`<div class="col" style="margin-top:10px">${results.slice(0, 5).map((r) => html`<div class="row"><span class="spacer">${GAME_META[r.game]?.name || r.game}</span><span class="chip" style="${r.draw ? '' : r.won ? 'border-color:var(--good)' : 'border-color:var(--bad)'}">${r.draw ? 'تعادل' : r.won ? 'فوز' : 'خسارة'}</span></div>`)}</div>` : html`<p class="muted" style="margin-top:8px">لم تلعبا بعد.</p>`}</div>
      <div class="card"><b class="h3">رسوماتكما المحفوظة</b>
        ${drawings.length ? html`<div class="gift-grid" style="margin-top:12px">${drawings.map((d) => html`<a href="${d.url}" target="_blank" rel="noopener"><img src="${d.url}" alt="رسمة" style="border-radius:14px;background:#0003"></a>`)}</div>` : html`<p class="muted" style="margin-top:8px">احفظ رسمة من لعبة الرسم لتظهر هنا حتى نهاية الجلسة.</p>`}</div>
    </div>`.s;
}
