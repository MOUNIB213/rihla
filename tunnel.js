// النفق بـ WebGL2: أنبوب يتغير مقطعه من شاشة الجهاز إلى الكابل فالمنفذ فممر الخوادم، وحزم تنحرف عن الماوس.
import { BEND, STEER, FOG } from './route.js';

const RINGS = 62, STEP = .7, SEG = 7, MOUTHS = 6, f = (n) => n.toFixed(4);
const COMMON = `#version 300 es
precision highp float; precision highp int;
uniform float uCam, uTime, uAspect, uMouth[${MOUTHS}], uSpeed, uPress, uBusy; uniform int uTo[${MOUTHS}], uFirst, uHere; uniform vec2 uSteer, uMouse;
const float TAU = 6.2831853;
float hash(float n) { return fract(sin(n * 91.345 + 3.7) * 47453.5453); }
int stageOf(float z) { int s = uFirst; for (int i = 0; i < ${MOUTHS}; i++) if (z >= uMouth[i]) s = uTo[i]; return s; }
vec3 fogOf(int s) { return s == 0 ? vec3(1.) : s == 1 ? vec3(1., .545, .20) : s == 2 ? vec3(.72, .875, .98) : vec3(.045, .055, .085); }`;
const SHAPE = `
vec2 track(float d) {
  return vec2(${f(BEND[0])} * (sin((uCam + d) * ${f(BEND[1])}) - sin(uCam * ${f(BEND[1])}) - cos(uCam * ${f(BEND[1])}) * ${f(BEND[1])} * d),
              ${f(BEND[2])} * (cos((uCam + d) * ${f(BEND[3])}) - cos(uCam * ${f(BEND[3])}) + sin(uCam * ${f(BEND[3])}) * ${f(BEND[3])} * d)) + uSteer * d * d * ${f(STEER)};
}
float box(vec2 r, vec2 h) { return min(h.x / max(abs(r.x), 1e-4), h.y / max(abs(r.y), 1e-4)); }
float reach(int s, vec2 r) {
  if (s == 1) return 1.08;                                                                                       // كابل
  { vec2 h = vec2(clamp(uAspect * .8, .72, 1.2), .92); return r.y < 0. && abs(r.x / r.y) * 1.24 < h.x * .42 ? 1.24 / -r.y : box(r, h); } // منفذ شبكة
}
vec2 edge(int s, vec2 r) { // نقطة على حافة المقطع. الزوايا تأخذ نقاطاً أكثر، فتبقى مستديرة وحادة كما يجب
  if (s == 0) return sign(r) * pow(abs(r), vec2(.25)) * vec2(uAspect, 1.);                       // شاشة الزائر بأبعادها
  if (s == 3) return sign(r) * pow(abs(r), vec2(.03)) * vec2(clamp(uAspect * .62, .6, 1.1), 1.06); // ممر بين الخوادم
  return r * reach(s, r);
}
vec2 wall(float th, float z) {
  vec2 r = vec2(cos(th), sin(th)); r *= step(vec2(1e-4), abs(r));
  for (int i = 0; i < ${MOUTHS}; i++) if (z >= uMouth[i] && z < uMouth[i] + .5) return mix(edge(i == 0 ? uFirst : uTo[i - 1], r), edge(uTo[i], r), smoothstep(0., .5, z - uMouth[i]));
  return edge(stageOf(z), r);
}
vec4 project(vec2 p, float d) { return vec4(p.x / uAspect, p.y, d * 1.002 - .06, d); }`;

const TUBE = [`${COMMON}${SHAPE}
uniform int uSides; out vec3 vAt; out vec2 vP;
void main() {
  int q = gl_VertexID / 6, c = gl_VertexID % 6, ring = q / uSides, side = q % uSides;
  if (c == 1 || c == 2 || c == 4) ring++; if (c == 2 || c == 4 || c == 5) side++;
  float d = (float(ring) - fract(uCam / ${f(STEP)})) * ${f(STEP)} - .7, z = uCam + d, th = float(side) / float(uSides) * TAU;
  vP = wall(th, z); vAt = vec3(d, z, 0.); gl_Position = project(vP + track(d), d);
}`, `${COMMON}
in vec3 vAt; in vec2 vP; out vec4 o;
float line(float x, float w, float a) { return smoothstep(w + a, w, abs(x)); } // خط ناعم الحافة. a تغيّر الإحداثي بين نقطتين
float wave(float x) { float a = fwidth(x); return mix(smoothstep(-a, a, abs(fract(x) - .5) - .25), .5, clamp(a * 1.6 - .3, 0., 1.)); } // شرائط
void main() {
  float d = vAt.x, z = vAt.y; int s = stageOf(z); vec3 c; float w = fwidth(z);
  float band = wave(z / (s == 0 ? 1.5 : s == 1 ? 3.2 : 2.6));
  if (s == 0) { c = mix(vec3(.985, .992, 1.), vec3(.83, .89, .945), band); }
  else if (s == 1) {
    c = mix(vec3(1., .49, .12), vec3(.955, .415, .045), band);
    float lane = atan(vP.y, vP.x) / TAU * 18. + z * .035, id = mod(floor(lane), 18.), x = fract(lane) - .5; c = mix(c, vec3(.86, .34, .02), line(abs(x) - .5, .035, fwidth(lane)) * .8);
    float t = fract((z - uTime * (3. + hash(id) * 5.) * (hash(id + 9.) < .5 ? 1. : -1.)) / 26. + hash(id + 3.)); c = mix(c, vec3(1.), line(x, .1, fwidth(lane)) * smoothstep(.0, .015, t) * smoothstep(.13, .1, t) * (1. - .85 * uBusy)); // نبضات ضوء، تخفت خلف النص
  } else if (s == 2) {
    c = mix(vec3(.62, .825, .965), vec3(.535, .765, .93), band);
    if (vP.y > .88) { float x = vP.x * 6.2; float k = step(abs(vP.x), .66) * line(fract(x) - .5, .2, fwidth(x)); c = mix(c, vec3(1.), k); } // ملامسات المنفذ الثمانية
    c *= vP.y < -.8 ? .93 : 1.;
  } else {
    float side = smoothstep(.0, .001, 1.045 - abs(vP.y)); // الجدران لا السقف والأرض
    vec3 wallc; float rack = z / 3.2, bay = floor(rack), u = fract(rack), row = vP.y / .118, r = floor(row), v = fract(row), n = hash(bay * 17. + r);
    wallc = mix(vec3(.105, .125, .18), vec3(.14, .165, .235), n); wallc = mix(wallc, vec3(.03, .036, .055), max(line(v, .07, fwidth(row)), line(v - 1., .07, fwidth(row))));
    if (n > .45 && u > .1 && u < .66) wallc = mix(wallc, vec3(.05, .06, .09), wave(rack * 34.) * step(abs(v - .5), .3) * .9);
    float on = step(.42, hash(r * 7. + bay * 3. + floor(uTime * (1. + n * 5.)) * .37)); vec2 led = vec2((u - .8) * 3.2, (v - .5) * .118);
    float a = max(fwidth(led.x), fwidth(led.y)); wallc += (n > .3 ? vec3(.45, .78, 1.) : vec3(1., .5, .13)) * smoothstep(.03 + a, .03, length(led)) * (.25 + on) * (1. - .55 * uBusy);
    wallc += vec3(.45, .78, 1.) * smoothstep(.022 + a, .022, length(led - vec2(.12, 0.))) * step(.5, n) * (.8 - .5 * uBusy);
    wallc = mix(wallc, vec3(.02, .025, .04), smoothstep(.012 + w, .012, min(u, 1. - u)));
    vec3 deck = mix(vec3(.075, .09, .135), vec3(.095, .112, .165), wave(z / 3.2)); if (vP.y > 0.) deck = mix(deck, mix(vec3(.82, .93, 1.), vec3(.26, .34, .45), uBusy), line(vP.x, .15, fwidth(vP.x)) * step(fract(z / 3.2), .8)); // مصابيح السقف
    c = mix(deck, wallc, side);
  }
  for (int i = 0; i < ${MOUTHS}; i++) { vec3 rim = uTo[i] == 3 || (i > 0 && uTo[i - 1] == 3) ? vec3(1.) : vec3(.075, .09, .125); c = mix(c, rim, smoothstep(w, 0., abs(z - uMouth[i] - .1) - .16)); } // طوق عند كل فوهة
  c *= 1. - .07 * (1. - clamp(vP.y * .5 + .5, 0., 1.));
  o = vec4(mix(c, fogOf(s), smoothstep(${f(FOG * .5)}, ${f(FOG)}, d)), 1.);
}`];

const PACKETS = [`${COMMON}${SHAPE}
out float vU, vA; flat out int vS;
vec2 place(float th, float k, float d, float len) { // موضع على الشاشة بوحدة نصف ارتفاعها، بعد أن ينحرف عن الماوس
  vec2 q = (wall(th, uCam + d) * k + track(d)) / d, v = q - uMouse; float n = dot(v, v); return q + v / sqrt(n + 1e-4) * exp(-n * 6.) * .34 * uPress;
}
void main() {
  float i = float(gl_InstanceID), dir = hash(i + 5.) < .5 ? 1. : -1., len = .7 + hash(i + 2.) * 1.5 + uSpeed * 2.2, th = hash(i) * TAU, k = .5 + hash(i + 8.) * .38;
  int c = gl_VertexID % 6; float u = (float(gl_VertexID / 6) + (c == 1 || c == 2 || c == 4 ? 1. : 0.)) / ${f(SEG)}, side = c == 2 || c == 4 || c == 5 ? 1. : -1.;
  float d = mod(hash(i + 1.) * 34. + dir * uTime * (2. + hash(i + 4.) * 4.) - uCam, 34.) - 1.5, e = max(d + u * len, .16);
  vec2 q = place(th, k, e, len), n = normalize(place(th, k, e + .05, len) - q + vec2(1e-5, 0.)); q += vec2(-n.y, n.x) * side * (.022 + hash(i + 6.) * .016) / e;
  vU = dir > 0. ? 1. - u : u; vS = stageOf(uCam + e); vA = smoothstep(${f(FOG)}, ${f(FOG * .55)}, e) * smoothstep(.16, .34, d + len * .5) * smoothstep(.45, .65, mix(1., smoothstep(.74, 1.02, max(abs(q.x) / uAspect, abs(q.y))), uBusy));
  gl_Position = project(q * e, e);
}`, `${COMMON}
in float vU, vA; flat in int vS; out vec4 o;
void main() { // رأس الحزمة بلون، وحمولتها بلون
  vec3 ink = vec3(.075, .09, .125), orange = vec3(1., .49, .12), body = vS == 0 ? orange : vS == 3 ? orange : vec3(1.), head = vS == 3 ? vec3(1.) : vS == 0 ? vec3(.36, .67, .91) : ink;
  float gap = step(.24, vU) * step(vU, .29); o = vec4(vU < .24 ? head : body, vA * (1. - gap));
}`];

/** يعيد null إن لم يتوفر WebGL2. */
export function createTunnel(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const build = ([v, s]) => {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, s]]) { const x = gl.createShader(type); gl.shaderSource(x, text); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
    gl.linkProgram(p); const at = {};
    return { p, at: (name) => (at[name] ??= gl.getUniformLocation(p, name)) };
  };
  const tube = build(TUBE), packets = build(PACKETS); let w = 1, h = 1, sides = 96, count = 90, route = null;
  gl.bindVertexArray(gl.createVertexArray());
  return {
    get lost() { return gl.isContextLost(); },
    resize(width, height, ratio) { w = width; h = height; canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); sides = w < 700 ? 72 : 112; count = w < 700 ? 44 : 100; },
    setRoute(first, mouths) { const z = new Float32Array(MOUTHS).fill(1e6), to = new Int32Array(MOUTHS); mouths.forEach((m, i) => { z[i] = m.z; to[i] = m.to; }); route = { first, z, to }; },
    draw({ cam, here, far, time, steer, mouse, press, speed, busy }) {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(...[[1, 1, 1], [1, .545, .2], [.72, .875, .98], [.045, .055, .085]][far], 1); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const { p, at } of [tube, packets]) {
        gl.useProgram(p); gl.uniform1f(at('uCam'), cam); gl.uniform1f(at('uTime'), time); gl.uniform1f(at('uAspect'), w / h); gl.uniform1f(at('uSpeed'), speed); gl.uniform1f(at('uPress'), press); gl.uniform1f(at('uBusy'), busy);
        gl.uniform1fv(at('uMouth[0]'), route.z); gl.uniform1iv(at('uTo[0]'), route.to); gl.uniform1i(at('uFirst'), route.first); gl.uniform1i(at('uHere'), here); gl.uniform2f(at('uSteer'), steer[0], steer[1]); gl.uniform2f(at('uMouse'), mouse[0], mouse[1]); gl.uniform1i(at('uSides'), sides);
        if (p === tube.p) gl.drawArrays(gl.TRIANGLES, 0, RINGS * sides * 6);
        else { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLES, 0, SEG * 6, count); }
      }
    },
  };
}
