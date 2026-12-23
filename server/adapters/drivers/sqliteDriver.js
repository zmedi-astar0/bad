// Driver لـ SQLite: يوفّر واجهة جداول عامة (insert/select/update/remove/count/upsert)
// بنفس العقد الذي يوفره supabaseDriver، إضافةً إلى joinSession الذري.
import fs from 'node:fs';
import Database from 'better-sqlite3';
import { addMinutes } from '../../utils/ids.js';

// أعمدة JSON لكل جدول (تُخزَّن نصًا وتُحوَّل تلقائيًا)
const JSON_COLS = {
  user_settings: ['privacy', 'equipped'],
  love_cards: ['style'],
  game_rooms: ['players', 'state'],
  game_results: ['scores'],
  notifications: ['data'],
};
const TABLES = new Set([
  'auth_users', 'password_resets', 'profiles', 'user_settings', 'sessions', 'session_members', 'messages',
  'message_attachments', 'love_cards', 'gifts', 'user_gifts', 'game_rooms', 'game_results', 'drawings',
  'achievements', 'user_achievements', 'notifications',
]);
const COL = /^[a-z_]+$/;
const col = (c) => {
  if (!COL.test(c)) throw new Error(`bad column ${c}`);
  return `"${c}"`;
};
const tbl = (t) => {
  if (!TABLES.has(t)) throw new Error(`bad table ${t}`);
  return `"${t}"`;
};

export function createSqliteDriver({ file, schemaFile }) {
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(fs.readFileSync(schemaFile, 'utf8'));

  const ser = (table, row) => {
    const out = {};
    for (const [k, v] of Object.entries(row)) {
      col(k);
      out[k] = v !== null && typeof v === 'object' ? JSON.stringify(v) : v === undefined ? null : v;
    }
    return out;
  };
  const de = (table, row) => {
    if (!row) return row;
    for (const c of JSON_COLS[table] || []) {
      if (typeof row[c] === 'string') {
        try { row[c] = JSON.parse(row[c]); } catch { row[c] = null; }
      }
    }
    return row;
  };

  function where(w = {}) {
    const parts = [];
    const vals = [];
    for (const [k, v] of Object.entries(w)) {
      if (v === null) parts.push(`${col(k)} IS NULL`);
      else if (typeof v === 'object' && !Array.isArray(v)) {
        for (const [op, val] of Object.entries(v)) {
          if (op === 'in') {
            if (!val.length) { parts.push('0'); continue; }
            parts.push(`${col(k)} IN (${val.map(() => '?').join(',')})`);
            vals.push(...val);
          } else if (op === 'notNull') parts.push(`${col(k)} IS NOT NULL`);
          else {
            const sql = { ne: '<>', lt: '<', lte: '<=', gt: '>', gte: '>=' }[op];
            if (!sql) throw new Error(`bad op ${op}`);
            parts.push(`${col(k)} ${sql} ?`);
            vals.push(val);
          }
        }
      } else {
        parts.push(`${col(k)} = ?`);
        vals.push(v);
      }
    }
    return { sql: parts.length ? `WHERE ${parts.join(' AND ')}` : '', vals };
  }

  const joinTx = db.transaction((code, userId, now) => {
    const s = db.prepare('SELECT * FROM sessions WHERE code = ?').get(code);
    if (!s) return { status: 'invalid' };
    if (s.status === 'ended' || s.status === 'expired') return { status: 'expired' };
    if (s.status === 'pending' && s.invite_expires_at <= now) {
      db.prepare("UPDATE sessions SET status='expired', ended_at=?, end_reason='invite_expired' WHERE id=?").run(now, s.id);
      return { status: 'expired' };
    }
    const members = db.prepare('SELECT user_id FROM session_members WHERE session_id = ?').all(s.id);
    if (members.some((m) => m.user_id === userId)) {
      return { status: s.owner_id === userId ? 'own' : 'already', session: s };
    }
    if (s.status !== 'pending' || members.length >= 2) return { status: 'full' };
    const busy = db.prepare(
      `SELECT 1 FROM session_members m JOIN sessions x ON x.id = m.session_id
       WHERE m.user_id = ? AND x.status IN ('pending','active') LIMIT 1`,
    ).get(userId);
    if (busy) return { status: 'busy' };
    db.prepare("INSERT INTO session_members (session_id, user_id, role, joined_at) VALUES (?,?,'guest',?)").run(s.id, userId, now);
    db.prepare("UPDATE sessions SET status='active', started_at=?, expires_at=? WHERE id=?")
      .run(now, addMinutes(now, s.duration_min), s.id);
    return { status: 'ok', session: db.prepare('SELECT * FROM sessions WHERE id = ?').get(s.id) };
  });

  return {
    kind: 'sqlite',
    raw: db,
    async insert(table, row) {
      const r = ser(table, row);
      const keys = Object.keys(r);
      db.prepare(`INSERT INTO ${tbl(table)} (${keys.map(col).join(',')}) VALUES (${keys.map(() => '?').join(',')})`).run(...Object.values(r));
      return de(table, { ...row });
    },
    async upsert(table, row, conflict) {
      const r = ser(table, row);
      const keys = Object.keys(r);
      const upd = keys.filter((k) => !conflict.includes(k));
      const set = upd.length ? `DO UPDATE SET ${upd.map((k) => `${col(k)}=excluded.${col(k)}`).join(',')}` : 'DO NOTHING';
      db.prepare(
        `INSERT INTO ${tbl(table)} (${keys.map(col).join(',')}) VALUES (${keys.map(() => '?').join(',')})
         ON CONFLICT (${conflict.map(col).join(',')}) ${set}`,
      ).run(...Object.values(r));
      return row;
    },
    async select(table, { where: w, orderBy, limit } = {}) {
      const { sql, vals } = where(w);
      const order = orderBy ? `ORDER BY ${orderBy.map(([c, d]) => `${col(c)} ${d === 'desc' ? 'DESC' : 'ASC'}`).join(',')}` : '';
      const lim = limit ? `LIMIT ${Number(limit) | 0}` : '';
      return db.prepare(`SELECT * FROM ${tbl(table)} ${sql} ${order} ${lim}`).all(...vals).map((r) => de(table, r));
    },
    async update(table, w, patch) {
      const r = ser(table, patch);
      const keys = Object.keys(r);
      if (!keys.length) return 0;
      const { sql, vals } = where(w);
      return db.prepare(`UPDATE ${tbl(table)} SET ${keys.map((k) => `${col(k)}=?`).join(',')} ${sql}`).run(...Object.values(r), ...vals).changes;
    },
    async remove(table, w) {
      const { sql, vals } = where(w);
      return db.prepare(`DELETE FROM ${tbl(table)} ${sql}`).run(...vals).changes;
    },
    async count(table, w) {
      const { sql, vals } = where(w);
      return db.prepare(`SELECT COUNT(*) c FROM ${tbl(table)} ${sql}`).get(...vals).c;
    },
    // انضمام ذري: يعمل داخل Transaction متزامنة فلا يمكن لطلبين الدخول معًا
    async joinSession(code, userId, now) {
      const r = joinTx(code, userId, now);
      return r;
    },
    async close() { db.close(); },
  };
}
