// تحميل الإعدادات من البيئة. لا توجد مفاتيح داخل الكود.
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const env = process.env;
const num = (v, d) => (v === undefined || v === '' || Number.isNaN(Number(v)) ? d : Number(v));
const isProd = env.NODE_ENV === 'production';

const dataDir = path.resolve(root, env.DATA_DIR || 'data');
fs.mkdirSync(dataDir, { recursive: true });

function loadJwtSecret() {
  if (env.JWT_SECRET && env.JWT_SECRET.length >= 24) return env.JWT_SECRET;
  if (isProd) throw new Error('JWT_SECRET مطلوب في الإنتاج (24 حرفًا على الأقل)');
  // في التطوير: نولّد سرًّا ونحفظه ليبقى تسجيل الدخول بعد إعادة التشغيل
  const file = path.join(dataDir, '.dev-jwt-secret');
  if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(48).toString('hex'), { mode: 0o600 });
  return fs.readFileSync(file, 'utf8').trim();
}

const supabase = {
  url: env.SUPABASE_URL || '',
  anonKey: env.SUPABASE_ANON_KEY || '',
  serviceKey: env.SUPABASE_SERVICE_ROLE_KEY || '',
  bucket: env.SUPABASE_BUCKET || 'love-space',
};
const forceLocal = String(env.DATA_MODE || '').toLowerCase() === 'local';
const mode = !forceLocal && supabase.url && supabase.anonKey && supabase.serviceKey ? 'supabase' : 'local';

export const config = {
  root,
  publicDir: path.join(root, 'public'),
  dataDir,
  uploadsDir: path.join(dataDir, 'uploads'),
  sqliteFile: path.join(dataDir, 'love-space.db'),
  port: num(env.PORT, 3000),
  isProd,
  appUrl: env.APP_URL || `http://localhost:${num(env.PORT, 3000)}`,
  jwtSecret: loadJwtSecret(),
  cookieSecure: String(env.COOKIE_SECURE || '').toLowerCase() === 'true' || isProd,
  corsOrigins: (env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
  mode,
  supabase,
  session: {
    durationsMin: [15, 30, 60, 120, 240],
    inviteTtlMin: num(env.INVITE_TTL_MINUTES, 120),
    purgeGraceSec: num(env.SESSION_PURGE_GRACE_SECONDS, 30),
    cleanupEveryMs: num(env.CLEANUP_EVERY_MS, 15000),
  },
  limits: { imageMB: 5, audioMB: 4, avatarMB: 3, drawingMB: 3 },
};
