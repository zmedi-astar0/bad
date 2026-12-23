-- مخطط قاعدة SQLite المحلية (الوضع المحلي). المخطط المقابل لـ Supabase في supabase/schema.sql
CREATE TABLE IF NOT EXISTS auth_users (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL, used_at TEXT
);
CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY, email TEXT, display_name TEXT NOT NULL, bio TEXT NOT NULL DEFAULT '',
  avatar_path TEXT, cover_path TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, last_seen_at TEXT
);
CREATE TABLE IF NOT EXISTS user_settings (
  user_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  theme TEXT NOT NULL DEFAULT 'midnight', perf_mode TEXT NOT NULL DEFAULT 'auto',
  language TEXT NOT NULL DEFAULT 'ar', sound INTEGER NOT NULL DEFAULT 1,
  privacy TEXT NOT NULL DEFAULT '{"show_bio":true,"show_stats":true,"show_achievements":true}',
  equipped TEXT NOT NULL DEFAULT '{}', updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, owner_id TEXT NOT NULL REFERENCES profiles(id),
  duration_min INTEGER NOT NULL, status TEXT NOT NULL CHECK (status IN ('pending','active','ended','expired')),
  invite_expires_at TEXT NOT NULL, started_at TEXT, expires_at TEXT, ended_at TEXT, end_reason TEXT,
  purged_at TEXT, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_status ON sessions(status);
CREATE TABLE IF NOT EXISTS session_members (
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner','guest')), joined_at TEXT NOT NULL,
  PRIMARY KEY (session_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_members_user ON session_members(user_id);
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('text','image','audio','sticker','card','system')),
  body TEXT NOT NULL DEFAULT '', reply_to TEXT, created_at TEXT NOT NULL, read_at TEXT, deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id, created_at);
CREATE TABLE IF NOT EXISTS message_attachments (
  id TEXT PRIMARY KEY, message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  path TEXT NOT NULL, mime TEXT NOT NULL, size INTEGER NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_attach_session ON message_attachments(session_id);
CREATE TABLE IF NOT EXISTS love_cards (
  id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  receiver_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  template TEXT NOT NULL, message TEXT NOT NULL, style TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL, opened_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_cards_session ON love_cards(session_id);
CREATE TABLE IF NOT EXISTS gifts (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
  art TEXT NOT NULL, effect TEXT, sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS user_gifts (
  id TEXT PRIMARY KEY, gift_id TEXT NOT NULL REFERENCES gifts(id),
  sender_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  receiver_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  session_id TEXT REFERENCES sessions(id) ON DELETE SET NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_user_gifts_receiver ON user_gifts(receiver_id);
CREATE TABLE IF NOT EXISTS game_rooms (
  id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  game_key TEXT NOT NULL, status TEXT NOT NULL, players TEXT NOT NULL, state TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rooms_session ON game_rooms(session_id);
CREATE TABLE IF NOT EXISTS game_results (
  id TEXT PRIMARY KEY, session_id TEXT REFERENCES sessions(id) ON DELETE SET NULL, game_key TEXT NOT NULL,
  player_a TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  player_b TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  winner_id TEXT REFERENCES profiles(id) ON DELETE SET NULL, scores TEXT NOT NULL DEFAULT '{}',
  duration_ms INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_results_a ON game_results(player_a);
CREATE INDEX IF NOT EXISTS idx_results_b ON game_results(player_b);
CREATE TABLE IF NOT EXISTS drawings (
  id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, game_key TEXT,
  path TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS achievements (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL, icon TEXT NOT NULL, sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS user_achievements (
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  achievement_id TEXT NOT NULL REFERENCES achievements(id), earned_at TEXT NOT NULL,
  PRIMARY KEY (user_id, achievement_id)
);
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', data TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL, read_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, created_at);
