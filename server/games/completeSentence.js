import { GameError, pickN, winnerByScore, publicState, shiftTimes } from './util.js';

const PROMPTS = [
  'أجمل لحظة قضيناها معًا كانت عندما ...',
  'لو سافرنا غدًا فسأختار أن نذهب إلى ...',
  'أكثر ما يجعلني أبتسم فيك هو ...',
  'في عشاء مثالي لنا سيكون على الطاولة ...',
  'لو كان بيتنا حلمًا لكان فيه ...',
  'أول ما أفكر به عند الاستيقاظ هو ...',
  'الأغنية التي تذكّرني بنا هي ...',
  'سرٌّ صغير لا تعرفه عني هو ...',
];
const ROUNDS = 5;

export default {
  key: 'completeSentence', name: 'أكمل الجملة', category: 'quiz', icon: 'pen',
  description: 'اكتبا إكمال الجملة، ثم قيّم كلٌّ منكما إجابة الآخر',
  tickMs: 400,
  init({ players: [a, b], rng }) {
    return { total: ROUNDS, index: 0, phase: 'write', scores: { [a]: 0, [b]: 0 }, _prompts: pickN(PROMPTS, ROUNDS, rng), _texts: {}, written: {}, _ratings: {}, rated: {}, over: false, nextAt: null, last: null };
  },
  view(s, uid) {
    const open = s.phase !== 'write';
    return { ...publicState(s), prompt: s._prompts[s.index], myText: s._texts[uid] || null, partnerText: open ? s._texts[s.players.find((p) => p !== uid)] : null, last: s.phase === 'reveal' ? s.last : null };
  },
  action(s, uid, a, { now }) {
    const [p1, p2] = s.players;
    if (a.type === 'write') {
      if (s.phase !== 'write') throw new GameError('انتهى وقت الكتابة');
      if (s._texts[uid]) throw new GameError('كتبت إجابتك بالفعل');
      const t = String(a.text ?? '').trim();
      if (t.length < 2 || t.length > 80) throw new GameError('اكتب من حرفين إلى 80 حرفًا');
      s._texts[uid] = t;
      s.written[uid] = true;
      if (s._texts[p1] && s._texts[p2]) s.phase = 'rate';
    } else if (a.type === 'rate') {
      if (s.phase !== 'rate') throw new GameError('لا يمكن التقييم الآن');
      if (s._ratings[uid]) throw new GameError('قيّمت بالفعل');
      const v = Number(a.value);
      if (!Number.isInteger(v) || v < 1 || v > 5) throw new GameError('التقييم من 1 إلى 5');
      s._ratings[uid] = v;
      s.rated[uid] = true;
      if (s._ratings[p1] && s._ratings[p2]) {
        // تقييم الشريك هو نقاط صاحب الإجابة
        s.scores[p1] += s._ratings[p2];
        s.scores[p2] += s._ratings[p1];
        s.last = { ratings: { [p1]: s._ratings[p2], [p2]: s._ratings[p1] } };
        s.phase = 'reveal';
        s.nextAt = now() + 3500;
      }
    } else throw new GameError('أمر غير معروف');
  },
  tick(s, { now }) {
    if (s.phase === 'reveal' && now() >= s.nextAt) {
      if (s.index + 1 >= s.total) { s.over = true; return true; }
      s.index++;
      s.phase = 'write';
      s._texts = {}; s.written = {}; s._ratings = {}; s.rated = {}; s.nextAt = null;
      return true;
    }
    return false;
  },
  onResume(s, ms) { shiftTimes(s, ms, ['nextAt']); },
  result: (s) => ({ winner: winnerByScore(s), scores: s.scores }),
};
