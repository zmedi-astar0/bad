// حذف بيانات الجلسات المنتهية فعلياً. عند الفشل تبقى purged_at فارغة فتعاد المحاولة.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET');
  if (!secret || req.headers.get('x-cron-secret') !== secret) return new Response('forbidden', { status: 403 });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: due, error } = await db.rpc('sessions_to_purge');
  if (error) return new Response(error.message, { status: 500 });
  let failed = 0;
  for (const id of (due ?? []) as string[]) {
    let files = 0, problem: string | null = null;
    try {
      while (true) {
        const list = await db.storage.from('chat').list(id, { limit: 100 });
        if (list.error) throw list.error;
        if (!list.data.length) break;
        const removed = await db.storage.from('chat').remove(list.data.map((f) => `${id}/${f.name}`));
        if (removed.error) throw removed.error;
        if (!removed.data.length) throw new Error('storage remove made no progress');
        files += removed.data.length;
      }
      const purge = await db.rpc('purge_session', { p_id: id });
      if (purge.error) throw purge.error;
    } catch (e) { problem = (e as Error).message; failed++; }
    await db.from('cleanup_log').insert({ session_id: id, files_removed: files, error: problem });
  }
  return Response.json({ processed: due?.length ?? 0, failed }, { status: failed ? 500 : 200 });
});
