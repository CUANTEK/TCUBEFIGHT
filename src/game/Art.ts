import Phaser from 'phaser';
import { ERAS, Era, KINDS, KIND_COLORS, UnitKind } from '../data';

/**
 * Todo el arte es procedural (estilo cartoon: contorno grueso, brillos y ojos grandes).
 * Cuando haya arte final basta con cargar PNG con las mismas claves de textura.
 */

const INK = 0x1a1a2e;
const W = 100;
const H = 100;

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

function eyes(g: G, x: number, y: number, enemy: boolean, size = 1) {
  const r = 8 * size;
  for (const dx of [-10 * size, 6 * size]) {
    g.fillStyle(0xffffff, 1);
    g.fillCircle(x + dx, y, r);
    g.lineStyle(3, INK, 1);
    g.strokeCircle(x + dx, y, r);
    g.fillStyle(enemy ? 0xd50000 : INK, 1);
    g.fillCircle(x + dx + 3 * size, y + 1, r * 0.5);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(x + dx + 4 * size, y - 2 * size, r * 0.18);
  }
  if (enemy) {
    // cejas enojadas
    g.lineStyle(4, INK, 1);
    g.lineBetween(x - 18 * size, y - 12 * size, x - 4 * size, y - 7 * size);
    g.lineBetween(x + 14 * size, y - 12 * size, x + 0 * size, y - 7 * size);
  }
}

function mouth(g: G, x: number, y: number, enemy: boolean) {
  if (enemy) {
    g.fillStyle(INK, 1);
    g.fillRoundedRect(x - 8, y - 3, 16, 8, 3);
    g.fillStyle(0xffffff, 1);
    g.fillTriangle(x - 6, y - 3, x - 2, y - 3, x - 4, y + 2);
    g.fillTriangle(x + 2, y - 3, x + 6, y - 3, x + 4, y + 2);
  } else {
    g.lineStyle(3, INK, 1);
    g.beginPath();
    g.arc(x, y - 2, 6, 0.2, Math.PI - 0.2);
    g.strokePath();
  }
}

function drawInfantry(g: G, era: Era, body: number, enemy: boolean) {
  const ei = ERAS.indexOf(era);
  // piernas
  rr(g, 36, 80, 10, 16, 4, darken(body, 0.35), 4);
  rr(g, 54, 80, 10, 16, 4, darken(body, 0.35), 4);
  // arma detrás
  if (ei === 0) stick(g, 66, 70, 86, 30, 0x8d5524, 8);
  if (ei === 1) {
    stick(g, 66, 70, 90, 26, 0xdfe6e9, 6);
    stick(g, 60, 66, 74, 62, 0xb8860b, 5);
  }
  if (ei === 2) stick(g, 52, 68, 94, 62, 0x2d3436, 7);
  if (ei === 3) stick(g, 66, 70, 92, 24, 0x00f0ff, 7);
  rr(g, 30, 52, 40, 34, 12, body);
  circ(g, 50, 38, 22, lighten(body, 0.25));
  // accesorios de época
  if (ei === 1) {
    g.fillStyle(0xb0bec5, 1);
    g.slice(50, 34, 24, Math.PI, 0, false);
    g.fillPath();
    g.lineStyle(4, INK, 1);
    g.strokePath();
  }
  if (ei === 2) {
    g.fillStyle(0x556b2f, 1);
    g.slice(50, 34, 24, Math.PI, 0, false);
    g.fillPath();
    g.lineStyle(4, INK, 1);
    g.strokePath();
  }
  if (ei === 0 && !enemy) {
    g.fillStyle(0x5d3a1a, 1);
    g.fillEllipse(50, 18, 40, 14);
  }
  if (ei === 3) {
    g.fillStyle(0x00e5ff, 0.8);
    g.fillRoundedRect(40, 30, 30, 12, 6);
  }
  eyes(g, 54, 38, enemy);
  mouth(g, 56, 50, enemy);
}

function drawArcher(g: G, era: Era, body: number, enemy: boolean) {
  const ei = ERAS.indexOf(era);
  rr(g, 38, 82, 9, 14, 4, darken(body, 0.35), 4);
  rr(g, 54, 82, 9, 14, 4, darken(body, 0.35), 4);
  tri(g, 26, 88, 74, 88, 50, 44, body);
  circ(g, 50, 40, 19, lighten(body, 0.3));
  // capucha
  g.fillStyle(darken(body, 0.2), 1);
  g.slice(50, 38, 21, Math.PI, 0, false);
  g.fillPath();
  g.lineStyle(4, INK, 1);
  g.strokePath();
  eyes(g, 54, 42, enemy, 0.85);
  // arma
  if (ei === 0) {
    stick(g, 64, 66, 84, 50, 0x8d5524, 4);
    circ(g, 86, 48, 6, 0x9e9e9e, 3);
  } else if (ei === 1) {
    g.lineStyle(9, INK, 1);
    g.beginPath();
    g.arc(70, 62, 22, -1.3, 1.3);
    g.strokePath();
    g.lineStyle(5, 0x8d5524, 1);
    g.beginPath();
    g.arc(70, 62, 22, -1.3, 1.3);
    g.strokePath();
    g.lineStyle(2, 0xffffff, 1);
    g.lineBetween(76, 41, 76, 83);
  } else if (ei === 2) {
    stick(g, 48, 66, 98, 60, 0x2d3436, 6);
    rr(g, 62, 54, 14, 8, 3, 0x636e72, 3);
  } else {
    stick(g, 48, 66, 96, 60, 0xd500f9, 7);
    circ(g, 94, 60, 5, 0x00e5ff, 3);
  }
}

function drawFlyer(g: G, era: Era, body: number, enemy: boolean) {
  const ei = ERAS.indexOf(era);
  const mech = ei >= 2 && !enemy;
  if (mech) {
    // rotor
    stick(g, 18, 22, 82, 22, 0x636e72, 5);
    stick(g, 50, 22, 50, 34, 0x636e72, 5);
    ell(g, 50, 52, 64, 40, body);
    if (ei === 2) stick(g, 18, 52, 0, 40, darken(body, 0.3), 6);
    else circ(g, 50, 52, 10, 0x00e5ff, 3);
    g.fillStyle(0x9be7ff, 1);
    g.fillRoundedRect(58, 40, 16, 14, 5);
    g.lineStyle(3, INK, 1);
    g.strokeRoundedRect(58, 40, 16, 14, 5);
    stick(g, 34, 74, 68, 74, 0x2d3436, 4);
    return;
  }
  if (ei === 3 && enemy) {
    // platillo volador
    ell(g, 50, 58, 90, 30, body);
    ell(g, 50, 44, 40, 30, 0x9be7ff);
    eyes(g, 52, 44, true, 0.7);
    for (const x of [24, 50, 76]) circ(g, x, 62, 4, 0xffeb3b, 2);
    return;
  }
  // alas
  tri(g, 40, 50, 6, 18, 22, 62, darken(body, 0.15));
  tri(g, 56, 50, 70, 14, 78, 54, darken(body, 0.15));
  ell(g, 48, 56, 52, 36, body);
  // pico / cabeza
  tri(g, 70, 50, 96, 56, 70, 62, 0xffb300);
  eyes(g, 54, 50, enemy, 0.85);
  // patas
  stick(g, 42, 74, 40, 86, 0xffb300, 3);
  stick(g, 54, 74, 56, 86, 0xffb300, 3);
}

function drawHeavy(g: G, era: Era, body: number, enemy: boolean) {
  const ei = ERAS.indexOf(era);
  if (ei === 2 && !enemy) {
    // tanque
    rr(g, 8, 70, 84, 24, 12, 0x2d3436);
    for (const x of [22, 40, 58, 76]) circ(g, x, 82, 7, 0x636e72, 3);
    rr(g, 14, 48, 70, 26, 10, body);
    stick(g, 60, 52, 99, 50, 0x4a5a2a, 8);
    rr(g, 30, 34, 36, 20, 8, lighten(body, 0.15));
    return;
  }
  if (ei === 3 && !enemy) {
    // mecha
    rr(g, 24, 74, 16, 22, 5, 0x37474f, 4);
    rr(g, 60, 74, 16, 22, 5, 0x37474f, 4);
    rr(g, 14, 30, 72, 50, 14, body);
    stick(g, 70, 56, 99, 56, 0x00e5ff, 9);
    g.fillStyle(0x00e5ff, 1);
    g.fillRoundedRect(36, 40, 40, 14, 7);
    g.lineStyle(3, INK, 1);
    g.strokeRoundedRect(36, 40, 40, 14, 7);
    return;
  }
  // bestia / gigante
  rr(g, 18, 76, 16, 20, 6, darken(body, 0.3), 4);
  rr(g, 62, 76, 16, 20, 6, darken(body, 0.3), 4);
  ell(g, 46, 56, 80, 56, body);
  circ(g, 74, 46, 20, lighten(body, 0.15));
  eyes(g, 74, 42, enemy, 0.9);
  if (ei === 0 && !enemy) {
    // colmillos de mamut + trompa
    stick(g, 86, 54, 98, 74, 0x5d3a1a, 8);
    g.lineStyle(5, INK, 1);
    g.fillStyle(0xfffde7, 1);
    g.fillTriangle(70, 60, 92, 70, 72, 66);
    g.strokeTriangle(70, 60, 92, 70, 72, 66);
  } else if (ei === 1 && !enemy) {
    // escudo de paladín
    rr(g, 0, 40, 30, 42, 12, 0xffd54f);
    g.fillStyle(0xff4d5e, 1);
    g.fillRect(12, 46, 6, 30);
    g.fillRect(4, 56, 22, 6);
  } else {
    mouth(g, 78, 58, enemy);
    if (enemy) {
      tri(g, 60, 24, 66, 8, 72, 26, 0xfffde7);
      tri(g, 76, 26, 84, 10, 88, 30, 0xfffde7);
    }
  }
}

function drawUnit(g: G, kind: UnitKind, era: Era, enemy: boolean) {
  const body = enemy ? era.enemyBody[kind] : KIND_COLORS[kind];
  // sombra
  g.fillStyle(0x000000, 0.18);
  g.fillEllipse(50, 96, 60, 8);
  if (kind === 'infantry') drawInfantry(g, era, body, enemy);
  if (kind === 'archer') drawArcher(g, era, body, enemy);
  if (kind === 'flyer') drawFlyer(g, era, body, enemy);
  if (kind === 'heavy') drawHeavy(g, era, body, enemy);
}

function drawBlock(g: G, color: number, size: number) {
  const pad = 2;
  g.fillStyle(darken(color, 0.35), 1);
  g.fillRoundedRect(pad, pad + 3, size - pad * 2, size - pad * 2 - 3, 12);
  g.fillStyle(color, 1);
  g.fillRoundedRect(pad, pad, size - pad * 2, size - pad * 2 - 6, 12);
  g.lineStyle(4, INK, 1);
  g.strokeRoundedRect(pad, pad, size - pad * 2, size - pad * 2, 12);
  g.fillStyle(0xffffff, 0.45);
  g.fillRoundedRect(10, 8, size * 0.45, 9, 5);
  g.fillCircle(size - 16, size - 20, 4);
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
  const c = era.enemyBody.infantry;
  g.fillStyle(INK, 1);
  g.fillEllipse(60, 110, 100, 170);
  for (let i = 0; i < 5; i++) {
    g.lineStyle(10 - i, lighten(c, i * 0.15), 1);
    g.strokeEllipse(60, 110, 100 - i * 16, 170 - i * 26);
  }
  g.lineStyle(6, INK, 1);
  g.strokeEllipse(60, 110, 100, 170);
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
      make(`u_${era.id}_${kind}_p`, W, H, () => drawUnit(g, kind, era, false));
      make(`u_${era.id}_${kind}_e`, W, H, () => drawUnit(g, kind, era, true));
    }
    make(`base_${era.id}`, 120, 200, () => drawBase(g, era));
    make(`portal_${era.id}`, 120, 200, () => drawPortal(g, era));
  }
  for (const kind of KINDS) make(`block_${kind}`, 64, 64, () => drawBlock(g, KIND_COLORS[kind], 64));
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

/** Fondo de cada época dibujado sobre un rectángulo. */
export function drawEraBackground(scene: Phaser.Scene, era: Era, x: number, y: number, w: number, h: number, groundY: number) {
  const ei = ERAS.indexOf(era);
  const g = scene.add.graphics();
  g.fillGradientStyle(era.sky[0], era.sky[0], era.sky[1], era.sky[1], 1);
  g.fillRect(x, y, w, h);
  // sol / luna
  g.fillStyle(ei === 3 ? 0xff6ec7 : 0xfff59d, 1);
  g.fillCircle(x + w - 120, y + 70, 36);
  g.fillStyle(0xffffff, 0.25);
  g.fillCircle(x + w - 120, y + 70, 50);
  // siluetas lejanas
  const far = darken(era.sky[1], 0.25);
  g.fillStyle(far, 1);
  if (ei === 0) {
    g.fillTriangle(x + 40, groundY, x + 160, y + 130, x + 280, groundY);
    g.fillTriangle(x + 220, groundY, x + 380, y + 90, x + 540, groundY);
    g.fillStyle(0xff7043, 1);
    g.fillTriangle(x + 360, y + 100, x + 380, y + 90, x + 400, y + 100);
  } else if (ei === 1) {
    for (let i = 0; i < 3; i++) {
      const bx = x + 180 + i * 150;
      g.fillRect(bx, groundY - 140 + i * 20, 70, 140);
      for (let k = 0; k < 4; k++) g.fillRect(bx - 4 + k * 20, groundY - 156 + i * 20, 14, 18);
    }
  } else if (ei === 2) {
    let bx = x + 140;
    while (bx < x + w - 60) {
      const bh = 80 + ((bx * 37) % 140);
      g.fillStyle(far, 1);
      g.fillRect(bx, groundY - bh, 54, bh);
      g.fillStyle(0xfff59d, 0.6);
      for (let wy = groundY - bh + 12; wy < groundY - 12; wy += 22) g.fillRect(bx + 10, wy, 10, 10), g.fillRect(bx + 32, wy, 10, 10);
      bx += 64;
    }
  } else {
    g.lineStyle(2, 0x00e5ff, 0.35);
    for (let i = 0; i < 14; i++) g.lineBetween(x + w / 2, groundY - 40, x - 400 + i * 110, groundY + 60);
    g.fillStyle(0xffffff, 0.8);
    for (let i = 0; i < 40; i++) g.fillCircle(x + ((i * 97) % w), y + ((i * 53) % (groundY - y - 60)), 1.5);
  }
  // suelo
  g.fillStyle(era.groundTop, 1);
  g.fillRect(x, groundY, w, 18);
  g.fillStyle(era.ground, 1);
  g.fillRect(x, groundY + 18, w, y + h - groundY - 18);
  g.lineStyle(4, INK, 1);
  g.lineBetween(x, groundY, x + w, groundY);
  // nubes
  if (ei !== 3) {
    g.fillStyle(0xffffff, 0.85);
    for (const [cx, cy] of [[x + 140, y + 60], [x + 420, y + 110]]) {
      g.fillCircle(cx, cy, 22);
      g.fillCircle(cx + 26, cy - 8, 28);
      g.fillCircle(cx + 54, cy, 20);
    }
  }
  return g;
}

export const INK_COLOR = INK;
