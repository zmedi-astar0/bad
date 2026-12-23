// دورة حياة الجلسة الخاصة: إنشاء، انضمام ذري، إنهاء، وإغلاق تلقائي.
import { AppError, forbidden, notFound } from '../utils/errors.js';
import { randomInviteCode, normalizeCode, nowIso } from '../utils/ids.js';

export function createSessionService(ctx) {
  const { repo, config } = ctx;

  async function create(userId, durationMin) {
    if (!config.session.durationsMin.includes(durationMin)) throw new AppError('bad_duration', 'مدة الجلسة غير مدعومة');
    if (await repo.getActiveSessionForUser(userId)) throw new AppError('busy', 'لديك جلسة نشطة بالفعل. أنهِها أو تابعها أولًا', 409);
    let lastErr;
    for (let i = 0; i < 6; i++) {
      try {
        const s = await repo.createSession({ ownerId: userId, code: randomInviteCode(), durationMin, inviteTtlMin: config.session.inviteTtlMin });
        ctx.hub.attachUser(userId, s.id);
        return s;
      } catch (e) { lastErr = e; } // تعارض في الكود الفريد: نعيد التوليد
    }
    throw lastErr;
  }

  async function join(userId, rawCode) {
    const code = normalizeCode(rawCode);
    if (!code) throw new AppError('invalid_code', 'كود الدعوة غير صحيح', 404);
    const r = await repo.joinSession(code, userId);
    switch (r.status) {
      case 'invalid': throw new AppError('invalid_code', 'كود الدعوة غير صحيح', 404);
      case 'expired': throw new AppError('expired_code', 'انتهت صلاحية هذا الكود');
      case 'full': throw new AppError('code_unavailable', 'هذا الكود مستخدم بالفعل ولا يمكن الانضمام به', 403);
      case 'own': throw new AppError('own_code', 'هذا كود جلستك؛ أرسله للطرف الآخر ليدخل');
      case 'busy': throw new AppError('busy', 'أنت في جلسة أخرى نشطة. أنهِها أولًا', 409);
      default: break;
    }
    const s = r.session;
    ctx.hub.attachUser(userId, s.id);
    if (r.status === 'ok') {
      const members = await repo.getMembers(s.id);
      for (const m of members) {
        await ctx.achievements.award(m.user_id, 'first_session');
        ctx.hub.emitToUser(m.user_id, 'session:started', { sessionId: s.id });
      }
      const guest = await repo.getProfile(userId);
      await ctx.notifier.send(s.owner_id, { type: 'session', title: 'انضم الطرف الآخر', body: `${guest.display_name} دخل جلستكما الخاصة` });
    }
    return s;
  }

  // تُنفَّذ بعد نجاح repo.endSession (مرة واحدة فقط لكل جلسة)
  async function afterEnd(session, reason) {
    await ctx.games.closeSession(session.id);
    const members = await repo.getMembers(session.id);
    const payload = { sessionId: session.id, reason };
    for (const m of members) {
      ctx.hub.emitToUser(m.user_id, 'session:ended', payload);
      if (reason !== 'invite_expired') {
        await ctx.notifier.send(m.user_id, { type: 'session', title: 'انتهت الجلسة', body: reason === 'expired' ? 'انتهت مدة الجلسة' : 'تم إنهاء الجلسة' });
      }
    }
    ctx.hub.detachSession(session.id);
  }

  async function end(userId, sessionId) {
    const s = await repo.getSession(sessionId);
    if (!s) throw notFound('الجلسة غير موجودة');
    if (!(await repo.isMember(sessionId, userId))) throw forbidden();
    if (!(await repo.endSession(sessionId, 'ended_by_user'))) throw new AppError('already_ended', 'الجلسة منتهية بالفعل');
    await afterEnd(s, 'ended_by_user');
  }

  // تُستدعى من المهمة المجدولة: تغلق ما انتهت مدته وتحذف بياناته المؤقتة بعد فترة السماح
  async function runCleanup() {
    const now = nowIso();
    for (const { s, reason } of await repo.sessionsDue(now)) {
      if (await repo.endSession(s.id, reason)) await afterEnd(s, reason);
    }
    const cutoff = new Date(Date.now() - config.session.purgeGraceSec * 1000).toISOString();
    for (const s of await repo.sessionsToPurge(cutoff)) {
      const files = await repo.purgeSession(s.id);
      try { await ctx.storage.remove(files); } catch (e) { console.error('[تنظيف] تعذّر حذف ملفات', e.message); }
    }
    await repo.deleteOldNotifications(new Date(Date.now() - 30 * 86400_000).toISOString());
    await ctx.auth.cleanup?.();
  }

  // الجلسة النشطة التي يحق للمستخدم التفاعل معها الآن (وإلا خطأ)
  async function requireActive(userId, sessionId) {
    const s = await repo.getSession(sessionId);
    if (!s) throw notFound('الجلسة غير موجودة');
    if (!(await repo.isMember(sessionId, userId))) throw forbidden('هذه الجلسة ليست لك');
    if (s.status !== 'active') throw new AppError('session_inactive', s.status === 'pending' ? 'بانتظار انضمام الطرف الآخر' : 'انتهت الجلسة', 409);
    if (Date.parse(s.expires_at) <= Date.now()) throw new AppError('session_inactive', 'انتهت الجلسة', 409);
    return s;
  }

  return { create, join, end, afterEnd, runCleanup, requireActive };
}
