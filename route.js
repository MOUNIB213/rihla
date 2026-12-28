// الطريق: محطات الرحلة وأشكالها ومنحنى النفق. حساب خالص، يستعمله الرسم والنصوص معاً.

/** أنواع المقاطع: شاشة الجهاز، والكابل، ومنفذ الموجّه، وممر الخوادم. */
export const DEVICE = 0, CABLE = 1, ROUTER = 2, SERVER = 3;
export const NAMES = ['device', 'cable', 'router', 'server'];
export const FOG = 27; // أبعد ما يُرى داخل النفق

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };

/** يوزع المحطات على طول النفق. stages نوع كل محطة بالترتيب. يعيد عمق كل محطة وفوهة كل مقطع. */
export function plan(stages) {
  const depth = [0], mouths = [];
  for (let i = 1; i < stages.length; i++) {
    const turn = stages[i] !== stages[i - 1], first = i === 1;
    depth.push(depth[i - 1] + (first ? 22 : turn ? 46 : 26));
    if (turn) mouths.push({ z: depth[i - 1] + (first ? 6.5 : 30), to: stages[i] }); // فوهة الكابل وحدها تُرى من أول الصفحة
  }
  return { depth, mouths };
}
/** عمق الكاميرا من موضع السكرول: تبطئ عند كل محطة وتسرع بينها. centers مواضع منتصف المحطات. */
export function cameraAt(y, centers, depth) {
  if (y <= centers[0]) return depth[0];
  for (let i = 1; i < centers.length; i++) if (y < centers[i]) {
    const t = (y - centers[i - 1]) / (centers[i] - centers[i - 1]);
    return depth[i - 1] + (depth[i] - depth[i - 1]) * (.1 * t + .9 * smooth(.16, .84, t));
  }
  return depth.at(-1);
}
export const stageAt = (z, stages, mouths) => { let s = stages[0]; for (const m of mouths) if (z >= m.z) s = m.to; return s; };

/** ما يراه الزائر من محطة: القرب (1 أمامه تماماً)، والظهور، وانفتاح اللوح عن الجدار. */
export function approach(p, { first = false, last = false } = {}) {
  const come = first ? 1 : smooth(0, .34, p), go = last ? 0 : clamp((p - .74) / .26);
  return { scale: (1 / (1 + (1 - come) * 7)) * (1 + go * go * 2.4), alpha: (first ? 1 : smooth(.05, .26, p)) * (1 - smooth(.15, .9, go)), open: first ? 1 : smooth(.14, .44, p), go };
}

// منحنى النفق. نفسه مكتوب في tunnel.js، وعليه تقع النصوص في محور النفق
export const BEND = [9, .041, 6, .033], STEER = .013;
export function trackAt(cam, d, sx, sy) {
  const [ax, fx, ay, fy] = BEND, x = ax * (Math.sin((cam + d) * fx) - Math.sin(cam * fx) - Math.cos(cam * fx) * fx * d), y = ay * (Math.cos((cam + d) * fy) - Math.cos(cam * fy) + Math.sin(cam * fy) * fy * d);
  return [x + sx * d * d * STEER, y + sy * d * d * STEER];
}
