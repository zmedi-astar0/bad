// المكالمة الصوتية (WebRTC) ودخول/خروج الشريك
import { S, bus } from './state.js';
import { toast, avatar, html, on } from './lib/dom.js';
let pc, mic, box, timer, caller = false, state = 'idle', queue = [];
const send = (type, data) => new Promise((ok) => S.socket.emit('call:signal', { type, data }, ok));

function screen(text, buttons) {
  box?.remove(); box = document.createElement('div'); box.className = `call-screen ${state}`;
  box.innerHTML = html`${avatar(S.session?.partner, { size: 'xl', badge: false })}<h2>${S.session?.partner?.displayName || ''}</h2><p>${text}</p><div>${buttons.map(([a, l]) => html`<button class="btn" data-call="${a}">${l}</button>`)}</div><audio autoplay></audio>`.s;
  document.body.appendChild(box);
}
function end(notify, msg) {
  if (notify && state !== 'idle') send('end');
  clearTimeout(timer); mic?.getTracks().forEach((t) => t.stop()); pc?.close(); box?.remove();
  pc = mic = box = null; queue = []; state = 'idle'; if (msg) toast(msg);
}
const controls = [['mute', 'كتم الميكروفون'], ['end', 'إنهاء']];
function status(text) { const p = box?.querySelector('p'); if (p) p.textContent = text; }
async function peer() {
  pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
  mic.getTracks().forEach((t) => pc.addTrack(t, mic));
  pc.onicecandidate = (e) => e.candidate && send('ice', e.candidate);
  pc.ontrack = (e) => { box.querySelector('audio').srcObject = e.streams[0]; };
  pc.onconnectionstatechange = () => {
    const c = pc.connectionState;
    clearTimeout(timer);
    if (c === 'connected') return status('المكالمة متصلة');
    if (c === 'failed' || c === 'disconnected') { status('جارٍ إعادة الاتصال…'); if (caller) offer(true); timer = setTimeout(() => end(true, 'انقطعت المكالمة'), 20000); }
  };
}
async function offer(iceRestart) { await pc.setLocalDescription(await pc.createOffer({ iceRestart })); send('offer', pc.localDescription); }
async function getMic() {
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: true }); return true; } catch { end(true, 'تعذّر تشغيل الميكروفون. اسمح للمتصفح باستخدامه'); return false; }
}
async function act(a) {
  if (typeof S.socket?.emit !== 'function') {
    toast('المكالمات الصوتية تحتاج إلى خدمة إشارات خلفية غير متاحة هنا');
    return;
  }
  if (a === 'start' && state === 'idle') {
    state = 'ringing'; caller = true; if (!(await getMic())) return;
    screen('جارٍ الاتصال…', [['end', 'إلغاء']]);
    const r = await send('ring'); if (!r?.ok) return end(false, r?.error);
    timer = setTimeout(() => end(true, 'لم يتم الرد'), 30000);
  } else if (a === 'accept' && state === 'ringing') {
    state = 'live'; clearTimeout(timer); if (!(await getMic())) return;
    screen('جارٍ التوصيل…', controls); await peer(); send('accept');
  } else if (a === 'mute' && mic) {
    const t = mic.getAudioTracks()[0]; t.enabled = !t.enabled;
    box.querySelector('[data-call=mute]').textContent = t.enabled ? 'كتم الميكروفون' : 'إلغاء الكتم';
  } else if (a === 'end') end(true);
}
async function signal({ from, type, data }) {
  if (from === S.user?.id) return;
  if (type === 'ring') { if (state !== 'idle') return; state = 'ringing'; caller = false; screen('مكالمة واردة', [['accept', 'قبول'], ['end', 'رفض']]); timer = setTimeout(() => end(false), 30000); return; }
  if (state === 'idle') return;
  if (type === 'end') return end(false, 'انتهت المكالمة');
  if (type === 'accept' && caller) { state = 'live'; clearTimeout(timer); screen('جارٍ التوصيل…', controls); await peer(); return offer(); }
  if (type === 'ice') { if (pc?.remoteDescription) await pc.addIceCandidate(data); else queue.push(data); return; }
  if ((type === 'offer' || type === 'answer') && pc) {
    await pc.setRemoteDescription(data);
    for (const c of queue.splice(0)) await pc.addIceCandidate(c);
    if (type === 'offer') { await pc.setLocalDescription(await pc.createAnswer()); send('answer', pc.localDescription); }
  }
}
export function greet(entered) {
  const p = S.session?.partner; if (!p) return;
  const el = document.createElement('div'); el.className = `greet ${entered ? '' : 'bye'}`;
  el.innerHTML = html`<div>${avatar(p, { size: 'xl', badge: false })}<h2>${entered ? `أهلًا ${p.displayName}` : `${p.displayName} خرج الآن`}</h2></div>`.s;
  if (entered) for (let i = 0; i < 14; i++) el.insertAdjacentHTML('beforeend', `<i style="left:${Math.random() * 95}%;animation-delay:${Math.random()}s">${i % 2 ? '🌹' : '💗'}</i>`);
  document.body.appendChild(el); setTimeout(() => el.remove(), 3200);
}
export function initLive(socket) {
  socket.on('call:signal', (m) => signal(m).catch(() => end(true, 'تعذّرت المكالمة')));
  socket.on('session:ended', () => end(false));
  socket.on('disconnect', () => state === 'ringing' && end(false, 'انقطع الاتصال'));
}
on(document.body, 'click', '[data-call]', (b) => act(b.dataset.call));
bus.on('presence', (online) => greet(online));
bus.on('session:started', () => greet(true));
