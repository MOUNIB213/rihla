// أرقام الرحلة: كلها من متصفح الزائر نفسه، ولا تُرسل إلى أي مكان.

/** ما نزّله الجهاز من ملفات الموقع حتى الآن. */
export function tally(entries) {
  let files = 0, bytes = 0, full = 0;
  for (const e of entries) {
    if (e.name.includes('ping=') || e.name.startsWith('blob:')) continue;
    files++; full += e.encodedBodySize || 0; bytes += e.transferSize ?? e.encodedBodySize ?? 0;
  }
  return { files, bytes, cached: full > 0 && bytes < full * .15 };
}
export const loaded = () => tally([...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]);

/** يرسل طلباً صغيراً إلى الخادم ثلاث مرات، ويعيد أسرعها بالملّي ثانية. null إن لم يصل رد. */
export async function ping(times = 3) {
  let best = Infinity;
  for (let i = 0; i < times; i++) {
    const at = performance.now();
    try { const r = await fetch(`favicon.svg?ping=${Date.now()}${i}`, { cache: 'no-store' }); await r.arrayBuffer(); if (!r.ok) return null; } catch { return null; }
    best = Math.min(best, performance.now() - at);
  }
  return Math.max(1, Math.round(best));
}

const files = (n) => (n % 100 >= 3 && n % 100 <= 10 ? 'ملفات' : n % 100 >= 11 ? 'ملفاً' : 'ملف');
/** الجمل. num يكتب الرقم بطريقة اللغة. */
export const words = {
  ar: {
    ping: (ms, num) => `ذهب طلب من جهازك إلى الخادم وعاد في ${num(ms)} ملّي ثانية.`,
    total: ({ files: n, bytes }, num) => (bytes < 1e6 ? `نزّل جهازك ${num(Math.round(bytes / 1000))} كيلوبايت في ${num(n)} ${files(n)}.` : `نزّل جهازك ${num(bytes / 1e6)} ميغابايت في ${num(n)} ${files(n)}.`),
    cached: () => 'كانت الصفحة محفوظة في متصفحك، فلم ينزّل جهازك شيئاً يُذكر.',
    opened: (s, num) => `وفُتحت الصفحة خلال ${num(s)} ثانية.`,
  },
  en: {
    ping: (ms, num) => `A request left your device, reached the server and came back in ${num(ms)} ms.`,
    total: ({ files: n, bytes }, num) => `Your device downloaded ${bytes < 1e6 ? `${num(Math.round(bytes / 1000))} KB` : `${num(bytes / 1e6)} MB`} in ${num(n)} ${n === 1 ? 'file' : 'files'}.`,
    cached: () => 'The page was already saved in your browser, so your device downloaded almost nothing.',
    opened: (s, num) => `The page opened in ${num(s)} seconds.`,
  },
};
