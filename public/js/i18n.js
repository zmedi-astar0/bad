// ترجمة بسيطة: النص العربي هو المفتاح. أي نص بلا ترجمة يبقى عربيًا. أضف الترجمات هنا.
const EN = {
  'الرئيسية': 'Home', 'مساحتنا': 'Our space', 'الملف الشخصي': 'Profile', 'الإعدادات': 'Settings', 'الإشعارات': 'Notifications',
  'تسجيل الدخول': 'Sign in', 'إنشاء حساب': 'Create account', 'تسجيل الخروج': 'Sign out', 'البريد الإلكتروني': 'Email', 'كلمة المرور': 'Password',
  'اسم العرض': 'Display name', 'نسيت كلمة المرور؟': 'Forgot password?', 'إنشاء جلسة خاصة': 'Create private session', 'الانضمام بكود': 'Join with a code',
  'المظهر': 'Appearance', 'الأداء': 'Performance', 'اللغة': 'Language', 'الخصوصية': 'Privacy', 'حفظ': 'Save', 'الشات': 'Chat', 'الألعاب': 'Games',
  'بطاقات الحب': 'Love cards', 'الهدايا': 'Gifts', 'إنهاء الجلسة': 'End session', 'استمرار الجلسة': 'Resume session', 'اكتب رسالة...': 'Type a message…',
  'إنجازاتي': 'Achievements', 'ابدأ': 'Start', 'مساحة خاصة لشخصين فقط': 'A private space for two',
  'شات وألعاب ورسائل وهدايا في مكان واحد، بلا غرباء وبلا ضجيج.': 'Chat, games, cards and gifts in one place. No strangers, no noise.',
};
let lang = 'ar';
export const setLang = (l) => { lang = l; document.documentElement.lang = l; document.documentElement.dir = l === 'en' ? 'ltr' : 'rtl'; };
export const getLang = () => lang;
export const t = (ar) => (lang === 'en' && EN[ar]) || ar;
