import Phaser from 'phaser';
import { ERAS, Era, KINDS, KIND_COLORS, UnitKind } from '../data';
import { UNIT_SIZE, drawUnit } from './Characters';

/**
 * Todo el arte es procedural (estilo cartoon: contorno grueso, brillos y ojos grandes).
 * Cuando haya arte final basta con cargar PNG con las mismas claves de textura.
 */

const INK = 0x1a1a2e;

export function lighten(color: number, amt: number): number {
  const c = Phaser.Display.Color.IntegerToColor(color);
  const r = Math.min(255, c.red + (255 - c.red) * amt);
  const g = Math.min(255, c.green + (255 - c.green) * amt);
  const b = Math.min(255, c.blue + (255 - c.blue) * amt);
  return Phaser.Display.Color.GetColor(r, g, b);
}

export function darken(color: number, amt: number): number {
  const c = Phaser.Display.Color.IntegerToColor(color);
  return Phaser.Display.Color.GetColor(c.red * (1 - amt), c.green * (1 - amt), c.blue * (1 - amt));
}

type G = Phaser.GameObjects.Graphics;

function rr(g: G, x: number, y: number, w: number, h: number, r: number, fill: number, stroke = 5) {
  g.fillStyle(fill, 1);
  g.fillRoundedRect(x, y, w, h, r);
  g.lineStyle(stroke, INK, 1);
  g.strokeRoundedRect(x, y, w, h, r);
  // brillo
  g.fillStyle(0xffffff, 0.35);
  g.fillRoundedRect(x + 5, y + 4, w * 0.45, Math.min(8, h * 0.25), 4);
}

function circ(g: G, x: number, y: number, r: number, fill: number, stroke = 5) {
  g.fillStyle(fill, 1);
  g.fillCircle(x, y, r);
  g.lineStyle(stroke, INK, 1);
  g.strokeCircle(x, y, r);
  g.fillStyle(0xffffff, 0.35);
  g.fillCircle(x - r * 0.35, y - r * 0.4, r * 0.28);
}

function ell(g: G, x: number, y: number, w: number, h: number, fill: number) {
  g.fillStyle(fill, 1);
  g.fillEllipse(x, y, w, h);
  g.lineStyle(5, INK, 1);
  g.strokeEllipse(x, y, w, h);
  g.fillStyle(0xffffff, 0.3);
  g.fillEllipse(x - w * 0.15, y - h * 0.22, w * 0.4, h * 0.2);
}

function tri(g: G, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, fill: number) {
  g.fillStyle(fill, 1);
  g.fillTriangle(x1, y1, x2, y2, x3, y3);
  g.lineStyle(5, INK, 1);
  g.strokeTriangle(x1, y1, x2, y2, x3, y3);
}

function stick(g: G, x1: number, y1: number, x2: number, y2: number, color: number, width: number) {
  g.lineStyle(width + 6, INK, 1);
  g.lineBetween(x1, y1, x2, y2);
  g.lineStyle(width, color, 1);
  g.lineBetween(x1, y1, x2, y2);
}

function drawBlock(g: G, kind: UnitKind, color: number, size: number) {
  const p = 3;
  const sz = size - p * 2;
  // cuerpo tipo gomita con canto inferior
  g.fillStyle(darken(color, 0.4), 1);
  g.fillRoundedRect(p, p, sz, sz, 15);
  g.fillStyle(color, 1);
  g.fillRoundedRect(p + 1, p, sz - 2, sz - 8, 14);
  g.fillStyle(lighten(color, 0.25), 1);
  g.fillRoundedRect(p + 6, p + 5, sz - 12, sz * 0.42, 10);
  g.fillStyle(color, 1);
  g.fillRoundedRect(p + 6, p + 5 + sz * 0.22, sz - 12, sz * 0.4, 10);
  g.lineStyle(4, INK, 1);
  g.strokeRoundedRect(p, p, sz, sz, 15);
  // ícono de la unidad
  const c = size / 2;
  const cy = c - 3;
  const ic = darken(color, 0.45);
  g.fillStyle(ic, 0.9);
  g.lineStyle(0, 0, 0);
  if (kind === 'infantry') {
    // espada
    g.fillTriangle(c - 4, cy + 6, c + 4, cy + 6, c, cy - 16);
    g.fillRect(c - 4, cy - 8, 8, 14);
    g.fillRoundedRect(c - 11, cy + 5, 22, 5, 2);
    g.fillRoundedRect(c - 2.5, cy + 9, 5, 9, 2);
  } else if (kind === 'archer') {
    // diana
    g.lineStyle(4, ic, 0.9);
    g.strokeCircle(c, cy + 1, 13);
    g.fillCircle(c, cy + 1, 5);
  } else if (kind === 'flyer') {
    // ala
    g.fillTriangle(c - 14, cy + 10, c + 14, cy - 14, c + 8, cy + 10);
    g.fillTriangle(c - 14, cy + 10, c + 2, cy - 4, c + 2, cy + 12);
    g.fillTriangle(c - 6, cy + 12, c + 10, cy + 2, c + 10, cy + 12);
  } else {
    // escudo
    g.fillRoundedRect(c - 12, cy - 13, 24, 16, 4);
    g.fillTriangle(c - 12, cy, c + 12, cy, c, cy + 17);
  }
  // brillos
  g.fillStyle(0xffffff, 0.6);
  g.fillRoundedRect(p + 9, p + 6, sz * 0.32, 6, 3);
  g.fillCircle(size - 14, p + 9, 3);
}

function drawBase(g: G, era: Era) {
  const ei = ERAS.indexOf(era);
  const wall = [0x9c6b3c, 0x9e9e9e, 0x78909c, 0x37474f][ei];
  const roof = [0x6fbf3f, 0xff4d5e, 0x3fa9ff, 0x00e5ff][ei];
  g.fillStyle(0x000000, 0.2);
  g.fillEllipse(60, 196, 110, 10);
  if (ei === 0) {
    // cueva de roca
    g.fillStyle(wall, 1);
    g.fillEllipse(60, 140, 116, 120);
    g.lineStyle(6, INK, 1);
    g.strokeEllipse(60, 140, 116, 120);
    g.fillStyle(INK, 1);
    g.fillEllipse(70, 170, 46, 60);
    circ(g, 30, 110, 10, lighten(wall, 0.2), 4);
    circ(g, 90, 100, 8, lighten(wall, 0.2), 4);
    stick(g, 20, 186, 20, 60, 0x5d3a1a, 6);
    tri(g, 22, 60, 50, 72, 22, 86, roof);
    return;
  }
  rr(g, 16, 70, 88, 126, 8, wall);
  for (let i = 0; i < 4; i++) rr(g, 14 + i * 24, 56, 18, 20, 4, wall, 4);
  rr(g, 44, 140, 32, 56, 14, INK, 3);
  rr(g, 30, 90, 18, 22, 6, ei === 3 ? 0x00e5ff : 0xffeb3b, 4);
  rr(g, 72, 90, 18, 22, 6, ei === 3 ? 0x00e5ff : 0xffeb3b, 4);
  stick(g, 60, 56, 60, 8, 0x5d4037, 5);
  tri(g, 62, 8, 100, 20, 62, 32, roof);
}

function drawPortal(g: G, era: Era) {
  // Marco (el centro queda transparente para ver el remolino que gira detrás)
  const ei = ERAS.indexOf(era);
  const frame = [0x8d6e63, 0x546e7a, 0x6d4c41, 0x263238][ei];
  const deco = [0x6fbf3f, 0xff4d5e, 0xc6ff00, 0xff3df0][ei];
  g.lineStyle(26, INK, 1);
  g.strokeEllipse(60, 112, 100, 164);
  g.lineStyle(18, frame, 1);
  g.strokeEllipse(60, 112, 100, 164);
  g.lineStyle(5, lighten(frame, 0.35), 1);
  g.beginPath();
  g.arc(60, 112, 46, Math.PI * 1.05, Math.PI * 1.5);
  g.strokePath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const x = 60 + Math.cos(a) * 50;
    const y = 112 + Math.sin(a) * 82;
    if (ei === 0 || ei === 2) circ(g, x, y, 8, i % 2 ? lighten(frame, 0.2) : frame, 3);
    else {
      g.fillStyle(deco, 1);
      g.fillCircle(x, y, 5);
      g.lineStyle(3, INK, 1);
      g.strokeCircle(x, y, 5);
    }
  }
  // cuernos / antenas arriba
  tri(g, 30, 44, 22, 10, 46, 34, deco);
  tri(g, 90, 44, 98, 10, 74, 34, deco);
  // base
  rr(g, 10, 182, 100, 16, 8, frame, 4);
}

function drawSwirl(g: G, era: Era) {
  const c = era.enemyBody.infantry;
  g.fillStyle(INK, 1);
  g.fillCircle(80, 80, 78);
  for (let arm = 0; arm < 3; arm++) {
    for (let i = 0; i < 40; i++) {
      const t = i / 40;
      const a = arm * ((Math.PI * 2) / 3) + t * Math.PI * 2.4;
      const r = 6 + t * 70;
      g.fillStyle(lighten(c, 0.6 - t * 0.5), 1);
      g.fillCircle(80 + Math.cos(a) * r, 80 + Math.sin(a) * r, 3 + t * 9);
    }
  }
  g.fillStyle(0xffffff, 0.9);
  g.fillCircle(80, 80, 10);
}

function drawCoin(g: G) {
  g.fillStyle(0xb8860b, 1);
  g.fillCircle(24, 26, 20);
  g.fillStyle(0xffd700, 1);
  g.fillCircle(24, 23, 20);
  g.lineStyle(4, INK, 1);
  g.strokeCircle(24, 24, 21);
  g.lineStyle(4, 0xb8860b, 1);
  g.strokeCircle(24, 23, 12);
  g.fillStyle(0xffffff, 0.6);
  g.fillCircle(16, 15, 5);
}

function drawHeart(g: G) {
  g.fillStyle(0xff4d5e, 1);
  g.fillCircle(16, 18, 12);
  g.fillCircle(32, 18, 12);
  g.fillTriangle(5, 23, 43, 23, 24, 44);
  g.fillStyle(0xffffff, 0.5);
  g.fillCircle(13, 14, 4);
}

function drawStar(g: G, color: number) {
  const pts: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? 22 : 10;
    pts.push(new Phaser.Math.Vector2(24 + Math.cos(a) * r, 25 + Math.sin(a) * r));
  }
  g.fillStyle(color, 1);
  g.fillPoints(pts, true);
  g.lineStyle(3, INK, 1);
  g.strokePoints(pts, true);
}

export function generateTextures(scene: Phaser.Scene): void {
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const make = (key: string, w: number, h: number, fn: () => void) => {
    g.clear();
    fn();
    g.generateTexture(key, w, h);
  };
  for (const era of ERAS) {
    for (const kind of KINDS) {
      make(`u_${era.id}_${kind}_p`, UNIT_SIZE, UNIT_SIZE, () => drawUnit(g, kind, era, false));
      make(`u_${era.id}_${kind}_e`, UNIT_SIZE, UNIT_SIZE, () => drawUnit(g, kind, era, true));
    }
    make(`base_${era.id}`, 120, 200, () => drawBase(g, era));
    make(`portal_${era.id}`, 120, 200, () => drawPortal(g, era));
    make(`swirl_${era.id}`, 160, 160, () => drawSwirl(g, era));
  }
  for (const kind of KINDS) make(`block_${kind}`, 64, 64, () => drawBlock(g, kind, KIND_COLORS[kind], 64));
  make('coin', 48, 50, () => drawCoin(g));
  make('heart', 48, 48, () => drawHeart(g));
  make('star', 48, 50, () => drawStar(g, 0xffd700));
  make('star_off', 48, 50, () => drawStar(g, 0x555577));
  make('spark', 16, 16, () => {
    g.fillStyle(0xffffff, 1);
    g.fillCircle(8, 8, 7);
  });
  g.destroy();
}

export { drawEraBackground } from './Backgrounds';

export const INK_COLOR = INK;
