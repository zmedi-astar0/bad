import { S } from '../state.js';
import { api } from '../api.js';
import { html, icon, art, toast, modal, on, avatar } from '../lib/dom.js';
import { playEffect } from '../fx.js';

const KINDS = [['all', 'الكل'], ['flower', 'ورود'], ['box', 'صناديق'], ['card', 'بطاقات'], ['frame', 'إطارات'], ['background', 'خلفيات'], ['badge', 'شارات'], ['effect', 'تأثيرات']];
const KIND_NAME = Object.fromEntries(KINDS);

export async function mount(el) {
  let data = await api.get('/api/gifts');
  let kind = 'all';
  const byId = () => Object.fromEntries(data.catalog.map((g) => [g.id, g]));
  const draw = () => {
    const owned = [...new Set(data.inventory.map((i) => i.giftId))].map((id) => byId()[id]).filter(Boolean);
    const equip = ['frame', 'background', 'badge', 'effect'];
    el.innerHTML = html`
      <div class="card"><h2 class="h3">متجر الهدايا</h2><p class="muted">كل الهدايا مجانية ومتاحة للتجربة، ولا توجد عمليات دفع.</p>
        <div class="tabs" style="margin:14px 0">${KINDS.map(([k, n]) => html`<span class="tab ${k === kind ? 'active' : ''}" data-kind="${k}">${n}</span>`)}</div>
        <div class="gift-grid">${data.catalog.filter((g) => kind === 'all' || g.kind === kind).map((g) => html`
          <div class="card gift tight" data-gift="${g.id}">${art(g.art)}<b>${g.name}</b><small>${KIND_NAME[g.kind]}</small></div>`)}</div></div>
      <div class="card" style="margin-top:16px"><h2 class="h3">هداياي المستلمة</h2>
        ${owned.length ? html`<div class="gift-grid" style="margin-top:12px">${owned.map((g) => {
          const on_ = data.equipped[g.kind] === g.id;
          return html`<div class="card gift tight">${art(g.art)}<b>${g.name}</b>
            ${equip.includes(g.kind) ? html`<button class="btn btn-sm ${on_ ? '' : 'btn-primary'}" data-equip="${g.id}" data-kind="${g.kind}" data-on="${on_}">${on_ ? 'إزالة' : 'استخدام'}</button>` : html`<small>للذكرى</small>`}</div>`;
        })}</div>` : html`<p class="muted" style="margin-top:8px">ستظهر هنا الهدايا التي يرسلها لك الطرف الآخر، والإطارات والشارات تُفعَّل من هنا.</p>`}</div>`.s;
  };
  draw();
  on(el, 'click', '[data-kind].tab', (t) => { kind = t.dataset.kind; draw(); });
  on(el, 'click', '[data-gift]', (c) => {
    const g = byId()[c.dataset.gift];
    const m = modal(html`<div class="center">${art(g.art, 'xl')}<h3 style="margin-top:8px">${g.name}</h3><p class="muted">${g.description}</p>
      <p class="hint">ستُرسل إلى ${S.session.partner.displayName}</p><button class="btn btn-primary btn-block" style="margin-top:16px" data-send>${icon('gift')} إرسال هدية مجانية</button></div>`);
    m.el.querySelector('.art').style.cssText = 'width:130px;height:130px;margin:auto';
    m.el.querySelector('[data-send]').onclick = async (e) => {
      e.target.disabled = true;
      try { await api.post(`/api/sessions/${S.session.id}/gifts`, { giftId: g.id }); toast('وصلت هديتك', 'good'); playEffect(g.effect || 'hearts', 18); m.close(); }
      catch (ex) { toast(ex.message, 'bad'); e.target.disabled = false; }
    };
  });
  on(el, 'click', '[data-equip]', async (b) => {
    try {
      const giftId = b.dataset.on === 'true' ? null : b.dataset.equip;
      const { equipped } = await api.post('/api/gifts/equip', { giftId, kind: b.dataset.kind });
      data.equipped = equipped;
      S.user = { ...S.user, ...(await api.get('/api/profile')).user };
      const tb = document.querySelector('.topbar a[href="#/profile"]'); if (tb) tb.innerHTML = avatar({ ...S.user }, { size: 'sm' }).s;
      toast(giftId ? 'تم التفعيل' : 'تمت الإزالة', 'good'); draw();
    } catch (e) { toast(e.message, 'bad'); }
  });
}
