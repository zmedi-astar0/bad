import { Router } from 'express';
import { parse, schemas } from '../utils/validate.js';
import { authLimiter } from '../middleware/security.js';
import { requireAuth } from '../middleware/auth.js';

export default function authRoutes(ctx) {
  const r = Router();
  const { auth, repo, tokens, presenter } = ctx;

  async function ensureProfile(user, displayName) {
    return (await repo.getProfile(user.id)) || repo.createProfile({ id: user.id, email: user.email, displayName: displayName || user.email.split('@')[0].slice(0, 30) });
  }
  async function bootstrap(userId) {
    const [profile, settings, session, unread] = await Promise.all([repo.getProfile(userId), repo.getSettings(userId), repo.getActiveSessionForUser(userId), repo.unreadCount(userId)]);
    return { user: await presenter.me(profile, settings), settings: presenter.settings(settings), session: session ? await presenter.session(session, userId) : null, unread };
  }

  r.post('/register', authLimiter, async (req, res) => {
    const d = parse(schemas.register, req.body);
    const user = await auth.register(d);
    await ensureProfile(user, d.displayName);
    tokens.setCookie(res, tokens.issue(user.id));
    res.status(201).json(await bootstrap(user.id));
  });
  r.post('/login', authLimiter, async (req, res) => {
    const d = parse(schemas.login, req.body);
    const user = await auth.login(d);
    await ensureProfile(user);
    await repo.touchLastSeen(user.id);
    tokens.setCookie(res, tokens.issue(user.id));
    res.json(await bootstrap(user.id));
  });
  r.post('/logout', (req, res) => { tokens.clearCookie(res); res.json({ ok: true }); });
  r.post('/forgot', authLimiter, async (req, res) => {
    const { email } = parse(schemas.forgot, req.body);
    const out = await auth.requestReset(email);
    res.json({ ok: true, ...out }); // نفس الرد سواء وُجد البريد أم لا
  });
  r.post('/reset', authLimiter, async (req, res) => {
    const d = parse(schemas.reset, req.body);
    await auth.resetPassword(d);
    res.json({ ok: true });
  });
  r.post('/reset-supabase', authLimiter, async (req, res) => {
    const d = parse(schemas.resetSupabase, req.body);
    await auth.resetPasswordWithAccessToken(d);
    res.json({ ok: true });
  });
  r.get('/me', requireAuth(tokens, repo), async (req, res) => res.json(await bootstrap(req.userId)));
  return r;
}
