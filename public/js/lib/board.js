// لوحة رسم Canvas مشتركة بين ألعاب الرسم. الإحداثيات تُرسل مُطبَّعة (0..1).
import { uid as newId, html, icon } from './dom.js';

const PAPER = '#fffdf8';
const COLORS = ['#1b1b24', '#e5334f', '#ff8a2a', '#f6c426', '#2fb56a', '#2a8cff', '#7a4dff', '#ff6fb1'];

export function createBoard(el, { me, onDraw, readonly = false, tools = true }) {
  el.innerHTML = html`<div class="board">
    <canvas width="800" height="600" class="board-canvas"></canvas>
    ${tools ? html`<div class="board-tools">
      ${COLORS.map((c) => html`<button class="swatch" data-color="${c}" style="background:${c}" aria-label="لون"></button>`)}
      <input type="range" min="2" max="28" value="6" id="bw" aria-label="السماكة">
      <button class="btn btn-icon btn-sm" data-t="eraser" aria-label="ممحاة">${icon('eraser')}</button>
      <button class="btn btn-icon btn-sm" data-t="undo" aria-label="تراجع">${icon('undo')}</button>
      <button class="btn btn-icon btn-sm" data-t="clear" aria-label="مسح الكل">${icon('trash')}</button></div>` : ''}</div>`.s;
  const canvas = el.querySelector('canvas'); const ctx = canvas.getContext('2d');
  let strokes = []; let color = COLORS[0]; let width = 6; let eraser = false; let ro = readonly; let cur = null; let buf = []; let flushT = null;

  const drawSeg = (s, from) => {
    ctx.strokeStyle = s.e ? PAPER : s.c; ctx.fillStyle = s.e ? PAPER : s.c; ctx.lineWidth = s.w * 1.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const W = canvas.width; const H = canvas.height; const p = s.p;
    if (p.length === 2 || (from === 0 && p.length < 4)) { ctx.beginPath(); ctx.arc(p[0] * W, p[1] * H, s.w * 0.8, 0, 6.3); ctx.fill(); return; }
    ctx.beginPath(); ctx.moveTo(p[Math.max(0, from - 2)] * W, p[Math.max(0, from - 2) + 1] * H);
    for (let i = Math.max(2, from); i < p.length; i += 2) ctx.lineTo(p[i] * W, p[i + 1] * H);
    ctx.stroke();
  };
  const redraw = () => { ctx.fillStyle = PAPER; ctx.fillRect(0, 0, canvas.width, canvas.height); strokes.forEach((s) => drawSeg(s, 0)); };
  redraw();

  const pos = (e) => { const r = canvas.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]; };
  const flush = () => { if (!cur || !buf.length) return; onDraw?.({ type: 'draw', id: cur.id, c: cur.c, w: cur.w, e: cur.e, pts: buf.splice(0) }); };
  canvas.addEventListener('pointerdown', (e) => {
    if (ro) return;
    canvas.setPointerCapture(e.pointerId);
    const [x, y] = pos(e);
    cur = { id: newId().slice(0, 24), uid: me, c: color, w: width, e: eraser, p: [x, y] };
    strokes.push(cur); buf = [x, y]; drawSeg(cur, 0);
    flushT = setInterval(flush, 70);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!cur) return;
    const [x, y] = pos(e); const from = cur.p.length;
    cur.p.push(x, y); buf.push(x, y); drawSeg(cur, from);
    if (buf.length >= 160) flush();
  });
  const end = () => { if (!cur) return; flush(); clearInterval(flushT); cur = null; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.style.touchAction = 'none';

  el.addEventListener('click', (e) => {
    const c = e.target.closest('[data-color]');
    if (c) { color = c.dataset.color; eraser = false; el.querySelectorAll('.swatch').forEach((s) => s.classList.toggle('on', s === c)); }
    const t = e.target.closest('[data-t]');
    if (!t || ro) return;
    if (t.dataset.t === 'eraser') { eraser = !eraser; t.classList.toggle('btn-primary', eraser); }
    if (t.dataset.t === 'undo') { const i = strokes.map((s) => s.uid).lastIndexOf(me); if (i >= 0) strokes.splice(i, 1); redraw(); onDraw?.({ type: 'undo' }); }
    if (t.dataset.t === 'clear') { strokes = []; redraw(); onDraw?.({ type: 'clear' }); }
  });
  el.addEventListener('input', (e) => { if (e.target.id === 'bw') width = +e.target.value; });
  el.querySelector('.swatch')?.classList.add('on');

  return {
    setStrokes(list) { strokes = list.map((s) => ({ ...s })); redraw(); },
    signature: () => strokes.length + ':' + (strokes[strokes.length - 1]?.id || ''),
    drawing: () => !!cur,
    applyEvent(ev) {
      if (ev.type === 'draw') {
        let s = strokes.find((x) => x.id === ev.stroke.id);
        if (!s) { s = { ...ev.stroke, p: [] }; strokes.push(s); }
        const from = s.p.length; s.p.push(...ev.pts); drawSeg(s, from);
      } else if (ev.type === 'undo') { strokes = strokes.filter((s) => s.id !== ev.id); redraw(); }
    },
    setReadonly(b) { ro = b; el.querySelector('.board-tools')?.toggleAttribute('hidden', b); },
    toBlob: () => new Promise((r) => canvas.toBlob(r, 'image/png')),
    canvas,
  };
}
