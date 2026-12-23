// طبقة الزمن الحقيقي (Socket.IO): الحضور، الشات، والألعاب. كل حدث يُفحص على الخادم.
import { Server } from 'socket.io';
import { z } from 'zod';

const bucket = (rate, burst) => {
  let tokens = burst;
  let last = Date.now();
  return () => {
    const n = Date.now();
    tokens = Math.min(burst, tokens + ((n - last) / 1000) * rate);
    last = n;
    if (tokens < 1) return false;
    tokens -= 1;
    return true;
  };
};

const chatSchema = z.object({ kind: z.enum(['text', 'sticker']), body: z.string().max(2000), replyTo: z.string().uuid().nullable().optional() });

export function createHub(httpServer, ctx) {
  const { config, tokens, repo } = ctx;
  const io = new Server(httpServer, { cors: { origin: config.corsOrigins, credentials: true }, maxHttpBufferSize: 2e5, pingInterval: 10000, pingTimeout: 8000 });
  const sockets = new Map(); // userId -> Set(socket.id)
  const userSession = new Map(); // userId -> sessionId

  io.use(async (socket, next) => {
    try {
      const origin = socket.handshake.headers.origin;
      if (origin) {
        const host = new URL(origin).host;
        if (host !== socket.handshake.headers.host && !config.corsOrigins.includes(origin)) return next(new Error('origin'));
      }
      const uid = tokens.fromCookieHeader(socket.handshake.headers.cookie);
      if (!uid || !(await repo.getProfile(uid))) return next(new Error('unauthorized'));
      socket.data.userId = uid;
      next();
    } catch { next(new Error('unauthorized')); }
  });

  const hub = {
    io,
    emitToUser: (uid, ev, data) => io.to(`u:${uid}`).emit(ev, data),
    emitToSession: (sid, ev, data) => io.to(`s:${sid}`).emit(ev, data),
    isUserOnline: (uid) => (sockets.get(uid)?.size || 0) > 0,
    sessionOf: (uid) => userSession.get(uid) || null,
    attachUser(uid, sid) { userSession.set(uid, sid); io.in(`u:${uid}`).socketsJoin(`s:${sid}`); },
    detachSession(sid) {
      for (const [u, s] of userSession) if (s === sid) userSession.delete(u);
      io.in(`s:${sid}`).socketsLeave(`s:${sid}`);
    },
    async close() { await io.close(); },
  };

  io.on('connection', async (socket) => {
    const uid = socket.data.userId;
    const allow = bucket(150, 250); // حد عام للأحداث (ألعاب الحركة ترسل كثيرًا)
    const allowChat = bucket(2, 8);
    const set = sockets.get(uid) || new Set();
    set.add(socket.id);
    sockets.set(uid, set);
    socket.join(`u:${uid}`);

    try {
      const s = await repo.getActiveSessionForUser(uid);
      if (s) {
        hub.attachUser(uid, s.id);
        if (set.size === 1) hub.emitToSession(s.id, 'presence', { userId: uid, online: true });
      }
    } catch (e) { console.error('[socket] attach', e.message); }

    // غلاف موحّد: حد المعدل + التقاط الأخطاء + ack
    const on = (event, handler, { chat = false } = {}) => socket.on(event, async (payload, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        if (!allow() || (chat && !allowChat())) return reply({ ok: false, error: 'تمهّل قليلًا' });
        const sid = hub.sessionOf(uid);
        if (!sid) return reply({ ok: false, error: 'لا توجد جلسة نشطة' });
        reply({ ok: true, ...(await handler(payload ?? {}, sid)) });
      } catch (e) {
        if (!e.expose) console.error(`[socket:${event}]`, e);
        reply({ ok: false, error: e.expose ? e.message : 'حدث خطأ غير متوقع' });
        if (e.code === 'game_error') socket.emit('game:error', { message: e.message });
      }
    });

    on('chat:send', async (p, sid) => {
      const m = chatSchema.safeParse(p);
      if (!m.success) throw Object.assign(new Error('رسالة غير صالحة'), { expose: true });
      return { message: await ctx.chat.sendText({ userId: uid, sessionId: sid, ...m.data }) };
    }, { chat: true });
    on('chat:typing', async (p, sid) => { socket.to(`s:${sid}`).emit('chat:typing', { userId: uid, on: !!p.on }); return {}; });
    on('chat:read', async (p, sid) => ({ ids: await ctx.chat.markRead({ userId: uid, sessionId: sid }) }));
    on('chat:delete', async (p, sid) => { await ctx.chat.remove({ userId: uid, sessionId: sid, messageId: String(p.id) }); return {}; });

    on('call:signal', async (p, sid) => {
      await ctx.sessions.requireActive(uid, sid);
      if (!['ring', 'accept', 'offer', 'answer', 'ice', 'end'].includes(p.type) || JSON.stringify(p.data ?? null).length > 20000) throw Object.assign(new Error('إشارة غير صالحة'), { expose: true });
      const room = await io.in(`s:${sid}`).fetchSockets();
      if (p.type === 'ring' && room.length <= (sockets.get(uid)?.size || 1)) throw Object.assign(new Error('الطرف الآخر غير متصل الآن'), { expose: true });
      socket.to(`s:${sid}`).emit('call:signal', { from: uid, type: p.type, data: p.data });
      return {};
    });

    on('game:start', async (p, sid) => { await ctx.sessions.requireActive(uid, sid); return { room: await ctx.games.start(sid, uid, String(p.key)) }; });
    on('game:join', async (p, sid) => ({ room: await ctx.games.join(sid, uid) }));
    on('game:snapshot', async (p, sid) => ({ room: await ctx.games.snapshot(sid, uid) }));
    on('game:action', async (p, sid) => { await ctx.games.action(sid, uid, p); return {}; });
    on('game:away', async (p, sid) => { await ctx.games.setPresence(sid, uid, false); return {}; });
    on('game:leave', async (p, sid) => { await ctx.games.leave(sid, uid); return {}; });
    on('game:rematch', async (p, sid) => { await ctx.games.rematch(sid, uid); return {}; });

    socket.on('disconnect', async () => {
      set.delete(socket.id);
      if (set.size) return;
      sockets.delete(uid);
      const sid = hub.sessionOf(uid);
      if (!sid) return;
      hub.emitToSession(sid, 'presence', { userId: uid, online: false });
      await ctx.games.setPresence(sid, uid, false).catch(() => {});
    });
  });
  return hub;
}
