// Personajes 2D en SVG con esqueleto propio: 8 cuadros caminando + 8 atacando. node personajes.cjs [salida]
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const OUT = process.argv[2] || path.join(__dirname, '../../public/assets/units'); const ONLY = process.argv[3];
const K = '#1c1333'; let id = 0;
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const dk = (c, t = 0.3) => mix(c, '#2a1158', t), lt = (c, t = 0.4) => mix(c, '#ffffff', t);
// ---- formas
const el = (x, y, a, b = a) => `M${x - a} ${y}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0Z`;
const rr = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
/** Pieza con sombra de dos tonos y contorno grueso. */
const P = (d, c, o = {}) => { const i = 'c' + id++, w = o.w ?? 5; return `<clipPath id="${i}"><path d="${d}"/></clipPath><path d="${d}" fill="${o.sh ?? dk(c)}"/><g clip-path="url(#${i})"><path d="${d}" fill="${c}" transform="translate(${o.dx ?? -4} ${o.dy ?? -6})"/>${o.in ?? ''}</g><path d="${d}" fill="none" stroke="${K}" stroke-width="${w}" stroke-linejoin="round"/>`; };
const F = (d, c, op = 1) => `<path d="${d}" fill="${c}" opacity="${op}"/>`;
const L = (d, c, w, cap = 'round') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="${cap}" stroke-linejoin="round"/>`;
const G = (s, t) => `<g transform="${t}">${s}</g>`;
const at = (x, y, a = 0, s = 1) => `translate(${x} ${y}) rotate(${a}) scale(${s})`;
const limb = (d, c, w = 11) => L(d, K, w + 9) + L(d, c, w);
const eye = (x, y, r = 8, o = {}) => (o.glow ? F(el(x, y, r + 1, r * 0.8), K) + F(el(x, y, r - 1.5, r * 0.55), o.glow) + F(el(x + 1.5, y - 1.5, 2), '#fff') : `<path d="${el(x, y, r, r * 1.15)}" fill="#fff" stroke="${K}" stroke-width="3"/>` + F(el(x + r * 0.28, y + 1, r * 0.52, r * 0.62), o.c ?? K) + F(el(x + r * 0.45, y - r * 0.3, r * 0.22), '#fff')) + (o.mad ? L(`M${x - r - 2} ${y - r - 5}L${x + r + 1} ${y - r + 1}`, K, 5) : o.madR ? L(`M${x + r + 2} ${y - r - 5}L${x - r - 1} ${y - r + 1}`, K, 5) : '');
const eyes = (x, y, r, o = {}) => eye(x - r * 1.25, y, r * 0.95, { ...o, mad: o.mad }) + eye(x + r * 1.25, y, r, { ...o, mad: false, madR: o.mad });
const teeth = (x, y, n, w, h, c = '#fff') => Array.from({ length: n }, (_, i) => `<path d="M${x + i * w} ${y}l${w / 2} ${h}l${w / 2} ${-h}Z" fill="${c}" stroke="${K}" stroke-width="2"/>`).join('');
const spikes = (pts, c, h = 13) => pts.map(([x, y, a]) => G(P(`M-7 3L0 ${-h}L7 3Z`, c, { w: 4 }), at(x, y, a))).join('');
// ---- tiempo: caminar f=0..7, atacar f=8..15
const pose = (f) => { const w = (f % 8) / 8 * Math.PI * 2, atk = f >= 8, t = (f - 8) / 7;
  const s = !atk ? 0 : t < 0.3 ? -t / 0.3 : t < 0.55 ? -1 + (t - 0.3) / 0.25 * 2 : 1 - (t - 0.55) / 0.45; // -1 = carga, 1 = golpe
  return { f, w, atk, s, hit: atk && t > 0.4 && t < 0.72, sw: atk ? 0 : Math.sin(w), bob: atk ? 0 : -Math.abs(Math.cos(w)) * 5, l1: atk ? 7 : Math.sin(w) * 13, l2: atk ? -9 : -Math.sin(w) * 13, u1: atk ? 0 : Math.max(0, Math.cos(w)) * 9, u2: atk ? 0 : Math.max(0, -Math.cos(w)) * 9 }; };
// ---- armas (la mano está en 0,0 y el arma apunta hacia arriba)
const W = {
  club: (c = '#a9713c') => P('M-5 14L-10 -34Q-12 -50 1 -51Q14 -50 12 -34L5 14Z', c) + spikes([[-10, -36, -80], [12, -30, 80], [1, -50, 0]], '#f5efdc', 10),
  spear: (tip = '#c9d1de') => limb('M0 34V-44', '#a9713c', 5) + P('M-9 -42L0 -66L9 -42Q0 -36 -9 -42Z', tip, { w: 4 }),
  sword: (c = '#dfe8f7', g = '#ffc93c') => P('M-7 -8L-6 -50L0 -62L6 -50L7 -8Z', c, { w: 4, in: F('M-1 -60h4V-8h-4Z', '#fff', 0.8) }) + P(rr(-14, -12, 28, 8, 4), g, { w: 4 }),
  laser: (c = '#5ff0ff') => L('M0 -10V-56', c, 17) + L('M0 -10V-56', '#ffffff', 8) + P(rr(-5, -12, 10, 24, 4), '#5b6488', { w: 4 }),
  staff: (c = '#8f5cff') => limb('M0 40V-40', '#8a5a34', 5) + F(el(0, -48, 20), c, 0.35) + P(el(0, -48, 11), c, { w: 4, in: F(el(-3, -52, 4), '#fff') }),
  bone: () => P('M-5 14V-32Q-16 -34 -13 -43Q-7 -51 0 -44Q8 -51 13 -43Q15 -34 5 -32V14Z', '#f7f0dc', { w: 4 }),
  axe: () => limb('M0 26V-44', '#8a5a34', 6) + P('M4 -52Q34 -60 38 -30Q36 -12 20 -8Q22 -26 4 -26Z', '#c3cbdb') ,
  hammer: () => limb('M0 26V-40', '#8a5a34', 7) + P(rr(-27, -66, 54, 32, 8), '#aab4c9', { in: F('M-27 -66h54v8h-54Z', '#fff', 0.5) }) + P(rr(-6, -66, 12, 32, 2), '#ffc93c', { w: 3 }),
  baton: () => P(rr(-5, -44, 10, 58, 5), '#33405f', { w: 4 }) + P(rr(3, -14, 14, 9, 4), '#33405f', { w: 4 }),
};
const gun = (c, d, hit, o = {}) => P(o.big ? rr(-26, -13, 74, 24, 9) : rr(-14, -8, 52, 14, 5), c) + P(o.big ? rr(40, -17, 14, 32, 5) : rr(30, -6, 20, 8, 3), d, { w: 4 }) + (o.big ? '' : P(rr(2, 4, 9, 15, 3), d, { w: 4 }) + P(rr(-24, -6, 14, 15, 4), d, { w: 4 })) + (hit ? G(F('M0 0L12 -14L15 -4L34 0L15 5L12 15Z', o.fx ?? '#ffb02e') + F(el(9, 0, 8), '#fff6c0'), at(o.big ? 54 : 50, -2)) : '');

// ================= HUMANOIDE
function human(o) { return (f) => { const p = pose(f), hr = o.hr ?? 33, bw = o.bw ?? 42, bh = o.bh ?? 40, cx = 80, hip = 134, lw = o.lw ?? 13, by = p.bob; const lean = p.atk ? p.s * (o.gun ? -3 : 9) : 4;
  const leg = (x, dx, u, c, b) => limb(`M${x} ${hip - 6}L${x + dx * 0.55} ${150 - u}`, c, lw) + P(`M${x + dx * 0.55 - 11} ${158 - u}v-7q1 -8 11 -8q7 0 9 5q9 1 10 10Z`, b, { w: 4.5, dx: -2, dy: -3 });
  const top = hip - bh, sh = top + 13, hx = cx + 5 + (o.hx ?? 0), hy = top - hr + 12 + (o.hy ?? 0);
  const body = P(rr(cx - bw / 2, top, bw, bh + 4, Math.min(18, bw / 2.5)), o.shirt, { in: o.body ? o.body(cx, top, bw, bh) : '' });
  const arm = (x, a, len, c, h) => { const r = a * Math.PI / 180, X = x + Math.cos(r) * len, Y = sh + 2 + Math.sin(r) * len; return [limb(`M${x} ${sh + 2}L${X} ${Y}`, c, o.aw ?? 10), P(el(X, Y, (o.aw ?? 10) * 0.75 + 1.5), h, { w: 4.5, dx: -2, dy: -3 }), X, Y]; };
  const gunner = !!o.gun, sl = o.sleeve ?? o.shirt, hand = o.glove ?? o.skin;
  const aF = gunner ? 8 - (p.hit ? 7 : 0) : p.atk ? (p.s < 0 ? 40 + p.s * 150 : 40 - 150 + 150 * 0 + (p.s) * 0) : 48 + p.sw * 20;
  const ang = gunner ? aF : p.atk ? (p.s < 0 ? 45 + p.s * 145 : p.f < 13 ? 10 + p.s * 25 : 45 - p.s * 10) : aF;
  const wa = gunner ? 0 : p.atk ? (p.s < 0 ? p.s * 50 : 40 + p.s * 55) : 14 + p.sw * 8;
  const [lA, hA, X, Y] = arm(cx + bw / 2 - 9 + (gunner && p.hit ? -4 : 0), ang, o.al ?? 21, sl, hand);
  const [lB, hB, X2, Y2] = arm(cx - bw / 2 + 9, gunner ? 22 : 120 - p.sw * 25, o.al ?? 21, dk(sl, 0.18), hand);
  const head = P(o.headPath ? o.headPath(hx, hy, hr) : el(hx, hy, hr, hr * 0.94), o.skin, { in: o.face0 ? o.face0(hx, hy, hr) : '' }) + (o.ear === false ? '' : P(el(hx - hr * 0.72, hy + 5, 6, 8), o.skin, { w: 4 })) + (o.face ? o.face(hx, hy, hr, p) : eyes(hx + 9, hy + 3, 8, { mad: o.mad }) + L(p.atk ? `M${hx + 4} ${hy + 19}q7 7 13 0` : `M${hx + 5} ${hy + 18}q7 4 12 0`, K, 4)) + (o.hat ? o.hat(hx, hy, hr, p) : '');
  const weapon = gunner ? G(o.gun(p.hit), at(X - 6, Y - 3, p.hit ? -5 : 0)) : o.weapon ? G(o.weapon, at(X, Y, wa, o.ws ?? (bw > 60 ? 0.88 : 1))) : '';
  const upper = (o.back ? o.back(cx, top, bw, bh, p) : '') + lB + hB + (o.off ? '' : '') + body + G(head, `rotate(${p.atk ? p.s * 5 : p.sw * 2} ${hx} ${top})`) + (o.front ? o.front(cx, top, bw, bh, p) : '') + (gunner ? lB.replace('', '') + weapon + lA + hA : weapon + lA + hA) + (o.off ? G(o.off, at(X2 + 8, Y2, -4)) : '');
  return leg(cx - bw * 0.24, p.l2, p.u2, dk(o.pants, 0.2), dk(o.boots, 0.2)) + leg(cx + bw * 0.24, p.l1, p.u1, o.pants, o.boots) + G(G(upper, `rotate(${lean} ${cx} ${hip})`), `translate(${p.atk ? p.s * 5 - (bw > 60 ? 14 : 0) : 0} ${by})`); }; }

// ================= DINOSAURIO de dos patas
function dino(o) { return (f) => { const p = pose(f), j = p.atk ? (p.s < 0 ? -p.s * 24 : p.f < 13 ? 4 : 10) : 7 + p.sw * 3, tw = p.atk ? p.s * 8 : p.sw * 6; const big = o.big;
  const leg = (x, dx, u, c) => limb(`M${x} 118Q${x + 12} 130 ${x + dx * 0.6 - 2} ${148 - u}`, c, big ? 17 : 11) + P(`M${x + dx * 0.6 - 12} ${158 - u}q0 -13 12 -13q15 0 18 13Z`, c, { w: 4.5 }) ;
  const belly = o.belly ?? lt(o.c, 0.55), hx = big ? 104 : 106, hy = big ? 56 : 62, s = big ? 1.12 : 0.86;
  const tail = G(P('M62 88Q34 84 6 98Q26 116 64 118Z', o.c) + (o.stripe ? F('M22 92l8 16l5 -18ZM40 88l8 16l6 -18Z', o.stripe) : ''), `rotate(${tw} 62 102)`);
  const body = P('M48 100Q46 72 78 70Q108 68 110 96Q110 130 80 132Q50 130 48 100Z', o.c, { in: F('M74 134Q112 128 108 88Q130 110 100 140Z', belly) + (o.stripe ? F('M58 66l6 24l9 -24ZM78 64l5 22l8 -22Z', o.stripe) : '') });
  const neck = limb(`M92 86L${hx - 10} ${hy + 14}`, o.c, big ? 30 : 20);
  const skull = P('M-28 -4Q-28 -30 0 -30Q12 -30 18 -22Q44 -22 46 -4Q46 6 36 8L-14 12Q-28 10 -28 -4Z', o.c, { in: o.stripe ? F('M-16 -32l5 14l8 -14ZM2 -32l4 12l7 -12Z', o.stripe) : '' }) + teeth(4, 7, big ? 5 : 4, 8, 9) + F(el(39, -12, 2.6), K) + eye(8, -14, big ? 9 : 10, { mad: true, c: o.eye ?? '#c01f2e' });
  const jaw = G(P('M-16 4L34 6Q38 20 20 22L-8 22Q-20 18 -16 4Z', mix(o.c, belly, 0.25)) + teeth(8, 7, 3, 8, -8), `rotate(${j} -14 6)`) + (j > 9 ? '' : '');
  const crest = o.crest ? G(P('M-26 -14Q-40 -34 -34 -46Q-22 -40 -20 -28Q-18 -46 -6 -48Q-2 -36 -8 -26Z', o.crest, { w: 4.5 }), '') : '';
  const horns = o.boss ? spikes([[-20, -26, -30], [-4, -32, -8], [12, -27, 14]], '#ffe9b0', 20) : '';
  const back = o.spine ? spikes([[52, 84, -48], [64, 73, -26], [80, 68, -4]], o.spine, big ? 17 : 12) : '';
  const armS = limb(`M100 100q12 2 ${14 + (p.atk ? p.s * 5 : 0)} ${9 - (p.atk ? p.s * 6 : 0)}`, o.c, big ? 8 : 7);
  const X = p.atk ? p.s * 10 : 0; const up = tail + back + body + neck + G(crest + `<g>${jaw}${skull}</g>` + horns, at(hx + X * 0.6, hy + p.sw * 2, p.atk ? p.s * 8 : 0, s)) + armS + (o.collar ? P(rr(80, 78, 26, 11, 5), o.collar, { w: 4 }) : '');
  return leg(70, p.l2, p.u2, dk(o.c, 0.3)) + G(up, `translate(${X * 0.4 - 6} ${p.bob})`) + leg(84, p.l1, p.u1, o.c); }; }

// ================= CUADRÚPEDO (mamut)
const mammoth = (o) => (f) => { const p = pose(f), a = p.atk ? p.s * 34 : p.sw * 6, X = p.atk ? p.s * 9 : 0; const leg = (x, d, u, c) => P(rr(x - 10 + d * 0.5, 116 - u, 21, 42, 8), c) + F(rr(x - 7 + d * 0.5, 151 - u, 15, 5, 2), '#ffe9c0');
  const trunk = limb(`M128 88Q148 104 ${142 + a * 0.35} ${126 - a * 0.7}`, o.c, 13);
  return leg(48, p.l2, p.u2, dk(o.c, 0.35)) + leg(98, p.l1, p.u1, dk(o.c, 0.35)) + G(limb('M26 92Q12 100 14 116', o.c, 5) + P('M20 100Q16 58 60 54Q84 40 108 62Q124 84 114 122Q98 134 88 122Q78 136 66 124Q54 136 44 123Q24 130 20 100Z', o.c, { in: L('M36 78l-4 16M54 72l-4 18M74 74l-4 16M44 98l-4 14M64 100l-4 14', dk(o.c, 0.2), 4) }) + P('M44 60Q66 44 90 56L86 86Q64 96 46 84Z', o.cloth) + F('M50 74L88 72V80L50 84Z', '#ffe27a') + G(P(el(0, 0, 32, 30), lt(o.c, 0.08)) + P('M-22 -18Q-14 -44 8 -38Q26 -34 24 -18Q8 -26 -22 -18Z', o.hair) + P(el(-24, 4, 13, 18), dk(o.c, 0.12), { in: F(el(-23, 6, 7, 11), '#f3b7a5') }) + eye(8, -4, 8.5) + L('M0 -17L16 -15', K, 5), at(114, 76, p.atk ? p.s * 10 : 0)) + trunk + P(`M116 104Q136 124 154 ${98 - a * 0.3}Q142 108 128 96Z`, '#fff3d6'), `translate(${X} ${p.bob * 0.6})`) + leg(34, p.l1, p.u1, o.c) + leg(84, p.l2, p.u2, o.c); };

// ================= VEHÍCULO: tanque
const tank = (o) => (f) => { const p = pose(f), r = p.hit ? -10 : 0, k = p.atk ? 0 : (f % 4) * 6; const wheels = [34, 60, 86, 112].map((x) => P(el(x, 143, 11), '#8a93ab', { w: 4 }) + F(el(x, 143, 3.5), K)).join('');
  return P(rr(12, 124, 124, 34, 17), '#3a3f5c') + L(`M22 158H128`, '#6a7396', 4, 'butt').replace('/>', ` stroke-dasharray="9 8" stroke-dashoffset="${k}"/>`) + wheels + G(P('M16 128L24 98Q26 92 34 92H116Q124 92 128 100L138 126Q138 131 130 131H24Q16 132 16 128Z', o.c, { in: F('M16 112H140V119H16Z', o.d) }) + G(P(rr(88, 62, 64, 17, 6), dk(o.c, 0.1)) + P(rr(142, 57, 18, 27, 6), o.d) + (p.hit ? G(F('M0 0L10 -18L16 -6L34 0L16 7L10 18Z', '#ffb02e') + F(el(8, 0, 9), '#fff6c0'), at(148, 70)) : ''), `translate(${r - 6} 0)`) + P('M40 94Q38 50 74 48Q106 48 108 94Z', o.c, { in: F('M40 84H108V92H40Z', o.d) }) + P(rr(56, 38, 32, 13, 6), o.d) + eye(76, 69, 9, { mad: o.mad }) + eye(95, 69, 8, { madR: o.mad }) + F('M50 60l3 -7l3 7l7 0l-5 5l2 7l-7 -4l-6 4l2 -7l-6 -5Z', o.star), `translate(${r * 0.3} ${p.atk ? 0 : (f % 2) * -1.5})`); };

// ================= MECHA
const mech = (o) => (f) => { const p = pose(f), rec = p.hit ? -7 : 0; const leg = (x, d, u, c) => limb(`M${x} 104L${x - 8 + d * 0.4} ${124 - u}L${x + d * 0.7} ${146 - u}`, c, 12) + P(el(x - 8 + d * 0.4, 124 - u, 8), o.m, { w: 4 }) + P(`M${x + d * 0.7 - 17} ${158 - u}q2 -14 17 -14q16 0 19 14Z`, o.d, { w: 4.5 });
  const cannon = (y, c) => G(P(rr(-16, -13, 40, 26, 9), c) + P(rr(20, -9, 26, 18, 5), o.d) + F(rr(38, -5, 8, 10, 3), o.g) + (p.hit ? F(el(58, 0, 17), o.g, 0.45) + F(el(56, 0, 9), '#fff') : ''), at(108 + rec, y, p.atk ? 0 : p.sw * 5));
  return leg(64, p.l2, p.u2, dk(o.m, 0.25)) + G(G(cannon(0, dk(o.c, 0.25)), 'translate(4 74) scale(.9)') + P('M40 62Q42 26 80 26Q120 26 122 62L114 96Q108 108 80 108Q50 108 46 96Z', o.c, { in: F('M40 84H124V92H40Z', o.d) }) + P(rr(66, 38, 52, 36, 16), '#26335e', { w: 5 }) + o.pilot(92, 58, p) + F('M74 44Q88 40 100 42L82 68Q72 62 74 44Z', '#ffffff', 0.28) + (o.extra ?? '') + P(el(44, 66, 15), o.m) + cannon(88, o.c), `translate(${rec * 0.4} ${p.bob})`) + leg(90, p.l1, p.u1, o.m); };

// ================= VOLADORES
const flap = (p) => (p.atk ? Math.sin((p.f - 8) / 7 * Math.PI * 4) : Math.sin(p.w * 2)) * 34;
const fly = (draw) => (f) => { const p = pose(f), X = p.atk ? p.s * 11 : 0; return G(draw(p, flap(p)), `translate(${X} ${p.atk ? p.s * 5 : Math.sin(p.w) * 3}) rotate(${p.atk ? p.s * 9 : 0} 84 90)`); };
const wingB = (c, a, x, y, s = 1, sc = false) => G(P(sc ? 'M0 0Q-8 -44 -46 -58Q-44 -40 -50 -30Q-38 -30 -34 -18Q-24 -20 -20 -4Z' : 'M0 0Q-10 -50 -52 -54Q-56 -26 -34 -8Q-20 4 0 8Z', c), at(x, y, a, s));
const ptero = (o) => fly((p, a) => wingB(dk(o.c, 0.25), a * 0.8 + 6, 92, 86) + P('M50 96Q56 74 88 76Q108 78 108 96Q104 116 80 114L44 122Z', o.c, { in: F('M60 122Q96 122 112 92V124Z', lt(o.c, 0.6)) }) + G(P('M-20 -14L-46 -26L-14 0Z', o.k) + P(el(0, 0, 22, 20), o.c) + P(`M14 -8L52 ${p.hit ? -6 : 0}L16 9Z`, '#ffb43c') + (p.hit ? P('M14 6L46 16L12 16Z', '#e8881a') : '') + eye(5, -4, 8), at(110, 72)) + wingB(o.c, a - 22, 82, 90, 1.12));
const dragon = (o) => fly((p, a) => wingB(dk(o.w, 0.2), a * 0.7 + 14, 86, 86, 0.95, true) + L('M50 108Q24 116 20 92', K, 17) + L('M50 108Q24 116 20 92', o.c, 9) + P('M12 94L20 74L30 92Z', o.k, { w: 4 }) + P(el(72, 104, 28, 24), o.c, { in: F(el(84, 114, 20, 18), o.b) }) + limb('M66 124v8M84 124v8', o.c, 8) + G(spikes([[-22, -18, -50], [-10, -27, -20]], o.k, 15) + P(el(0, 0, 30, 27), o.c) + P(el(22, 8, 17, 13), lt(o.c, 0.15)) + F(el(30, 3, 2.5), K) + eyes(4, -5, 8, { mad: o.mad }) + (p.hit ? F('M36 10Q66 -10 78 12Q64 34 36 18Z', '#ff8a1f') + F('M38 12Q56 2 64 13Q56 24 38 16Z', '#fff2a0') : L('M16 17q9 4 17 -1', K, 4)), at(100, 70)) + wingB(o.w, a - 16, 68, 92, 1.1, true));
const bat = (o) => fly((p, a) => wingB(o.w, a * 0.9 - 30, 64, 90, 1.12, true) + G(wingB(o.w, a * 0.9 - 30, 0, 0, 1.12, true), 'translate(106 90) scale(-1 1)') + P('M62 70L58 40L78 58Z', o.c) + P('M108 70L112 40L92 58Z', o.c) + P(el(85, 86, 30, 28), o.c) + eyes(90, 82, 8.5, { mad: true, c: '#c01f2e' }) + F('M72 98Q88 ' + (p.hit ? 124 : 106) + ' 104 98Z', K) + teeth(76, 98, 1, 8, 9) + teeth(94, 98, 1, 8, 9) + (o.extra ?? ''));
const ghost = (o) => fly((p, a) => P(`M46 92Q44 40 86 40Q126 42 124 92Q124 118 ${130 + a * 0.1} 138Q114 146 106 132Q98 148 86 134Q74 148 66 132Q56 146 ${38 + a * 0.1} 136Q48 116 46 92Z`, o.c) + P('M40 76Q42 30 86 28Q124 30 126 72Q108 52 84 54Q60 56 40 76Z', o.h) + eyes(92, 80, 9, { glow: '#ff5fd0', mad: true }) + F(`M80 100Q92 ${p.hit ? 124 : 108} 104 100Q92 ${p.hit ? 98 : 102} 80 100Z`, K) + limb(`M112 104L${132 + p.s * 10} ${98 + p.sw * 4}`, o.c, 9) + limb(`M56 106L${42 + p.s * 14} ${112 - p.sw * 4}`, o.c, 9));
const drone = (o) => fly((p, a) => { const r = p.f % 2 ? 34 : 20; const rot = (x) => limb(`M84 84L${x} 60`, '#5b6488', 6) + F(el(x, 52, r, 4), '#ffffff', 0.75) + L(`M${x - r} 52H${x + r}`, K, 3) + P(rr(x - 5, 50, 10, 14, 4), o.d, { w: 4 }); return rot(40) + rot(130) + P(rr(48, 72, 74, 42, 20), o.c, { in: F('M48 98H122V106H48Z', o.d) }) + eye(98, 88, 13, { c: o.e }) + G(gun('#5b6488', '#33405f', p.hit, { fx: o.e }), at(86, 120)); });
const ufo = (o) => fly((p) => (p.hit ? F('M66 112L40 158H128L104 112Z', o.g, 0.55) : '') + P('M52 82Q54 40 85 40Q116 40 118 82Z', '#a9f3ff', { in: F('M62 74Q62 50 80 46L70 80Z', '#fff', 0.8) }) + o.pilot + P('M14 92Q22 74 85 74Q148 74 156 92Q146 116 85 116Q24 116 14 92Z', o.c, { in: F('M10 98Q85 116 160 98V120H10Z', o.d) }) + [36, 68, 102, 134].map((x, i) => P(el(x, 95 + (i % 3 ? 5 : 0), 6.5), (p.f + i) % 2 ? '#fff6a0' : o.g, { w: 3.5 })).join(''));
const jelly = (o) => fly((p, a) => [54, 72, 92, 112].map((x, i) => limb(`M${x} 96Q${x + (i % 2 ? 10 : -10) + a * 0.15} 118 ${x - a * 0.2} 146`, i % 2 ? o.d : o.c, 7)).join('') + P(`M36 98Q32 40 84 38Q136 40 132 98Q120 108 108 98Q96 110 84 99Q72 110 60 98Q48 108 36 98Z`, o.c, { in: F(el(62, 60, 12, 8), '#fff', 0.6) }) + eyes(92, 78, 9.5, { mad: true }) + (p.hit ? F('M118 92l22 -8l-6 14l24 2l-34 20l6 -16l-18 0Z', '#fff27a') : ''));

// ================= caras y gorros
const hair = (c, d) => (x, y, r) => P(d ?? `M${x - r - 3} ${y + 8}Q${x - r - 8} ${y - r - 10} ${x + 2} ${y - r - 8}Q${x + r + 8} ${y - r - 4} ${x + r} ${y - 6}L${x + r * 0.5} ${y - 15}L${x + r * 0.2} ${y - 7}L${x - r * 0.2} ${y - 16}L${x - r * 0.5} ${y - 5}Q${x - r * 0.6} ${y + 12} ${x - r - 3} ${y + 8}Z`, c);
const beard = (c) => (x, y, r, p) => eyes(x + 9, y - 1, 8, {}) + L(`M${x - 6} ${y - 14}L${x + 8} ${y - 12}M${x + 14} ${y - 12}L${x + 26} ${y - 14}`, dk(c, 0.2), 5) + P(`M${x - r * 0.75} ${y + 8}Q${x} ${y + 12} ${x + r * 0.95} ${y + 7}Q${x + r} ${y + r + 7} ${x + 8} ${y + r + 9}Q${x - r * 0.5} ${y + r + 4} ${x - r * 0.75} ${y + 8}Z`, c) + F(p.atk ? el(x + 12, y + 19, 8, 6) : el(x + 12, y + 18, 7, 3), K) + P(el(x + 13, y + 9, 6, 5), '#f0a27a', { w: 3.5 });
const pelt = (c) => (x, t, w, h) => F(`M${x - w / 2} ${t}L${x + w / 2} ${t + 24}V${t}Z`, '#f2b58d') + [[-12, 18], [2, 30], [-14, 36], [13, 38]].map(([a, b]) => F(el(x + a, t + b, 4.5, 4), c)).join('');
const helm = (c, plume) => (x, y, r) => (plume ? P(`M${x - 4} ${y - r - 4}Q${x - 14} ${y - r - 32} ${x - 46} ${y - r - 8}Q${x - 30} ${y - r - 6} ${x - 24} ${y - r + 10}Z`, plume) : '') + P(`M${x - r - 4} ${y + 14}Q${x - r - 6} ${y - r - 8} ${x + 2} ${y - r - 6}Q${x + r + 7} ${y - r - 4} ${x + r + 4} ${y - 4}L${x - 6} ${y - 6}V${y + 18}Q${x - 20} ${y + 22} ${x - r - 4} ${y + 14}Z`, c, { in: F(`M${x - 16} ${y - r - 6}h8v50h-8Z`, '#fff', 0.45) }) + F(el(x - r * 0.6, y + 6, 3.4), K);
const army = (c, d) => (x, y, r) => P(`M${x - r - 6} ${y - 4}Q${x - r - 2} ${y - r - 12} ${x + 2} ${y - r - 10}Q${x + r + 4} ${y - r - 8} ${x + r + 10} ${y - 6}Q${x} ${y - 16} ${x - r - 6} ${y - 4}Z`, c, { in: F(el(x - 12, y - 25, 9, 6), d) + F(el(x + 14, y - 22, 8, 5), d) + F(el(x + 2, y - 36, 8, 5), d) }) + L(`M${x - r + 5} ${y - 5}Q${x - r + 8} ${y + 20} ${x} ${y + r}`, dk(d, 0.3), 3.5);
const skull = (x, y, r, p) => F(el(x - 3, y + 2, 10, 12), K) + F(el(x + 20, y + 2, 9, 11), K) + F(el(x - 1, y + 2, 4), '#ff4a5a') + F(el(x + 21, y + 2, 4), '#ff4a5a') + F(`M${x + 9} ${y + 12}l5 9h-9Z`, K) + L(`M${x - 4} ${y + 25}H${x + 24}M${x + 3} ${y + 21}v8M${x + 11} ${y + 21}v8M${x + 18} ${y + 21}v8`, K, 3);
const zface = (x, y, r, p) => eye(x - 1, y + 1, 11, { c: '#c01f2e' }) + eye(x + 22, y + 3, 7) + F(p.atk ? el(x + 11, y + 21, 11, 8) : rr(x - 2, y + 16, 25, 8, 4), K) + teeth(x + 1, y + 15, 2, 7, 6, '#ffeeb0') + L(`M${x - 24} ${y - 12}l12 6M${x - 20} ${y - 4}l6 -9`, '#3e6b34', 3.5);
const visor = (g) => (x, y, r) => P(rr(x - 14, y - 16, r + 18, 32, 15), '#26335e') + F(rr(x - 9, y - 11, r + 7, 21, 10), g, 0.9) + F(`M${x - 4} ${y - 9}h12l-9 18h-8Z`, '#fff', 0.6);
const roboF = (g, mad) => (x, y, r, p) => P(rr(x - 18, y - 14, r + 24, 30, 11), '#1d2448') + eyes(x + 11, y, 8.5, { glow: g, mad }) + limb(`M${x - 4} ${y - r + 2}V${y - r - 14}`, '#9aa6c6', 4) + P(el(x - 4, y - r - 17, 6.5), g, { w: 4 });
const orcF = (tusk = '#fff3d6') => (x, y, r, p) => eyes(x + 9, y - 6, 8, { mad: true, c: '#c01f2e' }) + F(p.atk ? el(x + 9, y + 15, 14, 9) : rr(x - 7, y + 11, 32, 8, 4), K) + P(`M${x - 6} ${y + 17}l3 -15l8 13Z`, tusk, { w: 3 }) + P(`M${x + 16} ${y + 17}l8 -15l3 13Z`, tusk, { w: 3 });
const shield = (c, e) => P('M-20 -24Q0 -32 20 -24Q24 12 0 30Q-24 12 -20 -24Z', c, { in: F('M-4 -32h8v64h-8ZM-24 -8h48v8h-48Z', e) });
const horns = (c, big = 1) => (x, y, r) => P(`M${x - r + 4} ${y - 16}Q${x - r - 18 * big} ${y - 24} ${x - r - 8} ${y - 46 * big}Q${x - r + 4} ${y - 30} ${x - 8} ${y - r + 1}Z`, c) + P(`M${x + r - 6} ${y - 18}Q${x + r + 16 * big} ${y - 26} ${x + r + 8} ${y - 46 * big}Q${x + r - 4} ${y - 32} ${x + 10} ${y - r + 1}Z`, c);
const wiz = (c, s) => (x, y, r) => P(`M${x - 24} ${y - 14}Q${x - 22} ${y - 48} ${x - 34} ${y - 66}Q${x + 14} ${y - 62} ${x + 27} ${y - 16}Z`, c, { in: F(`M${x - 30} ${y - 30}H${x + 30}V${y - 20}H${x - 30}Z`, s) }) + P(`M${x - r - 15} ${y - 9}Q${x} ${y - 26} ${x + r + 15} ${y - 11}Q${x} ${y - 1} ${x - r - 15} ${y - 9}Z`, c);
const antenna = (c) => (x, y, r) => limb(`M${x - 12} ${y - r + 3}Q${x - 18} ${y - r - 14} ${x - 26} ${y - r - 16}M${x + 10} ${y - r + 2}Q${x + 14} ${y - r - 16} ${x + 24} ${y - r - 18}`, c, 4) + P(el(x - 27, y - r - 16, 6), '#ffe27a', { w: 4 }) + P(el(x + 25, y - r - 18, 6), '#ffe27a', { w: 4 });
const alienF = (x, y, r, p) => F(el(x - 2, y + 1, 11, 14), K) + F(el(x + 21, y + 1, 10, 13), K) + F(el(x - 5, y - 5, 4), '#fff') + F(el(x + 18, y - 5, 4), '#fff') + (p.atk ? F(el(x + 10, y + 22, 7, 5), K) : L(`M${x + 4} ${y + 21}q6 -4 12 0`, K, 4));
const plates = (c) => (x, t, w, h, p) => P(el(x - w / 2 + 2, t + 9, 15, 13), c) + P(el(x + w / 2 - 2, t + 9, 15, 13), c);
const bossPlates = (c) => (x, t, w, h) => spikes([[x - w / 2 - 4, t - 1, -32], [x + w / 2 + 4, t - 1, 32], [x - w / 2 + 8, t - 5, -12], [x + w / 2 - 8, t - 5, 12]], '#fff0c0', 20) + plates(c)(x, t, w, h);
const pack = (c, fire) => (x, t, w, h, p) => P(rr(x - w / 2 - 14, t + 1, 22, 34, 8), c) + (fire ? F(`M${x - w / 2 - 10} ${t + 36}l7 ${14 + p.sw * 4}l7 ${-14 - p.sw * 4}Z`, '#ff9a1f') : '');
const CLOTH = (b, c = '#ffc93c') => (x, t, w, h) => F(rr(x - w / 2 - 4, t + h - 13, w + 8, 8, 2), b) + F(rr(x - 1, t + h - 15, 12, 12, 3), c);

const orc = (b) => human({ skin: b ? '#c14a3a' : '#7cb84a', shirt: b ? '#4a2f55' : '#8a5a3c', sleeve: b ? '#c14a3a' : '#7cb84a', pants: '#5b3a2c', boots: '#3f2a2a', hr: 28, bw: 62, bh: 52, lw: 17, aw: 16, al: 25, hx: 6, hy: 6, face: orcF(), hat: b ? horns('#fff0c0', 1.1) : (x, y, r) => P(`M${x - 8} ${y - r + 4}Q${x - 18} ${y - r - 26} ${x - 30} ${y - r - 14}Q${x + 2} ${y - r - 36} ${x + 10} ${y - r + 4}Z`, '#33233f'), weapon: W.axe(), body: CLOTH('#2f2233'), front: b ? bossPlates('#8a3fd0') : plates('#8a93ab') });
const gzomb = (b) => human({ skin: b ? '#b07be0' : '#8ccf6a', shirt: b ? '#3b3f66' : '#c05a3a', sleeve: b ? '#b07be0' : '#8ccf6a', pants: '#46507a', boots: '#33304a', hr: 27, bw: 64, bh: 54, lw: 17, aw: 17, al: 28, hx: 7, hy: 7, ear: false, face: zface, hat: b ? (x, y, r) => spikes([[x - 16, y - r + 6, -26], [x - 2, y - r, -4], [x + 14, y - r + 5, 18]], '#ffe27a', 19) : hair('#4a3a55'), body: (x, t, w, h) => F(`M${x - 6} ${t}l10 24l-8 10l12 20h-20Z`, b ? '#ffe27a' : '#8ccf6a', 0.7), front: b ? bossPlates('#5b6488') : undefined, weapon: b ? W.hammer() : P(rr(-7, -52, 14, 70, 6), '#c9ced9') + P(el(0, -56, 17), '#e0453a', { in: F(rr(-10, -60, 20, 7, 2), '#fff') }) });
const amech = (b) => mech({ c: b ? '#7a2fd0' : '#e0453a', d: b ? '#3b1670' : '#7d1230', m: '#8a93ab', g: b ? '#7dff5a' : '#ff5fd0', pilot: (x, y, p) => F(el(x, y + 4, 16, 14), '#7de05a') + F(el(x - 2, y + 2, 5, 7), K) + F(el(x + 10, y + 2, 4.5, 6), K), extra: spikes(b ? [[52, 34, -36], [68, 26, -14], [90, 26, 8], [108, 34, 32]] : [[62, 30, -24], [100, 30, 22]], '#ffe27a', b ? 22 : 15) });

const C = {
  piedra_infantry_p: human({ skin: '#f6bd92', shirt: '#e8923a', sleeve: '#f6bd92', pants: '#f0b084', boots: '#b9713a', body: pelt('#8a4a1c'), face: beard('#7a3d1e'), hat: hair('#7a3d1e'), weapon: W.club() }),
  piedra_archer_p: human({ skin: '#eeb083', shirt: '#3fa9e8', sleeve: '#eeb083', pants: '#e2a276', boots: '#8a5a34', body: pelt('#1f6fb0'), hat: (x, y, r) => hair('#e8692c')(x, y, r) + P(`M${x - 8} ${y - r - 2}q-10 -24 -22 -18q4 16 12 22ZM${x - 6} ${y - r - 2}q0 -26 14 -24q2 14 -4 24Z`, '#e8692c') + limb(`M${x - 13} ${y - r - 4}h14`, '#f7f0dc', 5), weapon: W.spear(), ws: 0.95 }),
  piedra_flyer_p: ptero({ c: '#4fc9a4', k: '#ff7a3c' }),
  piedra_heavy_p: mammoth({ c: '#b0703f', hair: '#7a4322', cloth: '#3f86e8' }),
  piedra_infantry_e: dino({ c: '#6fce3e', stripe: '#2f8f2a', crest: '#ff5a3c' }),
  piedra_archer_e: human({ skin: '#c7a6f0', shirt: '#8f5cd6', pants: '#7a48c0', boots: '#54308f', hr: 34, ear: false, mad: true, hat: (x, y, r) => P(`M${x - r - 14} ${y - 6}Q${x - r - 6} ${y - r - 26} ${x} ${y - r - 26}Q${x + r + 6} ${y - r - 26} ${x + r + 14} ${y - 6}Q${x} ${y - 20} ${x - r - 14} ${y - 6}Z`, '#e23d4d', { in: F(el(x - 16, y - 34, 9, 7), '#fff') + F(el(x + 14, y - 40, 8, 6), '#fff') + F(el(x + 32, y - 18, 7, 6), '#fff') }), gun: (h) => limb('M-4 0H30', '#8a5a34', 7) + P(rr(26, -7, 12, 14, 4), '#c98a4a', { w: 4 }) + (h ? F(el(50, 0, 9), '#a4f58a') : '') }),
  piedra_flyer_e: bat({ c: '#8a4a3a', w: '#c96a4a' }),
  piedra_heavy_e: dino({ c: '#e8683a', big: true, stripe: '#a8321f', spine: '#ffd25a' }),
  piedra_boss: dino({ c: '#c22f4a', big: true, stripe: '#6d1238', spine: '#ffe27a', boss: true, eye: '#ffb400', collar: '#ffc93c' }),

  castillos_infantry_p: human({ skin: '#f6c49c', shirt: '#4a8af0', sleeve: '#c3cbdb', glove: '#8a93ab', pants: '#8a93ab', boots: '#5b6488', body: CLOTH('#7a3f1e'), hat: helm('#c3cbdb', '#ff4a55'), weapon: W.sword(), off: shield('#3f7be8', '#ffe27a') }),
  castillos_archer_p: human({ skin: '#f6c49c', shirt: '#7a4be0', pants: '#5a30b0', boots: '#3b2070', body: CLOTH('#3b2070'), face: beard('#eef2ff'), hat: wiz('#7a4be0', '#ffe27a'), weapon: W.staff('#5ff0ff'), hr: 31 }),
  castillos_flyer_p: dragon({ c: '#4fb8f0', w: '#ffb43c', k: '#ffe27a', b: '#e6f7ff' }),
  castillos_heavy_p: human({ skin: '#dfe6f2', shirt: '#aab4c9', sleeve: '#8a93ab', pants: '#6a7396', boots: '#46507a', hr: 28, bw: 64, bh: 52, lw: 17, aw: 16, al: 24, hx: 5, hy: 5, ear: false, face: (x, y, r) => F(rr(x - 12, y - 6, 38, 11, 5), K) + F(el(x + 4, y - 1, 3.5), '#5ff0ff') + F(el(x + 17, y - 1, 3.5), '#5ff0ff') + L(`M${x + 11} ${y + 8}v14M${x + 3} ${y + 10}v9M${x + 19} ${y + 10}v9`, K, 3), hat: (x, y, r) => P(`M${x - 6} ${y - r + 4}Q${x - 12} ${y - r - 30} ${x - 40} ${y - r - 14}Q${x - 26} ${y - r - 6} ${x - 16} ${y - r + 8}Z`, '#3f7be8'), body: (x, t, w, h) => F(`M${x - 13} ${t}h26v60h-26Z`, '#3f7be8') + F(el(x, t + 24, 9), '#ffe27a'), weapon: W.hammer(), front: plates('#dfe6f2') }),
  castillos_infantry_e: human({ skin: '#f3ecd8', shirt: '#6b4a8f', sleeve: '#f3ecd8', pants: '#e0d6bd', boots: '#5b3a4c', lw: 8, aw: 7, ear: false, face: skull, body: (x, t, w, h) => L(`M${x - 12} ${t + 12}h26M${x - 12} ${t + 22}h26M${x - 10} ${t + 32}h22`, '#f3ecd8', 5), weapon: W.bone() }),
  castillos_archer_e: human({ skin: '#e8443c', shirt: '#5b2348', sleeve: '#e8443c', pants: '#5b2348', boots: '#33142f', mad: true, hat: horns('#ffe9b0', 0.85), weapon: W.staff('#ff8a1f'), body: CLOTH('#33142f') }),
  castillos_flyer_e: ghost({ c: '#dcd0ff', h: '#6a3fb0' }),
  castillos_heavy_e: orc(false), castillos_boss: orc(true),

  actualidad_infantry_p: human({ skin: '#f0b488', shirt: '#33405f', pants: '#2b3350', boots: '#1f2540', body: (x, t, w, h) => F(rr(x - 15, t + 9, 30, 13, 3), '#ffe27a') + CLOTH('#141833')(x, t, w, h), hat: (x, y, r) => P(`M${x - r - 4} ${y - 7}Q${x - r - 4} ${y - r - 12} ${x + 2} ${y - r - 12}Q${x + r + 6} ${y - r - 8} ${x + r + 4} ${y - 8}Q${x} ${y - 19} ${x - r - 4} ${y - 7}Z`, '#33405f') + P(`M${x + 2} ${y - 13}Q${x + r} ${y - 18} ${x + r + 14} ${y - 5}Q${x + 20} ${y - 5} ${x + 2} ${y - 9}Z`, '#1f2540', { w: 4 }) + P(el(x + 8, y - 26, 7), '#ffc93c', { w: 3.5 }), weapon: W.baton(), off: P(rr(-20, -36, 38, 66, 10), '#8fd4f5', { in: F('M-14 -36h12l-14 66h-10Z', '#fff', 0.6) + F(rr(-20, -6, 38, 13, 0), '#33405f') }) }),
  actualidad_archer_p: human({ skin: '#e2a276', shirt: '#7a9a4a', pants: '#6a7f42', boots: '#4a3a2c', body: (x, t, w, h) => F(rr(x - 21, t + 14, 42, 8, 2), '#4f6a30') + CLOTH('#4a3a2c')(x, t, w, h), hat: army('#7a9a4a', '#4f6a30'), back: pack('#5a7238'), gun: (h) => gun('#4a5270', '#2f3654', h) }),
  actualidad_flyer_p: drone({ c: '#4a8af0', d: '#ffc93c', e: '#ffb02e' }),
  actualidad_heavy_p: tank({ c: '#7fa648', d: '#557a2c', star: '#fff' }),
  actualidad_infantry_e: human({ skin: '#93d36c', shirt: '#7d6ad0', sleeve: '#93d36c', pants: '#46507a', boots: '#33304a', face: zface, hat: hair('#54433f'), body: (x, t) => F(`M${x + 2} ${t}l9 14l-7 9l12 26h14V${t}Z`, '#93d36c', 0.55), weapon: '', al: 26 }),
  actualidad_archer_e: human({ skin: '#7cc26a', shirt: '#d0563a', pants: '#5b4a3f', boots: '#33304a', face: zface, hat: (x, y, r) => P(`M${x - r - 3} ${y - 8}Q${x} ${y - 20} ${x + r + 3} ${y - 9}L${x + r - 1} ${y - 21}Q${x} ${y - 32} ${x - r + 1} ${y - 20}Z`, '#e0453a') + hair('#33233f', `M${x - r + 4} ${y - 20}Q${x - 8} ${y - r - 16} ${x + r - 6} ${y - 22}Q${x} ${y - 32} ${x - r + 4} ${y - 20}Z`)(x, y, r), gun: (h) => gun('#66705a', '#e0453a', h, { big: true }), body: CLOTH('#33304a') }),
  actualidad_flyer_e: bat({ c: '#7a5cc0', w: '#4f3a8f' }),
  actualidad_heavy_e: gzomb(false), actualidad_boss: gzomb(true),

  futuro_infantry_p: human({ skin: '#eef3ff', shirt: '#eef3ff', pants: '#cfd8ee', boots: '#ff8a1f', glove: '#ff8a1f', ear: false, face: visor('#ffb43c'), body: (x, t, w, h) => F(rr(x - 10, t + 12, 22, 13, 4), '#3f7be8') + F(el(x - 3, t + 18, 3), '#ff4a55') + F(el(x + 5, t + 18, 3), '#a4f58a'), back: pack('#aab4d0', true), weapon: W.laser('#3fd8ff') }),
  futuro_archer_p: human({ skin: '#56b8f5', headPath: (x, y, r) => rr(x - r, y - r + 5, r * 2, r * 1.8, 14), shirt: '#56b8f5', sleeve: '#9aa6c6', glove: '#33405f', pants: '#9aa6c6', boots: '#33405f', ear: false, face: roboF('#5ff0ff'), body: (x, t) => F(el(x + 2, t + 20, 9), '#5ff0ff'), gun: (h) => gun('#eef3ff', '#3f7be8', h, { fx: '#5ff0ff' }) }),
  futuro_flyer_p: ufo({ c: '#eef3ff', d: '#3f7be8', g: '#5ff0ff', pilot: G(P(el(0, 0, 19, 17), '#f6bd92') + eyes(6, 0, 6) + P('M-20 -4Q-18 -24 2 -22Q20 -20 19 -6Q0 -14 -20 -4Z', '#ff8a1f'), at(85, 68)) }),
  futuro_heavy_p: mech({ c: '#3f8af0', d: '#ffc93c', m: '#aab4d0', g: '#5ff0ff', pilot: (x, y, p) => F(el(x, y + 6, 15, 13), '#f6bd92') + F(el(x + 1, y + 4, 3, 4), K) + F(el(x + 11, y + 4, 3, 4), K) + F(`M${x - 16} ${y + 2}Q${x} ${y - 16} ${x + 16} ${y + 1}Q${x} ${y - 5} ${x - 16} ${y + 2}Z`, '#ff8a1f') }),
  futuro_infantry_e: human({ skin: '#7de05a', shirt: '#7a2fd0', sleeve: '#7de05a', pants: '#54208f', boots: '#33145c', headPath: (x, y, r) => `M${x - r} ${y - 6}Q${x - r} ${y - r - 6} ${x + 2} ${y - r - 6}Q${x + r + 4} ${y - r - 4} ${x + r + 2} ${y - 4}Q${x + r - 6} ${y + r} ${x + 6} ${y + r}Q${x - r + 6} ${y + r - 4} ${x - r} ${y - 6}Z`, ear: false, face: alienF, hat: antenna('#7de05a'), weapon: W.laser('#ff4fc0'), body: CLOTH('#33145c', '#7dff5a') }),
  futuro_archer_e: human({ skin: '#ff6fae', headPath: (x, y, r) => rr(x - r, y - r + 5, r * 2, r * 1.8, 14), shirt: '#e0458f', sleeve: '#8a7aa8', glove: '#4a2050', pants: '#8a7aa8', boots: '#4a2050', ear: false, face: roboF('#ff4a5a', true), body: (x, t) => F(el(x + 2, t + 20, 9), '#ffe27a'), gun: (h) => gun('#5b3a80', '#ff4a5a', h, { fx: '#ff5fd0' }) }),
  futuro_flyer_e: jelly({ c: '#c65cf0', d: '#ff8ad0' }),
  futuro_heavy_e: amech(false), futuro_boss: amech(true),
};

(async () => {
  const b = await chromium.launch(); const names = Object.keys(C).filter((n) => !ONLY || new RegExp(ONLY).test(n)); const metaP = path.join(__dirname, '../../src/game/units.json'); const meta = ONLY && fs.existsSync(metaP) ? JSON.parse(fs.readFileSync(metaP)) : {};
  await Promise.all([0, 1, 2, 3].map(async (k) => { const pg = await b.newPage(); for (const n of names.filter((_, i) => i % 4 === k)) {
    const boss = n.endsWith('_boss'), S = boss ? 400 : 200, cols = boss ? 4 : 16, rows = boss ? 4 : 1; id = 0;
    // margen para armas levantadas: el dibujo de 168 se encoge un poco dentro del cuadro
    const cells = Array.from({ length: 16 }, (_, i) => `<svg x="${(i % cols) * S}" y="${Math.floor(i / cols) * S}" width="${S}" height="${S}" viewBox="-10 -26 188 188">${C[n](i)}</svg>`).join('').replace(/"c(\d+)"/g, `"${n}$1"`).replace(/#c(\d+)\)/g, `#${n}$1)`);
    const r = await pg.evaluate(async ([svg, w, h, S]) => { const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await im.decode(); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, S, S).data; let t = S, m = 0, l = S, q = 0; for (let y = 0; y < S; y++) for (let i = 0; i < S; i++) if (d[(y * S + i) * 4 + 3] > 90) { t = Math.min(t, y); m = Math.max(m, y); l = Math.min(l, i); q = Math.max(q, i); } return { url: c.toDataURL('image/webp', 0.9), t: t / S, m: m / S }; }, [`<svg xmlns="http://www.w3.org/2000/svg" width="${cols * S}" height="${rows * S}">${cells}</svg>`, cols * S, rows * S, S]);
    fs.writeFileSync(`${OUT}/${n}.webp`, Buffer.from(r.url.split(',')[1], 'base64')); if (!boss) meta[n] = { h: +(r.m - r.t).toFixed(3), cx: 0.5, by: +Math.min(0.98, r.m).toFixed(3) };
  } }));
  fs.writeFileSync(metaP, JSON.stringify(Object.fromEntries(Object.entries(meta).sort()))); await b.close(); console.log(names.length, 'personajes');
})();
