import { S } from '../state.js';
import { emitAck } from '../socket.js';
import { html, icon, toast, on } from '../lib/dom.js';
import { CATEGORIES } from '../games/meta.js';
import { go } from '../router.js';

export async function mount(el) {
  const games = S.config?.games || [];
  let current = null;
  try { current = (await emitAck('game:snapshot')).room; } catch { /* لا توجد غرفة */ }
  const live = current && current.status !== 'over' ? games.find((g) => g.key === current.key) : null;
  el.innerHTML = html`
    ${live ? html`<div class="card" style="margin-bottom:16px"><div class="row wrap"><b class="spacer">لعبة جارية: ${live.name}</b><a class="btn btn-primary" href="#/space/play">العودة إليها</a></div></div>` : ''}
    ${CATEGORIES.map(([cat, label]) => html`<h2 class="h3" style="margin:18px 0 10px">${label}</h2>
      <div class="gift-grid" style="grid-template-columns:repeat(auto-fill,minmax(230px,1fr))">${games.filter((g) => g.category === cat).map((g) => html`
        <div class="card tight col"><div class="row"><span class="big-icon" style="width:46px;height:46px;border-radius:16px;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,var(--accent),var(--accent2))">${icon(g.icon)}</span><b class="h3">${g.name}</b></div>
          <p class="muted" style="font-size:var(--fs-sm);min-height:3em">${g.description}</p>
          <button class="btn btn-primary btn-sm" data-start="${g.key}" ${live ? 'disabled' : ''}>${icon('play')} ابدأ اللعب</button></div>`)}</div>`)}`.s;
  on(el, 'click', '[data-start]', async (b) => {
    b.disabled = true;
    try { await emitAck('game:start', { key: b.dataset.start }); go('/space/play'); } catch (e) { toast(e.message, 'bad'); b.disabled = false; }
  });
}
