// Driver لـ Supabase: نفس عقد sqliteDriver لكن فوق PostgREST.
// يعمل بمفتاح service_role من الخادم فقط (يتجاوز RLS)، والواجهة الأمامية لا تتصل بـ Supabase إطلاقًا.
import { createClient } from '@supabase/supabase-js';

export function createSupabaseClients({ url, anonKey, serviceKey }) {
  const opts = { auth: { persistSession: false, autoRefreshToken: false } };
  return {
    admin: createClient(url, serviceKey, opts),
    anon: createClient(url, anonKey, opts),
  };
}

export function createSupabaseDriver(admin) {
  const fail = (error, what) => {
    if (error) {
      const e = new Error(`supabase ${what}: ${error.message}`);
      e.cause = error;
      throw e;
    }
  };
  function applyWhere(q, w = {}) {
    for (const [k, v] of Object.entries(w)) {
      if (v === null) q = q.is(k, null);
      else if (typeof v === 'object' && !Array.isArray(v)) {
        for (const [op, val] of Object.entries(v)) {
          if (op === 'in') q = q.in(k, val);
          else if (op === 'notNull') q = q.not(k, 'is', null);
          else if (op === 'ne') q = q.neq(k, val);
          else q = q[op](k, val); // lt, lte, gt, gte
        }
      } else q = q.eq(k, v);
    }
    return q;
  }
  return {
    kind: 'supabase',
    async insert(table, row) {
      const { data, error } = await admin.from(table).insert(row).select().single();
      fail(error, `insert ${table}`);
      return data;
    },
    async upsert(table, row, conflict) {
      const { error } = await admin.from(table).upsert(row, { onConflict: conflict.join(',') });
      fail(error, `upsert ${table}`);
      return row;
    },
    async select(table, { where: w, orderBy, limit } = {}) {
      let q = applyWhere(admin.from(table).select('*'), w);
      for (const [c, d] of orderBy || []) q = q.order(c, { ascending: d !== 'desc' });
      if (limit) q = q.limit(limit);
      const { data, error } = await q;
      fail(error, `select ${table}`);
      return data || [];
    },
    async update(table, w, patch) {
      const { data, error } = await applyWhere(admin.from(table).update(patch), w).select();
      fail(error, `update ${table}`);
      return (data || []).length;
    },
    async remove(table, w) {
      const { data, error } = await applyWhere(admin.from(table).delete(), w).select();
      fail(error, `delete ${table}`);
      return (data || []).length;
    },
    async count(table, w) {
      const { count, error } = await applyWhere(admin.from(table).select('*', { count: 'exact', head: true }), w);
      fail(error, `count ${table}`);
      return count || 0;
    },
    // الانضمام الذري يتم داخل دالة PostgreSQL (انظر supabase/schema.sql: join_session) مع قفل صف
    async joinSession(code, userId, now) {
      const { data, error } = await admin.rpc('join_session', { p_code: code, p_user: userId, p_now: now });
      fail(error, 'rpc join_session');
      return data;
    },
    async close() {},
  };
}
