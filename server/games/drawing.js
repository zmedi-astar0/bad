// بروتوكول رسم مشترك بين ألعاب الرسم الثلاث. الإحداثيات مُطبَّعة بين 0 و1.
// action: {type:'draw', id, c, w, e, pts:[x,y,...]} يضيف نقاطًا لخط، 'undo' يحذف آخر خط لك، 'clear' يمسح اللوحة.
import { GameError } from './util.js';

const MAX_STROKES = 600;
const MAX_POINTS = 6000;
const COLOR = /^#[0-9a-fA-F]{6}$/;

export function applyDraw(strokes, uid, a) {
  if (a.type === 'draw') {
    const id = String(a.id || '').slice(0, 40);
    if (!id) throw new GameError('خط غير صالح');
    let s = strokes.find((x) => x.id === id);
    if (!s) {
      if (strokes.length >= MAX_STROKES) throw new GameError('وصلت للحد الأقصى من الخطوط');
      s = { id, uid, c: COLOR.test(a.c) ? a.c : '#ffffff', w: Math.min(40, Math.max(1, Number(a.w) || 4)), e: !!a.e, p: [] };
      strokes.push(s);
    }
    if (s.uid !== uid) throw new GameError('لا يمكنك تعديل خط غيرك');
    const added = [];
    for (const v of Array.isArray(a.pts) ? a.pts.slice(0, 200) : []) {
      if (s.p.length >= MAX_POINTS) break;
      const n = Math.min(1, Math.max(0, Number(v) || 0));
      s.p.push(n);
      added.push(Math.round(n * 10000) / 10000);
    }
    return { silent: true, event: { type: 'draw', stroke: { id: s.id, uid, c: s.c, w: s.w, e: s.e }, pts: added } };
  }
  if (a.type === 'undo') {
    for (let i = strokes.length - 1; i >= 0; i--) {
      if (strokes[i].uid === uid) {
        const [r] = strokes.splice(i, 1);
        return { silent: true, event: { type: 'undo', id: r.id } };
      }
    }
    return { silent: true };
  }
  if (a.type === 'clear') {
    strokes.length = 0;
    return {}; // بث كامل للحالة
  }
  return null;
}
