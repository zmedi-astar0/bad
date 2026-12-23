import { S, bus } from '../state.js';
import { api } from '../api.js';
import { html, raw, esc, icon, toast, on } from '../lib/dom.js';

const TEMPLATES = [['romance', 'رومانسية'], ['sunset', 'غروب'], ['galaxy', 'مجرة'], ['garden', 'حديقة'], ['gold', 'ذهبية'], ['ocean', 'محيط']];
const ORN = {
  hearts: "<path d='M23 33s-9-5-9-11a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6-9 11-9 11z' fill='white' fill-opacity='.45'/>",
  stars: "<path d='m23 12 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z' fill='white' fill-opacity='.45'/>",
  petals: "<circle cx='23' cy='23' r='4' fill='white' fill-opacity='.5'/><ellipse cx='23' cy='13' rx='3' ry='5' fill='white' fill-opacity='.35'/><ellipse cx='23' cy='33' rx='3' ry='5' fill='white' fill-opacity='.35'/><ellipse cx='13' cy='23' rx='5' ry='3' fill='white' fill-opacity='.35'/><ellipse cx='33' cy='23' rx='5' ry='3' fill='white' fill-opacity='.35'/>",
};
const ornUrl = (o) => (ORN[o] ? `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 46 46'>${ORN[o]}</svg>`)}")` : 'none');
export const loveCard = (c) => html`<div class="love-card" data-t="${c.template}" data-f="${c.style.font}" style="color:${c.style.color}"><div class="orn" style="background-image:${raw(ornUrl(c.style.ornament))}"></div><p>${c.message}</p></div>`;

export async function mount(el) {
  const me = S.user.id;
  const draft = { template: 'romance', message: 'أنت أجمل ما حدث لي', style: { font: 'classic', color: '#ffffff', ornament: 'hearts' } };
  let cards = (await api.get(`/api/sessions/${S.session.id}/cards`)).cards;

  const draw = () => {
    el.innerHTML = html`
      <div class="card-split">
        <div class="card"><h2 class="h3">اكتب بطاقة</h2>
          <div class="templates" style="margin:12px 0">${TEMPLATES.map(([id, n]) => html`<div class="tpl love-card ${id === draft.template ? 'active' : ''}" data-t="${id}" data-tpl="${id}" title="${n}" style="padding:0;aspect-ratio:auto"></div>`)}</div>
          <div class="field"><label for="msg">الرسالة</label><textarea class="input" id="msg" maxlength="240">${draft.message}</textarea></div>
          <div class="row wrap"><span class="label">الخط</span>${[['classic', 'كلاسيكي'], ['modern', 'عصري'], ['hand', 'يدوي']].map(([k, n]) => html`<button class="chip ${draft.style.font === k ? 'active' : ''}" data-font="${k}">${n}</button>`)}</div>
          <div class="row wrap" style="margin-top:10px"><span class="label">الزخرفة</span>${[['hearts', 'قلوب'], ['stars', 'نجوم'], ['petals', 'بتلات'], ['none', 'بدون']].map(([k, n]) => html`<button class="chip ${draft.style.ornament === k ? 'active' : ''}" data-orn="${k}">${n}</button>`)}</div>
          <div class="row" style="margin:12px 0"><span class="label">لون النص</span><input type="color" id="color" value="${draft.style.color}" aria-label="لون النص"></div>
          <button class="btn btn-primary btn-block" data-send>${icon('send')} إرسال البطاقة</button></div>
        <div class="col" style="justify-items:center"><span class="label">معاينة</span><div id="preview">${loveCard({ ...draft })}</div></div>
      </div>
      <h2 class="h3" style="margin:26px 0 12px">بطاقاتكما</h2>
      <div class="gift-grid" id="inbox">${cards.length ? cards.map((c) => html`<div class="card tight center" style="cursor:pointer" data-open="${c.id}">
        <div class="envelope ${c.openedAt || c.senderId === me ? 'open' : ''}" style="width:150px;pointer-events:none"><div class="body"></div><div class="paper love-card" data-t="${c.template}" style="padding:0;aspect-ratio:auto"></div><div class="flap"></div></div>
        <p class="hint" style="margin-top:8px">${c.senderId === me ? 'أرسلتها' : c.openedAt ? 'وصلتك' : 'بطاقة جديدة لك!'}</p></div>`) : html`<p class="muted">لا توجد بطاقات بعد.</p>`}</div>`.s;
  };
  const preview = () => { el.querySelector('#preview').innerHTML = loveCard(draft).s; };
  draw();

  async function show(c, animate) {
    if (c.receiverId === me && !c.openedAt) { try { await api.post(`/api/sessions/${S.session.id}/cards/${c.id}/open`); c.openedAt = new Date().toISOString(); } catch (e) { toast(e.message, 'bad'); } }
    const { modal } = await import('../lib/dom.js');
    const m = modal(html`<div class="center"><div class="envelope ${animate ? '' : 'open'}" id="env" style="margin-bottom:${animate ? '0' : '180px'}"><div class="body"></div><div class="paper">${loveCard(c)}</div><div class="flap"></div></div>
      <p class="hint" style="margin-top:${animate ? '16px' : '210px'}">${c.senderId === me ? 'بطاقتك' : 'بطاقة لك'}</p></div>`);
    if (animate) setTimeout(() => m.el.querySelector('#env')?.classList.add('open'), 350);
  }
  on(el, 'click', '[data-tpl]', (b) => { draft.template = b.dataset.tpl; draw(); });
  on(el, 'click', '[data-font]', (b) => { draft.style.font = b.dataset.font; draw(); });
  on(el, 'click', '[data-orn]', (b) => { draft.style.ornament = b.dataset.orn; draw(); });
  el.addEventListener('input', (e) => {
    if (e.target.id === 'msg') { draft.message = e.target.value; preview(); }
    if (e.target.id === 'color') { draft.style.color = e.target.value; preview(); }
  });
  on(el, 'click', '[data-send]', async (b) => {
    b.disabled = true;
    try { const { card } = await api.post(`/api/sessions/${S.session.id}/cards`, draft); cards.unshift(card); toast('أُرسلت البطاقة', 'good'); draw(); }
    catch (e) { toast(e.message, 'bad'); }
    b.disabled = false;
  });
  on(el, 'click', '[data-open]', (b) => { const c = cards.find((x) => x.id === b.dataset.open); if (c) show(c, c.receiverId === me && !c.openedAt).then(draw); });
  const offs = [bus.on('card:received', async () => { cards = (await api.get(`/api/sessions/${S.session.id}/cards`)).cards; draw(); })];
  const pending = sessionStorage.getItem('ls_open_card');
  if (pending) { sessionStorage.removeItem('ls_open_card'); const c = cards.find((x) => x.id === pending); if (c) show(c, c.receiverId === me && !c.openedAt).then(draw); }
  return { destroy: () => offs.forEach((o) => o()) };
}
