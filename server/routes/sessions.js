import { Router } from 'express';
import multer from 'multer';
import { parse, schemas } from '../utils/validate.js';
import { AppError, forbidden, notFound } from '../utils/errors.js';
import { sniff } from '../utils/files.js';
import { uuid } from '../utils/ids.js';
import { joinLimiter, uploadLimiter } from '../middleware/security.js';

export default function sessionRoutes(ctx) {
  const r = Router();
  const { repo, sessions, presenter, chat, storage, config } = ctx;
  const maxMB = Math.max(config.limits.imageMB, config.limits.audioMB, config.limits.drawingMB);
  const up = multer({ storage: multer.memoryStorage(), limits: { fileSize: maxMB * 1024 * 1024, files: 1 } }).single('file');

  async function memberSession(req) {
    const s = await repo.getSession(req.params.id);
    if (!s) throw notFound('الجلسة غير موجودة');
    if (!(await repo.isMember(s.id, req.userId))) throw forbidden('هذه الجلسة ليست لك');
    return s;
  }

  r.post('/sessions', async (req, res) => {
    const { durationMin } = parse(schemas.createSession, req.body);
    const s = await sessions.create(req.userId, durationMin);
    res.status(201).json({ session: await presenter.session(s, req.userId) });
  });
  r.post('/sessions/join', joinLimiter, async (req, res) => {
    const { code } = parse(schemas.joinSession, req.body);
    const s = await sessions.join(req.userId, code);
    res.json({ session: await presenter.session(s, req.userId) });
  });
  r.get('/sessions/current', async (req, res) => {
    const s = await repo.getActiveSessionForUser(req.userId);
    res.json({ session: s ? await presenter.session(s, req.userId) : null });
  });
  r.get('/sessions/history', async (req, res) => {
    const rows = await repo.listSessionHistory(req.userId, 20);
    res.json({ sessions: rows.map((s) => ({ id: s.id, durationMin: s.duration_min, startedAt: s.started_at, endedAt: s.ended_at, reason: s.end_reason })) });
  });
  r.post('/sessions/:id/end', async (req, res) => {
    await sessions.end(req.userId, req.params.id);
    res.json({ ok: true });
  });

  // ---- الشات ----
  r.get('/sessions/:id/messages', async (req, res) => {
    const s = await memberSession(req);
    if (s.status !== 'active') return res.json({ messages: [] });
    res.json({ messages: await chat.history(s.id) });
  });
  r.post('/sessions/:id/upload', uploadLimiter, up, async (req, res) => {
    const s = await memberSession(req);
    await sessions.requireActive(req.userId, s.id);
    const info = req.file && sniff(req.file.buffer);
    if (!info) throw new AppError('bad_file', 'نوع الملف غير مدعوم (صور أو تسجيلات صوتية فقط)');
    const limit = (info.kind === 'image' ? config.limits.imageMB : config.limits.audioMB) * 1024 * 1024;
    if (req.file.size > limit) throw new AppError('too_large', 'حجم الملف أكبر من المسموح');
    const path = `s/${s.id}/${uuid()}.${info.ext}`;
    await storage.put(path, req.file.buffer, info.mime);
    const replyTo = typeof req.body.replyTo === 'string' && /^[0-9a-f-]{36}$/.test(req.body.replyTo) ? req.body.replyTo : null;
    const message = await chat.sendAttachment({ userId: req.userId, sessionId: s.id, kind: info.kind, path, mime: info.mime, size: req.file.size, replyTo });
    res.status(201).json({ message });
  });

  // ---- حفظ الرسومات ----
  r.post('/sessions/:id/drawings', uploadLimiter, up, async (req, res) => {
    const s = await memberSession(req);
    await sessions.requireActive(req.userId, s.id);
    const info = req.file && sniff(req.file.buffer);
    if (!info || info.kind !== 'image') throw new AppError('bad_file', 'صورة غير صالحة');
    const path = `s/${s.id}/draw-${uuid()}.${info.ext}`;
    await storage.put(path, req.file.buffer, info.mime);
    const d = await repo.addDrawing({ sessionId: s.id, userId: req.userId, gameKey: String(req.body.game || '').slice(0, 30) || null, path });
    await ctx.achievements.award(req.userId, 'artist');
    res.status(201).json({ drawing: { id: d.id, url: `/files/${path}` } });
  });
  r.get('/sessions/:id/drawings', async (req, res) => {
    const s = await memberSession(req);
    if (s.status !== 'active') return res.json({ drawings: [] });
    res.json({ drawings: (await repo.listDrawings(s.id)).map((d) => ({ id: d.id, url: `/files/${d.path}`, userId: d.user_id, createdAt: d.created_at })) });
  });
  return r;
}
