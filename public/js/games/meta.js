import { S } from '../state.js';
// بيانات اللعبة (الاسم/الوصف) تأتي من الخادم عبر /api/config
export const GAME_META = new Proxy({}, { get: (_, k) => (S.config?.games || []).find((g) => g.key === k) });
export const CATEGORIES = [['drawing', 'ألعاب الرسم'], ['quiz', 'ألعاب الذكاء والأسئلة'], ['challenge', 'ألعاب التحدي'], ['action', 'ألعاب الحركة 2D']];
