import { AppError, forbidden, notFound } from '../utils/errors.js';

export const STICKERS = ['st_heart', 'st_kiss', 'st_star', 'st_laugh', 'st_hug', 'st_wow', 'st_sad', 'st_fire', 'st_flower', 'st_moon', 'st_cake', 'st_coffee'];

export function createChat(ctx) {
  const { repo } = ctx;
  async function emitMsg(row) {
    const full = { ...row, attachment: await repo.getAttachment(row.id) };
    const dto = ctx.presenter.message(full);
    ctx.hub.emitToSession(row.session_id, 'chat:message', dto);
    return dto;
  }
  return {
    async sendText({ userId, sessionId, kind, body, replyTo }) {
      await ctx.sessions.requireActive(userId, sessionId);
      body = String(body ?? '');
      if (kind === 'text') {
        body = body.trim();
        if (!body || body.length > 2000) throw new AppError('bad_message', 'الرسالة فارغة أو طويلة جدًا');
      } else if (kind === 'sticker') {
        if (!STICKERS.includes(body)) throw new AppError('bad_sticker', 'ملصق غير معروف');
      } else throw new AppError('bad_kind', 'نوع الرسالة غير مدعوم');
      if (replyTo) {
        const target = await repo.getMessage(replyTo);
        if (!target || target.session_id !== sessionId) throw new AppError('bad_reply', 'الرسالة المردود عليها غير موجودة');
      }
      return emitMsg(await repo.addMessage({ sessionId, senderId: userId, kind, body, replyTo: replyTo || null }));
    },
    async sendAttachment({ userId, sessionId, kind, path, mime, size, replyTo }) {
      const msg = await repo.addMessage({ sessionId, senderId: userId, kind, body: '', replyTo: replyTo || null });
      await repo.addAttachment({ messageId: msg.id, sessionId, path, mime, size });
      return emitMsg(msg);
    },
    async sendCardMessage({ userId, sessionId, cardId }) {
      return emitMsg(await repo.addMessage({ sessionId, senderId: userId, kind: 'card', body: cardId }));
    },
    async sendSystem({ sessionId, userId, body }) {
      return emitMsg(await repo.addMessage({ sessionId, senderId: userId, kind: 'system', body }));
    },
    async remove({ userId, sessionId, messageId }) {
      await ctx.sessions.requireActive(userId, sessionId);
      const m = await repo.getMessage(messageId);
      if (!m || m.session_id !== sessionId) throw notFound('الرسالة غير موجودة');
      if (m.sender_id !== userId) throw forbidden('يمكنك حذف رسائلك فقط');
      const att = await repo.getAttachment(m.id);
      await repo.softDeleteMessage(m.id);
      if (att) await ctx.storage.remove([att.path]);
      ctx.hub.emitToSession(sessionId, 'chat:deleted', { id: m.id });
    },
    async markRead({ userId, sessionId }) {
      const ids = await repo.markRead(sessionId, userId);
      if (ids.length) ctx.hub.emitToSession(sessionId, 'chat:read', { ids, by: userId });
      return ids;
    },
    async history(sessionId) { return (await repo.listMessages(sessionId)).map(ctx.presenter.message); },
  };
}
