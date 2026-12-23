# LOVE SPACE

منصة اجتماعية وترفيهية **خاصة لشخصين فقط**: شات فوري، 17 لعبة، بطاقات حب، هدايا، وجلسات بكود دعوة ومدة محددة.
تعمل **محليًا بدون أي إعداد** (SQLite)، وتتحول إلى **Supabase** بمجرد وضع المفاتيح في `.env` دون تعديل أي ملف.

---

## 1) المتطلبات
- Node.js **20 أو أحدث** (يُفضّل 22).
- لا شيء آخر في الوضع المحلي.

## 2) تثبيت Node.js
1. نزّل نسخة LTS من https://nodejs.org وثبّتها.
2. تحقق: `node -v` و `npm -v`.

## 3) تثبيت المكتبات
```bash
cd love-space
npm install
```

## 4) التشغيل محليًا
```bash
npm start          # التشغيل العادي
npm run dev        # إعادة تشغيل تلقائية عند تعديل الكود
```
افتح http://localhost:3000

## 5) حسابات الاختبار
```bash
npm run seed:demo
```
ينشئ `demo1@lovespace.local` و `demo2@lovespace.local` وكلمة المرور لكليهما `Demo12345`.
افتح نافذتين (أو نافذة عادية وأخرى متخفية)، ادخل بكل حساب، أنشئ جلسة من الأول وانضم بالكود من الثاني.

## 6) Local Demo Mode
عند عدم وجود مفاتيح Supabase يُنشئ الخادم تلقائيًا:
- قاعدة SQLite في `data/love-space.db` (تبقى بين مرات التشغيل).
- الملفات المرفوعة في `data/uploads/` (لا تُقدَّم مباشرة؛ كل ملف يمر عبر فحص الصلاحيات).
- سرّ JWT للتطوير في `data/.dev-jwt-secret`.

استعادة كلمة المرور محليًا: لا يوجد بريد، فيُطبع الرابط في طرفية الخادم ويظهر في الصفحة (خارج الإنتاج فقط).

## 7) إنشاء مشروع Supabase
1. https://supabase.com ← New project.
2. من Project Settings ← API انسخ: `Project URL` و `anon public` و `service_role`.

## 8) تشغيل schema.sql
Supabase Dashboard ← **SQL Editor** ← الصق محتوى `supabase/schema.sql` كاملًا ← Run.
ينشئ الجداول والقيود والفهارس ومحفزات `updated_at` ودالة `join_session` الذرية وسياسات RLS وسياسات Storage وbucket خاصًا `love-space` والبيانات الأولية.

## 9) إضافة بيانات البيئة
```bash
cp .env.example .env
```
عدّل `.env`:
```
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...      # يبقى في الخادم فقط
JWT_SECRET=<نص عشوائي طويل>
APP_URL=https://موقعك
```
## 10) تشغيل Supabase Mode
`npm start` ← يظهر في الطرفية «وضع البيانات: Supabase». لا تغيير في الواجهة.
للعودة للوضع المحلي: احذف المفاتيح أو ضع `DATA_MODE=local`.

> **مهم:** الواجهة لا تتصل بـ Supabase إطلاقًا؛ كل شيء يمر عبر الخادم. لذلك مفتاح `service_role` لا يصل للمتصفح.
> في وضع Supabase تُرسَل رسالة استعادة كلمة المرور من Supabase، وتعود صفحة `public/recovery.html` لتغيير كلمة المرور (اضبط Redirect URLs في Authentication ← URL Configuration على `APP_URL/recovery.html`).

## 11) الرفع والاستضافة
أي استضافة Node تدعم WebSocket (Render, Railway, Fly.io, VPS…):
- أمر البناء: `npm install` — أمر التشغيل: `npm start`
- المتغيرات: `NODE_ENV=production` و `JWT_SECRET` و `APP_URL` و `COOKIE_SECURE=true` (خلف HTTPS) ومفاتيح Supabase.
- في الوضع المحلي على استضافة: اربط قرصًا دائمًا بـ `DATA_DIR`، ولا تشغّل أكثر من نسخة واحدة (الألعاب والحضور في ذاكرة العملية).

## 12) المشكلات الشائعة
| المشكلة | الحل |
|---|---|
| `better-sqlite3` فشل التثبيت | استخدم Node 20/22 LTS؛ على لينكس ثبّت `build-essential python3` ثم `npm install` |
| المنفذ مستخدم | غيّر `PORT` في `.env` |
| تسجيل الدخول لا يثبت خلف HTTPS | اضبط `COOKIE_SECURE=true` و`APP_URL` الصحيح |
| الميكروفون لا يعمل | يحتاج HTTPS أو localhost + إذن المتصفح |
| بعد تغيير الكود لا يظهر التعديل | Ctrl+F5 (يوجد Service Worker يخزّن الهيكل) |
| الألعاب تتوقف | هذا مقصود إذا غادر أحد الطرفين الشاشة أو انقطع اتصاله؛ تُستأنف عند عودته |

---

## خريطة الكود: أين أغيّر ماذا؟
```
server/
  index.js, app.js            تشغيل الخادم وتجميع الخدمات
  config/env.js               كل الإعدادات (من .env)
  adapters/
    index.js                  اختيار local أو supabase
    repository.js             كل عمليات البيانات (مكتوبة مرة واحدة)
    drivers/                  sqliteDriver.js | supabaseDriver.js
    providers/                الهوية والتخزين لكل وضع
  routes/                     REST: auth, profile, sessions, social(بطاقات/هدايا/إشعارات), files
  services/                   sessions (دورة الحياة+التنظيف), chat, notify, achievements, presenter
  middleware/                 security (Helmet/CORS/Rate limit/أخطاء), auth
  realtime.js                 Socket.IO: الحضور والشات والألعاب
  games/                      manager.js + وحدة مستقلة لكل لعبة + registry.js
public/
  css/themes/*.css            ألوان الثيمات الستة (عدّلها هنا)
  css/base.css                الخطوط/القياسات/الخلفية/أوضاع الأداء
  css/components.css, layout.css, games.css
  js/pages/                   صفحة لكل شاشة
  js/chat.js                  الشات
  js/games/                   واجهة لكل لعبة + index.js
  assets/icons.svg            الأيقونات والهدايا والملصقات (SVG)
supabase/schema.sql   database/sqlite-schema.sql   database/seed.js
tests/                        api.test.js, games.test.js, e2e/run.py
```

### أمثلة تعديل
- **تغيير ألوان ثيم:** `public/css/themes/<name>.css` (متغيرات `--accent`, `--bg1`…).
- **تغيير الخط/الأحجام:** أعلى `public/css/base.css`.
- **تغيير شكل الصفحة الرئيسية:** `public/js/pages/landing.js` (قبل الدخول) و`home.js` (بعده).
- **تصميم الشات:** `public/js/chat.js` + قسم الشات في `layout.css`.
- **إضافة لعبة جديدة:**
  1. `server/games/myGame.js` يصدّر `{ key, name, category, icon, description, init, action, view?, tick?, result }` (انظر `rps.js` للأبسط).
  2. سجّلها في `server/games/registry.js`.
  3. `public/js/games/myGame.js` يصدّر `{ mount(el, ctx) → { update(view, room), event?, destroy? } }`.
  4. سجّلها في `public/js/games/index.js`.
- **إضافة هدية:** صفّ في `database/seed.js` + رمز SVG في `assets/icons.svg` (`id` = حقل `art`) ثم أعد تشغيل الخادم.
- **تغيير مدد الجلسات:** `config.session.durationsMin` في `server/config/env.js`.

---

## سياسة الاحتفاظ بالبيانات
عند انتهاء الجلسة (انتهاء المدة، أو إنهاء أحد الطرفين، أو انتهاء صلاحية الدعوة غير المستخدمة):
1. يتوقف التفاعل **فورًا** (شات، ألعاب، رفع، هدايا، بطاقات) ويُبطَل الكود نهائيًا (الصف يبقى لمنع إعادة استخدام الكود).
2. بعد مهلة قصيرة (`SESSION_PURGE_GRACE_SECONDS`، افتراضي 30 ثانية) تحذف مهمة مجدولة على **الخادم** كل: الرسائل، المرفقات (وملفاتها)، البطاقات، غرف الألعاب، الرسومات المحفوظة.
3. **تبقى دائمًا:** الحسابات، الملفات الشخصية، الإعدادات، الإنجازات، نتائج الألعاب (بلا ارتباط بالجلسة)، مخزون الهدايا المستلمة، وسجل أوقات الجلسات (بدون محتوى).
4. الإشعارات المقروءة تُحذف بعد 30 يومًا.
5. **النسخ الاحتياطية:** المشروع لا يحتفظ بنسخ احتياطية للمحتوى المحذوف. في Supabase قد تحتفظ المنصة بنسخ احتياطية حسب خطتك (Point-in-Time Recovery) — راجع إعداداتها إن كانت الخصوصية الكاملة مطلوبة. في الوضع المحلي لا توجد نسخ تلقائية؛ انسخ مجلد `data/` يدويًا إن أردت.

## الأمان (ما نُفِّذ)
bcrypt لكلمات المرور • JWT في Cookie `HttpOnly`+`SameSite=Lax`(+`Secure` عند HTTPS) • فحص Origin ضد CSRF • Helmet وCSP صارمة (لا inline scripts) • Rate limiting (عام، مصادقة، انضمام، رفع) وحدود معدل على أحداث Socket • Validation بـ Zod • استعلامات معاملة (لا دمج نصوص في SQL) • تهريب كل النصوص في الواجهة (قالب `html`) • رفع الملفات: فحص النوع من المحتوى (Magic Bytes) وحدود الحجم وأسماء يولّدها الخادم ولا يُقبل SVG • الانضمام ذري (Transaction في SQLite / `FOR UPDATE` في Postgres) • كود دعوة عشوائي 8 خانات (~8.5 تريليون احتمال) • كل صلاحية تُفحص على الخادم (الشات والألعاب والملفات) • أخطاء داخلية لا تظهر للمستخدم.

## الاختبارات
```bash
npm test            # 21 اختبارًا: API + الجلسات + الشات + الصلاحيات + انتهاء الجلسة + منطق الألعاب + لعب كامل عبر Socket
npm run test:e2e    # متصفح حقيقي (Playwright, يتطلب: pip install playwright && playwright install chromium)
```

## حدود معروفة (بصراحة)
- **Supabase Mode لم يُختبر ضد مشروع Supabase حقيقي** (لا يوجد اتصال في بيئة التطوير). نُفِّذ بنفس واجهة Repository وصيغة SQL فُحصت نحويًا بمحلل PostgreSQL، لكن يلزم تجربته عندك؛ أخبرني بأي خطأ ونصلحه.
- سباقا السيارات والعوائق: كل لاعب يحاكي سباقه محليًا والخادم يتحقق من معقولية المسافة والسرعة فقط، فليسا مقاومين للغش بالكامل (بقية الألعاب حكمها الخادم).
- اللغة الإنجليزية تغطي القوائم والإعدادات والأزرار الرئيسية فقط؛ نصوص الألعاب وبنوك الأسئلة عربية.
- الهدايا والمتجر مجانيان بالكامل؛ لا يوجد أي دفع.
- الخادم يعمل كنسخة واحدة (حالة الألعاب والحضور في الذاكرة). التوسع لعدة نسخ يتطلب Redis adapter لـ Socket.IO.
- دعم PWA: هيكل التطبيق يعمل بلا إنترنت للتحميل السريع، لكن اللعب والشات يحتاجان اتصالًا.
