// تجميع التطبيق: يبني الخدمات ويربطها ببعض (يُستخدم في التشغيل وفي الاختبارات).
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createAdapter } from './adapters/index.js';
import { createTokens, requireAuth } from './middleware/auth.js';
import { securityHeaders, cors, originGuard, apiLimiter, errorHandler } from './middleware/security.js';
import { createPresenter } from './services/presenter.js';
import { createNotifier } from './services/notify.js';
import { createAchievements } from './services/achievements.js';
import { createSessionService } from './services/sessions.js';
import { createChat, STICKERS } from './services/chat.js';
import { createHub } from './realtime.js';
import { createGameManager } from './games/manager.js';
import authRoutes from './routes/auth.js';
import profileRoutes from './routes/profile.js';
import sessionRoutes from './routes/sessions.js';
import socialRoutes from './routes/social.js';
import fileRoutes from './routes/files.js';

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
// يلفّ كل معالجات Router بحيث تصل الأخطاء غير المتزامنة إلى errorHandler
function safe(router) {
  for (const layer of router.stack) if (layer.route) for (const l of layer.route.stack) l.handle = wrap(l.handle);
  return router;
}

export async function createServer(config, { gameOptions } = {}) {
  const adapter = await createAdapter(config);
  const app = express();
  const httpServer = http.createServer(app);
  const ctx = { config, ...adapter };
  ctx.tokens = createTokens(config);
  ctx.presenter = createPresenter(ctx);
  ctx.notifier = createNotifier(ctx);
  ctx.achievements = createAchievements(ctx);
  ctx.sessions = createSessionService(ctx);
  ctx.chat = createChat(ctx);
  ctx.hub = createHub(httpServer, ctx);
  ctx.games = createGameManager(ctx, gameOptions);

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(securityHeaders(config));
  app.use(cors(config));
  app.use(express.json({ limit: '50kb' }));
  app.use(cookieParser());
  app.use(originGuard(config));

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.get('/api/config', (req, res) => res.json({
    mode: config.mode, durations: config.session.durationsMin, stickers: STICKERS, inviteTtlMin: config.session.inviteTtlMin,
    limits: config.limits, games: ctx.games.catalog(),
  }));

  const auth = requireAuth(ctx.tokens, ctx.repo);
  app.use('/api/auth', apiLimiter, safe(authRoutes(ctx)));
  app.use('/api', apiLimiter, auth, safe(profileRoutes(ctx)), safe(sessionRoutes(ctx)), safe(socialRoutes(ctx)));
  app.use('/files', auth, safe(fileRoutes(ctx)));

  app.use(express.static(config.publicDir, { maxAge: config.isProd ? '1h' : 0, setHeaders: (res, p) => { if (p.endsWith('sw.js')) res.setHeader('Cache-Control', 'no-cache'); } }));
  app.use('/api', (req, res) => res.status(404).json({ error: { code: 'not_found', message: 'المسار غير موجود' } }));
  app.get('*', (req, res) => res.sendFile(path.join(config.publicDir, 'index.html')));
  app.use(errorHandler(config));

  let timer = null;
  const runCleanup = () => ctx.sessions.runCleanup().catch((e) => console.error('[تنظيف]', e.message));
  return {
    app, httpServer, ctx,
    async listen(port = config.port) {
      await new Promise((r) => httpServer.listen(port, r));
      await runCleanup();
      timer = setInterval(runCleanup, config.session.cleanupEveryMs);
      timer.unref?.();
      return httpServer.address().port;
    },
    async close() {
      clearInterval(timer);
      await ctx.hub.close();
      await new Promise((r) => httpServer.close(r));
      await ctx.driver.close();
    },
  };
}
