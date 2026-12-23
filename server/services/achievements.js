export function createAchievements(ctx) {
  async function award(userId, key) {
    if (!(await ctx.repo.grantAchievement(userId, key))) return false;
    const [a] = (await ctx.presenter.achievementsFor(userId)).filter((x) => x.id === key);
    ctx.hub?.emitToUser(userId, 'achievement', a);
    await ctx.notifier.send(userId, { type: 'achievement', title: `إنجاز جديد: ${a.title}`, body: a.description });
    return true;
  }
  return {
    award,
    async afterGame(result) {
      for (const uid of result.players) {
        await award(uid, 'first_game');
        const stats = await ctx.repo.userStats(uid);
        if (stats.played >= 10) await award(uid, 'games_10');
        if (result.winnerId === uid) {
          await award(uid, 'first_win');
          if (stats.wins >= 5) await award(uid, 'win_5');
        }
        if (result.gameKey === 'whoKnows' && (result.scores[uid] || 0) >= 6) await award(uid, 'mind_reader');
      }
    },
  };
}
