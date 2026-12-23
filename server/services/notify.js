// إشعارات داخل الموقع: تُخزَّن وتُدفع لحظيًا للمستخدم إن كان متصلًا.
export function createNotifier(ctx) {
  return {
    async send(userId, { type, title, body = '', data = {} }) {
      const row = await ctx.repo.addNotification({ userId, type, title, body, data });
      const payload = ctx.presenter.notification(row);
      ctx.hub?.emitToUser(userId, 'notify', payload);
      return payload;
    },
  };
}
