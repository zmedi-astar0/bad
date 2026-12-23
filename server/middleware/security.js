// طبقات الحماية العامة: Helmet/CSP، CORS، فحص Origin (ضد CSRF)، تحديد المعدل، ومعالج الأخطاء.
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { AppError } from '../utils/errors.js';

export function securityHeaders(config) {
  let supabaseOrigin;
  try { supabaseOrigin = config?.supabase?.url ? new URL(config.supabase.url).origin : null; }
  catch { supabaseOrigin = null; }
  return helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:', ...(supabaseOrigin ? [supabaseOrigin] : [])],
        mediaSrc: ["'self'", 'blob:', ...(supabaseOrigin ? [supabaseOrigin] : [])],
        connectSrc: ["'self'", 'ws:', 'wss:', ...(supabaseOrigin ? [supabaseOrigin] : [])],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: 'same-origin' },
  });
}

export function cors(config) {
  const allowed = new Set(config.corsOrigins);
  return (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowed.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE');
      res.setHeader('Vary', 'Origin');
      if (req.method === 'OPTIONS') return res.sendStatus(204);
    }
    next();
  };
}

// يمنع الطلبات المغيِّرة للحالة القادمة من أصل غريب (إضافة إلى SameSite=Lax)
export function originGuard(config) {
  const allowed = new Set(config.corsOrigins);
  return (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const origin = req.headers.origin;
    if (!origin) return next();
    let host;
    try { host = new URL(origin).host; } catch { return next(new AppError('bad_origin', 'طلب مرفوض', 403)); }
    if (host === req.headers.host || allowed.has(origin)) return next();
    next(new AppError('bad_origin', 'طلب مرفوض', 403));
  };
}

const limiter = (windowMs, limit, message, keyFn) => rateLimit({
  windowMs, limit, standardHeaders: true, legacyHeaders: false, keyGenerator: keyFn,
  handler: (req, res) => res.status(429).json({ error: { code: 'rate_limited', message } }),
});
export const apiLimiter = limiter(60_000, 400, 'طلبات كثيرة، حاول بعد قليل');
export const authLimiter = limiter(10 * 60_000, 25, 'محاولات كثيرة، حاول بعد عدة دقائق');
export const joinLimiter = limiter(60_000, 12, 'محاولات انضمام كثيرة، انتظر دقيقة', (req) => req.userId || req.ip);
export const uploadLimiter = limiter(60_000, 30, 'رفع ملفات كثير، انتظر قليلًا', (req) => req.userId || req.ip);

export function errorHandler(config) {
  return (err, req, res, next) => { // eslint-disable-line no-unused-vars
    if (res.headersSent) return next(err);
    if (err?.expose) return res.status(err.status || 400).json({ error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) } });
    if (err?.name === 'MulterError') return res.status(400).json({ error: { code: 'upload_error', message: err.code === 'LIMIT_FILE_SIZE' ? 'حجم الملف أكبر من المسموح' : 'تعذّر رفع الملف' } });
    if (err?.type === 'entity.too.large') return res.status(413).json({ error: { code: 'too_large', message: 'حجم الطلب كبير جدًا' } });
    if (err instanceof SyntaxError && 'body' in err) return res.status(400).json({ error: { code: 'bad_json', message: 'صيغة الطلب غير صحيحة' } });
    console.error('[خطأ داخلي]', err); // التفاصيل في السجل فقط وليس للمستخدم
    res.status(500).json({ error: { code: 'internal', message: 'حدث خطأ غير متوقع، حاول مرة أخرى' } });
  };
}
