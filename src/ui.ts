import Phaser from 'phaser';
import { INK, P, dark, fillSmooth, light, squircle, strokeSmooth } from './game/Draw';
import { audio } from './audio';

export const FONT = '"Luckiest Guy", "Arial Black", Arial, sans-serif';

export function txt(
  scene: Phaser.Scene,
  x: number,
  y: number,
  s: string,
  size = 32,
  color = '#ffffff',
  stroke = 8,
): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, s, {
      fontFamily: FONT,
      fontSize: `${size}px`,
      color,
      stroke: '#1a1a2e',
      strokeThickness: stroke,
      align: 'center',
    })
    .setOrigin(0.5)
    .setShadow(0, 4, '#1a1a2e', 0, true, true);
}

// ------------------------------------------------------------------ íconos
export type Icon = 'play' | 'map' | 'skull' | 'up' | 'back' | 'pause' | 'retry' | 'home' | 'lock' | 'next' | 'trophy' | 'music' | 'sound';

export function drawIcon(g: Phaser.GameObjects.Graphics, icon: Icon, x: number, y: number, s: number, color = 0xffffff) {
  const P2 = (pts: P[]) => pts.map(([a, b]) => [x + a * s, y + b * s] as P);
  const solid = (pts: P[]) => {
    strokeSmooth(g, P2(pts), 7, INK);
    fillSmooth(g, P2(pts), color);
  };
  switch (icon) {
    case 'play':
      solid([[-7, -10], [11, 0], [-7, 10]]);
      break;
    case 'next':
      solid([[-12, -9], [0, 0], [-12, 9]]);
      solid([[0, -9], [12, 0], [0, 9]]);
      break;
    case 'back':
      solid([[9, -10], [-9, 0], [9, 10]]);
      break;
    case 'map':
      solid([[-12, -9], [-4, -12], [4, -9], [12, -12], [12, 9], [4, 12], [-4, 9], [-12, 12]]);
      g.fillStyle(0xff4d5e, 1);
      g.fillCircle(x + 3 * s, y - 2 * s, 3.2 * s);
      break;
    case 'skull':
      solid([[-11, -4], [-8, -12], [8, -12], [11, -4], [7, 6], [6, 12], [-6, 12], [-7, 6]]);
      g.fillStyle(INK, 1);
      g.fillCircle(x - 4.5 * s, y - 2 * s, 3.2 * s);
      g.fillCircle(x + 4.5 * s, y - 2 * s, 3.2 * s);
      g.fillTriangle(x, y + 2 * s, x - 2 * s, y + 6 * s, x + 2 * s, y + 6 * s);
      break;
    case 'up':
      solid([[0, -12], [12, 1], [5, 1], [5, 11], [-5, 11], [-5, 1], [-12, 1]]);
      break;
    case 'pause':
      solid([[-9, -10], [-3, -10], [-3, 10], [-9, 10]]);
      solid([[3, -10], [9, -10], [9, 10], [3, 10]]);
      break;
    case 'retry':
      g.lineStyle(11 * s * 0.6, INK, 1);
      g.beginPath();
      g.arc(x, y, 9 * s, -0.6, Math.PI * 1.5);
      g.strokePath();
      g.lineStyle(5 * s * 0.6, color, 1);
      g.beginPath();
      g.arc(x, y, 9 * s, -0.6, Math.PI * 1.5);
      g.strokePath();
      solid([[2, -15], [12, -9], [3, -3]]);
      break;
    case 'home':
      solid([[0, -12], [12, -1], [9, -1], [9, 11], [-9, 11], [-9, -1], [-12, -1]]);
      g.fillStyle(INK, 1);
      g.fillRoundedRect(x - 3 * s, y + 3 * s, 6 * s, 8 * s, 2);
      break;
    case 'lock':
      g.lineStyle(9 * s * 0.6, INK, 1);
      g.beginPath();
      g.arc(x, y - 3 * s, 6 * s, Math.PI, 0);
      g.strokePath();
      g.lineStyle(4 * s * 0.6, 0xb0bec5, 1);
      g.beginPath();
      g.arc(x, y - 3 * s, 6 * s, Math.PI, 0);
      g.strokePath();
      solid([[-10, -3], [10, -3], [10, 11], [-10, 11]]);
      g.fillStyle(INK, 1);
      g.fillCircle(x, y + 4 * s, 2.5 * s);
      break;
    case 'music':
      solid([[-4, -12], [10, -15], [10, -9], [-1, -6], [-1, 8], [-4, 8]]);
      solid([[-12, 6], [-6, 2], [0, 6], [-6, 12]]);
      solid([[3, 3], [9, -1], [14, 3], [9, 8]]);
      break;
    case 'sound':
      solid([[-13, -5], [-6, -5], [3, -13], [3, 13], [-6, 5], [-13, 5]]);
      g.lineStyle(4, INK, 1);
      g.beginPath();
      g.arc(x + 5 * s, y, 9 * s, -0.8, 0.8);
      g.strokePath();
      g.lineStyle(2.5, color, 1);
      g.beginPath();
      g.arc(x + 5 * s, y, 9 * s, -0.8, 0.8);
      g.strokePath();
      break;
    case 'trophy':
      solid([[-10, -12], [10, -12], [8, 0], [3, 4], [3, 8], [7, 12], [-7, 12], [-3, 8], [-3, 4], [-8, 0]]);
      break;
  }
}

// ------------------------------------------------------------------ botones
export interface Button extends Phaser.GameObjects.Container {
  setEnabled(v: boolean): void;
  label: Phaser.GameObjects.Text;
}

let seedCounter = 1;

export function button(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  color: number,
  onClick: () => void,
  size = 34,
  icon?: Icon,
): Button {
  const c = scene.add.container(x, y) as Button;
  const g = scene.add.graphics();
  const seed = seedCounter++;
  let enabled = true;
  const r = Math.min(26, h / 2 - 2);
  const draw = (pressed: boolean) => {
    g.clear();
    const col = enabled ? color : 0x8a84a3;
    const off = pressed ? 5 : 0;
    // sombra
    fillSmooth(g, squircle(-w / 2 + 2, -h / 2 + 12, w, h, r, 1.2, seed), 0x000000, 0.25);
    // canto (3D)
    const body = squircle(-w / 2, -h / 2 + 7, w, h, r, 1.2, seed);
    fillSmooth(g, body, dark(col, 0.35));
    strokeSmooth(g, body, 6);
    // cara
    const face = squircle(-w / 2, -h / 2 + off, w, h - 4, r, 1.2, seed);
    fillSmooth(g, face, col);
    strokeSmooth(g, face, 6);
    // brillo curvo
    fillSmooth(g, squircle(-w / 2 + 14, -h / 2 + 7 + off, w - 28, h * 0.32, h * 0.16, 0.6, seed + 7), light(col, 0.45), 0.75);
    g.fillStyle(0xffffff, 0.8);
    g.fillCircle(w / 2 - 20, -h / 2 + 14 + off, 4);
    if (icon) {
      const isz = Math.min(1.6, h / 40);
      drawIcon(g, icon, label ? -w / 2 + 22 + 14 * isz : 0, off - 2, isz);
    }
    t.y = off - 3;
  };
  const t = txt(scene, icon && label ? 22 : 0, 0, label, size);
  c.add([g, t]);
  c.label = t;
  draw(false);
  c.setSize(w, h + 10);
  c.setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => enabled && draw(true));
  c.on('pointerout', () => draw(false));
  c.on('pointerup', () => {
    if (!enabled) return;
    draw(false);
    scene.tweens.add({ targets: c, scale: { from: 0.92, to: 1 }, duration: 180, ease: 'Back.Out' });
    audio.click();
    onClick();
  });
  c.setEnabled = (v: boolean) => {
    enabled = v;
    draw(false);
  };
  return c;
}

/** Hace que un botón "respire" para llamar la atención. */
export function pulse(scene: Phaser.Scene, target: Phaser.GameObjects.GameObject) {
  scene.tweens.add({ targets: target, scale: 1.06, yoyo: true, repeat: -1, duration: 650, ease: 'Sine.InOut' });
}

/** Panel cartoon con borde orgánico, ribete interior y sombra. */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, color = 0xfff3d6) {
  const g = scene.add.graphics();
  const seed = seedCounter++;
  const r = Math.min(34, h / 2 - 2);
  fillSmooth(g, squircle(x - w / 2 + 4, y - h / 2 + 12, w, h, r, 2, seed), 0x000000, 0.28);
  const outer = squircle(x - w / 2, y - h / 2, w, h, r, 2, seed);
  fillSmooth(g, outer, color);
  strokeSmooth(g, outer, 7);
  strokeSmooth(g, squircle(x - w / 2 + 9, y - h / 2 + 9, w - 18, h - 18, r - 8, 1, seed + 3), 3, light(color, 0.5), 0.7);
  return g;
}

export function popText(scene: Phaser.Scene, x: number, y: number, s: string, color = '#ffeb3b', size = 40) {
  const t = txt(scene, x, y, s, size, color).setDepth(1000).setScale(0.2);
  scene.tweens.add({ targets: t, scale: 1, duration: 250, ease: 'Back.Out' });
  scene.tweens.add({ targets: t, y: y - 70, alpha: 0, delay: 600, duration: 500, onComplete: () => t.destroy() });
  return t;
}

/** Cinta tipo listón para títulos de pantalla. */
export function ribbon(scene: Phaser.Scene, x: number, y: number, w: number, label: string, color = 0xff4d5e, size = 44) {
  const g = scene.add.graphics();
  const h = 74;
  const tail = (dir: number) => {
    const bx = x + (dir * w) / 2;
    const pts: P[] = [
      [bx - dir * 30, y - h / 2 + 14],
      [bx + dir * 40, y - h / 2 + 14],
      [bx + dir * 22, y + 8],
      [bx + dir * 40, y + h / 2 + 10],
      [bx - dir * 30, y + h / 2 + 10],
    ];
    fillSmooth(g, pts, dark(color, 0.35));
    strokeSmooth(g, pts, 6);
  };
  tail(-1);
  tail(1);
  const body = squircle(x - w / 2, y - h / 2, w, h, 18, 1.5, seedCounter++);
  fillSmooth(g, body, color);
  strokeSmooth(g, body, 6);
  fillSmooth(g, squircle(x - w / 2 + 16, y - h / 2 + 8, w - 32, 14, 7, 0.5, 3), light(color, 0.4), 0.7);
  const t = txt(scene, x, y - 2, label, size, '#ffffff', 9);
  return { g, t };
}

/** Botoncitos redondos para activar/desactivar música y efectos. */
export function audioToggles(scene: Phaser.Scene, x: number, y: number, depth = 0) {
  const make = (bx: number, icon: Icon, isOn: () => boolean, toggle: () => void) => {
    const c = scene.add.container(bx, y).setDepth(depth);
    const g = scene.add.graphics();
    const draw = () => {
      g.clear();
      const on = isOn();
      g.fillStyle(0x000000, 0.25).fillCircle(2, 6, 34);
      g.fillStyle(on ? 0x7c4dff : 0x6d6787, 1).fillCircle(0, 0, 34);
      g.lineStyle(6, INK, 1).strokeCircle(0, 0, 34);
      g.fillStyle(0xffffff, 0.25).fillEllipse(-8, -14, 30, 14);
      drawIcon(g, icon, 0, 0, 1.25, on ? 0xffffff : 0xb0aac8);
      if (!on) {
        g.lineStyle(9, INK, 1).lineBetween(-20, -20, 20, 20);
        g.lineStyle(4, 0xff4d5e, 1).lineBetween(-20, -20, 20, 20);
      }
    };
    draw();
    c.add(g);
    c.setSize(72, 72).setInteractive({ useHandCursor: true });
    c.on('pointerup', () => {
      toggle();
      draw();
      audio.click();
      scene.tweens.add({ targets: c, scale: { from: 0.85, to: 1 }, duration: 180, ease: 'Back.Out' });
    });
    return c;
  };
  return [
    make(x, 'music', () => audio.musicOn, () => audio.toggleMusic()),
    make(x + 84, 'sound', () => audio.sfxOn, () => audio.toggleSfx()),
  ];
}
