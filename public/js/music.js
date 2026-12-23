// مشغل الموسيقى: رفع متعدد، قائمة محفوظة لكل مستخدم في Supabase، بدون تشغيل تلقائي
import { config } from './config.js';
import { sb } from './backend.js';

const TYPES = { 'audio/mpeg': 1, 'audio/mp3': 1, 'audio/wav': 1, 'audio/x-wav': 1, 'audio/ogg': 1 };
const MAX = 15 * 1024 * 1024;

async function start() {
  const db = await sb(), audio = new Audio();
  let tracks = [], i = -1, shuffle = false, repeat = 'all', user = null;
  const root = document.createElement('div');
  root.hidden = true;
  root.innerHTML = `<style>
  .mp-fab{position:fixed;inset-inline-start:12px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:60;width:48px;height:48px;border-radius:50%;font-size:22px}
  .mp{position:fixed;inset-inline-start:12px;bottom:calc(140px + env(safe-area-inset-bottom));z-index:60;width:min(340px,calc(100vw - 24px));max-height:65vh;overflow:auto;padding:12px;border-radius:16px;background:#1b1530;color:#fff;box-shadow:0 12px 40px #0008;box-sizing:border-box}
  .mp[hidden]{display:none}.mp div{display:flex;gap:6px;align-items:center;margin:8px 0}.mp button{min-width:40px;min-height:40px;cursor:pointer}.mp input[type=range]{flex:1;min-width:0}
  .mp ul{list-style:none;padding:0}.mp li{display:flex;gap:6px;margin:4px 0}.mp li button:first-child{flex:1;text-align:start;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mp li .on{font-weight:700;outline:2px solid #f472b6}</style>
  <button type="button" class="mp-fab" aria-label="الموسيقى">♫</button>
  <section class="mp" hidden aria-label="مشغل الموسيقى">
   <label>إضافة ملفات (MP3 / WAV / OGG) <input type="file" multiple accept=".mp3,.wav,.ogg,audio/*"></label>
   <p role="status"></p>
   <div dir="ltr"><button data-a="prev" aria-label="السابق">⏮</button><button data-a="play" aria-label="تشغيل أو إيقاف">▶</button><button data-a="next" aria-label="التالي">⏭</button><button data-a="shuffle" aria-pressed="false" aria-label="عشوائي">🔀</button><button data-a="repeat" aria-label="التكرار">🔁</button></div>
   <div dir="ltr"><input class="seek" type="range" min="0" max="1000" value="0" aria-label="موضع المقطع"><small></small></div>
   <div dir="ltr">🔊<input class="vol" type="range" min="0" max="1" step="0.05" value="0.8" aria-label="الصوت"></div>
   <ul></ul></section>`;
  document.body.append(root);
  const $ = (s) => root.querySelector(s);
  const say = (t) => { $('[role=status]').textContent = t; };
  const check = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  const run = (fn) => async (...a) => { try { await fn(...a); } catch (e) { say(e.message); } };
  audio.volume = 0.8;

  const paint = () => $('ul').replaceChildren(...tracks.map((t, n) => {
    const li = document.createElement('li'), name = document.createElement('button'), del = document.createElement('button');
    name.textContent = t.title; name.className = n === i ? 'on' : ''; name.onclick = run(() => play(n));
    del.textContent = '✕'; del.setAttribute('aria-label', `حذف ${t.title}`); del.onclick = run(() => remove(t));
    li.append(name, del); return li;
  }));
  async function play(n) {
    if (!tracks.length) return say('القائمة فارغة، أضف ملفاً أولاً');
    i = (n + tracks.length) % tracks.length;
    audio.src = check(await db.storage.from('music').createSignedUrl(tracks[i].path, 21600)).signedUrl;
    await audio.play(); paint();
  }
  const step = (d) => play(shuffle && tracks.length > 1 ? (i + 1 + Math.floor(Math.random() * (tracks.length - 1))) % tracks.length : i + d);
  async function load() {
    const id = tracks[i]?.id;
    tracks = check(await db.from('music_tracks').select('*').order('created_at'));
    i = tracks.findIndex((t) => t.id === id); paint();
  }
  async function remove(t) {
    if (tracks[i]?.id === t.id) { audio.pause(); audio.removeAttribute('src'); i = -1; }
    check(await db.storage.from('music').remove([t.path]));
    check(await db.from('music_tracks').delete().eq('id', t.id));
    await load();
  }
  $('input[type=file]').onchange = run(async (e) => {
    const bad = [];
    for (const f of [...e.target.files]) {
      if (!TYPES[f.type] || f.size > MAX) { bad.push(f.name); continue; }
      say(`جارٍ رفع ${f.name}`);
      const path = `${user}/${crypto.randomUUID()}`;
      check(await db.storage.from('music').upload(path, f, { contentType: f.type }));
      const row = await db.from('music_tracks').insert({ user_id: user, title: f.name.slice(0, 120), path });
      if (row.error) { await db.storage.from('music').remove([path]); check(row); }
      await load();
    }
    e.target.value = '';
    say(bad.length ? `لم تُرفع (الصيغة أو الحجم أكبر من 15MB): ${bad.join('، ')}` : 'تم الحفظ');
  });
  const actions = {
    play: () => (!audio.src ? play(0) : audio.paused ? audio.play() : audio.pause()),
    next: () => step(1), prev: () => step(-1),
    shuffle: (b) => { shuffle = !shuffle; b.setAttribute('aria-pressed', shuffle); say(shuffle ? 'عشوائي: مفعّل' : 'عشوائي: متوقف'); },
    repeat: () => { repeat = { all: 'one', one: 'off', off: 'all' }[repeat]; say(`التكرار: ${{ all: 'القائمة', one: 'المقطع', off: 'متوقف' }[repeat]}`); },
  };
  root.querySelectorAll('[data-a]').forEach((b) => { b.onclick = run(() => actions[b.dataset.a](b)); });
  $('.mp-fab').onclick = () => { $('.mp').hidden = !$('.mp').hidden; };
  $('.vol').oninput = (e) => { audio.volume = +e.target.value; };
  $('.seek').oninput = (e) => { if (audio.duration) audio.currentTime = (e.target.value / 1000) * audio.duration; };
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  audio.ontimeupdate = () => { if (audio.duration) { $('.seek').value = (audio.currentTime / audio.duration) * 1000; $('small').textContent = `${clock(audio.currentTime)} / ${clock(audio.duration)}`; } };
  audio.onplay = audio.onpause = () => { $('[data-a=play]').textContent = audio.paused ? '▶' : '⏸'; };
  audio.onended = run(() => (repeat === 'one' ? play(i) : repeat === 'off' && !shuffle && i === tracks.length - 1 ? null : step(1)));
  db.auth.onAuthStateChange((_e, s) => {
    const next = s?.user.id || null;
    if (next === user) return;
    user = next; root.hidden = !user;
    audio.pause(); audio.removeAttribute('src'); tracks = []; i = -1; paint();
    if (user) setTimeout(run(load)); // خارج callback المصادقة لتجنب القفل
  });
}
if (config.supabaseUrl) start().catch((e) => console.warn('music player unavailable.', e));
