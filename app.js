import { $, root, clamp, plain, el, t, say, visible, image, links, contacts, start, loop, onResize, pointer, view, wake, site, number } from './shell.js';
import { NAMES, FOG, plan, cameraAt, stageAt, approach, trackAt } from './route.js';
import { loaded, ping, words } from './measure.js';
import { createTunnel } from './tunnel.js';

const text = {
  ar: {
    calm: 'أوقف الحركة', rise: 'إلى البداية', ask: 'عندك فكرة؟ راسلني.', trip: 'انزل بالصفحة لتسافر من جهازك إلى الخادم، ثم تعود.',
    again: 'قِس مرة أخرى', measuring: 'يُرسَل طلب إلى الخادم الآن…', lost: 'لم يصل رد من الخادم. تحقّق من اتصالك ثم قِس مرة أخرى.', back: 'وصل الرد إلى جهازك.', local: 'قيست هذه الأرقام في متصفحك، ولم تُرسل إلى أحد.',
    device: 'جهازك', cable: 'الكابل', router: 'الموجّه', server: 'الخادم',
  },
  en: {
    calm: 'Stop motion', rise: 'Back to start', ask: 'Have an idea? Message me.', trip: 'Scroll to travel from your device to the server and back.',
    again: 'Measure again', measuring: 'Sending a request to the server…', lost: 'No reply from the server. Check your connection, then measure again.', back: 'The reply reached your device.', local: 'These numbers were measured in your browser and sent to no one.',
    device: 'Your device', cable: 'Cable', router: 'Router', server: 'Server',
  },
};
let tunnel = null, main, canvas, quality = 1, stops = [], route = null, box = { x: 0, w: innerWidth, h: innerHeight }, opened = 0, reply, kick = 0;

// ---- الأقسام

function draw() {
  $('name').replaceChildren(...t('name').split(' ').flatMap((w, i) => [i ? ' ' : '', el('span', { data: { ink: '' } }, w)]));
  $('story').textContent = say(site.content.about);
  $('services').replaceChildren(...site.content.services.map((s) => el('li', {}, el('h3', {}, say(s.name)), el('p', {}, say(s.text)))));
  const list = visible();
  $('projects').replaceChildren(...list.map((p, i) => el('article', { className: `stop project${i % 2 ? ' flip' : ''}`, id: `p-${p.id}`, data: { stage: 'server' } }, el('div', { className: 'in' },
    el('a', { className: 'shot', href: `#project=${p.id}`, tabIndex: -1, ariaHidden: true }, p.images[0] ? image(p.images[0], { alt: '' }) : el('span', { className: 'blank' }, plain(say(p.title)))),
    el('div', { className: 'text' }, el('h3', {}, plain(say(p.title))), el('p', {}, say(p.summary)), p.tags.length > 0 && el('ul', { className: 'kit' }, p.tags.map((x) => el('li', {}, el('bdi', {}, x)))), links(p))))));
  $('none').hidden = list.length > 0 || !$('problem').hidden; $('none').textContent = t('empty');
  $('ways').replaceChildren(...contacts('packet'));
  facts(); measure();
}

/** الأرقام المقيسة. تُكتب من جديد كلما نزل ملف أو وصل رد. */
function facts() {
  const say = words[site.lang], one = (n) => number(n, { maximumFractionDigits: 1 }), load = loaded();
  $('ping').textContent = reply === undefined ? t('measuring') : reply === null ? t('lost') : say.ping(reply, one);
  $('total').textContent = `${load.cached ? say.cached() : say.total(load, one)} ${say.opened(opened || .1, one)}`;
}
async function ask() { reply = undefined; facts(); kick = 1; wake(); reply = await ping(); facts(); }

/** مواضع المحطات في الصفحة. المحطة التي لا يكفيها ارتفاع الشاشة تُقرأ بسكرول عادي. */
function measure() {
  const nodes = [...main.querySelectorAll('.stop')], fly = root.classList.contains('fly');
  const area = main.getBoundingClientRect(); canvas.style.left = `${area.left}px`; canvas.style.width = `${area.width}px`; root.style.setProperty('--x0', `${area.left}px`);
  nodes.forEach((n) => n.classList.remove('flow'));
  const long = nodes.map((n) => { const i = n.querySelector('.in'); return fly && i.scrollHeight > i.clientHeight + 2; });
  nodes.forEach((n, i) => n.classList.toggle('flow', long[i]));
  box = { x: area.left, w: area.width, h: canvas.clientHeight || view.h };
  stops = nodes.map((node, i) => { const top = node.getBoundingClientRect().top + scrollY; return { node, inner: node.querySelector('.in'), top, run: Math.max(1, node.offsetHeight - view.h), stage: NAMES.indexOf(node.dataset.stage), flow: long[i], first: i === 0, last: i === nodes.length - 1 }; });
  route = plan(stops.map((s) => s.stage)); route.centers = stops.map((s) => (s.first ? s.top : s.last ? s.top + s.run : s.top + s.run / 2)); route.stages = stops.map((s) => s.stage);
  if (tunnel) { tunnel.setRoute(route.stages[0], route.mouths); tunnel.resize(box.w, box.h, Math.min(devicePixelRatio, 1.6) * quality); }
  wake();
}

/** يطير الموقع حين يتوفر WebGL ولا تكون الحركة موقوفة. وإلا فهو صفحة عادية ملونة الأقسام. */
function setFly() {
  const on = !!tunnel && !site.calm; if (root.classList.contains('fly') === on) return;
  const here = stops.length && stops.reduce((a, s) => (Math.abs(s.top + s.run / 2 - scrollY) < Math.abs(a.top + a.run / 2 - scrollY) ? s : a));
  root.classList.toggle('fly', on);
  if (!on) stops.forEach((s) => { s.inner.removeAttribute('style'); s.node.classList.remove('here'); });
  if (stops.length) { measure(); const s = stops.find((x) => x.node === here.node); if (scrollY > 8) scrollTo({ top: s.top + (on ? s.run / 2 : 0), behavior: 'instant' }); }
}

// ---- كل إطار

let frames = 0, slow = 0;
function frame({ dt, raw, time, y }) {
  const chrome = (stage, at) => { if (root.dataset.stage !== NAMES[stage]) { root.dataset.stage = NAMES[stage]; $('spot').textContent = t(NAMES[stage]); } $('route').style.setProperty('--at', at.toFixed(4)); };
  if ($('spot').lang !== site.lang) { $('spot').lang = site.lang; $('spot').textContent = t(root.dataset.stage || 'device'); }
  if (tunnel?.lost) { tunnel = null; root.classList.remove('gl'); setFly(); }
  if (!root.classList.contains('fly')) {
    const s = stops.findLast((x) => x.top <= y + view.h * .5) || stops[0]; chrome(s.stage, stops.indexOf(s) / Math.max(1, stops.length - 1)); return;
  }
  if (frames < 50) { frames++; if (raw > .03) slow++; if (frames === 50 && slow > 25 && quality > .45) { quality *= .7; frames = slow = 0; measure(); } }

  const { depth, mouths, centers, stages } = route, cam = cameraAt(y, centers, depth), here = stageAt(cam + 1, stages, mouths);
  kick *= Math.exp(-2.2 * dt);
  const px = (pointer.x - box.x) / box.w * 2 - 1, py = 1 - pointer.y / box.h * 2, steer = [px * .9 + Math.sin(time * .4) * .12, py * .7 + Math.cos(time * .33) * .1];
  let busy = 0;
  for (const s of stops) {
    if (s.flow) { s.node.classList.add('here'); continue; }
    const p = (y - s.top) / s.run, on = p > -.001 && p < 1.001, a = approach(clamp(p), s), seen = on && a.alpha > .01; s.node.classList.toggle('here', on && a.alpha > .5);
    if (!seen) { if (s.shown !== false) { s.shown = false; s.inner.style.opacity = 0; s.inner.style.transform = 'scale(.1)'; } continue; }
    // النص على محور النفق، فيتبع انحناءه حتى يقف أمام الزائر
    const d = 1 / a.scale, [ox, oy] = trackAt(cam, d, steer[0], steer[1]), k = box.h / 2 / d; s.shown = true; busy = Math.max(busy, a.alpha * (s.node.matches('.hero, .work') ? .3 : 1)); // الحزم تبتعد عن النص الطويل
    s.inner.style.opacity = a.alpha; s.inner.style.transform = `translate3d(${(ox * k).toFixed(2)}px,${(-oy * k).toFixed(2)}px,0) scale(${a.scale.toFixed(4)})`; s.inner.style.setProperty('--open', a.open.toFixed(4));
  }
  let leg = 0; mouths.forEach((m) => { if (cam + 1 >= m.z) leg++; }); // المحطة الحالية من الخمس، والرجوع من الخادم إلى الجهاز ساق واحدة
  const from = leg ? mouths[leg - 1].z : 0, to = mouths[leg]?.z ?? depth.at(-1), part = clamp((cam + 1 - from) / Math.max(1, to - from)), marks = [0, .16, .4, .62, .84, 1, 1];
  chrome(here, marks[leg] + (marks[leg + 1] - marks[leg]) * part);
  tunnel.draw({ cam, here, far: stageAt(cam + FOG, stages, mouths), time, steer, mouse: [px * box.w / box.h, py], press: pointer.press, speed: Math.min(1, Math.abs(view.speed) / 3000 + kick), busy });
}

/** مشروع جديد: يخرج لوحه من جدار الخوادم. */
function added(id) {
  const s = stops.find((x) => x.node.id === `p-${id}`); if (!s) return;
  scrollTo({ top: s.top + (root.classList.contains('fly') && !s.flow ? s.run / 2 : 0), behavior: 'instant' });
  const wall = (getComputedStyle(s.node.querySelector('.shot')).getPropertyValue('--wall') || '1') * 1;
  if (!site.calm) s.node.querySelector('.shot').animate([{ transform: `translateX(${wall * -110}%) rotateY(${wall * 88}deg)`, offset: 0 }, { transform: `translateX(0) rotateY(${wall * 80}deg)`, offset: .5 }, {}], { duration: 1500, easing: 'cubic-bezier(.3, .7, .2, 1)' });
}

start({
  text, draw, added, calm: () => { if (main) setFly(); }, fonts: ['800 60px Kufam', '450 18px Kufam'],
  before() {
    main = document.querySelector('main'); canvas = $('scene'); tunnel = createTunnel(canvas); root.classList.toggle('gl', !!tunnel);
    if (root.classList.toggle('fly', !!tunnel && !site.calm)) root.classList.add('fly');
    // من يصل بـ Tab إلى رابط في محطة بعيدة ينتقل إليها
    main.addEventListener('focusin', (e) => { const s = stops.find((x) => x.node.contains(e.target)); if (s && !s.flow && root.classList.contains('fly') && !s.node.classList.contains('here')) scrollTo({ top: s.first ? s.top : s.last ? s.top + s.run : s.top + s.run / 2, behavior: 'instant' }); });
    $('again').addEventListener('click', ask);
  },
  ready() {
    opened = Math.max(.1, performance.now() / 1000); onResize(measure); loop(frame); ask();
    let later = 0; new PerformanceObserver(() => { clearTimeout(later); later = setTimeout(facts, 200); }).observe({ type: 'resource' });
  },
});
