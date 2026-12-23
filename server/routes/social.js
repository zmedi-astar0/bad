// البطاقات، الهدايا، الألعاب (قراءة)، الإشعارات
import { Router } from 'express';
import { parse, schemas } from '../utils/validate.js';
import { AppError, forbidden, notFound } from '../utils/errors.js';

export default function socialRoutes(ctx) {
  const r = Router();
  const { repo, sessions, presenter, chat, notifier, achievements, hub, games } = ctx;

  async function partnerOf(sessionId, userId) {
    const members = await repo.getMembers(sessionId);
    const p = members.find((m) => m.user_id !== userId);
    if (!p) throw new AppError('no_partner', 'بانتظار انضمام الطرف الآخر', 409);
    return p.user_id;
  }

  // ---- بطاقات الحب ----
  r.post('/sessions/:id/cards', async (req, res) => {
    const d = parse(schemas.card, req.body);
    await sessions.requireActive(req.userId, req.params.id);
    const receiverId = await partnerOf(req.params.id, req.userId);
    const card = await repo.addCard({ sessionId: req.params.id, senderId: req.userId, receiverId, template: d.template, message: d.message, style: d.style });
    await chat.sendCardMessage({ userId: req.userId, sessionId: req.params.id, cardId: card.id });
    hub.emitToUser(receiverId, 'card:received', presenter.card(card));
    const me = await repo.getProfile(req.userId);
    await notifier.send(receiverId, { type: 'card', title: 'بطاقة حب جديدة', body: `${me.display_name} أرسل لك بطاقة`, data: { cardId: card.id } });
    await achievements.award(req.userId, 'first_card');
    res.status(201).json({ card: presenter.card(card) });
  });
  r.get('/sessions/:id/cards', async (req, res) => {
    const s = await repo.getSession(req.params.id);
    if (!s || !(await repo.isMember(s.id, req.userId))) throw forbidden();
    res.json({ cards: s.status === 'active' ? (await repo.listCards(s.id)).map(presenter.card) : [] });
  });
  r.post('/sessions/:id/cards/:cid/open', async (req, res) => {
    await sessions.requireActive(req.userId, req.params.id);
    const c = await repo.getCard(req.params.cid);
    if (!c || c.session_id !== req.params.id) throw notFound('البطاقة غير موجودة');
    if (c.receiver_id !== req.userId) throw forbidden('هذه البطاقة ليست لك');
    await repo.openCard(c.id);
    hub.emitToUser(c.sender_id, 'card:opened', { id: c.id });
    res.json({ card: presenter.card({ ...c, opened_at: c.opened_at || new Date().toISOString() }) });
  });

  // ---- الهدايا (مجانية بالكامل؛ لا يوجد دفع) ----
  r.get('/gifts', async (req, res) => {
    const [catalog, received, settings] = await Promise.all([repo.listGifts(), repo.listReceivedGifts(req.userId), repo.getSettings(req.userId)]);
    res.json({
      catalog: catalog.map((g) => ({ id: g.id, name: g.name, kind: g.kind, description: g.description, art: g.art, effect: g.effect })),
      inventory: received.map((g) => ({ id: g.id, giftId: g.gift_id, senderId: g.sender_id, createdAt: g.created_at })),
      equipped: settings.equipped || {},
    });
  });
  r.post('/sessions/:id/gifts', async (req, res) => {
    const { giftId } = parse(schemas.gift, req.body);
    await sessions.requireActive(req.userId, req.params.id);
    const gift = await repo.getGift(giftId);
    if (!gift) throw notFound('الهدية غير موجودة');
    const receiverId = await partnerOf(req.params.id, req.userId);
    const row = await repo.addUserGift({ giftId, senderId: req.userId, receiverId, sessionId: req.params.id });
    const [me, rs] = await Promise.all([repo.getProfile(req.userId), repo.getSettings(receiverId)]);
    const fx = rs.equipped?.effect ? (await repo.getGift(rs.equipped.effect))?.effect : null;
    const payload = { id: row.id, gift: { id: gift.id, name: gift.name, kind: gift.kind, art: gift.art }, effect: fx || gift.effect || 'hearts', from: me.display_name };
    hub.emitToUser(receiverId, 'gift:received', payload);
    await notifier.send(receiverId, { type: 'gift', title: 'وصلتك هدية', body: `${me.display_name} أهداك ${gift.name}`, data: { giftId } });
    await achievements.award(req.userId, 'first_gift');
    res.status(201).json({ ok: true, gift: payload });
  });
  r.post('/gifts/equip', async (req, res) => {
    const { giftId, kind } = parse(schemas.equip, req.body);
    const settings = await repo.getSettings(req.userId);
    const equipped = { ...(settings.equipped || {}) };
    if (giftId === null) delete equipped[kind];
    else {
      const gift = await repo.getGift(giftId);
      const owned = (await repo.listReceivedGifts(req.userId)).some((g) => g.gift_id === giftId);
      if (!gift || gift.kind !== kind) throw new AppError('bad_gift', 'هدية غير صالحة لهذا الاستخدام');
      if (!owned) throw new AppError('not_owned', 'لم تستلم هذه الهدية بعد');
      equipped[kind] = giftId;
    }
    await repo.updateSettings(req.userId, { equipped });
    res.json({ equipped });
  });

  // ---- الألعاب (قراءة) ----
  r.get('/games', (req, res) => res.json({ games: games.catalog() }));
  r.get('/games/results', async (req, res) => {
    const rows = await repo.listResults(req.userId, 30);
    res.json({ results: rows.map((x) => ({ id: x.id, game: x.game_key, won: x.winner_id === req.userId, draw: !x.winner_id, scores: x.scores, players: [x.player_a, x.player_b], createdAt: x.created_at })), stats: await repo.userStats(req.userId) });
  });

  // ---- الإشعارات ----
  r.get('/notifications', async (req, res) => res.json({ notifications: (await repo.listNotifications(req.userId)).map(presenter.notification) }));
  r.post('/notifications/read', async (req, res) => { await repo.markNotificationsRead(req.userId); res.json({ ok: true }); });
  return r;
}
