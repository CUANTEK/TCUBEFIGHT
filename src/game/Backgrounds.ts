import Phaser from 'phaser';
import { ERAS, Era } from '../data';
import { G, INK, P, ball, blob, dark, fillSmooth, light, limb, mix, oval, shape, squircle, strokeSmooth, wavyBand } from './Draw';

/**
 * Fondos ilustrados por época: colinas curvas por capas, nubes esponjosas,
 * escenografía con contorno cartoon. Se dibujan una vez y se guardan como textura.
 */

function cloud(g: G, cx: number, cy: number, s: number, alpha = 1) {
  const puffs: [number, number, number][] = [[-34, 6, 20], [-12, -8, 27], [16, -12, 30], [42, 2, 21], [6, 10, 24]];
  g.fillStyle(INK, 0.9 * alpha);
  for (const [dx, dy, r] of puffs) g.fillCircle(cx + dx * s, cy + dy * s, (r + 4) * s);
  g.fillStyle(0xdde8f5, alpha);
  for (const [dx, dy, r] of puffs) g.fillCircle(cx + dx * s, cy + dy * s, r * s);
  g.fillStyle(0xffffff, alpha);
  for (const [dx, dy, r] of puffs) g.fillCircle(cx + (dx - 3) * s, cy + (dy - 4) * s, r * 0.85 * s);
}

function sun(g: G, cx: number, cy: number, r: number, color: number, rays: boolean) {
  if (rays) {
    g.fillStyle(light(color, 0.3), 0.55);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const a1 = a - 0.11;
      const a2 = a + 0.11;
      g.fillTriangle(cx + Math.cos(a1) * r * 1.2, cy + Math.sin(a1) * r * 1.2, cx + Math.cos(a2) * r * 1.2, cy + Math.sin(a2) * r * 1.2, cx + Math.cos(a) * r * 1.9, cy + Math.sin(a) * r * 1.9);
    }
  }
  g.fillStyle(0xffffff, 0.22);
  g.fillCircle(cx, cy, r * 1.35);
  ball(g, cx, cy, r, color, 5);
}

function palm(g: G, x: number, y: number, s: number) {
  const pts: P[] = [];
  for (let i = 0; i <= 6; i++) pts.push([x + Math.sin(i * 0.5) * 14 * s, y - i * 22 * s]);
  for (let i = 0; i < pts.length - 1; i++) limb(g, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 12 * s, i % 2 ? 0x9c6b3c : 0x8d5a2b);
  const [tx, ty] = pts[pts.length - 1];
  for (const [dx, dy] of [[-1, 0.2], [1, 0.25], [-0.6, -0.6], [0.7, -0.5], [0, -0.9]]) {
    shape(g, [[tx, ty], [tx + dx * 30 * s, ty + dy * 30 * s - 14 * s], [tx + dx * 64 * s, ty + dy * 40 * s + 10 * s], [tx + dx * 34 * s, ty + dy * 24 * s + 6 * s]], 0x43a047, { stroke: 4 });
  }
  ball(g, tx - 4 * s, ty + 6 * s, 6 * s, 0x6d4c41, 3);
  ball(g, tx + 6 * s, ty + 8 * s, 6 * s, 0x6d4c41, 3);
}

function roundTree(g: G, x: number, y: number, s: number, color = 0x4caf50) {
  limb(g, x, y, x, y - 40 * s, 12 * s, 0x8d5a2b);
  shape(g, oval(x, y - 64 * s, 34 * s, 32 * s, 9, (a) => 1 + 0.08 * Math.sin(a * 5)), color);
}

function volcano(g: G, cx: number, base: number, s: number) {
  for (const [dx, dy, r] of [[0, -230, 26], [18, -262, 32], [-8, -300, 38]]) ball(g, cx + dx * s, base + dy * s, r * s, 0x9e9e9e, 4);
  shape(g, [[cx - 170 * s, base], [cx - 40 * s, base - 190 * s], [cx + 40 * s, base - 190 * s], [cx + 170 * s, base]], 0x8d6e63, { stroke: 5 });
  shape(g, [[cx - 42 * s, base - 186 * s], [cx + 42 * s, base - 186 * s], [cx + 30 * s, base - 140 * s], [cx + 10 * s, base - 160 * s], [cx - 4 * s, base - 110 * s], [cx - 20 * s, base - 150 * s], [cx - 34 * s, base - 130 * s]], 0xff7043, { stroke: 4 });
}

function castle(g: G, cx: number, base: number, s: number, color: number) {
  const tower = (x: number, w: number, h: number) => {
    shape(g, squircle(x - w / 2, base - h, w, h, 8 * s, 1), color, { stroke: 5 });
    shape(g, [[x - w / 2 - 8 * s, base - h + 6 * s], [x, base - h - 56 * s], [x + w / 2 + 8 * s, base - h + 6 * s]], 0xe53950, { stroke: 5 });
    limb(g, x, base - h - 56 * s, x, base - h - 82 * s, 3, 0x5d4037);
    shape(g, [[x, base - h - 82 * s], [x + 26 * s, base - h - 74 * s], [x, base - h - 66 * s]], 0xffd23f, { stroke: 3 });
    g.fillStyle(INK, 1);
    g.fillRoundedRect(x - 7 * s, base - h + 26 * s, 14 * s, 22 * s, 7 * s);
  };
  shape(g, squircle(cx - 110 * s, base - 110 * s, 220 * s, 110 * s, 10 * s, 1.5), dark(color, 0.08), { stroke: 5 });
  for (let i = 0; i < 6; i++) shape(g, squircle(cx - 104 * s + i * 38 * s, base - 128 * s, 26 * s, 24 * s, 5 * s, 0.6), dark(color, 0.08), { stroke: 4, shine: false });
  shape(g, [[cx - 26 * s, base], [cx - 26 * s, base - 48 * s], [cx, base - 70 * s], [cx + 26 * s, base - 48 * s], [cx + 26 * s, base]], 0x5d4037, { stroke: 4 });
  tower(cx - 120 * s, 64 * s, 170 * s);
  tower(cx + 120 * s, 64 * s, 150 * s);
  tower(cx, 54 * s, 210 * s);
}

function building(g: G, x: number, base: number, w: number, h: number, color: number, lit: number) {
  shape(g, squircle(x, base - h, w, h, 12, 1.5), color, { stroke: 5 });
  g.fillStyle(lit, 0.85);
  for (let wy = base - h + 18; wy < base - 26; wy += 28)
    for (let wx = x + 12; wx < x + w - 18; wx += 24) g.fillRoundedRect(wx, wy, 12, 14, 4);
  limb(g, x + w * 0.7, base - h, x + w * 0.7, base - h - 24, 3, 0x546e7a);
  ball(g, x + w * 0.7, base - h - 26, 4, 0xff4d5e, 2.5);
}

function neonTower(g: G, x: number, base: number, w: number, h: number, glow: number) {
  g.fillStyle(glow, 0.18);
  g.fillRoundedRect(x - 12, base - h - 12, w + 24, h + 12, 20);
  shape(g, squircle(x, base - h, w, h, w / 2 - 2, 1), 0x2a2456, { stroke: 5 });
  g.fillStyle(glow, 1);
  for (let wy = base - h + 30; wy < base - 20; wy += 26) g.fillRoundedRect(x + 8, wy, w - 16, 6, 3);
  ball(g, x + w / 2, base - h - 6, 7, glow, 3);
}

function dome(g: G, cx: number, base: number, r: number) {
  shape(g, [[cx - r, base], [cx - r, base - r * 0.4], [cx - r * 0.7, base - r * 0.9], [cx, base - r * 1.05], [cx + r * 0.7, base - r * 0.9], [cx + r, base - r * 0.4], [cx + r, base]], 0x7c4dff, { stroke: 5 });
  g.lineStyle(4, 0x00e5ff, 0.9);
  g.strokeEllipse(cx, base - r * 0.35, r * 2.2, r * 0.5);
}

function planet(g: G, cx: number, cy: number, r: number) {
  g.lineStyle(14, INK, 1);
  g.strokeEllipse(cx, cy, r * 3.2, r * 0.9);
  g.lineStyle(7, 0xffd23f, 1);
  g.strokeEllipse(cx, cy, r * 3.2, r * 0.9);
  ball(g, cx, cy, r, 0xff6ec7, 5);
  g.lineStyle(7, 0xffd23f, 1);
  g.beginPath();
  g.arc(cx, cy, r * 1.6, 0.15, Math.PI - 0.15);
  g.strokePath();
}

function grass(g: G, x: number, y: number, s: number, color: number) {
  for (const [dx, h, lean] of [[-8, 16, -6], [0, 22, 2], [8, 14, 7]]) {
    const pts: P[] = [[x + dx * s - 4 * s, y + 2], [x + (dx + lean) * s, y - h * s], [x + dx * s + 4 * s, y + 2]];
    fillSmooth(g, pts, color);
    strokeSmooth(g, pts, 3, INK, 0.8);
  }
}

function drawBg(g: G, era: Era, x: number, y: number, w: number, h: number, groundY: number) {
  const ei = ERAS.indexOf(era);
  const skyH = groundY - y;
  const s = Phaser.Math.Clamp(skyH / 374, 0.8, 1.5);

  g.fillGradientStyle(era.sky[0], era.sky[0], era.sky[1], era.sky[1], 1);
  g.fillRect(x, y, w, h);

  // astro
  if (ei === 3) {
    g.fillStyle(0xffffff, 0.9);
    for (let i = 0; i < 60; i++) g.fillCircle(x + ((i * 97) % w), y + ((i * 53) % Math.max(40, skyH - 40)), 1 + (i % 3) * 0.6);
    planet(g, x + w - 150, y + skyH * 0.22, 34 * s);
  } else {
    sun(g, x + w - 120, y + skyH * 0.2, 38 * s, ei === 0 ? 0xffd54f : 0xfff176, true);
  }

  // nubes
  if (ei !== 3) {
    cloud(g, x + 130, y + skyH * 0.16, 0.9 * s);
    cloud(g, x + 400, y + skyH * 0.3, 0.7 * s, 0.95);
  }

  // colinas lejanas por capas
  const far = mix(era.sky[1], era.groundTop, ei === 3 ? 0.15 : 0.35);
  const farPts = wavyBand(x, w, groundY - 90 * s, groundY, 26 * s, 2, 0.8);
  fillSmooth(g, farPts, far);
  strokeSmooth(g, farPts, 4, INK, 0.35);

  // escenografía de la época
  if (ei === 0) {
    volcano(g, x + 300, groundY - 30 * s, s);
    palm(g, x + 520, groundY - 6, 0.9 * s);
    palm(g, x + 140, groundY - 6, 0.75 * s);
  } else if (ei === 1) {
    castle(g, x + 340, groundY - 20 * s, 0.85 * s, 0xb0bec5);
    roundTree(g, x + 150, groundY - 6, 0.9 * s, 0x43a047);
    roundTree(g, x + 560, groundY - 6, 0.8 * s, 0x66bb6a);
  } else if (ei === 2) {
    const cols = [0xffab91, 0x90caf9, 0xce93d8, 0xa5d6a7, 0xfff59d, 0x80cbc4];
    let bx = x + 120;
    let i = 0;
    while (bx < x + w - 80) {
      const bw = 70 + (i % 3) * 12;
      const bh = (120 + ((i * 53) % 110)) * s;
      building(g, bx, groundY - 10, bw, bh, cols[i % cols.length], 0xfff59d);
      bx += bw + 8;
      i++;
    }
    roundTree(g, x + 100, groundY - 4, 0.7 * s, 0x66bb6a);
  } else {
    neonTower(g, x + 170, groundY - 10, 46, 220 * s, 0x00e5ff);
    neonTower(g, x + 470, groundY - 10, 40, 260 * s, 0xff3df0);
    dome(g, x + 320, groundY - 6, 80 * s);
    dome(g, x + 560, groundY - 6, 50 * s);
  }

  // suelo con borde ondulado
  const top = wavyBand(x, w, groundY, y + h, 4, 6);
  fillSmooth(g, top, era.groundTop);
  strokeSmooth(g, top, 5);
  const dirt = wavyBand(x, w, groundY + 18, y + h, 3, 9, 1.3);
  fillSmooth(g, dirt, era.ground);
  strokeSmooth(g, dirt, 4, INK, 0.6);

  // piedritas / detalles
  for (let i = 0; i < 10; i++) {
    const px = x + 30 + ((i * 173) % (w - 60));
    const py = groundY + 36 + ((i * 37) % Math.max(10, y + h - groundY - 50));
    blob(g, px, py, 9 + (i % 3) * 3, 5, mix(era.ground, 0xffffff, 0.15), { stroke: 2.5, shine: false });
  }
  for (let i = 0; i < 12; i++) {
    const px = x + 20 + i * (w / 12) + ((i * 29) % 20);
    if (ei === 3) {
      g.fillStyle(i % 2 ? 0xff3df0 : 0x00e5ff, 1);
      g.fillCircle(px, groundY + 9, 3.5);
      continue;
    }
    grass(g, px, groundY + 4, 1, dark(era.groundTop, 0.15));
    if (i % 4 === 1 && ei < 2) {
      ball(g, px + 6, groundY - 14, 5, [0xff6ec7, 0xffeb3b, 0xffffff][i % 3], 2.5);
    }
  }
}

/** Dibuja el fondo de la época como imagen (cacheada como textura). */
export function drawEraBackground(scene: Phaser.Scene, era: Era, x: number, y: number, w: number, h: number, groundY: number) {
  const key = `bg_${era.id}_${x}_${y}_${w}_${h}_${groundY}`;
  if (!scene.textures.exists(key)) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    drawBg(g, era, 0, 0, w, h, groundY - y);
    g.generateTexture(key, w, h);
    g.destroy();
  }
  return scene.add.image(x, y, key).setOrigin(0, 0);
}
