// تحويل صفوف قاعدة البيانات إلى كائنات آمنة للعرض (بدون بريد الطرف الآخر، بدون كود الدعوة للضيف، ...)
export function createPresenter(ctx) {
  const { repo } = ctx;
  const fileUrl = (p) => (p ? `/files/${p}` : null);
  let giftCache = null;
  const gifts = async () => (giftCache ||= new Map((await repo.listGifts()).map((g) => [g.id, g])));

  async function equippedView(equipped = {}) {
    const g = await gifts();
    const out = {};
    for (const kind of ['frame', 'badge', 'background', 'effect']) {
      const item = equipped[kind] && g.get(equipped[kind]);
      if (item) out[kind] = { id: item.id, art: item.art, name: item.name, effect: item.effect };
    }
    return out;
  }

  async function achievementsFor(userId) {
    const [all, mine] = await Promise.all([repo.listAchievements(), repo.listUserAchievements(userId)]);
    const earned = new Map(mine.map((m) => [m.achievement_id, m.earned_at]));
    return all.map((a) => ({ id: a.id, title: a.title, description: a.description, icon: a.icon, earnedAt: earned.get(a.id) || null }));
  }

  const p = {
    fileUrl,
    async me(profile, settings) {
      return {
        id: profile.id, email: profile.email, displayName: profile.display_name, bio: profile.bio,
        avatarUrl: fileUrl(profile.avatar_path), coverUrl: fileUrl(profile.cover_path),
        equipped: await equippedView(settings.equipped), createdAt: profile.created_at,
      };
    },
    settings: (s) => ({ theme: s.theme, perf_mode: s.perf_mode, language: s.language, sound: s.sound, privacy: s.privacy, equipped: s.equipped }),
    // العرض المشترك داخل الجلسة: يحترم إعدادات خصوصية صاحب الحساب
    async partner(profile, settings, { self = false } = {}) {
      const priv = settings.privacy || {};
      const out = {
        id: profile.id, displayName: profile.display_name,
        avatarUrl: fileUrl(profile.avatar_path), coverUrl: fileUrl(profile.cover_path),
        bio: self || priv.show_bio !== false ? profile.bio : '',
        equipped: await equippedView(settings.equipped),
        online: ctx.hub ? ctx.hub.isUserOnline(profile.id) : false,
      };
      if (self || priv.show_stats !== false) out.stats = await repo.userStats(profile.id);
      if (self || priv.show_achievements !== false) out.achievements = (await achievementsFor(profile.id)).filter((a) => a.earnedAt);
      return out;
    },
    achievementsFor,
    async session(s, viewerId) {
      const members = await repo.getMembers(s.id);
      const ids = members.map((m) => m.user_id);
      const [profiles, settings] = await Promise.all([repo.getProfiles(ids), repo.getSettingsMany(ids)]);
      const people = [];
      for (const m of members) {
        const pr = profiles.find((x) => x.id === m.user_id);
        const st = settings.find((x) => x.user_id === m.user_id) || { privacy: {}, equipped: {} };
        if (pr) people.push({ ...(await p.partner(pr, st, { self: pr.id === viewerId })), role: m.role });
      }
      return {
        id: s.id, status: s.status, durationMin: s.duration_min,
        code: s.owner_id === viewerId && s.status === 'pending' ? s.code : null,
        isOwner: s.owner_id === viewerId, inviteExpiresAt: s.invite_expires_at,
        startedAt: s.started_at, expiresAt: s.expires_at, endedAt: s.ended_at, endReason: s.end_reason,
        me: people.find((x) => x.id === viewerId) || null,
        partner: people.find((x) => x.id !== viewerId) || null,
      };
    },
    message(m) {
      return {
        id: m.id, sessionId: m.session_id, senderId: m.sender_id, kind: m.kind,
        body: m.deleted_at ? '' : m.body, replyTo: m.reply_to, createdAt: m.created_at,
        readAt: m.read_at, deleted: !!m.deleted_at,
        attachment: m.attachment && !m.deleted_at ? { url: `/files/${m.attachment.path}`, mime: m.attachment.mime } : null,
      };
    },
    card: (c) => ({ id: c.id, senderId: c.sender_id, receiverId: c.receiver_id, template: c.template, message: c.message, style: c.style, createdAt: c.created_at, openedAt: c.opened_at }),
    notification: (n) => ({ id: n.id, type: n.type, title: n.title, body: n.body, data: n.data, createdAt: n.created_at, read: !!n.read_at }),
  };
  return p;
}
