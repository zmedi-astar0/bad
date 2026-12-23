import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { setupEnv, boot, register, emit, waitFor } from './helpers.js';
import { registry } from '../server/games/registry.js';
import { mulberry32, publicState } from '../server/games/util.js';

setupEnv();
const A = 'a'; const B = 'b';
let t = 1_000_000;
const ctx = () => ({ rng: mulberry32(7), now: () => t });
const mk = (key) => { const s = registry[key].init({ players: [A, B], ...ctx() }); s.players = [A, B]; return s; };
const act = (key, s, uid, a) => registry[key].action(s, uid, a, ctx());

test('كل الألعاب الـ17 تُنشأ وتعرض حالة وتعيد نتيجة', () => {
  assert.equal(Object.keys(registry).length, 17);
  for (const [k, m] of Object.entries(registry)) {
    const s = mk(k);
    const v = m.view ? m.view(s, A) : publicState(s);
    assert.ok(v, k);
    assert.equal(JSON.stringify(v).includes('_secret'), false, `${k} leaks`);
    assert.ok(m.result(s), k);
  }
});
test('حجر ورقة مقص: إخفاء الاختيار وحساب الفائز', () => {
  const s = mk('rps');
  act('rps', s, A, { type: 'pick', choice: 'rock' });
  assert.throws(() => act('rps', s, A, { type: 'pick', choice: 'paper' }));
  assert.equal(JSON.stringify(publicState(s)).includes('rock'), false);
  act('rps', s, B, { type: 'pick', choice: 'scissors' });
  assert.equal(s.scores[A], 1);
  for (let i = 0; i < 2; i++) { act('rps', s, A, { type: 'pick', choice: 'rock' }); act('rps', s, B, { type: 'pick', choice: 'scissors' }); }
  assert.equal(s.over, true);
  assert.equal(registry.rps.result(s).winner, A);
});
test('إكس أو: الدور والفوز', () => {
  const s = mk('tictactoe');
  const first = s.turn; const second = first === A ? B : A;
  assert.throws(() => act('tictactoe', s, second, { type: 'move', i: 0 }));
  for (const [u, i] of [[first, 0], [second, 3], [first, 1], [second, 4], [first, 2]]) act('tictactoe', s, u, { type: 'move', i });
  assert.equal(s.scores[first], 1);
  assert.deepEqual(s.line, [0, 1, 2]);
});
test('الذاكرة: التطابق يعطي نقطة والخطأ يبدّل الدور', () => {
  const s = mk('memory');
  const first = s.turn;
  const sym = s._cards[0];
  const j = s._cards.findIndex((c, i) => i > 0 && c === sym);
  act('memory', s, first, { type: 'flip', i: 0 }); act('memory', s, first, { type: 'flip', i: j });
  assert.equal(s.scores[first], 1);
  const k = s._cards.findIndex((c, i) => !(i in s.matched));
  const l = s._cards.findIndex((c, i) => !(i in s.matched) && i !== k && c !== s._cards[k]);
  act('memory', s, first, { type: 'flip', i: k }); act('memory', s, first, { type: 'flip', i: l });
  assert.throws(() => act('memory', s, first, { type: 'flip', i: 15 }));
  t += 2000; registry.memory.tick(s, ctx());
  assert.notEqual(s.turn, first);
});
test('صح أم خطأ: النقاط حسب السرعة وانتهاء الوقت', () => {
  const s = mk('trueFalse');
  act('trueFalse', s, A, { type: 'answer', choice: s._correct });
  t += 1000;
  act('trueFalse', s, B, { type: 'answer', choice: 1 - s._correct });
  assert.equal(s.phase, 'reveal');
  assert.ok(s.scores[A] >= 100 && s.scores[B] === 0);
  assert.equal(JSON.stringify(registry.trueFalse.view(mk('trueFalse'), A)).includes('_correct'), false);
});
test('خمّن الكلمة: كشف الحروف وحساب الأخطاء والتطبيع', () => {
  const s = mk('guessWord');
  assert.throws(() => act('guessWord', s, B, { type: 'setWord', word: 'قمر' }));
  assert.throws(() => act('guessWord', s, A, { type: 'setWord', word: 'abc' }));
  act('guessWord', s, A, { type: 'setWord', word: 'مدرسة' });
  assert.equal(registry.guessWord.view(s, B).secretWord, null);
  act('guessWord', s, B, { type: 'guess', letter: 'ض' });
  assert.equal(s.wrong, 1);
  for (const l of ['م', 'د', 'ر', 'س', 'ه']) act('guessWord', s, B, { type: 'guess', letter: l }); // ة تُطابق ه
  assert.equal(s.phase, 'roundEnd');
  assert.equal(s.scores[B], 10 + 5 * 5);
});
test('الرسم: يحدد الحدود ويمنع تعديل خط الغير ويخفي رسمة الخصم', () => {
  const s = mk('drawChallenge');
  act('drawChallenge', s, A, { type: 'draw', id: 's1', c: '#ff0000', w: 4, pts: [0.1, 0.2, 5, -3] });
  assert.deepEqual(s.strokes[A][0].p, [0.1, 0.2, 1, 0]);
  assert.equal(registry.drawChallenge.view(s, B).strokes[A], undefined);
  act('drawChallenge', s, A, { type: 'done' }); act('drawChallenge', s, B, { type: 'done' });
  assert.equal(s.phase, 'rate');
  assert.ok(registry.drawChallenge.view(s, B).strokes[A]);
});
test('الثعبان: الاصطدام بالجدار وتحديد الفائز', () => {
  const s = mk('snake'); const c = ctx();
  t += 4000; registry.snake.tick(s, { ...c, now: () => t });
  assert.equal(s.phase, 'running');
  s.snakes[A].body = [[0, 5], [1, 5], [2, 5]]; s.snakes[A].dir = s.snakes[A].next = 'left';
  registry.snake.tick(s, { ...c, now: () => t });
  assert.equal(s.snakes[A].alive, false);
  assert.equal(s.scores[B], 1);
  assert.equal(s.phase, 'roundEnd');
});
test('هوكي الهواء: تسجيل هدف', () => {
  const s = mk('hockey');
  t += 3000; registry.hockey.tick(s, ctx());
  assert.equal(s.phase, 'running');
  s.puck = { x: 200, y: 5, vx: 0, vy: -10 };
  registry.hockey.tick(s, ctx());
  assert.equal(s.scores[A], 1);
  assert.equal(s.phase, 'countdown');
});
test('سباق: يرفض السرعة المستحيلة ويحدد الفائز عند الوصول', () => {
  for (const key of ['carRace', 'obstacleRace']) {
    const s = mk(key);
    t += 5000; registry[key].tick(s, ctx());
    act(key, s, A, { type: 'progress', d: 99999, lives: 3 });
    assert.ok(s.racers[A].d < 200, 'speed cap');
    t += 200000; // زمن كافٍ
    s.phase = 'racing';
    act(key, s, B, { type: 'progress', d: s.length, lives: 3 });
    assert.equal(s.over, true);
    assert.equal(registry[key].result(s).winner, B);
  }
});
test('اللعب الكامل عبر Socket: دعوة، انضمام الطرفين، لعب، حفظ النتيجة، وإنجازات', async () => {
  const env = await boot();
  try {
    const a = await register(env.base, 'ga'); const b = await register(env.base, 'gb');
    const s = (await a.post('/api/sessions', { durationMin: 30 })).data.session;
    await b.post('/api/sessions/join', { code: s.code });
    const sa = await a.connect(); const sb = await b.connect();
    const inv = waitFor(sb, 'game:invite');
    assert.equal((await emit(sa, 'game:start', { key: 'nope' })).ok, false);
    assert.equal((await emit(sa, 'game:start', { key: 'rps' })).ok, true);
    assert.equal((await inv).key, 'rps');
    assert.equal((await emit(sa, 'game:start', { key: 'tictactoe' })).ok, false); // غرفة قائمة
    await emit(sa, 'game:join'); 
    const playing = waitFor(sb, 'game:state', (d) => d.status === 'playing');
    await emit(sb, 'game:join');
    await playing;
    // انقطاع واتصال: الإيقاف المؤقت ثم الاستئناف
    const paused = waitFor(sa, 'game:state', (d) => d.paused);
    sb.disconnect();
    assert.equal((await paused).paused, true);
    const sb2 = await b.connect();
    const resumed = waitFor(sa, 'game:state', (d) => !d.paused);
    await emit(sb2, 'game:join');
    await resumed;
    let last;
    sa.on('game:state', (d) => { last = d; });
    for (let i = 0; i < 3; i++) { await emit(sa, 'game:action', { type: 'pick', choice: 'rock' }); await emit(sb2, 'game:action', { type: 'pick', choice: 'scissors' }); }
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(last.status, 'over');
    assert.equal(last.result.winnerId, last.players.find((p) => p === a.id));
    const res = (await a.get('/api/games/results')).data;
    assert.equal(res.stats.wins, 1);
    const prof = (await a.get('/api/profile')).data;
    assert.ok(prof.achievements.find((x) => x.id === 'first_win').earnedAt);
    assert.equal((await emit(sa, 'game:action', { type: 'pick', choice: 'rock' })).ok, false);
    a.close(); b.close();
  } finally { await env.server.close(); }
});
