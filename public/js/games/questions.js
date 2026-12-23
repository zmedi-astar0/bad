import { html, icon } from '../lib/dom.js';
import { makeClock, tickTo } from './kit.js';

function questionGame({ tf }) {
  return {
    mount(el, { me, partner, send }) {
      const clock = makeClock();
      el.innerHTML = '<div class="gm-center" id="q"></div>';
      const root = el.firstChild; let chosen = null; let idx = -1; let stopT = null; let cur;
      root.addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (!b || b.disabled) return; chosen = +b.dataset.c; send({ type: 'answer', choice: chosen }); root.querySelectorAll('[data-c]').forEach((x) => { x.disabled = true; x.classList.toggle('sel', x === b); }); });
      return {
        update(v, room) {
          clock.sync(room); cur = v;
          if (v.index !== idx) { idx = v.index; chosen = null; }
          const rev = v.phase === 'reveal';
          const my = v.last?.answers?.[me.id]; const their = v.last?.answers?.[partner.id];
          root.innerHTML = html`
            <div class="row" style="justify-content:space-between;width:100%"><span class="muted">سؤال ${v.index + 1} من ${v.total}</span><span class="countdown" ${rev ? 'hidden' : ''}>${icon('clock')}<span id="tl">${v.timeSec}</span></span></div>
            <div class="progress" style="width:100%"><i id="tb" data-total="${v.timeSec}" style="width:100%"></i></div>
            <h2 class="h2 q-text">${v.current.text}</h2>
            <div class="${tf ? 'gm-row' : 'q-choices'}">${v.current.choices.map((c, i) => {
              let cls = '';
              if (rev) cls = i === v.last.correct ? 'right' : (my?.choice === i ? 'wrong' : '');
              else if (chosen === i) cls = 'sel';
              return html`<button class="gm-btn ${tf ? 'big' : ''} ${cls}" data-c="${i}" ${rev || chosen !== null || v.answered[me.id] ? 'disabled' : ''}>${c}</button>`;
            })}</div>
            <p class="muted">${rev ? html`أنت: <b>+${my?.points ?? 0}</b> · ${partner.displayName}: <b>+${their?.points ?? 0}</b>` : v.answered[partner.id] ? `${partner.displayName} أجاب` : v.answered[me.id] ? 'بانتظار الطرف الآخر…' : ''}</p>`.s;
          stopT?.();
          if (!rev) stopT = tickTo(root.querySelector('#tl'), () => cur.deadline, clock, { bar: root.querySelector('#tb') });
        },
        destroy() { stopT?.(); },
      };
    },
  };
}
export const quiz = questionGame({ tf: false });
export const trueFalse = questionGame({ tf: true });

export const whoKnows = {
  mount(el, { me, partner, send }) {
    el.innerHTML = '<div class="gm-center"></div>';
    const root = el.firstChild;
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (!b || b.disabled) return; root.querySelectorAll('[data-c]').forEach((x) => { x.disabled = true; }); send({ type: root.dataset.phase === 'subject' ? 'answer' : 'guess', choice: +b.dataset.c }); });
    return {
      update(v) {
        root.dataset.phase = v.phase;
        const subjectIsMe = v.subject === me.id;
        const name = subjectIsMe ? 'أنت' : partner.displayName;
        const canPick = (v.phase === 'subject' && subjectIsMe) || (v.phase === 'guess' && !subjectIsMe);
        root.innerHTML = html`<span class="muted">جولة ${v.index + 1} من ${v.total}</span>
          <h2 class="h2 q-text">${v.question}</h2>
          <p><b>${v.phase === 'subject' ? (subjectIsMe ? 'أجب عن نفسك بصدق' : `بانتظار إجابة ${partner.displayName}…`) : v.phase === 'guess' ? (subjectIsMe ? `${partner.displayName} يخمّن إجابتك…` : `ماذا اختار ${partner.displayName}؟`) : (v.last.match ? 'تخمين صحيح!' : 'تخمين خاطئ')}</b></p>
          <div class="q-choices">${v.choices.map((c, i) => html`<button class="gm-btn ${v.phase === 'reveal' ? (i === v.last.answer ? 'right' : i === v.last.guess ? 'wrong' : '') : ''}" data-c="${i}" ${canPick ? '' : 'disabled'}>${c}</button>`)}</div>
          ${v.phase === 'reveal' ? html`<p class="muted">إجابة ${v.last.subject === me.id ? 'أنت' : partner.displayName}: <b>${v.choices[v.last.answer]}</b> · التخمين: <b>${v.choices[v.last.guess]}</b></p>` : ''}`.s;
      },
    };
  },
};

export const completeSentence = {
  mount(el, { me, partner, send }) {
    el.innerHTML = '<div class="gm-center"></div>';
    const root = el.firstChild; let draft = ''; let idx = -1;
    root.addEventListener('input', (e) => { if (e.target.id === 'w') draft = e.target.value; });
    root.addEventListener('click', (e) => {
      if (e.target.closest('[data-w]') && draft.trim().length >= 2) send({ type: 'write', text: draft });
      const r = e.target.closest('[data-r]'); if (r) send({ type: 'rate', value: +r.dataset.r });
    });
    return {
      update(v) {
        if (v.index !== idx) { idx = v.index; draft = ''; }
        const wrote = v.written[me.id]; const rated = v.rated[me.id];
        root.innerHTML = html`<span class="muted">جولة ${v.index + 1} من ${v.total}</span>
          <h2 class="h2 q-text">${v.prompt}</h2>
          ${v.phase === 'write' ? (wrote ? html`<div class="card tight">${v.myText}</div><p class="muted">${v.written[partner.id] ? '' : `بانتظار ${partner.displayName}…`}</p>`
            : html`<textarea class="input" id="w" rows="3" maxlength="80" placeholder="اكتب إكمال الجملة (حتى 80 حرفًا)">${draft}</textarea><button class="btn btn-primary" data-w>إرسال إجابتي</button>`) : html`
            <div class="gm-two"><div class="card tight"><span class="hint">إجابتك</span><p>${v.myText}</p></div><div class="card tight"><span class="hint">إجابة ${partner.displayName}</span><p>${v.partnerText}</p></div></div>
            ${v.phase === 'rate' ? (rated ? html`<p class="muted">بانتظار تقييم ${partner.displayName}…</p>` : html`<p><b>قيّم إجابة ${partner.displayName}</b></p><div class="row" style="justify-content:center">${[1, 2, 3, 4, 5].map((n) => html`<button class="btn btn-icon" data-r="${n}" aria-label="${n} من 5">${n}${icon('heart')}</button>`)}</div>`)
              : html`<p class="muted">حصلت على <b>${v.last.ratings[me.id]}</b> · حصل ${partner.displayName} على <b>${v.last.ratings[partner.id]}</b></p>`}`}`.s;
      },
    };
  },
};
