import { html, icon } from '../lib/dom.js';

export default {
  mount(el, { me, partner, send }) {
    el.innerHTML = '<div class="gm-center"></div>';
    const root = el.firstChild; let word = ''; let hint = '';
    root.addEventListener('input', (e) => { if (e.target.id === 'wd') word = e.target.value; if (e.target.id === 'ht') hint = e.target.value; });
    root.addEventListener('click', (e) => {
      if (e.target.closest('[data-set]')) send({ type: 'setWord', word: word.trim(), hint });
      const l = e.target.closest('[data-l]'); if (l && !l.disabled) send({ type: 'guess', letter: l.dataset.l });
    });
    return {
      update(v) {
        const setter = v.setter === me.id;
        const word_ = v.masked ? [...v.masked] : [];
        const wrongLeft = v.maxWrong - v.wrong;
        root.innerHTML = html`<span class="muted">الجولة ${v.round} من ${v.rounds}</span>
          ${v.phase === 'set' ? (setter ? html`<h2 class="h3">اختر كلمة سرية</h2><input class="input center" id="wd" maxlength="12" placeholder="كلمة عربية (2 إلى 12 حرفًا)" autocomplete="off" value="${word}"><input class="input center" id="ht" maxlength="30" placeholder="تلميح اختياري" value="${hint}"><button class="btn btn-primary" data-set>تأكيد الكلمة</button>`
            : html`<p><b>${partner.displayName} يختار كلمة سرية…</b></p>`) : html`
            ${v.hint ? html`<p class="muted">تلميح: ${v.hint}</p>` : ''}
            <div class="word">${word_.map((c) => html`<span class="slot ${c ? 'on' : ''}">${c || ''}</span>`)}</div>
            <div class="row" style="justify-content:center">${Array.from({ length: v.maxWrong }, (_, i) => html`<span style="opacity:${i < wrongLeft ? 1 : .2};color:var(--bad)">${icon('heart')}</span>`)}</div>
            ${v.phase === 'guess' ? (setter ? html`<p class="muted">كلمتك: <b>${v.secretWord}</b> — ${partner.displayName} يخمّن…</p>` : '') : html`<p><b>${v.last.solved ? `عُرفت الكلمة! +${v.last.points}` : `لم تُعرف. الكلمة: ${v.last.word}`}</b></p>`}
            <div class="keys">${v.letters.map((l) => html`<button class="gm-btn key ${v.guessed.includes(l) ? 'used' : ''}" data-l="${l}" ${v.guessed.includes(l) || setter || v.phase !== 'guess' ? 'disabled' : ''}>${l}</button>`)}</div>`}`.s;
      },
    };
  },
};
