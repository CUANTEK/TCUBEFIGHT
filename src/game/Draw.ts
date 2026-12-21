import Phaser from 'phaser';

/** Utilidades de dibujo cartoon compartidas (curvas suaves, sombreado cel, contornos). */

export const INK = 0x1a1a2e;
export type G = Phaser.GameObjects.Graphics;
export type P = [number, number];
type V = Phaser.Math.Vector2;

// ---------------------------------------------------------------- utilidades de color
export function mix(a: number, b: number, t: number): number {
  const ca = Phaser.Display.Color.IntegerToColor(a);
  const cb = Phaser.Display.Color.IntegerToColor(b);
  return Phaser.Display.Color.GetColor(
    ca.red + (cb.red - ca.red) * t,
    ca.green + (cb.green - ca.green) * t,
    ca.blue + (cb.blue - ca.blue) * t,
  );
}
export const dark = (c: number, t = 0.3) => mix(c, 0x000000, t);
export const light = (c: number, t = 0.35) => mix(c, 0xffffff, t);

// ---------------------------------------------------------------- formas suaves
export function smooth(pts: P[], seg = 10): V[] {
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

export function transform(pts: P[], k: number, dx: number, dy: number): P[] {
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
export function shape(g: G, pts: P[], fill: number, opts: { stroke?: number; shade?: boolean; shine?: boolean } = {}) {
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
export function oval(cx: number, cy: number, rx: number, ry: number, n = 10, warp?: (a: number) => number): P[] {
  const pts: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = warp ? warp(a) : 1;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return pts;
}

export function blob(g: G, cx: number, cy: number, rx: number, ry: number, fill: number, opts?: Parameters<typeof shape>[3]) {
  shape(g, oval(cx, cy, rx, ry), fill, opts);
}

/** Extremidad gruesa con puntas redondas. */
export function limb(g: G, x1: number, y1: number, x2: number, y2: number, w: number, color: number) {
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

export function ball(g: G, x: number, y: number, r: number, fill: number, stroke = 4) {
  g.fillStyle(dark(fill, 0.25), 1);
  g.fillCircle(x, y, r);
  g.fillStyle(fill, 1);
  g.fillCircle(x - r * 0.12, y - r * 0.14, r * 0.82);
  g.fillStyle(0xffffff, 0.5);
  g.fillCircle(x - r * 0.38, y - r * 0.4, r * 0.25);
  g.lineStyle(stroke, INK, 1);
  g.strokeCircle(x, y, r);
}

export function shadow(g: G, cx: number, w: number) {
  g.fillStyle(0x000000, 0.22);
  g.fillEllipse(cx, 122, w, 9);
}


/** Rectángulo redondeado "dibujado a mano": puntos con un leve temblor, suavizados. */
export function squircle(x: number, y: number, w: number, h: number, r: number, wobble = 1.5, seed = 1): P[] {
  const pts: P[] = [];
  let k = seed * 9301;
  const rnd = () => {
    k = (k * 9301 + 49297) % 233280;
    return (k / 233280 - 0.5) * 2 * wobble;
  };
  const corners: [number, number, number][] = [
    [x + w - r, y + r, -Math.PI / 2],
    [x + w - r, y + h - r, 0],
    [x + r, y + h - r, Math.PI / 2],
    [x + r, y + r, Math.PI],
  ];
  corners.forEach(([cx, cy, a0], ci) => {
    for (let i = 0; i <= 2; i++) {
      const a = a0 + (i / 2) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r + rnd(), cy + Math.sin(a) * r + rnd()]);
    }
    // puntos intermedios en el lado recto para que la curva no se deforme
    const [nx, ny, na] = corners[(ci + 1) % 4];
    const ex = cx + Math.cos(a0 + Math.PI / 2) * r;
    const ey = cy + Math.sin(a0 + Math.PI / 2) * r;
    const sx = nx + Math.cos(na) * r;
    const sy = ny + Math.sin(na) * r;
    const len = Math.hypot(sx - ex, sy - ey);
    const steps = Math.max(1, Math.round(len / 40));
    for (let k = 1; k < steps; k++) {
      const t = k / steps;
      pts.push([ex + (sx - ex) * t + rnd() * 0.6, ey + (sy - ey) * t + rnd() * 0.6]);
    }
  });
  return pts;
}

export function fillSmooth(g: G, pts: P[], color: number, alpha = 1) {
  g.fillStyle(color, alpha);
  g.fillPoints(smooth(pts, 8), true);
}

export function strokeSmooth(g: G, pts: P[], width: number, color = INK, alpha = 1) {
  g.lineStyle(width, color, alpha);
  g.strokePoints(smooth(pts, 8), true, true);
}

/** Banda ondulada (colinas, pasto) desde y hasta el fondo. */
export function wavyBand(x: number, w: number, y: number, bottom: number, amp: number, waves: number, phase = 0): P[] {
  const pts: P[] = [];
  const n = waves * 4;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([x + t * w, y + Math.sin(t * Math.PI * 2 * waves + phase) * amp]);
  }
  pts.push([x + w + 40, y], [x + w + 40, bottom + 40], [x - 40, bottom + 40], [x - 40, y]);
  return pts;
}
