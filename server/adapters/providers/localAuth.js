// مزوّد الهوية المحلي: كلمات مرور مجزّأة بـ bcrypt وجدول auth_users.
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { AppError } from '../../utils/errors.js';
import { uuid, nowIso, addMinutes } from '../../utils/ids.js';

const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

export function createLocalAuth(driver, { isProd, appUrl }) {
  return {
    mode: 'local',
    async register({ email, password }) {
      const exists = await driver.select('auth_users', { where: { email }, limit: 1 });
      if (exists.length) throw new AppError('email_taken', 'هذا البريد مسجّل بالفعل');
      const id = uuid();
      const password_hash = await bcrypt.hash(password, 11);
      await driver.insert('auth_users', { id, email, password_hash, created_at: nowIso() });
      return { id, email };
    },
    async login({ email, password }) {
      const [u] = await driver.select('auth_users', { where: { email }, limit: 1 });
      // مقارنة وهمية عند عدم وجود المستخدم لتقليل تسريب التوقيت
      const ok = await bcrypt.compare(password, u ? u.password_hash : DUMMY_HASH);
      if (!u || !ok) throw new AppError('bad_credentials', 'البريد أو كلمة المرور غير صحيحة', 401);
      return { id: u.id, email: u.email };
    },
    async requestReset(email) {
      const [u] = await driver.select('auth_users', { where: { email }, limit: 1 });
      if (!u) return {};
      const token = crypto.randomBytes(32).toString('hex');
      await driver.insert('password_resets', { token_hash: sha(token), user_id: u.id, expires_at: addMinutes(nowIso(), 30), used_at: null });
      const link = `${appUrl}/#/reset?token=${token}`;
      // لا يوجد بريد في الوضع المحلي: نطبع الرابط في الطرفية (ونعيده للواجهة خارج الإنتاج فقط)
      console.log(`\n[LOVE SPACE] رابط استعادة كلمة المرور لـ ${email}:\n${link}\n`);
      return isProd ? {} : { devLink: link };
    },
    async resetPassword({ token, password }) {
      const [r] = await driver.select('password_resets', { where: { token_hash: sha(token) }, limit: 1 });
      if (!r || r.used_at || r.expires_at <= nowIso()) throw new AppError('bad_token', 'رابط الاستعادة غير صالح أو منتهي');
      await driver.update('auth_users', { id: r.user_id }, { password_hash: await bcrypt.hash(password, 11) });
      await driver.update('password_resets', { token_hash: r.token_hash }, { used_at: nowIso() });
      return { id: r.user_id };
    },
    async cleanup() {
      await driver.remove('password_resets', { expires_at: { lt: addMinutes(nowIso(), -60 * 24) } });
    },
  };
}
