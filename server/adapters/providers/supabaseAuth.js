// مزوّد الهوية عبر Supabase Auth. الخادم هو الوسيط الوحيد؛ لا مفاتيح تصل للمتصفح.
import { AppError } from '../../utils/errors.js';

export function createSupabaseAuth({ admin, anon }, { appUrl }) {
  return {
    mode: 'supabase',
    async register({ email, password, displayName }) {
      const { data, error } = await admin.auth.admin.createUser({
        email, password, email_confirm: true, user_metadata: { display_name: displayName },
      });
      if (error) {
        if (/already|registered|exists/i.test(error.message)) throw new AppError('email_taken', 'هذا البريد مسجّل بالفعل');
        throw new AppError('register_failed', 'تعذّر إنشاء الحساب');
      }
      return { id: data.user.id, email };
    },
    async login({ email, password }) {
      const { data, error } = await anon.auth.signInWithPassword({ email, password });
      if (error || !data?.user) throw new AppError('bad_credentials', 'البريد أو كلمة المرور غير صحيحة', 401);
      return { id: data.user.id, email: data.user.email };
    },
    async requestReset(email) {
      // يرسل Supabase البريد؛ الرابط يعيد المستخدم إلى recovery.html الذي يستكمل التغيير عبر الخادم
      await anon.auth.resetPasswordForEmail(email, { redirectTo: `${appUrl}/recovery.html` });
      return {};
    },
    // يُستدعى من recovery.html بعد أن يقرأ access_token من رابط الاستعادة
    async resetPasswordWithAccessToken({ accessToken, password }) {
      const { data, error } = await admin.auth.getUser(accessToken);
      if (error || !data?.user) throw new AppError('bad_token', 'رابط الاستعادة غير صالح أو منتهي');
      const { error: e2 } = await admin.auth.admin.updateUserById(data.user.id, { password });
      if (e2) throw new AppError('reset_failed', 'تعذّر تغيير كلمة المرور');
      return { id: data.user.id };
    },
    async cleanup() {},
  };
}
