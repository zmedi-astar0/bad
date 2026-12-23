// قواعد كل لعبة: تظهر قبل أول لعب، مع خيار عدم تكرارها
import { html, modal } from '../lib/dom.js';

const RULES = {
  collabDraw: 'ارسما معًا على لوحة واحدة، وكل خط يظهر للطرفين.',
  drawGuess: 'واحد يرسم الكلمة المطلوبة من غير كتابتها، والثاني يخمّنها.',
  drawChallenge: 'ارسما نفس التحدي، ثم يقيّم كل طرف رسمة الآخر.',
  quiz: 'اختر الإجابة الصحيحة. كل إجابة صح تزيد نقاطك.',
  whoKnows: 'أسئلة عنكما: خمّن إجابة شريكك، وكل تطابق بنقطة.',
  guessWord: 'خمّن الكلمة من التلميحات قبل انتهاء المحاولات.',
  memory: 'اقلب بطاقتين في كل مرة واجمع الأزواج المتطابقة.',
  trueFalse: 'اقرأ العبارة واختر صح أو خطأ.',
  completeSentence: 'أكمل الجملة بطريقتك، ثم شاهدا الإجابتين.',
  rps: 'اختر سرًا: الحجر يغلب المقص، والمقص يغلب الورقة، والورقة تغلب الحجر.',
  tictactoe: 'تبادلا الأدوار. أول من يصف ثلاث علامات يفوز.',
  numberChallenge: 'خمّن الرقم السري بأقل عدد من المحاولات.',
  typing: 'اكتب العبارة المعروضة بسرعة وبدون أخطاء.',
  carRace: 'وجّه سيارتك وتجنّب العوائق لتصل أولًا.',
  snake: 'كُل الطعام لتكبر، ولا تصطدم بالحدود أو بجسمك.',
  hockey: 'حرّك مضربك لتسجّل في مرمى الطرف الآخر.',
  obstacleRace: 'اقفز فوق العوائق واستمر لأبعد مسافة.',
};

export function showRules(key, name = '') {
  const store = `rules-hide:${key}`;
  if (!RULES[key]) return;
  try { if (localStorage.getItem(store)) return; } catch { /* التخزين غير متاح */ }
  const m = modal(html`<h3>قواعد ${name}</h3><p>${RULES[key]}</p><label class="row" style="margin:12px 0"><input type="checkbox"> لا تعرضها مرة أخرى</label><button class="btn btn-primary">فهمت</button>`);
  m.el.querySelector('button').onclick = () => {
    try { if (m.el.querySelector('input').checked) localStorage.setItem(store, '1'); } catch { /* تجاهل */ }
    m.close();
  };
}
