// مدير غرف الألعاب: غرفة واحدة لكل جلسة. الخادم هو مصدر الحقيقة لحالة اللعبة.
// الواجهة ترسل نوايا (actions) فقط، والخادم يتحقق ويطبّق ويبث الحالة لكل لاعب حسب ما يحق له رؤيته.
import { GameError, publicState } from './util.js';
import { uuid, nowIso } from '../utils/ids.js';
import { registry } from './registry.js';

export function createGameManager(ctx, { rng = Math.random, now = Date.now } = {}) {
  const { repo, hub } = ctx;
  const rooms = new Map(); // sessionId -> room
  const mctx = () => ({ rng, now });

  const modOf = (key) => {
    const m = registry[key];
    if (!m) throw new GameError('لعبة غير معروفة');
    return m;
  };
  const isPaused = (r) => r.status === 'playing' && r.joined.size < r.players.length;

  function payload(room, uid) {
    const mod = modOf(room.key);
    return {
      roomId: room.id, key: room.key, status: room.status, players: room.players,
      joined: [...room.joined], paused: isPaused(room), serverTime: now(),
      view: room.state ? (mod.view ? mod.view(room.state, uid) : publicState(room.state)) : null,
      result: room.result || null,
    };
  }
  function broadcast(room) {
    for (const uid of room.players) hub.emitToUser(uid, 'game:state', payload(room, uid));
  }
  function stopTimer(room) { if (room.timer) { clearInterval(room.timer); room.timer = null; } }

  function scheduleSave(room) {
    const mod = modOf(room.key);
    if (mod.persist === false || room.saveTimer) return;
    room.saveTimer = setTimeout(async () => {
      room.saveTimer = null;
      try { await repo.saveRoom({ id: room.id, sessionId: room.sessionId, key: room.key, status: room.status, players: room.players, state: room.state, createdAt: room.createdAt }); } catch (e) { console.error('[ألعاب] تعذّر حفظ الغرفة', e.message); }
    }, 1500);
    room.saveTimer.unref?.();
  }

  async function finish(room) {
    const mod = modOf(room.key);
    stopTimer(room);
    room.status = 'over';
    const r = mod.result(room.state);
    room.result = { winnerId: r.winner || null, scores: r.scores || {} };
    if (!room.recorded) {
      room.recorded = true;
      try {
        await repo.addResult({ sessionId: room.sessionId, gameKey: room.key, players: room.players, winnerId: room.result.winnerId, scores: room.result.scores, durationMs: now() - (room.startedAt || now()) });
        await ctx.achievements.afterGame({ players: room.players, gameKey: room.key, winnerId: room.result.winnerId, scores: room.result.scores });
      } catch (e) { console.error('[ألعاب] تعذّر حفظ النتيجة', e.message); }
    }
    broadcast(room);
    scheduleSave(room);
  }

  function startTimer(room) {
    const mod = modOf(room.key);
    stopTimer(room);
    if (!mod.tick) return;
    room.timer = setInterval(async () => {
      if (room.status !== 'playing' || isPaused(room)) return;
      let changed = false;
      try { changed = mod.tick(room.state, mctx()); } catch (e) { console.error('[ألعاب] خطأ tick', e); }
      if (room.state.over) return finish(room);
      if (changed) { broadcast(room); scheduleSave(room); }
    }, mod.tickMs || 500);
    room.timer.unref?.();
  }

  function initState(room) {
    const mod = modOf(room.key);
    room.state = mod.init({ players: room.players, ...mctx() });
    room.state.players = room.players;
    room.status = 'playing';
    room.result = null;
    room.recorded = false;
    room.startedAt = now();
    room.pausedAt = null;
    startTimer(room);
  }

  async function getRoom(sessionId) {
    let room = rooms.get(sessionId);
    if (room) return room;
    const row = await repo.getOpenRoom(sessionId);
    if (!row || row.status === 'over' || !registry[row.game_key]) return null;
    room = { id: row.id, sessionId, key: row.game_key, players: row.players, status: row.status, joined: new Set(), state: row.state, createdAt: row.created_at, result: null, recorded: false, startedAt: now(), pausedAt: now() };
    rooms.set(sessionId, room);
    if (room.status === 'playing' && room.state) startTimer(room);
    return room;
  }

  function recalcPause(room, wasPaused) {
    const paused = isPaused(room);
    if (!wasPaused && paused) room.pausedAt = now();
    if (wasPaused && !paused && room.state) {
      const mod = modOf(room.key);
      mod.onResume?.(room.state, now() - (room.pausedAt || now()), mctx());
      room.pausedAt = null;
    }
  }

  const manager = {
    catalog: () => Object.values(registry).map((m) => ({ key: m.key, name: m.name, category: m.category, description: m.description, icon: m.icon, realtime: !!m.realtime })),

    async start(sessionId, userId, key) {
      const mod = modOf(key);
      const existing = await getRoom(sessionId);
      if (existing && existing.status !== 'over') throw new GameError('هناك لعبة جارية؛ أنهِها أولًا');
      if (existing) { await repo.deleteRoom(existing.id).catch(() => {}); rooms.delete(sessionId); }
      const members = await repo.getMembers(sessionId);
      if (members.length < 2) throw new GameError('بانتظار انضمام الطرف الآخر');
      const players = members.map((m) => m.user_id);
      const room = { id: uuid(), sessionId, key, players, status: 'waiting', joined: new Set(), state: null, createdAt: nowIso(), result: null, recorded: false };
      rooms.set(sessionId, room);
      broadcast(room);
      const partner = players.find((p) => p !== userId);
      const me = await repo.getProfile(userId);
      hub.emitToUser(partner, 'game:invite', { key, name: mod.name, from: me.display_name });
      await ctx.notifier.send(partner, { type: 'game', title: 'دعوة للعب', body: `${me.display_name} يدعوك للعب ${mod.name}`, data: { key } });
      return payload(room, userId);
    },

    async join(sessionId, userId) {
      const room = await getRoom(sessionId);
      if (!room || !room.players.includes(userId)) return null;
      const was = isPaused(room);
      room.joined.add(userId);
      if (room.status === 'waiting' && room.joined.size === room.players.length) initState(room);
      else recalcPause(room, was);
      broadcast(room);
      return payload(room, userId);
    },

    async snapshot(sessionId, userId) {
      const room = await getRoom(sessionId);
      return room && room.players.includes(userId) ? payload(room, userId) : null;
    },

    async action(sessionId, userId, a) {
      const room = rooms.get(sessionId);
      if (!room || !room.players.includes(userId)) throw new GameError('لا توجد لعبة جارية');
      if (room.status !== 'playing') throw new GameError('اللعبة غير نشطة');
      if (isPaused(room)) throw new GameError('بانتظار عودة الطرف الآخر');
      if (!a || typeof a !== 'object' || typeof a.type !== 'string') throw new GameError('أمر غير صالح');
      const mod = modOf(room.key);
      const res = mod.action(room.state, userId, a, mctx()) || {};
      if (room.state.over) return finish(room);
      if (res.event) {
        for (const uid of room.players) if (uid !== userId) hub.emitToUser(uid, 'game:event', { key: room.key, ...res.event });
      }
      if (!res.silent) broadcast(room);
      scheduleSave(room);
    },

    async leave(sessionId, userId) {
      const room = rooms.get(sessionId);
      if (!room || !room.players.includes(userId)) return;
      stopTimer(room);
      rooms.delete(sessionId);
      await repo.deleteRoom(room.id).catch(() => {});
      for (const uid of room.players) hub.emitToUser(uid, 'game:closed', { by: userId });
    },

    async rematch(sessionId, userId) {
      const room = rooms.get(sessionId);
      if (!room || !room.players.includes(userId) || room.status !== 'over') throw new GameError('لا يمكن إعادة اللعب الآن');
      room.players = [room.players[1], room.players[0]]; // تبديل من يبدأ
      if (room.joined.size < 2) throw new GameError('بانتظار عودة الطرف الآخر');
      initState(room);
      broadcast(room);
    },

    // حضور المستخدم (اتصال/انقطاع) — يوقف اللعبة مؤقتًا ويستأنفها
    async setPresence(sessionId, userId, online) {
      const room = rooms.get(sessionId);
      if (!room || !room.players.includes(userId)) return;
      const was = isPaused(room);
      if (!online) room.joined.delete(userId);
      recalcPause(room, was);
      if (isPaused(room) !== was) broadcast(room);
    },

    async closeSession(sessionId) {
      const room = rooms.get(sessionId);
      if (room) { stopTimer(room); clearTimeout(room.saveTimer); rooms.delete(sessionId); }
      await repo.db.remove('game_rooms', { session_id: sessionId }).catch(() => {});
    },
    _rooms: rooms,
  };
  return manager;
}
