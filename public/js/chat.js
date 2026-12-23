// مكوّن الشات: يعمل داخل لوحة جانبية على الكمبيوتر وكلوحة منزلقة على الموبايل.
import { S, bus } from './state.js';
import { api } from './api.js';
import { emitAck } from './socket.js';
import { html, raw, esc, icon, avatar, nameWithBadge, toast, confirmBox, timeFmt, debounce } from './lib/dom.js';
import { go } from './router.js';
import { beep } from './fx.js';

const BG = {
  none: { name: 'بدون', css: '' },
  aurora: { name: 'شفق', css: 'linear-gradient(160deg, color-mix(in srgb, var(--orb2) 35%, transparent), color-mix(in srgb, var(--orb3) 25%, transparent))' },
  blush: { name: 'وردي', css: 'linear-gradient(160deg, color-mix(in srgb, var(--orb1) 38%, transparent), transparent)' },
  bg_stars: { name: 'النجوم', css: 'radial-gradient(circle at 20% 30%, #fff 1px, transparent 2px) 0 0/90px 90px, radial-gradient(circle at 70% 60%, #fff8 1px, transparent 2px) 0 0/60px 60px, linear-gradient(160deg, #1a1c4a, #5b3fd1)' },
  bg_sunset: { name: 'الغروب', css: 'linear-gradient(160deg, #ffb36b, #e0306f 60%, #7a2f8a)' },
};
const snippet = (m) => (!m ? '' : m.deleted ? 'رسالة محذوفة' : m.kind === 'image' ? 'صورة' : m.kind === 'audio' ? 'رسالة صوتية' : m.kind === 'sticker' ? 'ملصق' : m.kind === 'card' ? 'بطاقة حب' : m.body);

export function createChat(host, session) {
  const me = S.user.id;
  const msgs = new Map();
  let replyTo = null; let unread = 0; let typingTimer; let recorder = null; let recTimer; let ownedBgs = [];
  const desktop = () => matchMedia('(min-width: 1000px)').matches;
  const visible = () => document.visibilityState === 'visible' && (desktop() || host.classList.contains('open'));

  host.innerHTML = html`
    <div class="chat-head">
      <button class="btn btn-icon btn-ghost chat-close" data-act="close" aria-label="إغلاق">${icon('chevron', 'rot')}</button>
      <span id="c-avatar"></span>
      <div class="spacer"><b id="c-name"></b><div class="hint" id="c-status"></div></div>
      <button class="btn btn-icon btn-ghost" data-act="bg" aria-label="خلفية الشات">${icon('image')}</button>
    </div>
    <div class="msgs" id="msgs" role="log" aria-live="polite"></div>
    <div class="typing" id="typing"></div>
    <div class="reply-bar" id="replybar" hidden><span class="spacer" id="replytxt"></span><button class="btn btn-icon btn-ghost btn-sm" data-act="cancel-reply">${icon('x')}</button></div>
    <div class="composer" id="composer">
      <input type="file" id="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden>
      <button class="btn btn-icon btn-ghost" data-act="attach" aria-label="صورة">${icon('image')}</button>
      <button class="btn btn-icon btn-ghost" data-act="stickers" aria-label="ملصقات">${icon('smile')}</button>
      <textarea class="input" id="text" rows="1" maxlength="2000" placeholder="اكتب رسالة..."></textarea>
      <button class="btn btn-icon btn-ghost" data-act="mic" id="mic" aria-label="تسجيل صوتي">${icon('mic')}</button>
      <button class="btn btn-icon btn-primary" data-act="send" aria-label="إرسال">${icon('send')}</button>
    </div>`.s;
  const $ = (s) => host.querySelector(s);
  const list = $('#msgs'); const input = $('#text');

  function paintHead() {
    const p = S.session?.partner;
    if (!p) return;
    $('#c-avatar').innerHTML = avatar(p, { size: 'sm' }).s;
    $('#c-name').innerHTML = nameWithBadge(p).s;
    $('#c-status').textContent = p.online ? 'متصل الآن' : 'غير متصل';
  }
  function applyBg() {
    const key = localStorage.getItem('ls_chatbg') || S.user.equipped?.background?.id || 'none';
    list.style.background = BG[key]?.css || '';
  }
  const scrollDown = (smooth = true) => list.scrollTo({ top: list.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  const nearBottom = () => list.scrollHeight - list.scrollTop - list.clientHeight < 140;

  function bubble(m) {
    const mine = m.senderId === me;
    const q = m.replyTo && msgs.get(m.replyTo);
    let body;
    if (m.deleted) body = html`<span>تم حذف هذه الرسالة</span>`;
    else if (m.kind === 'image' && m.attachment) body = html`<img class="pic" src="${m.attachment.url}" alt="صورة" loading="lazy" data-act="zoom">`;
    else if (m.kind === 'audio' && m.attachment) body = raw(`<audio controls preload="none" src="${esc(m.attachment.url)}"></audio>`);
    else if (m.kind === 'sticker') body = html`<svg class="st" viewBox="0 0 64 64"><use href="#${m.body}"/></svg>`;
    else if (m.kind === 'card') body = html`<button class="btn btn-sm" data-act="open-card" data-id="${m.body}">${icon('mail')} بطاقة حب${mine ? '' : ' لك'}</button>`;
    else body = html`${m.body}`;
    return html`
      <div class="msg ${mine ? 'mine' : ''} ${m.deleted ? 'deleted' : ''}" data-id="${m.id}">
        <div class="bubble ${m.kind === 'sticker' ? 'sticker' : ''} ${m.kind === 'card' ? 'card-msg' : ''}">
          ${q ? html`<div class="reply-quote">${snippet(q)}</div>` : ''}${body}</div>
        <div class="msg-meta"><span>${timeFmt(m.createdAt)}</span>
          ${mine && !m.deleted ? html`<span class="${m.readAt ? 'read' : ''}" data-tick>${icon(m.readAt ? 'check2' : 'check')}</span>` : ''}
          ${m.deleted ? '' : html`<span class="msg-actions"><button data-act="reply" aria-label="رد">${icon('reply')}</button>${mine ? html`<button data-act="del" aria-label="حذف">${icon('trash')}</button>` : ''}</span>`}</div>
      </div>`;
  }
  function paint(m) {
    msgs.set(m.id, m);
    const el = document.createElement('div');
    el.innerHTML = bubble(m).s;
    const node = el.firstElementChild;
    const old = list.querySelector(`[data-id="${m.id}"]`);
    if (old) old.replaceWith(node); else list.appendChild(node);
  }
  function incoming(m, { live = true } = {}) {
    const stick = nearBottom() || m.senderId === me;
    paint(m);
    if (stick) scrollDown(live);
    if (live && m.senderId !== me) {
      if (visible()) emitAck('chat:read').catch(() => {});
      else { unread++; host.dispatchEvent(new CustomEvent('unread', { detail: unread })); beep(880); }
    }
  }

  async function load() {
    list.innerHTML = '<div class="spinner"></div>';
    try {
      const { messages } = await api.get(`/api/sessions/${session.id}/messages`);
      list.innerHTML = '';
      messages.forEach((m) => msgs.set(m.id, m));
      messages.forEach((m) => paint(m));
      if (!messages.length) list.innerHTML = '<div class="sys-msg">ابدأ المحادثة، كل شيء هنا خاص بكما</div>';
      scrollDown(false);
      if (visible()) emitAck('chat:read').catch(() => {});
    } catch (e) {
      list.innerHTML = '<div class="sys-msg">تعذّر تحميل المحادثة <button class="btn btn-sm">إعادة المحاولة</button></div>';
      list.querySelector('button').onclick = load; toast(e.message, 'bad');
    }
  }

  async function sendText() {
    const body = input.value.trim();
    if (!body) return;
    input.value = ''; input.style.height = ''; clearReply();
    list.querySelector('.sys-msg')?.remove();
    try { await emitAck('chat:send', { kind: 'text', body, replyTo }); } catch (e) { input.value = body; toast(e.message, 'bad'); }
  }
  function setReply(id) {
    replyTo = id;
    $('#replybar').hidden = false;
    $('#replytxt').textContent = `رد على: ${snippet(msgs.get(id))}`;
    input.focus();
  }
  function clearReply() { const had = replyTo; replyTo = null; $('#replybar').hidden = true; return had; }
  async function uploadBlob(blob) {
    try { await api.upload(`/api/sessions/${session.id}/upload`, blob, replyTo ? { replyTo } : {}); clearReply(); } catch (e) { toast(e.message, 'bad'); }
  }

  async function toggleRecord() {
    const mic = $('#mic');
    if (recorder) { recorder.stop(); return; }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('متصفحك لا يدعم التسجيل الصوتي', 'bad');
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return toast('لم يُسمح باستخدام الميكروفون', 'bad'); }
    const chunks = [];
    recorder = new MediaRecorder(stream);
    const started = Date.now();
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      clearInterval(recTimer); mic.classList.remove('rec-indicator'); mic.innerHTML = icon('mic').s;
      const type = recorder.mimeType || 'audio/webm'; recorder = null;
      if (Date.now() - started < 600) return toast('التسجيل قصير جدًا');
      uploadBlob(new Blob(chunks, { type }));
    };
    recorder.start();
    mic.classList.add('rec-indicator'); mic.innerHTML = icon('stop').s;
    recTimer = setInterval(() => { if (Date.now() - started > 60000) recorder?.stop(); }, 500);
  }

  function stickerPop() {
    const old = $('.sticker-pop');
    if (old) return old.remove();
    const pop = document.createElement('div');
    pop.className = 'sticker-pop';
    pop.innerHTML = (S.config?.stickers || []).map((s) => `<button data-sticker="${esc(s)}" aria-label="ملصق"><svg viewBox="0 0 64 64"><use href="#${esc(s)}"/></svg></button>`).join('');
    $('#composer').appendChild(pop);
  }
  async function bgPicker() {
    try { const g = await api.get('/api/gifts'); ownedBgs = [...new Set(g.inventory.map((i) => i.giftId))].filter((id) => BG[id]); } catch { /* اختياري */ }
    const keys = ['none', 'aurora', 'blush', ...ownedBgs];
    const pop = document.createElement('div');
    pop.className = 'sticker-pop'; pop.style.cssText = 'top:60px;bottom:auto;grid-template-columns:repeat(3,1fr)';
    pop.innerHTML = keys.map((k) => `<button data-bg="${esc(k)}" class="chip" style="justify-content:center">${esc(BG[k].name)}</button>`).join('') + (keys.length < 5 ? '<p class="hint" style="grid-column:1/-1">اهدِ أو استلم «خلفية» من متجر الهدايا لتظهر هنا</p>' : '');
    host.appendChild(pop);
    setTimeout(() => document.addEventListener('click', function h(e) { if (!pop.contains(e.target)) { pop.remove(); document.removeEventListener('click', h); } }), 0);
  }

  host.addEventListener('click', async (e) => {
    const bgBtn = e.target.closest('[data-bg]');
    if (bgBtn) { localStorage.setItem('ls_chatbg', bgBtn.dataset.bg); applyBg(); bgBtn.closest('.sticker-pop').remove(); return; }
    const st = e.target.closest('[data-sticker]');
    if (st) { st.closest('.sticker-pop').remove(); try { await emitAck('chat:send', { kind: 'sticker', body: st.dataset.sticker, replyTo: clearReply() }); } catch (ex) { toast(ex.message, 'bad'); } return; }
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const id = btn.closest('.msg')?.dataset.id;
    switch (btn.dataset.act) {
      case 'send': sendText(); break;
      case 'attach': $('#file').click(); break;
      case 'stickers': stickerPop(); break;
      case 'mic': toggleRecord(); break;
      case 'bg': bgPicker(); break;
      case 'close': host.classList.remove('open'); host.dispatchEvent(new CustomEvent('toggle-open', { detail: false })); break;
      case 'reply': setReply(id); break;
      case 'cancel-reply': clearReply(); break;
      case 'del': if (await confirmBox('حذف الرسالة؟', 'ستُحذف عند الطرفين.', { ok: 'حذف', danger: true })) emitAck('chat:delete', { id }).catch((ex) => toast(ex.message, 'bad')); break;
      case 'zoom': { const lb = document.createElement('div'); lb.className = 'lightbox'; lb.innerHTML = `<img src="${esc(btn.src)}" alt="">`; lb.onclick = () => lb.remove(); document.body.appendChild(lb); break; }
      case 'open-card': sessionStorage.setItem('ls_open_card', btn.dataset.id); go('/space/cards'); break;
      default: break;
    }
  });
  $('#file').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) uploadBlob(f); });
  const stopTyping = debounce(() => emitAck('chat:typing', { on: false }).catch(() => {}), 1800);
  input.addEventListener('input', () => {
    input.style.height = 'auto'; input.style.height = `${Math.min(input.scrollHeight, 120)}px`;
    emitAck('chat:typing', { on: true }).catch(() => {}); stopTyping();
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); sendText(); } });

  const offs = [
    bus.on('chat:message', (m) => { list.querySelector('.sys-msg')?.remove(); incoming(m); }),
    bus.on('chat:deleted', ({ id }) => { const m = msgs.get(id); if (m) paint({ ...m, deleted: true, body: '', attachment: null }); }),
    bus.on('chat:read', ({ ids }) => ids.forEach((id) => { const m = msgs.get(id); if (m) paint({ ...m, readAt: new Date().toISOString() }); })),
    bus.on('chat:typing', ({ userId, on }) => { if (userId !== me) $('#typing').innerHTML = on ? '<i></i><i></i><i></i> يكتب الآن' : ''; }),
    bus.on('presence', paintHead),
    bus.on('socket:connect', load),
  ];
  const vis = () => { if (visible() && unread) { unread = 0; host.dispatchEvent(new CustomEvent('unread', { detail: 0 })); emitAck('chat:read').catch(() => {}); } };
  document.addEventListener('visibilitychange', vis);
  paintHead(); applyBg(); load();

  return {
    open() { host.classList.add('open'); vis(); },
    close() { host.classList.remove('open'); },
    toggle() { host.classList.toggle('open'); vis(); return host.classList.contains('open'); },
    markSeen: vis,
    destroy() { offs.forEach((o) => o()); document.removeEventListener('visibilitychange', vis); recorder?.stop(); },
  };
}
