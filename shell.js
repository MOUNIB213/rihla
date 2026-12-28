// القشرة: المحتوى واللغتان وتفاصيل المشروع والرابط الخفي وحركة الصفحة. لا تعرف شيئاً عن شكل الموقع.
import { normalize, pick, contactUrl, contactLabel, CONTACTS, sha256 } from './model.js';

const TEXT = {
  ar: {
    title: 'منيب خالدي', name: 'منيب خالدي', other: 'English', nav: 'أقسام الصفحة', skip: 'إلى الأعمال',
    about: 'عني', work: 'أعمالي', contact: 'تواصل', see: 'شاهد أعمالي', write: 'راسلني', close: 'إغلاق', lead: 'أبني مواقع وتطبيقات وبوتات تحل مشاكل الناس.',
    more: 'تفاصيل المشروع', visit: 'زيارة المشروع', code: 'الكود', empty: 'ستظهر الأعمال هنا قريباً.',
    failed: 'تعذّر تحميل الأعمال. تحقّق من اتصالك ثم أعد تحميل الصفحة.',
    telegram: 'تيليجرام', instagram: 'إنستغرام', email: 'البريد', github: 'GitHub',
  },
  en: {
    title: 'Mounib Khaldi', name: 'Mounib Khaldi', other: 'العربية', nav: 'Page sections', skip: 'Skip to work',
    about: 'About', work: 'Work', contact: 'Contact', see: 'See my work', write: 'Message me', close: 'Close', lead: 'I build websites, apps and bots that solve people’s problems.',
    more: 'Project details', visit: 'Visit the project', code: 'Code', empty: 'Work will appear here soon.',
    failed: 'The work could not be loaded. Check your connection, then reload the page.',
    telegram: 'Telegram', instagram: 'Instagram', email: 'Email', github: 'GitHub',
  },
};

export const $ = (id) => document.getElementById(id);
export const root = document.documentElement;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };
export const mix = (a, b, k) => a + (b - a) * k;
export const plain = (text) => text.replace(/[\u064B-\u0652]/g, ''); // بلا تشكيل
export const external = { target: '_blank', rel: 'noopener' };
export const site = { content: normalize({}), lang: 'ar', calm: false };
export const t = (key) => TEXT[site.lang][key];
export const say = (value) => pick(value, site.lang);
export const visible = () => site.content.projects.filter((p) => !p.hidden);
export const number = (n, options) => new Intl.NumberFormat(site.lang === 'ar' ? 'fr' : 'en', options).format(n); // الأرقام كما تُكتب في الجزائر

export const el = (tag, props = {}, ...kids) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'data') Object.assign(node.dataset, v); else if (k in node) node[k] = v; else node.setAttribute(k, v);
  }
  node.append(...kids.flat().filter((x) => x != null && x !== false));
  return node;
};

let hooks = {}, opener = null, dirty = true;
/** يطلب رسم إطار واحد حتى لو كانت الحركة موقوفة. */
export const wake = () => { dirty = true; };

// ---- قطع مشتركة

const imageSrc = (i) => i.url || i.src;
export const image = (i, props = {}) => el('img', { src: imageSrc(i), width: i.w, height: i.h, alt: say(i.alt), decoding: 'async', loading: 'lazy', ...props });

export const links = (p) => el('p', { className: 'links' },
  el('a', { className: 'btn', href: `#project=${p.id}`, ariaLabel: `${t('more')}: ${say(p.title)}` }, t('more')),
  p.link && el('a', { className: 'quiet', href: p.link, ...external }, t('visit')),
  p.code && el('a', { className: 'quiet', href: p.code, ...external }, t('code')));

export const contacts = (cls, extra) => CONTACTS.map((kind, i) => {
  const url = contactUrl(kind, site.content.contact[kind]);
  return url && el('li', {}, el('a', { className: cls, href: url, ...(kind === 'email' ? {} : external) },
    el('span', {}, el('b', {}, t(kind)), el('bdi', { dir: 'ltr', translate: false }, contactLabel(kind, site.content.contact[kind]))), extra?.(i, kind)));
}).filter(Boolean);

function openSheet(p) {
  const sheet = $('sheet');
  sheet.replaceChildren(...[
    hooks.sheetTop?.(p),
    el('div', { className: 'sheet-in' },
      el('header', {}, el('h2', { id: 'sheet-title' }, plain(say(p.title))), el('button', { type: 'button', className: 'btn', onclick: () => sheet.close(), autofocus: true }, t('close'))),
      el('div', { className: 'sheet-text' },
        el('p', { className: 'big' }, say(p.summary)),
        say(p.body).split(/\n{2,}/).filter(Boolean).map((x) => el('p', {}, x)),
        p.tags.length > 0 && el('ul', { className: 'tags' }, p.tags.map((x) => el('li', {}, el('bdi', {}, x)))),
        (p.link || p.code) && el('p', { className: 'links' },
          p.link && el('a', { className: 'btn', href: p.link, ...external }, t('visit')),
          p.code && el('a', { className: p.link ? 'quiet' : 'btn', href: p.code, ...external }, t('code')))),
      el('div', { className: 'gallery' }, p.images.map((i) => image(i, { className: i.w < i.h ? 'tall' : '' })))),
  ].filter(Boolean));
  if (!sheet.open) { opener = document.activeElement; sheet.showModal(); }
  sheet.scrollTop = 0;
}

// ---- العرض

export function render(next = site.content) {
  site.content = normalize(next);
  root.lang = site.lang; root.dir = site.lang === 'ar' ? 'rtl' : 'ltr';
  document.title = t('title');
  document.querySelectorAll('[data-t]').forEach((n) => { n.textContent = t(n.dataset.t); });
  document.querySelectorAll('[data-l]').forEach((n) => n.setAttribute('aria-label', t(n.dataset.l)));
  $('lang').textContent = t('other'); $('lang').lang = site.lang === 'ar' ? 'en' : 'ar';
  $('quick-list').replaceChildren(...contacts('mini'));
  $('problem').hidden = true;
  hooks.draw(); wake();
  if (location.hash.startsWith('#project=')) route();
}

async function route() {
  const hash = decodeURIComponent(location.hash.slice(1));
  const project = hash.startsWith('project=') && visible().find((p) => p.id === hash.slice(8));
  if (project) return openSheet(project);
  if ($('sheet').open) $('sheet').close();
  // الرابط الخفي: لا يوجد هنا إلا بصمته، فلا يُعرف من قراءة الكود.
  if (hash.length >= 10 && site.content.door && globalThis.crypto?.subtle && await sha256(hash) === site.content.door) {
    const { openStudio } = await import('./studio.js');
    openStudio({ get content() { return site.content; }, render, added: (id) => hooks.added?.(id), motif: hooks.motif, motifNote: hooks.motifNote });
  }
}

function setLang(next) {
  site.lang = next;
  try { localStorage.setItem('lang', next); } catch { /* وضع التصفح الخاص */ }
  const span = () => Math.max(1, root.scrollHeight - innerHeight), at = scrollY / span();
  render(); scrollTo({ top: at * span(), behavior: 'instant' }); view.y = scrollY;
}
function setCalm(on) { site.calm = on; $('calm').setAttribute('aria-pressed', on); root.classList.toggle('calm', on); hooks.calm?.(on); wake(); }

// ---- الماوس والسكرول

/** موضع الماوس ناعماً (x, y) وحقيقياً (tx, ty)، وسرعته، وهل يتحرك الآن (press من 0 إلى 1). */
export const pointer = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, press: 0, still: 9, live: false };
export const view = { y: 0, dy: 0, speed: 0, h: innerHeight };

/** إطار الحركة: يتوقف حين تُخفى الصفحة أو تُفتح التفاصيل، ولا يُرسم في وضع السكون إلا عند الحاجة. */
export function loop(frame) {
  let last = performance.now(), time = 0;
  view.y = scrollY;
  const tick = (now) => {
    requestAnimationFrame(tick);
    const raw = clamp((now - last) / 1000, 0, .1); last = now;
    if (document.hidden || $('sheet').open) return;
    const y = scrollY; view.dy = y - view.y; view.y = y;
    if (site.calm && !dirty && !view.dy) return;
    dirty = false;
    const k = site.calm ? 1 : 1 - Math.exp(-14 * raw), { x, y: py } = pointer; // بلا انزلاق حين تُوقف الحركة
    view.speed += (clamp(raw ? view.dy / raw : 0, -4000, 4000) - view.speed) * (1 - Math.exp(-9 * raw));
    pointer.x += (pointer.tx - pointer.x) * k; pointer.y += (pointer.ty - pointer.y) * k;
    if (raw) { pointer.vx = (pointer.x - x) / raw; pointer.vy = (pointer.y - py) / raw; }
    pointer.still += raw; pointer.press += ((pointer.still < .7 && !site.calm ? 1 : 0) - pointer.press) * (1 - Math.exp(-5 * raw));
    if (y < view.h * .12 || view.dy < -1) root.classList.remove('diving'); else if (view.dy > 1) root.classList.add('diving');
    root.classList.toggle('off', y > view.h * .3);
    $('rise').hidden = y < view.h * .6;
    if (!site.calm) time += raw;
    frame({ dt: site.calm ? 0 : raw, raw, time, y });
  };
  requestAnimationFrame(tick);
}

/** يستدعي measure مرة بعد أن يهدأ تغيّر المقاس: خط يصل متأخراً، أو شاشة تدور، أو لوحة تُفتح. */
export function onResize(measure) {
  let waiting = 0;
  const main = document.querySelector('main'), key = () => `${root.clientWidth} ${main.offsetWidth} ${main.offsetHeight}`;
  let known = key();
  const later = () => { clearTimeout(waiting); waiting = setTimeout(() => { if (key() !== known || innerHeight > view.h * 1.2) { known = key(); view.h = innerHeight; measure(); wake(); } }, 120); };
  addEventListener('resize', () => { wake(); later(); });
  new ResizeObserver(later).observe(main);
}

const quick = (open) => { $('quick-list').hidden = !open; $('quick-open').setAttribute('aria-expanded', open); };

/**
 * hooks: text نصوص الموقع، fonts خطوط يُنتظر وصولها، before قبل أول عرض، draw يرسم الأقسام،
 * ready بعد أول عرض، calm، added بعد إضافة مشروع، motif(canvas, name)، sheetTop(project).
 */
export async function start(given) {
  hooks = given;
  for (const l of ['ar', 'en']) Object.assign(TEXT[l], hooks.text?.[l]);
  try { site.lang = (new URLSearchParams(location.search).get('lang') || localStorage.getItem('lang')) === 'en' ? 'en' : 'ar'; } catch { /* العربية */ }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  reduced.addEventListener('change', () => setCalm(reduced.matches));
  pointer.x = pointer.tx = innerWidth * .5; pointer.y = pointer.ty = innerHeight * .4;

  $('lang').addEventListener('click', () => setLang(site.lang === 'ar' ? 'en' : 'ar'));
  $('calm').addEventListener('click', () => setCalm(!site.calm));
  $('rise').addEventListener('click', (e) => { e.preventDefault(); scrollTo({ top: 0, behavior: site.calm ? 'auto' : 'smooth' }); history.replaceState(null, '', location.pathname + location.search); });
  $('quick-open').addEventListener('click', () => quick($('quick-list').hidden));
  $('sheet').addEventListener('close', () => {
    if (location.hash.startsWith('#project=')) history.replaceState(null, '', location.pathname + location.search);
    opener?.focus?.({ preventScroll: true }); wake();
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('quick-list').hidden) { quick(false); $('quick-open').focus(); } });
  addEventListener('pointerdown', (e) => { if (!$('quick').contains(e.target)) quick(false); }, { passive: true });
  addEventListener('pointermove', (e) => { Object.assign(pointer, { tx: e.clientX, ty: e.clientY, live: true, still: 0 }); }, { passive: true });
  addEventListener('hashchange', route);

  const [loaded] = await Promise.all([
    fetch('content.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    Promise.race([Promise.all((hooks.fonts || []).map((f) => document.fonts.load(f, 'منيب Mo'))).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]),
  ]);
  site.content = normalize(loaded || {}); site.calm = reduced.matches;
  hooks.before?.(); setCalm(site.calm);
  render(loaded || {});
  if (!loaded) { $('problem').hidden = false; $('problem').textContent = t('failed'); }
  root.classList.add('ready');
  hooks.ready?.();
  route();
}
