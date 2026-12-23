// الشات على Supabase: السجل، الإرسال، المرفقات، القراءة، الحذف، واللحظي
import { sb } from './backend.js';
import { S, bus } from './state.js';

const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
let channel, sid;

async function present(db, m) {
  const media = !m.deleted_at && ['image', 'audio'].includes(m.kind);
  const url = media ? (await db.storage.from('chat').createSignedUrl(m.body, 43200)).data?.signedUrl : null;
  return { id: m.id, sessionId: m.session_id, senderId: m.sender_id, kind: m.kind, body: m.deleted_at || media ? '' : m.body,
    replyTo: m.reply_to, createdAt: m.created_at, readAt: m.read_at, deleted: !!m.deleted_at, attachment: url ? { url } : null };
}
const insert = async (db, row) => present(db, ok(await db.from('messages').insert({ session_id: S.session.id, sender_id: S.user.id, ...row }).select().single()));

export async function history(sessionId) {
  const db = await sb();
  const rows = ok(await db.from('messages').select('*').eq('session_id', sessionId).order('created_at', { ascending: false }).limit(200));
  return { messages: await Promise.all(rows.reverse().map((m) => present(db, m))) };
}
export async function upload(sessionId, file, { replyTo } = {}) {
  const kind = file.type.startsWith('image/') ? 'image' : file.type.startsWith('audio/') ? 'audio' : null;
  if (!kind || file.size > 5 * 1024 * 1024) throw new Error('المسموح صور أو صوت حتى 5 ميجابايت');
  const db = await sb(), path = `${sessionId}/${crypto.randomUUID()}`;
  ok(await db.storage.from('chat').upload(path, file, { contentType: file.type }));
  bus.emit('chat:message', await insert(db, { kind, body: path, reply_to: replyTo || null }));
  return { ok: true };
}
export async function chatEmit(event, p) {
  const db = await sb();
  if (!S.session) throw new Error('لا توجد جلسة نشطة');
  if (event === 'chat:send') bus.emit('chat:message', await insert(db, { kind: p.kind, body: p.body, reply_to: p.replyTo || null }));
  else if (event === 'chat:read') return { ok: true, ids: ok(await db.rpc('mark_read', { p_session: S.session.id })) };
  else if (event === 'chat:delete') {
    const path = ok(await db.rpc('delete_message', { p_id: p.id }));
    if (path) ok(await db.storage.from('chat').remove([path]));
    bus.emit('chat:deleted', { id: p.id });
  } else if (event === 'chat:typing') await channel?.send({ type: 'broadcast', event: 'typing', payload: { userId: S.user.id, on: p.on } });
  else throw new Error('هذه الخاصية غير متاحة بعد في نسخة GitHub Pages');
  return { ok: true };
}
async function follow() {
  const next = S.session?.status === 'active' ? S.session.id : null;
  if (next === sid) return;
  sid = next;
  const db = await sb();
  if (channel) { db.removeChannel(channel); channel = null; }
  if (!next) return;
  await db.realtime.setAuth();
  const seen = new Set();
  channel = db.channel(`chat:${next}`, { config: { private: true } })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `session_id=eq.${next}` }, async ({ eventType, new: m }) => {
      if (eventType === 'INSERT' && m.sender_id !== S.user.id && !seen.has(m.id)) { seen.add(m.id); bus.emit('chat:message', await present(db, m)); }
      else if (m.deleted_at) bus.emit('chat:deleted', { id: m.id });
      else if (m.read_at) bus.emit('chat:read', { ids: [m.id] });
    })
    .on('broadcast', { event: 'typing' }, ({ payload }) => bus.emit('chat:typing', payload))
    // عند (إعادة) الاتصال يعاد تحميل المحادثة لتعويض ما فات
    .subscribe((status) => { S.online = status === 'SUBSCRIBED'; bus.emit(S.online ? 'socket:connect' : 'socket:disconnect'); });
}
export function startChat() { bus.on('session', follow); bus.on('session:started', follow); follow(); }
