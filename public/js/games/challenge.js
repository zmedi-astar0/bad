import { html, raw, icon, esc } from '../lib/dom.js';
import { shapeSvg } from './kit.js';

const NAME = { rock: 'حجر', paper: 'ورقة', scissors: 'مقص' };

export const rps = {
  mount(el, { me, partner, send }) {
    let mine = null; let lastRound = 0;
    el.innerHTML = '<div class="gm-center" id="r"></div>';
    const root = el.firstChild;
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (!b || b.disabled) return; mine = b.dataset.c; send({ type: 'pick', choice: mine }); b.closest('.gm-center').querySelectorAll('[data-c]').forEach((x) => { x.disabled = true; x.classList.toggle('sel', x === b); }); });
    return {
      update(v) {
        if (v.last && v.last.round !== lastRound) { lastRound = v.last.round; mine = null; }
        const picked = v.picked[me.id];
        const l = v.last;
        root.innerHTML = html`
          <p class="muted">الجولة ${v.round} · الأول إلى ${v.target}</p>
          <div class="gm-row">${['rock', 'paper', 'scissors'].map((c) => html`<button class="gm-btn big ${mine === c ? 'sel' : ''}" data-c="${c}" ${picked ? 'disabled' : ''}>${raw(shapeSvg(c, 'xl'))}<span>${NAME[c]}</span></button>`)}</div>
          <p class="muted">${picked ? (v.picked[partner.id] ? '' : `بانتظار ${partner.displayName}…`) : 'اختر بسرعة، اختيارك مخفي عن الطرف الآخر'}</p>
          ${l ? html`<div class="card tight gm-last"><span>${raw(shapeSvg(l.picks[me.id]))} أنت</span><b>${l.winner ? (l.winner === me.id ? 'فزت بالجولة' : 'خسرت الجولة') : 'تعادل'}</b><span>${partner.displayName} ${raw(shapeSvg(l.picks[partner.id]))}</span></div>` : ''}`.s;
      },
    };
  },
};
export const tictactoe = {
  mount(el, { me, partner, send }) {
    el.innerHTML = '<div class="gm-center" id="t"></div>';
    const root = el.firstChild;
    root.addEventListener('click', (e) => { const c = e.target.closest('[data-i]'); if (c) send({ type: 'move', i: +c.dataset.i }); });
    return {
      update(v) {
        const myTurn = v.turn === me.id && !v.nextAt;
        root.innerHTML = html`
          <p class="muted">الجولة ${v.round} من ${v.maxRounds} · الأول إلى ${v.target}</p>
          <p><b>${v.roundWinner !== undefined && v.nextAt ? (v.roundWinner ? (v.roundWinner === me.id ? 'فزت بالجولة!' : 'خسرت الجولة') : 'تعادل الجولة') : myTurn ? 'دورك' : `دور ${partner.displayName}`}</b> · أنت: <b class="mk ${v.marks[me.id]}">${v.marks[me.id]}</b></p>
          <div class="ttt">${v.board.map((c, i) => html`<button class="ttt-cell ${c || ''} ${v.line?.includes(i) ? 'win' : ''}" data-i="${i}" ${c || !myTurn ? 'disabled' : ''}>${c}</button>`)}</div>`.s;
      },
    };
  },
};
export const numberChallenge = {
  mount(el, { me, partner, send }) {
    el.innerHTML = '<div class="gm-center" id="n"></div>';
    const root = el.firstChild; let draft = '';
    const submit = () => { const n = parseInt(draft, 10); if (n) { send({ type: 'guess', n }); draft = ''; } };
    root.addEventListener('click', (e) => { if (e.target.closest('[data-go]')) submit(); });
    root.addEventListener('input', (e) => { draft = e.target.value; });
    root.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
    const HINT = { higher: 'أعلى ↑', lower: 'أدنى ↓', correct: 'صحيح!' };
    return {
      update(v) {
        const myTurn = v.turn === me.id;
        const col = (id, label) => html`<div class="card tight"><b>${label}</b><div class="col" style="margin-top:8px">${v.guesses[id].map((g) => html`<div class="row"><b>${g.n}</b><span class="spacer"></span><span class="chip">${HINT[g.hint]}</span></div>`)}${v.guesses[id].length ? '' : html`<span class="muted">—</span>`}</div></div>`;
        root.innerHTML = html`
          <p class="muted">خمّنا رقمًا بين ${v.min} و${v.max}. لكل لاعب ${v.maxGuesses} محاولات.</p>
          <p><b>${myTurn ? 'دورك' : `دور ${partner.displayName}`}</b></p>
          <div class="row" style="justify-content:center"><input class="input center" id="g" type="number" min="${v.min}" max="${v.max}" inputmode="numeric" style="max-width:150px;font-size:1.4rem" ${myTurn ? '' : 'disabled'} value="${draft}"><button class="btn btn-primary" data-go ${myTurn ? '' : 'disabled'}>خمّن</button></div>
          <div class="gm-two">${col(me.id, 'أنت')}${col(partner.id, partner.displayName)}</div>
          ${v.secret ? html`<p>الرقم كان <b>${v.secret}</b></p>` : ''}`.s;
        if (myTurn) root.querySelector('#g')?.focus();
      },
    };
  },
};
