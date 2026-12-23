// تسليم الملفات بعد فحص الصلاحيات. لا يوجد وصول مباشر لمجلد الرفع.
import { Router } from 'express';
import { forbidden, notFound } from '../utils/errors.js';

const PATH = /^(s|u)\/([0-9a-f-]{36})\/[A-Za-z0-9._-]{1,80}$/;

export default function fileRoutes(ctx) {
  const r = Router();
  const { repo, storage } = ctx;

  async function sharesActiveSession(a, b) {
    const s = await repo.getActiveSessionForUser(a);
    return !!s && (await repo.isMember(s.id, b));
  }
  r.get('/*', async (req, res) => {
    const p = req.params[0];
    const m = PATH.exec(p);
    if (!m) throw notFound();
    const [, scope, id] = m;
    if (scope === 's') {
      if (!(await repo.isMember(id, req.userId))) throw forbidden();
    } else if (id !== req.userId && !(await sharesActiveSession(req.userId, id))) throw forbidden();
    const target = await storage.resolve(p).catch(() => null);
    if (!target) throw notFound();
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (target.redirect) return res.redirect(302, target.redirect);
    res.sendFile(target.file, (err) => { if (err && !res.headersSent) res.status(404).json({ error: { code: 'not_found', message: 'الملف غير موجود' } }); });
  });
  return r;
}
