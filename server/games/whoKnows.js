import { GameError, pickN, winnerByScore, publicState, shiftTimes } from './util.js';

const BANK = [
  { q: 'ما لونك المفضل؟', c: ['الأحمر', 'الأزرق', 'الأخضر', 'الأسود'] },
  { q: 'ما مشروبك المفضل؟', c: ['القهوة', 'الشاي', 'العصير', 'الماء'] },
  { q: 'أي فصل تفضّل؟', c: ['الصيف', 'الشتاء', 'الربيع', 'الخريف'] },
  { q: 'ماذا تفضّل في المساء؟', c: ['فيلم', 'نزهة', 'قراءة', 'ألعاب'] },
  { q: 'ما نوع الطعام المفضل لديك؟', c: ['إيطالي', 'شرقي', 'آسيوي', 'وجبات سريعة'] },
  { q: 'أين تشعر بالراحة أكثر؟', c: ['البحر', 'الجبل', 'الصحراء', 'المدينة'] },
  { q: 'أي حلوى تفضّل؟', c: ['شوكولاتة', 'آيس كريم', 'كيك', 'فواكه'] },
  { q: 'كيف تقضي إجازتك؟', c: ['سفر', 'نوم', 'ألعاب', 'لقاء الأصدقاء'] },
  { q: 'أي وقت من اليوم تفضّل؟', c: ['الصباح الباكر', 'الظهيرة', 'المساء', 'منتصف الليل'] },
  { q: 'ما الذي يضحكك أكثر؟', c: ['مقاطع طريفة', 'مواقف الأصدقاء', 'أفلام كوميدية', 'النكات'] },
  { q: 'ما هديتك المثالية؟', c: ['وردة', 'كتاب', 'عطر', 'تجربة مشتركة'] },
  { q: 'ما نوع الموسيقى المفضل؟', c: ['هادئة', 'شعبية', 'بوب', 'كلاسيكية'] },
];
const ROUNDS = 8;

export default {
  key: 'whoKnows', name: 'من يعرف الآخر أكثر', category: 'quiz', icon: 'users',
  description: 'أحدكما يجيب عن نفسه والآخر يخمّن، ثم تتبدلان',
  tickMs: 400,
  init({ players: [a, b], rng }) {
    const s = { total: ROUNDS, index: 0, scores: { [a]: 0, [b]: 0 }, _items: pickN(BANK, ROUNDS, rng), over: false, last: null, nextAt: null };
    s.phase = 'subject';
    return s;
  },
  view(s) {
    const item = s._items[s.index];
    const subject = s.players[s.index % 2];
    return { ...publicState(s), question: item.q, choices: item.c, subject, guesser: s.players.find((p) => p !== subject), answeredSubject: s._answer !== undefined };
  },
  action(s, uid, a, { now }) {
    const item = s._items[s.index];
    const subject = s.players[s.index % 2];
    const choice = Number(a.choice);
    if (!Number.isInteger(choice) || choice < 0 || choice >= item.c.length) throw new GameError('اختيار غير صالح');
    if (a.type === 'answer') {
      if (uid !== subject || s.phase !== 'subject') throw new GameError('ليس دورك للإجابة');
      s._answer = choice;
      s.phase = 'guess';
    } else if (a.type === 'guess') {
      if (uid === subject || s.phase !== 'guess') throw new GameError('ليس دورك للتخمين');
      const match = choice === s._answer;
      if (match) s.scores[uid]++;
      s.last = { subject, answer: s._answer, guess: choice, match };
      s.phase = 'reveal';
      s.nextAt = now() + 3200;
    } else throw new GameError('أمر غير معروف');
  },
  tick(s, { now }) {
    if (s.phase === 'reveal' && now() >= s.nextAt) {
      if (s.index + 1 >= s.total) { s.over = true; return true; }
      s.index++;
      delete s._answer;
      s.phase = 'subject';
      s.nextAt = null;
      return true;
    }
    return false;
  },
  onResume(s, ms) { shiftTimes(s, ms, ['nextAt']); },
  result: (s) => ({ winner: winnerByScore(s), scores: s.scores }),
};
