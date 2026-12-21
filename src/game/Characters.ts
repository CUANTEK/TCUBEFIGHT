import Phaser from 'phaser';
import { ERAS, Era, KIND_COLORS, UnitKind } from '../data';

/**
 * Personajes cartoon dibujados con curvas suaves (Catmull-Rom cerradas),
 * sombreado cel, contorno grueso y caras expresivas. Todos miran a la derecha;
 * los enemigos se voltean en el juego.
 */

export const UNIT_SIZE = 128;
const INK = 0x1a1a2e;
const SKIN = 0xffc9a0;
const BLUSH = 0xff8a9a;

type G = Phaser.GameObjects.Graphics;
type P = [number, number];
type V = Phaser.Math.Vector2;

// ---------------------------------------------------------------- utilidades de color
function mix(a: number, b: number, t: number): number {
  const ca = Phaser.Display.Color.IntegerToColor(a);
  const cb = Phaser.Display.Color.IntegerToColor(b);
  return Phaser.Display.Color.GetColor(
    ca.red + (cb.red - ca.red) * t,
    ca.green + (cb.green - ca.green) * t,
    ca.blue + (cb.blue - ca.blue) * t,
  );
}
const dark = (c: number, t = 0.3) => mix(c, 0x000000, t);
const light = (c: number, t = 0.35) => mix(c, 0xffffff, t);

// ---------------------------------------------------------------- formas suaves
function smooth(pts: P[], seg = 10): V[] {
  const out: V[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < seg; s++) {
      const t = s / seg;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push(new Phaser.Math.Vector2(f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])));
    }
  }
  return out;
}

function transform(pts: P[], k: number, dx: number, dy: number): P[] {
  let cx = 0;
  let cy = 0;
  for (const [x, y] of pts) {
    cx += x;
    cy += y;
  }
  cx /= pts.length;
  cy /= pts.length;
  return pts.map(([x, y]) => [cx + (x - cx) * k + dx, cy + (y - cy) * k + dy]);
}

/** Forma rellena con sombra inferior, brillo y contorno. */
function shape(g: G, pts: P[], fill: number, opts: { stroke?: number; shade?: boolean; shine?: boolean } = {}) {
  const { stroke = 4.5, shade = true, shine = true } = opts;
  const base = smooth(pts);
  g.fillStyle(shade ? dark(fill, 0.28) : fill, 1);
  g.fillPoints(base, true);
  if (shade) {
    g.fillStyle(fill, 1);
    g.fillPoints(smooth(transform(pts, 0.86, -2, -3)), true);
  }
  if (shine) {
    g.fillStyle(0xffffff, 0.35);
    g.fillPoints(smooth(transform(pts, 0.32, -6, -9)), true);
  }
  if (stroke > 0) {
    g.lineStyle(stroke, INK, 1);
    g.strokePoints(base, true, true);
  }
}

/** Puntos de una elipse (opcionalmente deformada). */
function oval(cx: number, cy: number, rx: number, ry: number, n = 10, warp?: (a: number) => number): P[] {
  const pts: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = warp ? warp(a) : 1;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return pts;
}

function blob(g: G, cx: number, cy: number, rx: number, ry: number, fill: number, opts?: Parameters<typeof shape>[3]) {
  shape(g, oval(cx, cy, rx, ry), fill, opts);
}

/** Extremidad gruesa con puntas redondas. */
function limb(g: G, x1: number, y1: number, x2: number, y2: number, w: number, color: number) {
  g.lineStyle(w + 8, INK, 1);
  g.lineBetween(x1, y1, x2, y2);
  g.fillStyle(INK, 1);
  g.fillCircle(x1, y1, (w + 8) / 2);
  g.fillCircle(x2, y2, (w + 8) / 2);
  g.lineStyle(w, color, 1);
  g.lineBetween(x1, y1, x2, y2);
  g.fillStyle(color, 1);
  g.fillCircle(x1, y1, w / 2);
  g.fillCircle(x2, y2, w / 2);
}

function ball(g: G, x: number, y: number, r: number, fill: number, stroke = 4) {
  g.fillStyle(dark(fill, 0.25), 1);
  g.fillCircle(x, y, r);
  g.fillStyle(fill, 1);
  g.fillCircle(x - r * 0.12, y - r * 0.14, r * 0.82);
  g.fillStyle(0xffffff, 0.5);
  g.fillCircle(x - r * 0.38, y - r * 0.4, r * 0.25);
  g.lineStyle(stroke, INK, 1);
  g.strokeCircle(x, y, r);
}

function shadow(g: G, cx: number, w: number) {
  g.fillStyle(0x000000, 0.22);
  g.fillEllipse(cx, 122, w, 9);
}

// ---------------------------------------------------------------- caras
type Face = 'cute' | 'angry' | 'zombie' | 'robot' | 'alien' | 'beast';

function eye(g: G, x: number, y: number, rx: number, ry: number, iris: number, lookX = 2) {
  g.fillStyle(0xffffff, 1);
  g.fillEllipse(x, y, rx * 2, ry * 2);
  g.lineStyle(3, INK, 1);
  g.strokeEllipse(x, y, rx * 2, ry * 2);
  g.fillStyle(iris, 1);
  g.fillEllipse(x + lookX, y + 1, rx * 1.15, ry * 1.25);
  g.fillStyle(INK, 1);
  g.fillEllipse(x + lookX + 0.5, y + 1.5, rx * 0.6, ry * 0.7);
  g.fillStyle(0xffffff, 1);
  g.fillCircle(x + lookX - rx * 0.25, y - ry * 0.3, Math.max(1.6, rx * 0.28));
  g.fillCircle(x + lookX + rx * 0.3, y + ry * 0.35, Math.max(1, rx * 0.13));
}

function face(g: G, cx: number, cy: number, type: Face, skin: number, s = 1) {
  if (type === 'cute') {
    eye(g, cx - 2 * s, cy, 6 * s, 8 * s, 0x3d2b1f);
    eye(g, cx + 14 * s, cy, 6 * s, 8 * s, 0x3d2b1f);
    g.fillStyle(BLUSH, 0.6);
    g.fillEllipse(cx - 10 * s, cy + 11 * s, 9 * s, 5 * s);
    g.fillEllipse(cx + 22 * s, cy + 11 * s, 9 * s, 5 * s);
    g.lineStyle(3, INK, 1);
    g.beginPath();
    g.arc(cx + 7 * s, cy + 10 * s, 5 * s, 0.25, Math.PI - 0.25);
    g.strokePath();
    return;
  }
  if (type === 'angry' || type === 'beast') {
    eye(g, cx - 2 * s, cy, 6 * s, 7 * s, 0xffd400, 2);
    eye(g, cx + 14 * s, cy, 6 * s, 7 * s, 0xffd400, 2);
    // párpados enojados
    g.fillStyle(skin, 1);
    g.fillTriangle(cx - 10 * s, cy - 9 * s, cx + 5 * s, cy - 9 * s, cx + 5 * s, cy - 2 * s);
    g.fillTriangle(cx + 6 * s, cy - 9 * s, cx + 22 * s, cy - 9 * s, cx + 6 * s, cy - 2 * s);
    g.lineStyle(4, INK, 1);
    g.lineBetween(cx - 10 * s, cy - 9 * s, cx + 5 * s, cy - 2 * s);
    g.lineBetween(cx + 22 * s, cy - 9 * s, cx + 7 * s, cy - 2 * s);
    // boca con dientes
    g.fillStyle(0x5a0f1e, 1);
    g.fillEllipse(cx + 7 * s, cy + 13 * s, 18 * s, 9 * s);
    g.lineStyle(3, INK, 1);
    g.strokeEllipse(cx + 7 * s, cy + 13 * s, 18 * s, 9 * s);
    g.fillStyle(0xffffff, 1);
    for (const dx of [-5, 0, 5]) g.fillTriangle(cx + (7 + dx - 2.5) * s, cy + 9 * s, cx + (7 + dx + 2.5) * s, cy + 9 * s, cx + (7 + dx) * s, cy + 14 * s);
    return;
  }
  if (type === 'zombie') {
    eye(g, cx - 2 * s, cy - 1, 7 * s, 8 * s, 0xc6ff00, 1);
    eye(g, cx + 14 * s, cy + 1, 4 * s, 5 * s, 0xc6ff00, 1);
    g.lineStyle(3, INK, 1);
    g.lineBetween(cx - 12 * s, cy - 14 * s, cx - 4 * s, cy - 6 * s);
    g.lineBetween(cx - 11 * s, cy - 8 * s, cx - 5 * s, cy - 12 * s);
    g.fillStyle(0x3a0d1a, 1);
    g.fillRoundedRect(cx, cy + 9 * s, 16 * s, 9 * s, 4);
    g.strokeRoundedRect(cx, cy + 9 * s, 16 * s, 9 * s, 4);
    g.fillStyle(0xfffde7, 1);
    g.fillRect(cx + 3 * s, cy + 9 * s, 4 * s, 4 * s);
    g.fillRect(cx + 10 * s, cy + 9 * s, 4 * s, 3 * s);
    return;
  }
  if (type === 'robot') {
    g.fillStyle(INK, 1);
    g.fillRoundedRect(cx - 12 * s, cy - 8 * s, 34 * s, 16 * s, 8 * s);
    g.fillStyle(0x00e5ff, 1);
    g.fillRoundedRect(cx - 9 * s, cy - 5 * s, 28 * s, 10 * s, 5 * s);
    g.fillStyle(0xffffff, 0.9);
    g.fillEllipse(cx - 1 * s, cy, 7 * s, 6 * s);
    g.fillEllipse(cx + 12 * s, cy, 7 * s, 6 * s);
    g.lineStyle(3, INK, 1);
    g.lineBetween(cx + 1 * s, cy + 13 * s, cx + 15 * s, cy + 13 * s);
    return;
  }
  // alien: un ojo enorme
  eye(g, cx + 6 * s, cy, 11 * s, 12 * s, 0xff1744, 3);
  g.lineStyle(4, INK, 1);
  g.lineBetween(cx - 6 * s, cy - 14 * s, cx + 18 * s, cy - 8 * s);
  g.beginPath();
  g.arc(cx + 8 * s, cy + 22 * s, 6 * s, Math.PI + 0.4, -0.4);
  g.strokePath();
}

// ---------------------------------------------------------------- humanoide chibi
interface Chibi {
  skin: number;
  outfit: number;
  face: Face;
  scale?: number;
  legs?: number;
  back?: (g: G) => void; // capa, carcaj, cola (detrás de todo)
  torso?: (g: G) => void; // detalles sobre el cuerpo
  hat?: (g: G) => void; // sobre la cabeza
  weapon?: (g: G) => void; // en la mano delantera
  headShape?: P[];
  hand?: [number, number];
  noArms?: boolean;
}

const CX = 58;
const HEAD_Y = 52;
const BODY_Y = 92;

function chibi(g: G, o: Chibi) {
  shadow(g, CX, 64);
  o.back?.(g);
  const legC = o.legs ?? dark(o.outfit, 0.35);
  // brazo trasero
  if (!o.noArms) {
    limb(g, CX - 12, BODY_Y - 8, CX - 22, BODY_Y + 8, 8, dark(o.outfit, 0.15));
    ball(g, CX - 23, BODY_Y + 10, 6, o.skin, 3);
  }
  // piernas y pies
  limb(g, CX - 9, BODY_Y + 10, CX - 11, 114, 10, legC);
  limb(g, CX + 9, BODY_Y + 10, CX + 11, 114, 10, legC);
  blob(g, CX - 9, 116, 10, 6, 0x4e342e, { stroke: 3.5 });
  blob(g, CX + 14, 116, 10, 6, 0x4e342e, { stroke: 3.5 });
  // cuerpo en forma de pera
  shape(g, [
    [CX - 14, BODY_Y - 16],
    [CX + 14, BODY_Y - 16],
    [CX + 22, BODY_Y + 4],
    [CX + 16, BODY_Y + 18],
    [CX - 16, BODY_Y + 18],
    [CX - 22, BODY_Y + 4],
  ], o.outfit);
  o.torso?.(g);
  // cabeza grande
  shape(g, o.headShape ?? oval(CX + 4, HEAD_Y, 29, 26, 10), o.skin);
  face(g, CX + 6, HEAD_Y + 2, o.face, o.skin);
  o.hat?.(g);
  // brazo delantero con mano
  const [hx, hy] = o.hand ?? [CX + 26, BODY_Y + 2];
  if (!o.noArms) limb(g, CX + 10, BODY_Y - 8, hx - 2, hy - 1, 8, o.outfit);
  o.weapon?.(g);
  if (!o.noArms) ball(g, hx, hy, 6.5, o.skin, 3);
}

// ---------------------------------------------------------------- armas y accesorios
function club(g: G) {
  limb(g, CX + 26, BODY_Y + 4, CX + 44, BODY_Y - 26, 7, 0x8d5524);
  blob(g, CX + 47, BODY_Y - 34, 12, 14, 0xa0522d);
  g.fillStyle(0x6d3b14, 1);
  g.fillCircle(CX + 44, BODY_Y - 36, 2.5);
  g.fillCircle(CX + 50, BODY_Y - 29, 2);
}
function sword(g: G, blade = 0xe3eef5, glow = false) {
  if (glow) {
    g.lineStyle(16, blade, 0.3);
    g.lineBetween(CX + 30, BODY_Y - 6, CX + 54, BODY_Y - 50);
  }
  shape(g, [[CX + 27, BODY_Y - 4], [CX + 33, BODY_Y - 8], [CX + 58, BODY_Y - 52], [CX + 50, BODY_Y - 48]], blade, { stroke: 3.5, shade: false });
  limb(g, CX + 20, BODY_Y - 2, CX + 34, BODY_Y + 6, 5, 0xd4a017);
}
function bow(g: G) {
  g.lineStyle(10, INK, 1);
  g.beginPath();
  g.arc(CX + 22, BODY_Y - 4, 30, -1.25, 1.25);
  g.strokePath();
  g.lineStyle(5, 0x9c5a24, 1);
  g.beginPath();
  g.arc(CX + 22, BODY_Y - 4, 30, -1.25, 1.25);
  g.strokePath();
  g.lineStyle(2, 0xffffff, 1);
  g.lineBetween(CX + 31, BODY_Y - 33, CX + 31, BODY_Y + 25);
  limb(g, CX + 12, BODY_Y - 2, CX + 50, BODY_Y - 2, 2, 0x8d6e63);
  g.fillStyle(0xb0bec5, 1);
  g.fillTriangle(CX + 50, BODY_Y - 7, CX + 60, BODY_Y - 2, CX + 50, BODY_Y + 3);
}
function sling(g: G) {
  limb(g, CX + 26, BODY_Y + 2, CX + 42, BODY_Y - 30, 2, 0x8d6e63);
  ball(g, CX + 44, BODY_Y - 34, 7, 0x9e9e9e, 3);
}
function rifle(g: G, color = 0x37474f, long = false) {
  const L = long ? 64 : 50;
  shape(g, [[CX + 4, BODY_Y - 6], [CX + L, BODY_Y - 12], [CX + L, BODY_Y - 5], [CX + 18, BODY_Y + 2], [CX + 6, BODY_Y + 8]], color, { stroke: 3.5 });
  if (long) blob(g, CX + 30, BODY_Y - 16, 9, 4, 0x263238, { stroke: 3 });
}
function laserGun(g: G) {
  shape(g, [[CX + 6, BODY_Y - 8], [CX + 58, BODY_Y - 12], [CX + 62, BODY_Y - 6], [CX + 20, BODY_Y + 4], [CX + 8, BODY_Y + 6]], 0xd500f9, { stroke: 3.5 });
  g.fillStyle(0x00e5ff, 1);
  g.fillCircle(CX + 62, BODY_Y - 9, 5);
  g.fillStyle(0xffffff, 0.8);
  g.fillCircle(CX + 61, BODY_Y - 10, 2);
}
function spikyHair(g: G, color: number) {
  const pts: P[] = [];
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + (i / 8) * Math.PI;
    const r = i % 2 ? 36 : 27;
    pts.push([CX + 4 + Math.cos(a) * r, HEAD_Y - 6 + Math.sin(a) * r * 0.8]);
  }
  pts.push([CX + 28, HEAD_Y - 6], [CX - 20, HEAD_Y - 6]);
  shape(g, pts, color, { stroke: 4 });
}
function helmet(g: G, color: number, plume?: number) {
  if (plume) blob(g, CX - 6, HEAD_Y - 32, 16, 9, plume);
  shape(g, [
    [CX - 26, HEAD_Y - 2],
    [CX - 22, HEAD_Y - 22],
    [CX + 4, HEAD_Y - 32],
    [CX + 30, HEAD_Y - 22],
    [CX + 34, HEAD_Y - 2],
    [CX + 4, HEAD_Y - 10],
  ], color);
}
function hood(g: G, color: number) {
  shape(g, [
    [CX - 28, HEAD_Y + 10],
    [CX - 26, HEAD_Y - 18],
    [CX + 2, HEAD_Y - 34],
    [CX + 28, HEAD_Y - 22],
    [CX + 20, HEAD_Y - 12],
    [CX - 6, HEAD_Y - 14],
    [CX - 12, HEAD_Y + 4],
  ], color);
}
function horns(g: G, color = 0xfff3e0) {
  shape(g, [[CX - 16, HEAD_Y - 18], [CX - 26, HEAD_Y - 40], [CX - 6, HEAD_Y - 24]], color, { stroke: 3.5, shade: false });
  shape(g, [[CX + 16, HEAD_Y - 22], [CX + 26, HEAD_Y - 44], [CX + 28, HEAD_Y - 18]], color, { stroke: 3.5, shade: false });
}
function antenna(g: G) {
  limb(g, CX + 4, HEAD_Y - 24, CX + 10, HEAD_Y - 40, 3, 0x9e9e9e);
  ball(g, CX + 11, HEAD_Y - 43, 5, 0xff1744, 3);
}
function emblem(g: G, color: number) {
  shape(g, [[CX - 8, BODY_Y - 8], [CX + 10, BODY_Y - 8], [CX + 10, BODY_Y + 4], [CX + 1, BODY_Y + 12], [CX - 8, BODY_Y + 4]], color, { stroke: 3 });
}
function spots(g: G, color: number) {
  g.fillStyle(color, 1);
  for (const [x, y, r] of [[-8, -6, 3.5], [8, -2, 3], [-2, 8, 3], [12, 10, 2.5], [-12, 6, 2.5]]) g.fillCircle(CX + x, BODY_Y + y, r);
}

// ---------------------------------------------------------------- criaturas
function wing(g: G, x: number, y: number, span: number, up: number, color: number, style: 'feather' | 'bat' | 'skin') {
  const pts: P[] = [[x, y], [x - span * 0.2, y - up * 0.7], [x - span * 0.5, y - up]];
  if (style === 'feather') pts.push([x - span, y - up * 0.6], [x - span * 0.85, y - up * 0.2], [x - span * 0.7, y - up * 0.3], [x - span * 0.55, y + 2]);
  else if (style === 'bat') pts.push([x - span, y - up * 0.3], [x - span * 0.75, y - up * 0.1], [x - span * 0.6, y - up * 0.25], [x - span * 0.4, y + 4]);
  else pts.push([x - span, y - up * 0.2], [x - span * 0.4, y + 8]);
  shape(g, pts, color, { stroke: 4 });
}

function flyerBody(g: G, body: number, belly: number, wingC: number, style: 'feather' | 'bat' | 'skin', headFn: (g: G) => void) {
  g.fillStyle(0x000000, 0.18);
  g.fillEllipse(60, 122, 40, 6);
  wing(g, 58, 58, 52, 44, dark(wingC, 0.2), style);
  blob(g, 56, 66, 26, 20, body);
  blob(g, 60, 72, 14, 10, belly, { stroke: 0, shade: false, shine: false });
  headFn(g);
  wing(g, 50, 62, 44, 34, wingC, style);
  limb(g, 50, 84, 48, 94, 4, 0xffb300);
  limb(g, 62, 84, 64, 94, 4, 0xffb300);
}

function beakHead(g: G, color: number, beak: number, crest?: number) {
  if (crest) shape(g, [[76, 40], [56, 20], [70, 34]], crest, { stroke: 3.5 });
  blob(g, 80, 48, 17, 15, color);
  shape(g, [[92, 44], [118, 52], [92, 58]], beak, { stroke: 3.5 });
  eye(g, 82, 44, 5, 6, 0x3d2b1f);
}

function snoutHead(g: G, color: number, angry: boolean) {
  blob(g, 80, 50, 19, 16, color);
  blob(g, 96, 56, 10, 7, light(color, 0.15));
  if (angry) face(g, 74, 46, 'beast', color, 0.7);
  else eye(g, 82, 46, 5, 6, 0x3d2b1f);
}

function batHead(g: G, color: number) {
  shape(g, [[66, 40], [64, 22], [76, 34]], color, { stroke: 3.5 });
  shape(g, [[86, 34], [94, 18], [94, 38]], color, { stroke: 3.5 });
  blob(g, 80, 50, 18, 15, color);
  face(g, 74, 48, 'angry', color, 0.7);
}

/** Bestia de cuatro patas (mamut, raptor, T-Rex, troll grande). */
function beast(g: G, o: { body: number; belly?: number; head: (g: G) => void; tail?: boolean; fur?: boolean; big?: boolean }) {
  shadow(g, 60, 90);
  const legC = dark(o.body, 0.25);
  if (o.tail) shape(g, [[26, 80], [2, 64], [8, 84], [30, 96]], o.body);
  limb(g, 36, 94, 34, 114, 14, legC);
  limb(g, 76, 94, 78, 114, 14, legC);
  shape(g, oval(56, 82, 40, 28, 12, (a) => (o.fur ? 1 + 0.06 * Math.sin(a * 9) : 1)), o.body);
  if (o.belly) blob(g, 62, 94, 20, 10, o.belly, { stroke: 0, shade: false, shine: false });
  limb(g, 46, 98, 44, 116, 15, o.body);
  limb(g, 88, 98, 90, 116, 15, o.body);
  blob(g, 44, 118, 11, 5, dark(o.body, 0.45), { stroke: 3 });
  blob(g, 92, 118, 11, 5, dark(o.body, 0.45), { stroke: 3 });
  o.head(g);
}

// ---------------------------------------------------------------- vehículos
function tank(g: G, color: number) {
  shadow(g, 60, 110);
  shape(g, [[6, 98], [114, 98], [106, 120], [14, 120]], 0x37474f);
  for (const x of [22, 42, 62, 82, 100]) ball(g, x, 109, 7, 0x78909c, 3);
  shape(g, [[12, 98], [16, 76], [106, 76], [110, 98]], color);
  limb(g, 70, 64, 124, 60, 9, dark(color, 0.35));
  shape(g, oval(58, 68, 30, 18, 10), light(color, 0.1));
  g.fillStyle(0xffffff, 1);
  g.fillCircle(46, 68, 6);
  g.fillStyle(INK, 1);
  g.fillCircle(46, 68, 3);
  ball(g, 40, 50, 6, 0x37474f, 3);
}

function heli(g: G, color: number) {
  g.fillStyle(0x000000, 0.18);
  g.fillEllipse(60, 122, 50, 6);
  limb(g, 4, 62, 40, 66, 7, dark(color, 0.2));
  blob(g, 6, 58, 7, 12, 0x90a4ae, { stroke: 3 });
  shape(g, oval(62, 66, 36, 24, 12, (a) => (Math.cos(a) > 0 ? 1.05 : 0.95)), color);
  shape(g, [[66, 52], [92, 56], [96, 70], [70, 70]], 0x9be7ff, { stroke: 3.5, shade: false });
  limb(g, 40, 96, 90, 96, 4, 0x37474f);
  limb(g, 50, 88, 48, 96, 3, 0x37474f);
  limb(g, 78, 88, 80, 96, 3, 0x37474f);
  limb(g, 62, 42, 62, 34, 5, 0x37474f);
  limb(g, 8, 32, 116, 32, 4, 0x546e7a);
}

function drone(g: G, color: number) {
  g.fillStyle(0x000000, 0.18);
  g.fillEllipse(60, 122, 46, 6);
  for (const x of [22, 98]) {
    limb(g, 60, 62, x, 46, 5, 0x546e7a);
    g.lineStyle(8, INK, 1);
    g.strokeEllipse(x, 42, 40, 10);
    g.lineStyle(4, 0x00e5ff, 1);
    g.strokeEllipse(x, 42, 40, 10);
  }
  shape(g, oval(60, 66, 30, 20, 12), color);
  face(g, 54, 64, 'robot', color, 0.8);
  ball(g, 60, 92, 7, 0x00e5ff, 3);
}

function saucer(g: G, color: number) {
  g.fillStyle(0x76ff03, 0.25);
  g.fillTriangle(40, 76, 80, 76, 96, 122);
  g.fillTriangle(40, 76, 24, 122, 96, 122);
  blob(g, 60, 52, 22, 20, 0x9be7ff, { shade: false });
  blob(g, 60, 56, 13, 12, 0x76ff03);
  eye(g, 62, 54, 6, 7, 0xff1744, 1);
  shape(g, oval(60, 70, 54, 14, 12), color);
  for (const x of [22, 44, 66, 88]) ball(g, x + 4, 72, 4, 0xffeb3b, 2.5);
}

function mecha(g: G, color: number, enemy: boolean) {
  shadow(g, 60, 90);
  limb(g, 40, 94, 36, 114, 14, 0x455a64);
  limb(g, 78, 94, 82, 114, 14, 0x455a64);
  blob(g, 34, 117, 14, 6, 0x263238, { stroke: 3 });
  blob(g, 86, 117, 14, 6, 0x263238, { stroke: 3 });
  shape(g, [[22, 50], [98, 50], [106, 80], [92, 100], [28, 100], [14, 80]], color);
  shape(g, oval(60, 50, 22, 16, 10), light(color, 0.15));
  face(g, 54, 48, enemy ? 'alien' : 'robot', color, 0.8);
  ball(g, 60, 80, 8, enemy ? 0xff1744 : 0x00e5ff, 3);
  limb(g, 94, 70, 124, 66, 10, 0x37474f);
  ball(g, 22, 68, 11, dark(color, 0.2), 3.5);
}

// ---------------------------------------------------------------- diseños por época
type Drawer = (g: G) => void;

function designs(era: Era, kind: UnitKind, enemy: boolean): Drawer {
  const ei = ERAS.indexOf(era);
  const kc = KIND_COLORS[kind];
  const ec = era.enemyBody[kind];

  if (!enemy) {
    // ---------------- JUGADOR ----------------
    if (kind === 'infantry') {
      if (ei === 0) return (g) => chibi(g, { skin: SKIN, outfit: kc, face: 'cute', torso: (g) => spots(g, dark(kc, 0.45)), hat: (g) => spikyHair(g, 0x5d3a1a), weapon: club, legs: SKIN });
      if (ei === 1) return (g) => chibi(g, { skin: SKIN, outfit: 0xb0bec5, face: 'cute', torso: (g) => emblem(g, kc), hat: (g) => helmet(g, 0xcfd8dc, kc), weapon: (g) => sword(g) });
      if (ei === 2) return (g) => chibi(g, { skin: SKIN, outfit: 0x6b8e23, face: 'cute', torso: (g) => emblem(g, kc), hat: (g) => helmet(g, 0x556b2f), weapon: (g) => rifle(g), legs: 0x4e5d2a });
      return (g) => chibi(g, { skin: 0xcfd8dc, outfit: 0xeceff1, face: 'robot', torso: (g) => emblem(g, kc), hat: antenna, weapon: (g) => sword(g, kc, true), legs: 0x90a4ae });
    }
    if (kind === 'archer') {
      if (ei === 0) return (g) => chibi(g, { skin: SKIN, outfit: kc, face: 'cute', hat: (g) => { spikyHair(g, 0x3e2723); limb(g, CX - 24, HEAD_Y - 12, CX + 32, HEAD_Y - 14, 5, 0xff4d5e); }, weapon: sling, legs: SKIN });
      if (ei === 1) return (g) => chibi(g, { skin: SKIN, outfit: kc, face: 'cute', back: (g) => shape(g, [[CX - 26, BODY_Y - 30], [CX - 16, BODY_Y - 34], [CX - 6, BODY_Y + 4], [CX - 16, BODY_Y + 6]], 0x8d6e63, { stroke: 3.5 }), hat: (g) => hood(g, dark(kc, 0.15)), weapon: bow });
      if (ei === 2) return (g) => chibi(g, { skin: SKIN, outfit: 0x455a64, face: 'cute', torso: (g) => emblem(g, kc), hat: (g) => shape(g, [[CX - 24, HEAD_Y - 8], [CX - 18, HEAD_Y - 26], [CX + 18, HEAD_Y - 28], [CX + 26, HEAD_Y - 14], [CX + 44, HEAD_Y - 12], [CX + 26, HEAD_Y - 6]], kc), weapon: (g) => rifle(g, 0x263238, true), legs: 0x37474f });
      return (g) => chibi(g, { skin: SKIN, outfit: 0x311b92, face: 'cute', torso: (g) => emblem(g, kc), hat: (g) => { helmet(g, 0xeceff1); g.fillStyle(kc, 0.8); g.fillRoundedRect(CX - 4, HEAD_Y - 10, 34, 12, 6); }, weapon: laserGun });
    }
    if (kind === 'flyer') {
      if (ei === 0) return (g) => flyerBody(g, kc, light(kc, 0.4), kc, 'skin', (g) => beakHead(g, kc, 0xffb300, dark(kc, 0.2)));
      if (ei === 1) return (g) => flyerBody(g, 0xffd180, 0xfff3e0, kc, 'feather', (g) => beakHead(g, 0xfafafa, 0xffb300));
      if (ei === 2) return (g) => heli(g, kc);
      return (g) => drone(g, kc);
    }
    // pesada
    if (ei === 0)
      return (g) =>
        beast(g, {
          body: kc,
          fur: true,
          head: (g) => {
            blob(g, 78, 62, 13, 17, dark(kc, 0.15));
            g.lineStyle(13, INK, 1);
            g.beginPath();
            g.arc(96, 84, 15, 0.2, 2.0);
            g.strokePath();
            g.lineStyle(7, 0xfffde7, 1);
            g.beginPath();
            g.arc(96, 84, 15, 0.2, 2.0);
            g.strokePath();
            blob(g, 94, 64, 22, 20, kc);
            limb(g, 106, 74, 112, 94, 10, kc);
            limb(g, 112, 94, 106, 108, 9, kc);
            blob(g, 78, 62, 10, 13, dark(kc, 0.15), { shine: false });
            eye(g, 98, 58, 5, 6, 0x3d2b1f);
          },
        });
    if (ei === 1)
      return (g) =>
        chibi(g, {
          skin: SKIN,
          outfit: 0x90a4ae,
          face: 'cute',
          hat: (g) => helmet(g, 0xffd54f, 0xff4d5e),
          back: (g) => shape(g, [[CX - 20, BODY_Y - 18], [CX + 8, BODY_Y - 16], [CX - 2, BODY_Y + 22], [CX - 30, BODY_Y + 24]], 0xc62828),
          weapon: (g) => {
            shape(g, [[CX + 18, BODY_Y - 24], [CX + 44, BODY_Y - 24], [CX + 44, BODY_Y + 2], [CX + 31, BODY_Y + 16], [CX + 18, BODY_Y + 2]], kc);
            g.fillStyle(0xff4d5e, 1);
            g.fillRect(CX + 28, BODY_Y - 20, 6, 28);
            g.fillRect(CX + 22, BODY_Y - 10, 18, 6);
          },
        });
    if (ei === 2) return (g) => tank(g, kc);
    return (g) => mecha(g, kc, false);
  }

  // ---------------- ENEMIGOS ----------------
  if (kind === 'infantry') {
    if (ei === 0)
      return (g) =>
        beast(g, {
          body: ec,
          belly: light(ec, 0.4),
          tail: true,
          head: (g) => {
            shape(g, [[78, 46], [116, 52], [114, 66], [84, 72], [74, 64]], ec);
            face(g, 86, 52, 'beast', ec, 0.6);
          },
        });
    if (ei === 1) return (g) => chibi(g, { skin: ec, outfit: 0x6d4c41, face: 'angry', hat: (g) => horns(g), weapon: club, legs: dark(ec, 0.2) });
    if (ei === 2) return (g) => chibi(g, { skin: ec, outfit: 0x5c6bc0, face: 'zombie', torso: (g) => { g.lineStyle(3, INK, 1); g.lineBetween(CX - 10, BODY_Y - 4, CX + 4, BODY_Y + 8); }, legs: 0x3949ab });
    return (g) => chibi(g, { skin: ec, outfit: dark(ec, 0.3), face: 'alien', hat: antenna, weapon: (g) => sword(g, 0x76ff03, true) });
  }
  if (kind === 'archer') {
    if (ei === 0) return (g) => chibi(g, { skin: ec, outfit: 0x795548, face: 'angry', hat: (g) => spikyHair(g, 0x212121), weapon: sling });
    if (ei === 1) return (g) => chibi(g, { skin: ec, outfit: 0x4e342e, face: 'angry', hat: (g) => { shape(g, [[CX - 30, HEAD_Y - 4], [CX - 48, HEAD_Y - 20], [CX - 20, HEAD_Y - 14]], ec, { stroke: 3.5 }); shape(g, [[CX + 32, HEAD_Y - 6], [CX + 50, HEAD_Y - 24], [CX + 30, HEAD_Y - 18]], ec, { stroke: 3.5 }); }, weapon: bow });
    if (ei === 2) return (g) => chibi(g, { skin: ec, outfit: 0x8e24aa, face: 'zombie', weapon: (g) => ball(g, CX + 40, BODY_Y - 16, 8, 0xc6ff00, 3) });
    return (g) => chibi(g, { skin: ec, outfit: 0x4a148c, face: 'alien', weapon: laserGun });
  }
  if (kind === 'flyer') {
    if (ei === 0) return (g) => flyerBody(g, ec, light(ec, 0.3), ec, 'bat', (g) => batHead(g, ec));
    if (ei === 1) return (g) => flyerBody(g, ec, 0xffcc80, dark(ec, 0.1), 'bat', (g) => { horns(g); snoutHead(g, ec, true); });
    if (ei === 2) return (g) => flyerBody(g, ec, 0x616161, ec, 'feather', (g) => { beakHead(g, ec, 0x9e9e9e); face(g, 76, 44, 'zombie', ec, 0.5); });
    return (g) => saucer(g, ec);
  }
  // pesada enemiga
  if (ei === 0)
    return (g) =>
      beast(g, {
        body: ec,
        belly: light(ec, 0.35),
        tail: true,
        big: true,
        head: (g) => {
          shape(g, [[70, 28], [110, 30], [120, 48], [112, 66], [80, 66], [66, 50]], ec);
          face(g, 84, 40, 'beast', ec, 0.75);
          limb(g, 88, 78, 96, 84, 4, ec);
        },
      });
  if (ei === 1) return (g) => chibi(g, { skin: ec, outfit: 0x5d4037, face: 'angry', hat: (g) => horns(g, 0xbcaaa4), weapon: club, headShape: oval(CX + 4, HEAD_Y + 2, 32, 26, 10) });
  if (ei === 2) return (g) => chibi(g, { skin: ec, outfit: 0x37474f, face: 'zombie', torso: (g) => spots(g, dark(ec, 0.3)), headShape: oval(CX + 4, HEAD_Y + 4, 30, 24, 10, (a) => 1 + 0.08 * Math.sin(a * 3)) });
  return (g) => mecha(g, ec, true);
}

export function drawUnit(g: G, kind: UnitKind, era: Era, enemy: boolean) {
  designs(era, kind, enemy)(g);
}
