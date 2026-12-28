// الرحلة في متصفح حقيقي: النصوص تصل وتُضغط، والأرقام تُقاس فعلاً.
import test, { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { serve } from './serve.js';

let chromium, server, browser, url;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { /* غير موجود */ }
const opts = { skip: !chromium && 'Playwright غير موجود', timeout: 45000 };
const until = async (check, what) => { for (let i = 0; i < 80; i++) { if (await check()) return; await new Promise((r) => setTimeout(r, 100)); } assert.fail(what); };

describe('الرحلة', { concurrency: 2 }, () => {
  before(async () => { if (!chromium) return; server = await serve(); url = `http://127.0.0.1:${server.address().port}/`; browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); });
  after(async () => { await browser?.close(); server?.close(); });
  const open = async (options = {}, query = '') => { const page = await (await browser.newContext({ viewport: { width: 1000, height: 660 }, ...options })).newPage(); await page.goto(url + query); await page.waitForSelector('html.ready.gl'); return page; };
  const jump = (page, selector) => page.evaluate((s) => { const n = document.querySelector(s); scrollTo({ top: n.getBoundingClientRect().top + scrollY + (n.offsetHeight - innerHeight) / 2, behavior: 'instant' }); }, selector);

  for (const [name, options] of [['الحاسوب', {}], ['الهاتف', { viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true }]]) {
    test(`كل محطة تصل كاملة داخل الشاشة، وروابطها تُضغط: ${name}`, opts, async () => {
      const page = await open(options), { width, height } = page.viewportSize();
      const stages = await page.evaluate(() => [...document.querySelectorAll('.stop')].map((n) => n.dataset.stage));
      assert.deepEqual([stages[0], stages[1], stages[2], stages.at(-3), stages.at(-2), stages.at(-1)], ['device', 'cable', 'router', 'server', 'cable', 'device']);
      for (const [stop, link] of [['#about', '#again'], ['#p-adhkar', '#p-adhkar .btn'], ['#contact', '#ways a']]) {
        await jump(page, stop);
        const seen = () => page.evaluate(([s, l]) => { const i = document.querySelector(`${s} .in`), a = document.querySelector(l), r = a.getBoundingClientRect(), b = [...i.children].map((n) => n.getBoundingClientRect()); return { alpha: +getComputedStyle(i).opacity, hit: a.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)), top: Math.min(...b.map((x) => x.top)), bottom: Math.max(...b.map((x) => x.bottom)), left: Math.min(...b.map((x) => x.left)), right: Math.max(...b.map((x) => x.right)), flow: !!i.closest('.flow') }; }, [stop, link]);
        await until(async () => { const v = await seen(); return v.alpha === 1 && v.hit; }, `${stop}: ${JSON.stringify(await seen())}`);
        const v = await seen(); if (!v.flow) assert.ok(v.top > 0 && v.bottom < height && v.left > -30 && v.right < width + 30, `${stop}: ${JSON.stringify(v)}`);
      }
      await page.close();
    });
  }

  test('زمن الذهاب والعودة يُقاس بطلب حقيقي، والحجم حجم ما نُزّل', opts, async () => {
    const page = await open(); let asked = 0; page.on('request', (r) => { if (r.url().includes('ping=')) asked++; });
    await until(async () => /في \d+ ملّي ثانية/.test(await page.locator('#ping').textContent()), 'أول قياس');
    await jump(page, '#about'); await until(async () => await page.locator('#about').evaluate((n) => n.classList.contains('here')), 'أمام الزائر');
    asked = 0; await page.locator('#again').click({ force: true });
    await until(async () => asked === 3 && /في \d+ ملّي ثانية/.test(await page.locator('#ping').textContent()), 'قياس جديد');
    const [said, real] = await page.evaluate(async () => { const { loaded } = await import('./measure.js'); return [document.getElementById('total').textContent, loaded()]; });
    assert.ok(said.includes(`${Math.round(real.bytes / 1000)} كيلوبايت`) && said.includes(`${real.files} ملف`), `${said} ${JSON.stringify(real)}`);
    await page.route('**/favicon.svg?ping=*', (r) => r.abort()); await page.locator('#again').click({ force: true });
    await until(async () => /لم يصل رد/.test(await page.locator('#ping').textContent()), 'انقطاع الشبكة يُقال');
    await page.close();
  });

  test('من يتنقل بلوحة المفاتيح تنقله الرحلة إلى المحطة', opts, async () => {
    const page = await open();
    await page.evaluate(() => document.querySelector('#p-alkahf .btn').focus({ preventScroll: true }));
    await until(() => page.locator('#p-alkahf').evaluate((n) => n.classList.contains('here')), 'المشروع أمام الزائر');
    await page.close();
  });

  test('إيقاف الحركة يجعلها صفحة عادية في المكان نفسه', opts, async () => {
    const page = await open(); await jump(page, '#p-fasl');
    await until(() => page.locator('#p-fasl').evaluate((n) => n.classList.contains('here')), 'فصل أمام الزائر');
    await page.evaluate(() => document.getElementById('calm').click());
    await until(() => page.evaluate(() => { const r = document.querySelector('#p-fasl').getBoundingClientRect(); return !document.documentElement.classList.contains('fly') && Math.abs(r.top) < 40; }), 'بقي في مكانه');
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('.in')].every((n) => getComputedStyle(n).opacity === '1' && getComputedStyle(n).transform === 'none')));
    await page.close();
  });
});
