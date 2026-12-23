-- =====================================================================
-- LOVE SPACE — مخطط Supabase (PostgreSQL)
-- التنفيذ: Supabase Dashboard ← SQL Editor ← الصق الملف كاملًا ← Run
-- يمكن تشغيله أكثر من مرة (idempotent حيثما أمكن).
--
-- معمارية الأمان: الخادم (Node) يتصل بمفتاح service_role ويفحص الصلاحيات بنفسه.
-- سياسات RLS هنا طبقة دفاع إضافية: لو استُخدم مفتاح anon/authenticated مباشرة
-- فلا يستطيع المستخدم قراءة سوى بيانات جلساته، ولا يستطيع الكتابة إطلاقًا
-- عدا تعديل ملفه الشخصي وإعداداته.
-- الشات والألعاب تعمل عبر Socket.IO من الخادم، لذلك لا حاجة لتفعيل Supabase Realtime
-- (انظر القسم الأخير إن أردت استخدامه لاحقًا).
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------- دوال مساعدة ----------
create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------- الجداول ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text not null check (char_length(display_name) between 2 and 30),
  bio text not null default '' check (char_length(bio) <= 200),
  avatar_path text, cover_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_seen_at timestamptz
);

create table if not exists public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  theme text not null default 'midnight' check (theme in ('midnight','galaxy','rose','ocean','emerald','pearl')),
  perf_mode text not null default 'auto' check (perf_mode in ('auto','ultra','balanced','lite')),
  language text not null default 'ar' check (language in ('ar','en')),
  sound integer not null default 1 check (sound in (0,1)),
  privacy jsonb not null default '{"show_bio":true,"show_stats":true,"show_achievements":true}',
  equipped jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  owner_id uuid not null references public.profiles(id),
  duration_min integer not null check (duration_min between 5 and 720),
  status text not null check (status in ('pending','active','ended','expired')),
  invite_expires_at timestamptz not null,
  started_at timestamptz, expires_at timestamptz, ended_at timestamptz,
  end_reason text, purged_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_sessions_status on public.sessions(status);

create table if not exists public.session_members (
  session_id uuid not null references public.sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('owner','guest')),
  joined_at timestamptz not null default now(),
  primary key (session_id, user_id)
);
create index if not exists idx_members_user on public.session_members(user_id);
-- حد صارم: لا أكثر من شخصين في أي جلسة (حماية إضافية فوق join_session)
create or replace function public.enforce_two_members() returns trigger language plpgsql as $$
begin
  if (select count(*) from public.session_members where session_id = new.session_id) >= 2 then
    raise exception 'session is full';
  end if;
  return new;
end $$;
drop trigger if exists trg_two_members on public.session_members;
create trigger trg_two_members before insert on public.session_members for each row execute function public.enforce_two_members();

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('text','image','audio','sticker','card','system')),
  body text not null default '' check (char_length(body) <= 2000),
  reply_to uuid, created_at timestamptz not null default now(), read_at timestamptz, deleted_at timestamptz
);
create index if not exists idx_messages_session on public.messages(session_id, created_at);

create table if not exists public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  session_id uuid not null references public.sessions(id) on delete cascade,
  path text not null, mime text not null, size integer not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_attach_session on public.message_attachments(session_id);

create table if not exists public.love_cards (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  template text not null, message text not null check (char_length(message) <= 240),
  style jsonb not null default '{}', created_at timestamptz not null default now(), opened_at timestamptz
);
create index if not exists idx_cards_session on public.love_cards(session_id);

create table if not exists public.gifts (
  id text primary key, name text not null, kind text not null,
  description text not null default '', art text not null, effect text, sort integer not null default 0
);
create table if not exists public.user_gifts (
  id uuid primary key default gen_random_uuid(),
  gift_id text not null references public.gifts(id),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  session_id uuid references public.sessions(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_user_gifts_receiver on public.user_gifts(receiver_id);

create table if not exists public.game_rooms (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  game_key text not null, status text not null, players jsonb not null, state jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists idx_rooms_session on public.game_rooms(session_id);

create table if not exists public.game_results (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.sessions(id) on delete set null,
  game_key text not null,
  player_a uuid not null references public.profiles(id) on delete cascade,
  player_b uuid not null references public.profiles(id) on delete cascade,
  winner_id uuid references public.profiles(id) on delete set null,
  scores jsonb not null default '{}', duration_ms integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists idx_results_a on public.game_results(player_a);
create index if not exists idx_results_b on public.game_results(player_b);

create table if not exists public.drawings (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  game_key text, path text not null, created_at timestamptz not null default now()
);

create table if not exists public.achievements (
  id text primary key, title text not null, description text not null, icon text not null, sort integer not null default 0
);
create table if not exists public.user_achievements (
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement_id text not null references public.achievements(id),
  earned_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null, title text not null, body text not null default '', data jsonb not null default '{}',
  created_at timestamptz not null default now(), read_at timestamptz
);
create index if not exists idx_notif_user on public.notifications(user_id, created_at);

-- ---------- محفزات updated_at ----------
drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
drop trigger if exists trg_settings_updated on public.user_settings;
create trigger trg_settings_updated before update on public.user_settings for each row execute function public.set_updated_at();
drop trigger if exists trg_rooms_updated on public.game_rooms;
create trigger trg_rooms_updated before update on public.game_rooms for each row execute function public.set_updated_at();

-- ---------- دوال ----------
-- هل المستخدم عضو في الجلسة؟ (SECURITY DEFINER لتجنب تكرار RLS)
create or replace function public.is_session_member(p_session uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.session_members where session_id = p_session and user_id = p_user)
$$;

-- هل يتشارك المستخدمان جلسة نشطة؟
create or replace function public.shares_active_session(p_other uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.session_members a
    join public.session_members b on b.session_id = a.session_id
    join public.sessions s on s.id = a.session_id
    where a.user_id = p_user and b.user_id = p_other and s.status in ('pending','active'))
$$;

-- الانضمام الذري: قفل صف الجلسة (FOR UPDATE) يمنع انضمام ثالث عند طلبين متزامنين.
-- تُرجع jsonb: { status: ok|invalid|expired|full|own|already|busy, session }
create or replace function public.join_session(p_code text, p_user uuid, p_now timestamptz)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.sessions%rowtype; cnt integer;
begin
  select * into s from public.sessions where code = p_code for update;
  if not found then return jsonb_build_object('status','invalid'); end if;
  if s.status in ('ended','expired') then return jsonb_build_object('status','expired'); end if;
  if s.status = 'pending' and s.invite_expires_at <= p_now then
    update public.sessions set status='expired', ended_at=p_now, end_reason='invite_expired' where id = s.id;
    return jsonb_build_object('status','expired');
  end if;
  if exists (select 1 from public.session_members where session_id = s.id and user_id = p_user) then
    return jsonb_build_object('status', case when s.owner_id = p_user then 'own' else 'already' end, 'session', to_jsonb(s));
  end if;
  select count(*) into cnt from public.session_members where session_id = s.id;
  if s.status <> 'pending' or cnt >= 2 then return jsonb_build_object('status','full'); end if;
  if exists (select 1 from public.session_members m join public.sessions x on x.id = m.session_id
             where m.user_id = p_user and x.status in ('pending','active')) then
    return jsonb_build_object('status','busy');
  end if;
  insert into public.session_members (session_id, user_id, role, joined_at) values (s.id, p_user, 'guest', p_now);
  update public.sessions set status='active', started_at=p_now, expires_at = p_now + make_interval(mins => s.duration_min)
    where id = s.id returning * into s;
  return jsonb_build_object('status','ok','session', to_jsonb(s));
end $$;
-- الدالة للخادم فقط (service_role)، وليست متاحة للمتصفح
revoke all on function public.join_session(text, uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.join_session(text, uuid, timestamptz) to service_role;

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.sessions enable row level security;
alter table public.session_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_attachments enable row level security;
alter table public.love_cards enable row level security;
alter table public.gifts enable row level security;
alter table public.user_gifts enable row level security;
alter table public.game_rooms enable row level security;
alter table public.game_results enable row level security;
alter table public.drawings enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.notifications enable row level security;

-- الملف الشخصي: صاحبه، أو الشريك في جلسة مشتركة
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_active_session(id));
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists settings_select_own on public.user_settings;
create policy settings_select_own on public.user_settings for select to authenticated using (user_id = auth.uid());
drop policy if exists settings_update_own on public.user_settings;
create policy settings_update_own on public.user_settings for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists sessions_select_members on public.sessions;
create policy sessions_select_members on public.sessions for select to authenticated using (public.is_session_member(id));
drop policy if exists members_select on public.session_members;
create policy members_select on public.session_members for select to authenticated using (public.is_session_member(session_id));

drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages for select to authenticated using (public.is_session_member(session_id));
drop policy if exists attachments_select on public.message_attachments;
create policy attachments_select on public.message_attachments for select to authenticated using (public.is_session_member(session_id));
drop policy if exists cards_select on public.love_cards;
create policy cards_select on public.love_cards for select to authenticated using (public.is_session_member(session_id));
drop policy if exists rooms_select on public.game_rooms;
create policy rooms_select on public.game_rooms for select to authenticated using (public.is_session_member(session_id));
drop policy if exists drawings_select on public.drawings;
create policy drawings_select on public.drawings for select to authenticated using (public.is_session_member(session_id));

drop policy if exists user_gifts_select on public.user_gifts;
create policy user_gifts_select on public.user_gifts for select to authenticated using (receiver_id = auth.uid() or sender_id = auth.uid());
drop policy if exists results_select on public.game_results;
create policy results_select on public.game_results for select to authenticated using (player_a = auth.uid() or player_b = auth.uid());
drop policy if exists user_ach_select on public.user_achievements;
create policy user_ach_select on public.user_achievements for select to authenticated using (user_id = auth.uid());
drop policy if exists notif_select on public.notifications;
create policy notif_select on public.notifications for select to authenticated using (user_id = auth.uid());

-- كتالوجات القراءة فقط للمسجّلين
drop policy if exists gifts_select on public.gifts;
create policy gifts_select on public.gifts for select to authenticated using (true);
drop policy if exists achievements_select on public.achievements;
create policy achievements_select on public.achievements for select to authenticated using (true);
-- لا توجد سياسات INSERT/DELETE لأي جدول: كل الكتابة تتم من الخادم بمفتاح service_role.

-- ---------- Storage ----------
-- Bucket خاص. المسارات: s/<session_id>/<file> و u/<user_id>/<file>
insert into storage.buckets (id, name, public, file_size_limit)
values ('love-space', 'love-space', false, 5242880)
on conflict (id) do update set public = false, file_size_limit = 5242880;

drop policy if exists "ls_read_session_files" on storage.objects;
create policy "ls_read_session_files" on storage.objects for select to authenticated
using (bucket_id = 'love-space' and (storage.foldername(name))[1] = 's'
       and public.is_session_member(((storage.foldername(name))[2])::uuid));
drop policy if exists "ls_read_profile_files" on storage.objects;
create policy "ls_read_profile_files" on storage.objects for select to authenticated
using (bucket_id = 'love-space' and (storage.foldername(name))[1] = 'u'
       and (((storage.foldername(name))[2])::uuid = auth.uid()
            or public.shares_active_session(((storage.foldername(name))[2])::uuid)));
-- لا سياسات رفع/حذف للمتصفح: الرفع يتم من الخادم فقط.

-- ---------- Realtime (اختياري، غير مطلوب) ----------
-- المشروع يستخدم Socket.IO. لو أردت بث تغييرات الرسائل عبر Supabase Realtime لاحقًا:
-- alter publication supabase_realtime add table public.messages;
-- وستحمي سياسة messages_select من يستقبل الأحداث.

-- ---------- بيانات أولية (الهدايا والإنجازات) ----------
insert into public.gifts (id,name,kind,description,art,effect,sort) values
  ('rose_red', 'وردة حمراء', 'flower', 'وردة تقول كل شيء', 'g_rose', 'petals', 1),
  ('bouquet', 'باقة ورد', 'flower', 'باقة من أجمل الزهور', 'g_bouquet', 'petals', 2),
  ('tulip', 'توليب وردي', 'flower', 'هدوء وحنان', 'g_tulip', 'petals', 3),
  ('box_gold', 'صندوق ذهبي', 'box', 'مفاجأة داخل صندوق', 'g_box', 'confetti', 4),
  ('box_heart', 'صندوق القلب', 'box', 'قلب صغير مغلّف', 'g_heartbox', 'hearts', 5),
  ('card_star', 'بطاقة نجمة', 'card', 'بطاقة تحمل أمنية', 'g_starcard', 'stars', 6),
  ('frame_gold', 'إطار ذهبي', 'frame', 'إطار فاخر لصورتك', 'g_frame_gold', null, 7),
  ('frame_neon', 'إطار نيون', 'frame', 'توهج نيون حول صورتك', 'g_frame_neon', null, 8),
  ('bg_stars', 'خلفية النجوم', 'background', 'خلفية شات ليلية', 'g_bg_stars', null, 9),
  ('bg_sunset', 'خلفية الغروب', 'background', 'خلفية شات دافئة', 'g_bg_sunset', null, 10),
  ('badge_heart', 'شارة القلب', 'badge', 'تظهر بجانب اسمك', 'g_badge_heart', null, 11),
  ('badge_crown', 'شارة التاج', 'badge', 'للملوك والملكات', 'g_badge_crown', null, 12),
  ('fx_hearts', 'مطر القلوب', 'effect', 'قلوب تتساقط عند الاستلام', 'g_fx_hearts', 'hearts', 13),
  ('fx_confetti', 'قصاصات الاحتفال', 'effect', 'احتفال ملوّن عند الاستلام', 'g_fx_confetti', 'confetti', 14)
on conflict (id) do update set name=excluded.name, kind=excluded.kind, description=excluded.description, art=excluded.art, effect=excluded.effect, sort=excluded.sort;

insert into public.achievements (id,title,description,icon,sort) values
  ('first_session', 'البداية', 'أول جلسة خاصة لك', 'heart', 1),
  ('first_game', 'لاعب جديد', 'أكملت أول لعبة', 'gamepad', 2),
  ('first_win', 'أول فوز', 'فزت في لعبة', 'trophy', 3),
  ('win_5', 'بطل', 'خمس انتصارات', 'crown', 4),
  ('games_10', 'مدمن ألعاب', 'أكملت عشر ألعاب', 'star', 5),
  ('first_gift', 'كريم', 'أرسلت أول هدية', 'gift', 6),
  ('first_card', 'رومانسي', 'أرسلت أول بطاقة حب', 'mail', 7),
  ('artist', 'فنان', 'حفظت رسمة مشتركة', 'brush', 8),
  ('mind_reader', 'قارئ أفكار', 'عرفت 6 إجابات صحيحة في "من يعرف الآخر"', 'sparkle', 9)
on conflict (id) do update set title=excluded.title, description=excluded.description, icon=excluded.icon, sort=excluded.sort;
