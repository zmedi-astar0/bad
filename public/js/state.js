// الحالة العامة + ناقل أحداث بسيط
export const S = { config: null, user: null, settings: null, session: null, unread: 0, socket: null, online: false };
const handlers = {};
export const bus = {
  on(ev, fn) { (handlers[ev] ||= new Set()).add(fn); return () => handlers[ev].delete(fn); },
  emit(ev, data) { (handlers[ev] || []).forEach((fn) => { try { fn(data); } catch (e) { console.error(e); } }); },
};
export const partnerOf = () => S.session?.partner || null;
