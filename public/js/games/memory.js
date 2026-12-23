import { html, icon } from '../lib/dom.js';

export default {
  mount(el, { me, partner, send }) {
    el.innerHTML = '<div class="gm-center" id="m"></div>';
    const root = el.firstChild;
    root.addEventListener('click', (e) => { const c = e.target.closest('[data-i]'); if (c) send({ type: 'flip', i: +c.dataset.i }); });
    return {
      update(v) {
        const myTurn = v.turn === me.id && !v.hideAt;
        root.innerHTML = html`<p><b>${v.turn === me.id ? 'دورك' : `دور ${partner.displayName}`}</b> · ${Object.keys(v.matched).length / 2} من 8 أزواج</p>
          <div class="mem">${v.cards.map((c, i) => {
            const owner = v.matched[i];
            return html`<button class="mem-card ${c ? 'up' : ''} ${owner ? (owner === me.id ? 'mine' : 'theirs') : ''}" data-i="${i}" ${c || !myTurn ? 'disabled' : ''} aria-label="بطاقة ${i + 1}"><span class="face back">${icon('heart')}</span><span class="face front">${c ? icon(c) : ''}</span></button>`;
          })}</div>`.s;
      },
    };
  },
};
