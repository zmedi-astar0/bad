import { Router } from 'express';
import multer from 'multer';
import { parse, schemas } from '../utils/validate.js';
import { AppError } from '../utils/errors.js';
import { sniff } from '../utils/files.js';
import { uuid } from '../utils/ids.js';
import { uploadLimiter } from '../middleware/security.js';

export default function profileRoutes(ctx) {
  const r = Router();
  const { repo, presenter, storage, config } = ctx;
  const up = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.limits.avatarMB * 1024 * 1024, files: 1 } }).single('file');

  const full = async (userId) => {
    const [profile, settings, stats, achievements, received, history] = await Promise.all([
      repo.getProfile(userId), repo.getSettings(userId), repo.userStats(userId), presenter.achievementsFor(userId), repo.listReceivedGifts(userId), repo.listSessionHistory(userId, 10),
    ]);
    return {
      user: await presenter.me(profile, settings), settings: presenter.settings(settings), stats, achievements,
      inventory: received.map((g) => ({ id: g.id, giftId: g.gift_id, createdAt: g.created_at })),
      history: history.map((s) => ({ id: s.id, durationMin: s.duration_min, startedAt: s.started_at, endedAt: s.ended_at, reason: s.end_reason })),
    };
  };

  r.get('/profile', async (req, res) => res.json(await full(req.userId)));
  r.patch('/profile', async (req, res) => {
    const d = parse(schemas.profilePatch, req.body);
    const patch = {};
    if (d.displayName !== undefined) patch.display_name = d.displayName;
    if (d.bio !== undefined) patch.bio = d.bio;
    if (Object.keys(patch).length) await repo.updateProfile(req.userId, patch);
    res.json(await full(req.userId));
  });
  r.patch('/settings', async (req, res) => {
    const d = parse(schemas.settingsPatch, req.body);
    if (Object.keys(d).length) await repo.updateSettings(req.userId, d);
    res.json(await full(req.userId));
  });

  for (const [route, field, prefix] of [['avatar', 'avatar_path', 'avatar'], ['cover', 'cover_path', 'cover']]) {
    r.post(`/profile/${route}`, uploadLimiter, up, async (req, res) => {
      const info = req.file && sniff(req.file.buffer);
      if (!info || info.kind !== 'image') throw new AppError('bad_file', 'يُسمح بصور JPG أو PNG أو GIF أو WEBP فقط');
      const path = `u/${req.userId}/${prefix}-${uuid()}.${info.ext}`;
      await storage.put(path, req.file.buffer, info.mime);
      const old = (await repo.getProfile(req.userId))[field];
      await repo.updateProfile(req.userId, { [field]: path });
      if (old) await storage.remove([old]).catch(() => {});
      res.json(await full(req.userId));
    });
  }
  return r;
}
