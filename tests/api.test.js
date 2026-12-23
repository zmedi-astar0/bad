import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setupEnv, boot, Client, register, emit, waitFor } from './helpers.js';

setupEnv();
let env; let a; let b; let c; let session;
before(async () => { env = await boot(); });
after(async () => { [a, b, c].forEach((x) => x?.close()); await env.server.close(); });

test('تسجيل: رفض بيانات ضعيفة وقبول صحيحة وتكرار البريد', async () => {
  const cl = new Client(env.base);
  assert.equal((await cl.post('/api/auth/register', { email: 'bad', password: '123', displayName: 'x' })).status, 400);
  a = await register(env.base, 'alice');
  assert.equal((await new Client(env.base).post('/api/auth/register', { email: 'alice@test.com', password: 'Passw0rdx', displayName: 'again' })).status, 400);
});
test('تسجيل الدخول والخروج وحماية المسارات', async () => {
  assert.equal((await new Client(env.base).get('/api/profile')).status, 401);
  const cl = new Client(env.base);
  assert.equal((await cl.post('/api/auth/login', { email: 'alice@test.com', password: 'wrongpass1' })).status, 401);
  assert.equal((await cl.post('/api/auth/login', { email: 'alice@test.com', password: 'Passw0rdx' })).status, 200);
  assert.equal((await cl.get('/api/auth/me')).status, 200);
  await cl.post('/api/auth/logout');
  cl.cookie = '';
  assert.equal((await cl.get('/api/auth/me')).status, 401);
});
test('استعادة كلمة المرور محليًا', async () => {
  const cl = new Client(env.base);
  const r = await cl.post('/api/auth/forgot', { email: 'alice@test.com' });
  const token = new URL(r.data.devLink.replace('#/', '')).searchParams.get('token');
  assert.equal((await cl.post('/api/auth/reset', { token, password: 'NewPass123' })).status, 200);
  assert.equal((await cl.post('/api/auth/reset', { token, password: 'Another123' })).status, 400); // لا يُستخدم مرتين
  assert.equal((await cl.post('/api/auth/login', { email: 'alice@test.com', password: 'NewPass123' })).status, 200);
  assert.equal((await new Client(env.base).post('/api/auth/forgot', { email: 'nobody@test.com' })).status, 200);
});
test('إنشاء جلسة والانضمام وكود خاطئ ومنع الطرف الثالث', async () => {
  b = await register(env.base, 'bob'); c = await register(env.base, 'carol');
  assert.equal((await a.post('/api/sessions', { durationMin: 7 })).status, 400);
  const cr = await a.post('/api/sessions', { durationMin: 30 });
  assert.equal(cr.status, 201);
  session = cr.data.session;
  assert.match(session.code, /^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.equal((await a.post('/api/sessions', { durationMin: 30 })).status, 409);
  assert.equal((await a.post('/api/sessions/join', { code: session.code })).status, 400); // صاحب الجلسة
  assert.equal((await b.post('/api/sessions/join', { code: 'ZZZZ-ZZZZ' })).status, 404);
  const j = await b.post('/api/sessions/join', { code: session.code.toLowerCase().replace('-', '') });
  assert.equal(j.status, 200);
  assert.equal(j.data.session.status, 'active');
  assert.equal(j.data.session.code, null); // الضيف لا يرى الكود
  assert.equal((await c.post('/api/sessions/join', { code: session.code })).status, 403);
});
test('انضمام متزامن: واحد فقط ينجح', async () => {
  const [x, y, z] = await Promise.all(['x1', 'y1', 'z1'].map((n) => register(env.base, n)));
  const s = (await x.post('/api/sessions', { durationMin: 15 })).data.session;
  const rs = await Promise.all([y.post('/api/sessions/join', { code: s.code }), z.post('/api/sessions/join', { code: s.code })]);
  assert.deepEqual(rs.map((r) => r.status).sort(), [200, 403]);
  assert.equal((await env.ctx.repo.getMembers(s.id)).length, 2);
  await x.post(`/api/sessions/${s.id}/end`);
});
test('الشات: إرسال فوري، قراءة، حذف، وعزل الغرباء', async () => {
  const sa = await a.connect(); const sb = await b.connect(); const sc = await c.connect();
  const got = waitFor(sb, 'chat:message');
  const r = await emit(sa, 'chat:send', { kind: 'text', body: 'مرحبا <b>x</b>' });
  assert.equal(r.ok, true);
  assert.equal((await got).body, 'مرحبا <b>x</b>');
  assert.equal((await emit(sc, 'chat:send', { kind: 'text', body: 'intruder' })).ok, false);
  assert.equal((await emit(sa, 'chat:send', { kind: 'sticker', body: 'bad' })).ok, false);
  const readEv = waitFor(sa, 'chat:read');
  await emit(sb, 'chat:read', {});
  assert.ok((await readEv).ids.includes(r.message.id));
  assert.equal((await b.get(`/api/sessions/${session.id}/messages`)).data.messages.length, 1);
  assert.equal((await c.get(`/api/sessions/${session.id}/messages`)).status, 403);
  assert.equal((await emit(sb, 'chat:delete', { id: r.message.id })).ok, false); // ليس صاحبها
  assert.equal((await emit(sa, 'chat:delete', { id: r.message.id })).ok, true);
});
test('رفع الصور: يقبل PNG ويرفض الملفات المزيفة وتُحجب عن الغرباء', async () => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)]);
  const ok = await a.upload(`/api/sessions/${session.id}/upload`, png);
  assert.equal(ok.status, 201);
  assert.equal((await a.upload(`/api/sessions/${session.id}/upload`, Buffer.from('<script>alert(1)</script>............'))).status, 400);
  const url = ok.data.message.attachment.url;
  assert.equal((await b.get(url)).status, 200);
  assert.equal((await c.get(url)).status, 403);
  assert.equal((await new Client(env.base).get(url)).status, 401);
});
test('بطاقات وهدايا', async () => {
  const cd = await a.post(`/api/sessions/${session.id}/cards`, { template: 'romance', message: 'أحبك', style: {} });
  assert.equal(cd.status, 201);
  assert.equal((await c.post(`/api/sessions/${session.id}/cards`, { template: 'romance', message: 'x' })).status, 403);
  assert.equal((await a.post(`/api/sessions/${session.id}/cards/${cd.data.card.id}/open`)).status, 403); // المرسل لا يفتحها
  assert.equal((await b.post(`/api/sessions/${session.id}/cards/${cd.data.card.id}/open`)).status, 200);
  assert.equal((await a.post(`/api/sessions/${session.id}/gifts`, { giftId: 'frame_gold' })).status, 201);
  assert.equal((await b.post('/api/gifts/equip', { giftId: 'frame_gold', kind: 'frame' })).status, 200);
  assert.equal((await a.post('/api/gifts/equip', { giftId: 'frame_gold', kind: 'frame' })).status, 400); // لم يستلمها
});
test('إعدادات وملف شخصي وخصوصية', async () => {
  const r = await a.req('PATCH', '/api/settings', { theme: 'rose', perf_mode: 'lite' });
  assert.equal(r.data.settings.theme, 'rose');
  assert.equal((await a.req('PATCH', '/api/settings', { theme: 'hacker' })).status, 400);
  await a.req('PATCH', '/api/profile', { displayName: 'Alice2', bio: 'hi' });
  await a.req('PATCH', '/api/settings', { privacy: { show_bio: false, show_stats: true, show_achievements: true } });
  const s = (await b.get('/api/sessions/current')).data.session;
  assert.equal(s.partner.displayName, 'Alice2');
  assert.equal(s.partner.bio, '');
  assert.equal(s.partner.email, undefined);
});
test('انتهاء الجلسة: إيقاف التفاعل، إبطال الكود، حذف البيانات المؤقتة، وبقاء الحسابات', async () => {
  const sa = await a.connect();
  const ended = waitFor(sa, 'session:ended');
  await env.ctx.repo.db.update('sessions', { id: session.id }, { expires_at: new Date(Date.now() - 1000).toISOString() });
  await env.ctx.sessions.runCleanup();
  assert.equal((await ended).reason, 'expired');
  assert.equal((await emit(sa, 'chat:send', { kind: 'text', body: 'late' })).ok, false);
  assert.equal((await b.post('/api/sessions/join', { code: session.code })).status, 400); // كود منتهٍ
  assert.equal(await env.ctx.repo.db.count('messages', { session_id: session.id }), 0);
  assert.equal(await env.ctx.repo.db.count('love_cards', { session_id: session.id }), 0);
  assert.equal((await a.get('/api/auth/me')).status, 200);
  assert.ok((await env.ctx.repo.getSession(session.id)).purged_at);
  const gifts = (await b.get('/api/gifts')).data.inventory;
  assert.equal(gifts.length, 1); // مخزون الهدايا دائم
});
