import { S } from '../state.js';
import { api } from '../api.js';
import { html, icon, toast } from '../lib/dom.js';
import { createBoard } from '../lib/board.js';
import { makeClock, tickTo } from './kit.js';

async function saveDrawing(board, game) {
  try { await api.upload(`/api/sessions/${S.session.id}/drawings`, await board.toBlob(), { game }); toast('حُفظت الرسمة في معرض الجلسة', 'good'); } catch (e) { toast(e.message, 'bad'); }
}
async function download(board) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(await board.toBlob()); a.download = 'love-space-drawing.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export const collabDraw = {
  mount(el, { me, send }) {
    el.innerHTML = html`<div class="col"><div id="b"></div><div class="row wrap" style="justify-content:center">
      <button class="btn btn-primary btn-sm" data-save>${icon('image')} حفظ في المعرض</button><button class="btn btn-sm" data-dl>${icon('download')} تنزيل</button><button class="btn btn-sm" data-fin>${icon('check')} إنهاء اللوحة</button></div></div>`.s;
    const board = createBoard(el.querySelector('#b'), { me: me.id, onDraw: (m) => send(m) });
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-save]')) saveDrawing(board, 'collabDraw');
      if (e.target.closest('[data-dl]')) download(board);
      if (e.target.closest('[data-fin]')) send({ type: 'finish' });
    });
    return {
      update(v) { if (!board.drawing() && board.signature() !== `${v.strokes.length}:${v.strokes[v.strokes.length - 1]?.id || ''}`) board.setStrokes(v.strokes); },
      event: (ev) => board.applyEvent(ev),
    };
  },
};

export const drawGuess = {
  mount(el, { me, partner, send }) {
    const clock = makeClock();
    el.innerHTML = '<div class="col" id="dg"></div>';
    const root = el.firstChild; let board = null; let round = -1; let phase = ''; let stopT; let cur; let draft = '';
    root.addEventListener('click', (e) => {
      const w = e.target.closest('[data-w]'); if (w) send({ type: 'chooseWord', word: w.dataset.w });
      if (e.target.closest('[data-g]') && draft.trim()) { send({ type: 'guess', text: draft }); draft = ''; const i = root.querySelector('#gi'); if (i) i.value = ''; }
    });
    root.addEventListener('input', (e) => { if (e.target.id === 'gi') draft = e.target.value; });
    root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'gi') root.querySelector('[data-g]').click(); });
    return {
      update(v, room) {
        clock.sync(room); cur = v;
        const drawer = v.drawer === me.id;
        const key = `${v.round}:${v.phase}:${v.word}:${v.options?.join()}`;
        if (key !== phase) {
          phase = key; stopT?.();
          root.innerHTML = html`
            <div class="row" style="justify-content:space-between"><span class="muted">جولة ${v.round} من ${v.rounds}</span><span class="countdown" ${v.phase === 'draw' ? '' : 'hidden'}>${icon('clock')}<span id="tl"></span></span></div>
            ${v.phase === 'choose' ? (drawer ? html`<p><b>اختر كلمة لترسمها</b></p><div class="row wrap" style="justify-content:center">${v.options.map((w) => html`<button class="btn btn-primary" data-w="${w}">${w}</button>`)}</div>` : html`<p class="muted center">${v.drawer === me.id ? '' : partner.displayName} يختار الكلمة…</p>`) : ''}
            ${v.phase === 'draw' ? html`<p class="center">${drawer ? html`ارسم: <b class="grad-text h3">${v.word}</b>` : html`خمّن الكلمة (${v.wordLength} حروف)`}</p>` : ''}
            ${v.phase === 'roundEnd' ? html`<p class="center"><b>${v.last.solved ? 'عُرفت الكلمة!' : 'انتهى الوقت'}</b> الكلمة: <b>${v.last.word}</b></p>` : ''}
            <div id="bd"></div>
            ${v.phase === 'draw' && !drawer ? html`<div class="row"><input class="input" id="gi" placeholder="اكتب تخمينك" autocomplete="off"><button class="btn btn-primary" data-g>${icon('send')}</button></div>` : ''}
            <div class="row wrap" id="gl"></div>`.s;
          board = createBoard(root.querySelector('#bd'), { me: me.id, readonly: !(drawer && v.phase === 'draw'), tools: drawer && v.phase === 'draw', onDraw: (m) => send(m) });
          board.setStrokes(v.strokes);
          if (v.phase === 'draw') stopT = tickTo(root.querySelector('#tl'), () => cur.deadline, clock);
          if (v.phase === 'choose') stopT = null;
        } else if (!board.drawing()) board.setStrokes(v.strokes);
        const gl = root.querySelector('#gl');
        if (gl) gl.innerHTML = v.guesses.map((g) => `<span class="chip ${g.ok ? 'active' : ''}"></span>`).join('');
        if (gl) [...gl.children].forEach((c, i) => { c.textContent = v.guesses[i].text; });
        if (v.phase === 'draw' && !drawer) root.querySelector('#gi')?.focus();
      },
      event: (ev) => board?.applyEvent(ev),
      destroy() { stopT?.(); },
    };
  },
};

export const drawChallenge = {
  mount(el, { me, partner, send }) {
    const clock = makeClock();
    el.innerHTML = '<div class="col" id="dc"></div>';
    const root = el.firstChild; let phase = ''; let board = null; let stopT; let cur; let rated = false;
    root.addEventListener('click', (e) => {
      if (e.target.closest('[data-done]')) { send({ type: 'done' }); e.target.closest('[data-done]').disabled = true; }
      const r = e.target.closest('[data-r]'); if (r) { send({ type: 'rate', value: +r.dataset.r }); }
      if (e.target.closest('[data-save]')) saveDrawing(board, 'drawChallenge');
    });
    return {
      update(v, room) {
        clock.sync(room); cur = v;
        if (v.phase !== phase) {
          phase = v.phase; stopT?.();
          if (v.phase === 'draw') {
            root.innerHTML = html`<div class="row" style="justify-content:space-between"><b class="h3">${v.prompt}</b><span class="countdown">${icon('clock')}<span id="tl"></span></span></div><div id="bd"></div>
              <button class="btn btn-primary" data-done>${icon('check')} انتهيت</button><p class="hint center">رسمة الطرف الآخر مخفية حتى ينتهي الوقت أو ينتهيا معًا</p>`.s;
            board = createBoard(root.querySelector('#bd'), { me: me.id, onDraw: (m) => send(m) });
            board.setStrokes(v.strokes[me.id] || []);
            stopT = tickTo(root.querySelector('#tl'), () => cur.deadline, clock);
          } else {
            root.innerHTML = html`<b class="h3 center">${v.prompt}</b><div class="gm-two"><div><p class="center muted">رسمتك</p><div id="b1"></div></div><div><p class="center muted">رسمة ${partner.displayName}</p><div id="b2"></div></div></div>
              <div id="rt"></div><button class="btn btn-sm" data-save style="align-self:center">${icon('image')} حفظ رسمتي</button>`.s;
            board = createBoard(root.querySelector('#b1'), { me: me.id, readonly: true, tools: false }); board.setStrokes(v.strokes[me.id] || []);
            const b2 = createBoard(root.querySelector('#b2'), { me: partner.id, readonly: true, tools: false }); b2.setStrokes(v.strokes[partner.id] || []);
          }
        }
        const rt = root.querySelector('#rt');
        if (rt) rt.innerHTML = v.rated[me.id] ? '<p class="muted center">بانتظار تقييم الطرف الآخر…</p>' : html`<p class="center"><b>قيّم رسمة ${partner.displayName}</b></p><div class="row" style="justify-content:center">${[1, 2, 3, 4, 5].map((n) => html`<button class="btn btn-icon" data-r="${n}">${n}${icon('star')}</button>`)}</div>`.s;
      },
      destroy() { stopT?.(); },
    };
  },
};
