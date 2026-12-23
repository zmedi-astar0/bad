// بديل /api على Supabase مباشرة (GitHub Pages)
import { config } from './config.js';
let client;
export async function sb() {
  if (!client) {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
    client = createClient(config.supabaseUrl, config.supabaseAnonKey);
  }
  return client;
}
const fail = (m, code = 'error') => { throw Object.assign(new Error(m), { code }); };
const ok = ({ data, error }) => (error ? fail(error.message) : data);
const uid = async () => (await (await sb()).auth.getSession()).data.session?.user.id || fail('سجّل الدخول أولاً', 'unauthorized');

const sign = async (db, path) => (path ? (await db.storage.from('profile-images').createSignedUrl(path, 43200)).data?.signedUrl || null : null);
async function person(db, id) {
  const p = ok(await db.from('profiles').select('*').eq('id', id).single());
  return { id: p.id, displayName: p.display_name, bio: p.bio, email: p.email, avatarUrl: await sign(db, p.avatar_path), coverUrl: await sign(db, p.cover_path), equipped: {}, createdAt: p.created_at };
}
async function current() {
  const db = await sb(), me = await uid();
  const s = ok(await db.from('sessions').select('*').in('status', ['pending', 'active']).order('created_at', { ascending: false }).limit(1))[0];
  if (!s || new Date(s.status === 'active' ? s.expires_at : s.invite_expires_at) <= new Date()) return null;
  const members = ok(await db.from('session_members').select('user_id,role').eq('session_id', s.id));
  const people = await Promise.all(members.map(async (m) => ({ ...(await person(db, m.user_id)), role: m.role })));
  return {
    id: s.id, status: s.status, durationMin: s.duration_min, isOwner: s.owner_id === me,
    code: s.owner_id === me && s.status === 'pending' ? s.code : null,
    inviteExpiresAt: s.invite_expires_at, startedAt: s.started_at, expiresAt: s.expires_at, endedAt: s.ended_at, endReason: s.end_reason,
    me: people.find((p) => p.id === me) || null, partner: people.find((p) => p.id !== me) || null,
  };
}
async function bootstrap() {
  const db = await sb(), id = await uid();
  const settings = ok(await db.from('user_settings').select('*').eq('user_id', id).single());
  return { user: await person(db, id), settings, session: await current(), unread: 0 };
}
export async function handle(method, url, body = {}) {
  const db = await sb();
  const view = async (id) => ({ user: await person(db, id), stats: { played: '—', wins: '—', losses: '—', draws: '—', byGame: {} }, achievements: [] });
  const img = method === 'POST' && url.match(/^\/api\/profile\/(avatar|cover)$/);
  if (img) {
    const { file } = body, id = await uid();
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type) || file.size > 5242880) fail('المسموح صور PNG أو JPG أو WEBP أو GIF حتى 5 ميجابايت');
    const path = `${id}/${img[1]}-${crypto.randomUUID()}`;
    ok(await db.storage.from('profile-images').upload(path, file, { contentType: file.type }));
    ok(await db.from('profiles').update({ [`${img[1]}_path`]: path }).eq('id', id));
    return view(id);
  }
  switch (`${method} ${url}`) {
    case 'GET /api/profile': return view(await uid());
    case 'GET /api/config': return {};
    case 'GET /api/auth/me': return bootstrap();
    case 'POST /api/auth/register': {
      const d = ok(await db.auth.signUp({ email: body.email, password: body.password, options: { data: { display_name: body.displayName } } }));
      if (!d.session) fail('تم إنشاء الحساب. أكّد بريدك ثم سجّل الدخول');
      return bootstrap();
    }
    case 'POST /api/auth/login': ok(await db.auth.signInWithPassword({ email: body.email, password: body.password })); return bootstrap();
    case 'POST /api/auth/logout': ok(await db.auth.signOut()); return { ok: true };
    case 'POST /api/auth/forgot':
      ok(await db.auth.resetPasswordForEmail(body.email, { redirectTo: new URL('recovery.html', location.href.split('#')[0]).href }));
      return { ok: true, message: 'إن كان البريد مسجلاً فسيصلك رابط الاستعادة' };
    case 'GET /api/sessions/current': return { session: await current() };
    case 'POST /api/sessions': ok(await db.rpc('create_session', { p_duration: body.durationMin })); return { session: await current() };
    case 'POST /api/sessions/join': {
      const r = ok(await db.rpc('join_my_session', { p_code: body.code }));
      const errors = { invalid: 'كود الدعوة غير صحيح', expired: 'انتهت صلاحية هذا الكود', full: 'هذا الكود مستخدم بالفعل', own: 'هذا كود جلستك؛ أرسله للطرف الآخر', busy: 'لديك جلسة أخرى نشطة' };
      if (errors[r.status]) fail(errors[r.status]);
      return { session: await current() };
    }
    case 'PATCH /api/profile': {
      const patch = {};
      if (body.displayName !== undefined) patch.display_name = body.displayName;
      if (body.bio !== undefined) patch.bio = body.bio;
      const id = await uid();
      ok(await db.from('profiles').update(patch).eq('id', id));
      return { user: await person(db, id) };
    }
  }
  const chat = method === 'GET' && url.match(/^\/api\/sessions\/([\w-]+)\/messages$/);
  if (chat) return (await import('./chatBackend.js')).history(chat[1]);
  const end = url.match(/^\/api\/sessions\/([\w-]+)\/end$/);
  if (end) { ok(await db.rpc('end_session', { p_id: end[1] })); return { ok: true }; }
  return fail('هذه الخاصية غير متاحة بعد في نسخة GitHub Pages', 'unsupported');
}
