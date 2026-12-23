// شاشة اللعب: تدير الغرفة (انتظار، إيقاف مؤقت، نتيجة، إعادة) وتسلّم الحالة لواجهة اللعبة
import { S, bus } from '../state.js';
import { emitAck } from '../socket.js';
import { html, icon, avatar, toast, confirmBox, on } from '../lib/dom.js';
import { GAME_UI } from '../games/index.js';
import { GAME_META } from '../games/meta.js';
import { showRules } from '../games/rules.js';
import { go } from '../router.js';
import { playEffect } from '../fx.js';

export async function mount(el) {
  const me = S.user; const partner = S.session.partner;
  const people = { [me.id]: me, [partner.id]: partner };
  let room = null; let ui = null; let uiKey = null; let loading = false; let celebrated = false;

  el.innerHTML = html`<div class="game-wrap">
    <div class="card tight game-head"><b id="g-name" class="h3"></b><span class="spacer"></span><div class="scoreboard" id="g-score"></div><button class="btn btn-sm btn-ghost" data-leave>${icon('x')} خروج</button></div>
    <div id="g-banner"></div><div id="g-stage" class="game-stage"></div><div id="g-over"></div></div>`.s;
  const $ = (s) => el.querySelector(s);

  const scoreHtml = (view) => {
    const scores = view?.scores || {};
    return html`${[me.id, partner.id].map((id) => html`<span class="score-pill ${view?.turn === id || view?.drawer === id ? 'turn' : ''}">${avatar({ ...people[id], online: undefined }, { size: 'sm' })}<span>${id === me.id ? 'أنت' : people[id].displayName}</span><b>${scores[id] ?? 0}</b></span>`)}`;
  };

  let shown;
  async function sync(r) {
    room = r;
    if (!r) { $('#g-stage').innerHTML = html`<div class="empty card">لا توجد لعبة جارية.<br><a class="btn btn-primary" style="margin-top:12px" href="#/space/games">اختر لعبة</a></div>`.s; $('#g-name').textContent = ''; return; }
    $('#g-name').textContent = GAME_META[r.key]?.name || r.key;
    if (shown !== r.key) { shown = r.key; showRules(r.key, GAME_META[r.key]?.name); }
    $('#g-score').innerHTML = scoreHtml(r.view).s;
    const banner = $('#g-banner');
    banner.innerHTML = r.status === 'waiting'
      ? html`<div class="card tight center">${r.joined.includes(me.id) ? `بانتظار انضمام ${partner.displayName}…` : 'جارٍ الانضمام…'}</div>`.s
      : r.paused ? html`<div class="card tight center" style="border-color:var(--warn)">${partner.displayName} غير متصل أو غادر الشاشة. اللعبة متوقفة وستُستأنف عند عودته.</div>`.s : '';
    if (r.view && r.status !== 'waiting') {
      if (uiKey !== r.key || !ui) {
        if (loading) return;
        loading = true;
        ui?.destroy?.(); $('#g-stage').innerHTML = '';
        const mod = await GAME_UI[r.key]();
        ui = await mod.mount($('#g-stage'), { me, partner, people, send: (a) => emitAck('game:action', a).catch((e) => toast(e.message, 'bad')), room: r });
        uiKey = r.key; loading = false;
      }
      ui.update(r.view, r);
    } else if (r.status === 'waiting') { ui?.destroy?.(); ui = null; uiKey = null; $('#g-stage').innerHTML = ''; }
    const over = $('#g-over');
    if (r.status === 'over' && r.result) {
      const w = r.result.winnerId;
      if (!celebrated) { celebrated = true; if (w === me.id) playEffect('confetti'); }
      over.innerHTML = html`<div class="card center result-card"><h2 class="h2">${w ? (w === me.id ? 'فزت!' : `فاز ${partner.displayName}`) : (r.key === 'collabDraw' ? 'اكتملت اللوحة' : 'تعادل')}</h2>
        <p class="muted">تم حفظ النتيجة في ملفك الشخصي</p><div class="row wrap" style="justify-content:center;margin-top:12px"><button class="btn btn-primary" data-rematch>${icon('play')} إعادة اللعب</button><a class="btn" href="#/space/games">اختيار لعبة أخرى</a></div></div>`.s;
    } else { over.innerHTML = ''; celebrated = false; }
  }

  async function join() {
    try { const r = await emitAck('game:join'); await sync(r.room); } catch (e) { toast(e.message, 'bad'); }
  }
  const offs = [
    bus.on('game:state', (r) => sync(r)),
    bus.on('game:event', (ev) => ui?.event?.(ev)),
    bus.on('game:closed', ({ by }) => { toast(by === me.id ? 'أُغلقت اللعبة' : `${partner.displayName} أنهى اللعبة`); go('/space/games'); }),
    bus.on('socket:connect', join),
  ];
  on(el, 'click', '[data-leave]', async () => {
    if (!(await confirmBox('الخروج من اللعبة؟', 'ستُغلق اللعبة للطرفين دون حفظ نتيجة.', { ok: 'خروج', danger: true }))) return;
    try { await emitAck('game:leave'); } catch (e) { toast(e.message, 'bad'); }
  });
  on(el, 'click', '[data-rematch]', async () => { try { await emitAck('game:rematch'); celebrated = false; } catch (e) { toast(e.message, 'bad'); } });
  await join();
  return {
    destroy() { offs.forEach((o) => o()); ui?.destroy?.(); emitAck('game:away').catch(() => {}); },
  };
}
