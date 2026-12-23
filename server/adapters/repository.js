// طبقة Repository: كل عمليات البيانات التي يحتاجها المشروع، مكتوبة مرة واحدة فوق Driver
// (SQLite أو Supabase). لا يوجد SQL هنا، ولا يعرف الكود الأعلى أي قاعدة بيانات تُستخدم.
import { GIFTS, ACHIEVEMENTS } from '../../database/seed.js';
import { uuid, nowIso, addMinutes } from '../utils/ids.js';

const ACTIVE = ['pending', 'active'];
const DEFAULT_SETTINGS = {
  theme: 'midnight', perf_mode: 'auto', language: 'ar', sound: 1,
  privacy: { show_bio: true, show_stats: true, show_achievements: true }, equipped: {},
};

export function createRepo(db) {
  const one = async (table, where) => (await db.select(table, { where, limit: 1 }))[0] || null;

  return {
    db,
    async ensureSeed() {
      for (const g of GIFTS) await db.upsert('gifts', g, ['id']);
      for (const a of ACHIEVEMENTS) await db.upsert('achievements', a, ['id']);
    },

    // ---------- الملفات الشخصية والإعدادات ----------
    async createProfile({ id, email, displayName }) {
      const t = nowIso();
      const profile = await db.insert('profiles', { id, email, display_name: displayName, bio: '', avatar_path: null, cover_path: null, created_at: t, updated_at: t, last_seen_at: t });
      await db.insert('user_settings', { user_id: id, ...DEFAULT_SETTINGS, updated_at: t });
      return profile;
    },
    getProfile: (id) => one('profiles', { id }),
    async getProfiles(ids) { return ids.length ? db.select('profiles', { where: { id: { in: ids } } }) : []; },
    updateProfile: (id, patch) => db.update('profiles', { id }, { ...patch, updated_at: nowIso() }),
    touchLastSeen: (id) => db.update('profiles', { id }, { last_seen_at: nowIso() }),
    async getSettings(userId) { return (await one('user_settings', { user_id: userId })) || { user_id: userId, ...DEFAULT_SETTINGS }; },
    async getSettingsMany(ids) { return ids.length ? db.select('user_settings', { where: { user_id: { in: ids } } }) : []; },
    updateSettings: (userId, patch) => db.update('user_settings', { user_id: userId }, { ...patch, updated_at: nowIso() }),

    // ---------- الجلسات ----------
    async createSession({ ownerId, code, durationMin, inviteTtlMin }) {
      const t = nowIso();
      const session = await db.insert('sessions', {
        id: uuid(), code, owner_id: ownerId, duration_min: durationMin, status: 'pending',
        invite_expires_at: addMinutes(t, inviteTtlMin), started_at: null, expires_at: null,
        ended_at: null, end_reason: null, purged_at: null, created_at: t,
      });
      await db.insert('session_members', { session_id: session.id, user_id: ownerId, role: 'owner', joined_at: t });
      return session;
    },
    getSession: (id) => one('sessions', { id }),
    getSessionByCode: (code) => one('sessions', { code }),
    joinSession: (code, userId) => db.joinSession(code, userId, nowIso()),
    getMembers: (sessionId) => db.select('session_members', { where: { session_id: sessionId }, orderBy: [['joined_at', 'asc']] }),
    async isMember(sessionId, userId) { return !!(await one('session_members', { session_id: sessionId, user_id: userId })); },
    async getActiveSessionForUser(userId) {
      const mine = await db.select('session_members', { where: { user_id: userId }, orderBy: [['joined_at', 'desc']], limit: 20 });
      if (!mine.length) return null;
      const rows = await db.select('sessions', { where: { id: { in: mine.map((m) => m.session_id) }, status: { in: ACTIVE } }, limit: 1 });
      return rows[0] || null;
    },
    async listSessionHistory(userId, limit = 15) {
      const mine = await db.select('session_members', { where: { user_id: userId }, orderBy: [['joined_at', 'desc']], limit });
      if (!mine.length) return [];
      const rows = await db.select('sessions', { where: { id: { in: mine.map((m) => m.session_id) }, status: { in: ['ended', 'expired'] } }, orderBy: [['created_at', 'desc']] });
      return rows;
    },
    // لا تنجح إلا مرة واحدة؛ تعيد true لمن أنهى الجلسة فعلًا
    async endSession(id, reason) {
      const n = await db.update('sessions', { id, status: { in: ACTIVE } }, { status: reason === 'invite_expired' ? 'expired' : 'ended', ended_at: nowIso(), end_reason: reason });
      return n > 0;
    },
    async sessionsDue(now) {
      const a = await db.select('sessions', { where: { status: 'active', expires_at: { lte: now } } });
      const p = await db.select('sessions', { where: { status: 'pending', invite_expires_at: { lte: now } } });
      return [...a.map((s) => ({ s, reason: 'expired' })), ...p.map((s) => ({ s, reason: 'invite_expired' }))];
    },
    sessionsToPurge: (cutoffIso) => db.select('sessions', { where: { status: { in: ['ended', 'expired'] }, purged_at: null, ended_at: { lte: cutoffIso } } }),
    // حذف البيانات المؤقتة للجلسة وإعادة قائمة ملفاتها لحذفها من التخزين
    async purgeSession(sessionId) {
      const files = [
        ...(await db.select('message_attachments', { where: { session_id: sessionId } })).map((a) => a.path),
        ...(await db.select('drawings', { where: { session_id: sessionId } })).map((d) => d.path),
      ];
      await db.remove('messages', { session_id: sessionId });
      await db.remove('message_attachments', { session_id: sessionId });
      await db.remove('love_cards', { session_id: sessionId });
      await db.remove('game_rooms', { session_id: sessionId });
      await db.remove('drawings', { session_id: sessionId });
      await db.update('game_results', { session_id: sessionId }, { session_id: null });
      await db.update('user_gifts', { session_id: sessionId }, { session_id: null });
      await db.update('sessions', { id: sessionId }, { purged_at: nowIso() });
      return files;
    },

    // ---------- الرسائل ----------
    async addMessage({ sessionId, senderId, kind, body = '', replyTo = null }) {
      return db.insert('messages', { id: uuid(), session_id: sessionId, sender_id: senderId, kind, body, reply_to: replyTo, created_at: nowIso(), read_at: null, deleted_at: null });
    },
    addAttachment: ({ messageId, sessionId, path, mime, size }) => db.insert('message_attachments', { id: uuid(), message_id: messageId, session_id: sessionId, path, mime, size, created_at: nowIso() }),
    getMessage: (id) => one('messages', { id }),
    async listMessages(sessionId, limit = 300) {
      const rows = (await db.select('messages', { where: { session_id: sessionId }, orderBy: [['created_at', 'desc']], limit })).reverse();
      const atts = rows.length ? await db.select('message_attachments', { where: { message_id: { in: rows.map((r) => r.id) } } }) : [];
      return rows.map((m) => ({ ...m, attachment: atts.find((a) => a.message_id === m.id) || null }));
    },
    async getAttachment(messageId) { return one('message_attachments', { message_id: messageId }); },
    async softDeleteMessage(id) {
      await db.update('messages', { id }, { deleted_at: nowIso(), body: '' });
      await db.remove('message_attachments', { message_id: id });
    },
    async markRead(sessionId, readerId) {
      const unread = await db.select('messages', { where: { session_id: sessionId, read_at: null, sender_id: { ne: readerId } } });
      const ids = unread.filter((m) => m.kind !== 'system').map((m) => m.id);
      if (ids.length) await db.update('messages', { id: { in: ids } }, { read_at: nowIso() });
      return ids;
    },

    // ---------- البطاقات ----------
    addCard: ({ sessionId, senderId, receiverId, template, message, style }) => db.insert('love_cards', { id: uuid(), session_id: sessionId, sender_id: senderId, receiver_id: receiverId, template, message, style, created_at: nowIso(), opened_at: null }),
    getCard: (id) => one('love_cards', { id }),
    listCards: (sessionId) => db.select('love_cards', { where: { session_id: sessionId }, orderBy: [['created_at', 'desc']], limit: 100 }),
    openCard: (id) => db.update('love_cards', { id, opened_at: null }, { opened_at: nowIso() }),

    // ---------- الهدايا ----------
    listGifts: () => db.select('gifts', { orderBy: [['sort', 'asc']] }),
    getGift: (id) => one('gifts', { id }),
    addUserGift: ({ giftId, senderId, receiverId, sessionId }) => db.insert('user_gifts', { id: uuid(), gift_id: giftId, sender_id: senderId, receiver_id: receiverId, session_id: sessionId, created_at: nowIso() }),
    listReceivedGifts: (userId) => db.select('user_gifts', { where: { receiver_id: userId }, orderBy: [['created_at', 'desc']], limit: 200 }),
    countSentGifts: (userId) => db.count('user_gifts', { sender_id: userId }),

    // ---------- الألعاب ----------
    saveRoom: (room) => db.upsert('game_rooms', { id: room.id, session_id: room.sessionId, game_key: room.key, status: room.status, players: room.players, state: room.state ?? null, created_at: room.createdAt, updated_at: nowIso() }, ['id']),
    async getOpenRoom(sessionId) {
      const rows = await db.select('game_rooms', { where: { session_id: sessionId }, orderBy: [['updated_at', 'desc']], limit: 1 });
      return rows[0] || null;
    },
    deleteRoom: (id) => db.remove('game_rooms', { id }),
    addResult: ({ sessionId, gameKey, players, winnerId, scores, durationMs }) => db.insert('game_results', { id: uuid(), session_id: sessionId, game_key: gameKey, player_a: players[0], player_b: players[1], winner_id: winnerId || null, scores, duration_ms: durationMs, created_at: nowIso() }),
    async listResults(userId, limit = 200) {
      const [a, b] = await Promise.all([
        db.select('game_results', { where: { player_a: userId }, orderBy: [['created_at', 'desc']], limit }),
        db.select('game_results', { where: { player_b: userId }, orderBy: [['created_at', 'desc']], limit }),
      ]);
      return [...a, ...b].sort((x, y) => (x.created_at < y.created_at ? 1 : -1)).slice(0, limit);
    },
    async userStats(userId) {
      const results = await this.listResults(userId, 500);
      const stats = { played: results.length, wins: 0, losses: 0, draws: 0, byGame: {} };
      for (const r of results) {
        const g = (stats.byGame[r.game_key] ||= { played: 0, wins: 0 });
        g.played++;
        if (!r.winner_id) stats.draws++;
        else if (r.winner_id === userId) { stats.wins++; g.wins++; } else stats.losses++;
      }
      return stats;
    },
    addDrawing: ({ sessionId, userId, gameKey, path }) => db.insert('drawings', { id: uuid(), session_id: sessionId, user_id: userId, game_key: gameKey || null, path, created_at: nowIso() }),
    listDrawings: (sessionId) => db.select('drawings', { where: { session_id: sessionId }, orderBy: [['created_at', 'desc']] }),

    // ---------- الإنجازات ----------
    listAchievements: () => db.select('achievements', { orderBy: [['sort', 'asc']] }),
    listUserAchievements: (userId) => db.select('user_achievements', { where: { user_id: userId } }),
    async grantAchievement(userId, achievementId) {
      if (await one('user_achievements', { user_id: userId, achievement_id: achievementId })) return false;
      await db.upsert('user_achievements', { user_id: userId, achievement_id: achievementId, earned_at: nowIso() }, ['user_id', 'achievement_id']);
      return true;
    },

    // ---------- الإشعارات ----------
    addNotification: ({ userId, type, title, body = '', data = {} }) => db.insert('notifications', { id: uuid(), user_id: userId, type, title, body, data, created_at: nowIso(), read_at: null }),
    listNotifications: (userId, limit = 60) => db.select('notifications', { where: { user_id: userId }, orderBy: [['created_at', 'desc']], limit }),
    unreadCount: (userId) => db.count('notifications', { user_id: userId, read_at: null }),
    markNotificationsRead: (userId) => db.update('notifications', { user_id: userId, read_at: null }, { read_at: nowIso() }),
    deleteOldNotifications: (beforeIso) => db.remove('notifications', { created_at: { lt: beforeIso }, read_at: { notNull: true } }),
  };
}
