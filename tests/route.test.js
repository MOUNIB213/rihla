// حساب الطريق وصياغة الأرقام. لا يحتاج إلى متصفح.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE, CABLE, ROUTER, SERVER, FOG, plan, cameraAt, stageAt, approach, trackAt } from '../route.js';
import { tally, words } from '../measure.js';

const stages = [DEVICE, CABLE, ROUTER, SERVER, SERVER, SERVER, CABLE, DEVICE], { depth, mouths } = plan(stages), centers = stages.map((_, i) => i * 1500);

test('الرحلة ذهاب وعودة: جهاز، كابل، موجّه، خادم، كابل، جهاز', () => {
  assert.deepEqual([stages[0], ...mouths.map((m) => m.to)], [DEVICE, CABLE, ROUTER, SERVER, CABLE, DEVICE]);
  stages.forEach((s, i) => assert.equal(stageAt(depth[i] + 1, stages, mouths), s, `المحطة ${i}`));
});

test('فوهة الكابل تُرى من أول الصفحة، وما بعدها مخفي ما دام النص يُقرأ', () => {
  assert.ok(mouths[0].z - depth[0] < FOG / 2);
  for (const m of mouths.slice(1)) { const before = depth.findLast((z) => z < m.z); assert.ok(m.z - before > FOG); }
});

test('الكاميرا لا ترجع أبداً مع النزول، وتبطئ عند المحطات', () => {
  let last = -1; for (let y = 0; y <= centers.at(-1); y += 25) { const z = cameraAt(y, centers, depth); assert.ok(z >= last); last = z; }
  assert.equal(last, depth.at(-1));
  const step = (y) => cameraAt(y + 40, centers, depth) - cameraAt(y - 40, centers, depth);
  assert.ok(step(1500) * 6 < step(2250));
});

test('النص يصل كاملاً ويقف، ثم يعبر', () => {
  for (const p of [.36, .5, .7]) { const a = approach(p); assert.equal(a.scale, 1); assert.equal(a.alpha, 1); }
  assert.ok(approach(0).alpha === 0 && approach(1).alpha === 0 && approach(1).scale > 2);
  assert.equal(approach(0, { first: true }).alpha, 1); assert.equal(approach(1, { last: true }).scale, 1);
  assert.deepEqual(trackAt(50, 0, .4, .4).map(Math.round), [0, 0]);
});

test('الأرقام: ما نُزّل فعلاً، دون طلبات القياس', () => {
  const list = [{ name: '/', transferSize: 4300, encodedBodySize: 4000 }, { name: '/a.js', transferSize: 20300, encodedBodySize: 20000 }, { name: '/favicon.svg?ping=1', transferSize: 900, encodedBodySize: 600 }];
  assert.deepEqual(tally(list), { files: 2, bytes: 24600, cached: false });
  assert.equal(tally(list.map((e) => ({ ...e, transferSize: 0 }))).cached, true);
  assert.equal(tally([{ name: '/a', encodedBodySize: 500 }]).bytes, 500, 'متصفح لا يعطي حجم النقل');
});

test('صياغة العدد بالعربية', () => {
  const said = (files) => words.ar.total({ files, bytes: 412000 }, String);
  assert.equal(said(14), 'نزّل جهازك 412 كيلوبايت في 14 ملفاً.');
  assert.match(said(7), /7 ملفات\./); assert.match(said(102), /102 ملف\./);
  assert.match(words.ar.total({ files: 14, bytes: 2.5e6 }, String), /2.5 ميغابايت/);
});
