import Phaser from 'phaser';
import { audio } from './audio';

export const FONT = '"Luckiest Guy", "Arial Black", Arial, sans-serif';
export const INK = 0x1c1333;

export type Tone = 'green' | 'orange' | 'blue' | 'red' | 'purple' | 'gray';
export type PanelSkin = 'paper' | 'night' | 'purple' | 'red' | 'stone' | 'castle' | 'city' | 'neon' | 'lock';
export const ERA_SKIN: PanelSkin[] = ['stone', 'castle', 'city', 'neon'];

export function txt(scene: Phaser.Scene, x: number, y: number, s: string, size = 32, color = '#ffffff', stroke = 8) {
  return scene.add
    .text(x, y, s, { fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#1c1333', strokeThickness: stroke, align: 'center' })
    .setOrigin(0.5)
    .setPadding(4, 4, 4, 8)
    .setShadow(0, Math.max(2, Math.round(size / 13)), '#1c1333', 0, true, true);
}

/** Texto que se encoge si no cabe en el ancho dado. */
export function fit<T extends Phaser.GameObjects.Text>(t: T, maxW: number): T {
  t.setScale(1);
  if (t.width > maxW) t.setScale(maxW / t.width);
  return t;
}

export function icon(scene: Phaser.Scene, x: number, y: number, key: string, size: number) {
  return scene.add.image(x, y, key).setDisplaySize(size, size);
}

export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, skin: PanelSkin = 'night') {
  return scene.add.nineslice(x, y, `panel_${skin}`, undefined, w, h, 40, 40, 40, 40);
}

export function pill(scene: Phaser.Scene, x: number, y: number, w: number, h = 48) {
  return scene.add.nineslice(x, y, 'pill', undefined, w, h, 24, 24, 23, 23);
}

/** Barra de progreso brillante. */
export function bar(scene: Phaser.Scene, x: number, y: number, w: number, tone: 'green' | 'red' | 'cyan' | 'purple', h = 26) {
  const track = scene.add.nineslice(x, y, 'bartrack', undefined, w, h + 10, 16, 16, 16, 16);
  const fill = scene.add.nineslice(x - w / 2 + 5, y, `bar_${tone}`, undefined, w - 10, h, 12, 12, 12, 12).setOrigin(0, 0.5);
  const set = (p: number) => {
    fill.setVisible(p > 0.001);
    fill.setSize(Math.max(24, (w - 10) * Phaser.Math.Clamp(p, 0, 1)), h);
  };
  return { track, fill, set };
}

/** Ilustración enmarcada (recorte del escenario de una época). */
export function picture(scene: Phaser.Scene, x: number, y: number, w: number, h: number, key: string, skin: PanelSkin, focus = 0.45) {
  const frame = panel(scene, x, y, w, h, skin);
  const iw = w - 46;
  const ih = h - 50;
  const src = scene.textures.get(key).getSourceImage();
  const s = Math.max(iw / src.width, ih / src.height);
  const cw = iw / s;
  const ch = ih / s;
  const cx = (src.width - cw) / 2;
  const cy = (src.height - ch) * focus;
  const img = scene.add.image(x - iw / 2 - cx * s, y - 2 - ih / 2 - cy * s, key).setOrigin(0).setScale(s).setCrop(cx, cy, cw, ch);
  return { frame, img };
}

// ------------------------------------------------------------------ botones
export interface Button extends Phaser.GameObjects.Container {
  setEnabled(v: boolean): void;
  label: Phaser.GameObjects.Text;
}

export function button(scene: Phaser.Scene, x: number, y: number, w: number, h: number, label: string, tone: Tone, onClick: () => void, size = 34, ic?: string): Button {
  const c = scene.add.container(x, y) as Button;
  const face = scene.add.nineslice(0, 0, `btn_${tone}`, undefined, w, h, 40, 40, 44, 44);
  const t = txt(scene, 0, 0, label, size);
  const img = ic ? scene.add.image(0, 0, ic) : null;
  c.add(img ? [face, img, t] : [face, t]);
  c.label = t;
  let enabled = true;
  const layout = (pressed: boolean) => {
    const off = pressed ? 5 : 0;
    const isz = Math.min(h * 0.62, 86);
    fit(t, w - 44 - (img ? isz : 0));
    if (img) {
      img.setDisplaySize(isz, isz);
      const total = label ? isz + 8 + t.displayWidth : isz;
      img.setPosition(-total / 2 + isz / 2, off - 5);
      t.x = -total / 2 + isz + 8 + t.displayWidth / 2;
    }
    t.y = off - 4;
    face.setTexture(`btn_${enabled ? tone : 'gray'}${pressed ? '_d' : ''}`);
  };
  layout(false);
  c.setSize(w, h).setInteractive({ useHandCursor: true });
  // solo cuenta si se pulsó aquí (soltar una pieza encima no activa el botón)
  let down = false;
  c.on('pointerdown', () => {
    down = true;
    if (enabled) layout(true);
  });
  c.on('pointerout', () => {
    down = false;
    layout(false);
  });
  c.on('pointerup', () => {
    if (!enabled || !down) return;
    down = false;
    layout(false);
    audio.click();
    onClick();
  });
  c.setEnabled = (v: boolean) => {
    enabled = v;
    layout(false);
  };
  const setText = t.setText.bind(t);
  t.setText = (v: string | string[]) => {
    setText(v);
    layout(false);
    return t;
  };
  return c;
}

export function roundButton(scene: Phaser.Scene, x: number, y: number, size: number, tone: Tone, ic: string, onClick: () => void) {
  const c = scene.add.container(x, y);
  const bg = scene.add.image(0, 2, `round_${tone}`).setDisplaySize(size, size * 1.043);
  const im = scene.add.image(0, -1, ic).setDisplaySize(size * 0.54, size * 0.54);
  c.add([bg, im]);
  c.setSize(size, size).setInteractive({ useHandCursor: true });
  let down = false;
  c.on('pointerdown', () => (down = true));
  c.on('pointerout', () => (down = false));
  c.on('pointerup', () => {
    if (!down) return;
    down = false;
    audio.click();
    scene.tweens.add({ targets: c, scale: { from: 0.85, to: 1 }, duration: 180, ease: 'Back.Out' });
    onClick();
  });
  return Object.assign(c, { bg, im });
}

/** Hace que algo "respire" para llamar la atención. */
export function pulse(scene: Phaser.Scene, target: Phaser.GameObjects.GameObject) {
  scene.tweens.add({ targets: target, scale: 1.05, yoyo: true, repeat: -1, duration: 600, ease: 'Sine.InOut' });
}

export function popText(scene: Phaser.Scene, x: number, y: number, s: string, color = '#ffeb3b', size = 40) {
  const t = txt(scene, x, y, s, size, color, Math.max(6, size / 4)).setDepth(1000).setScale(0.2).setAngle(-3);
  const k = Math.min(1, 680 / t.width);
  scene.tweens.add({ targets: t, scale: k, angle: 0, duration: 280, ease: 'Back.Out' });
  scene.tweens.add({ targets: t, y: y - 70, alpha: 0, delay: 750, duration: 450, onComplete: () => t.destroy() });
  return t;
}

export function ribbon(scene: Phaser.Scene, x: number, y: number, w: number, label: string, tone: 'red' | 'purple' | 'blue' | 'orange' = 'red', size = 44) {
  const g = scene.add.nineslice(x, y + 10, `ribbon_${tone}`, undefined, w, 112, 100, 100, 0, 0);
  const t = fit(txt(scene, x, y - 3, label, size, '#ffffff', 9), w - 130);
  return { g, t };
}

/** Rayos giratorios de celebración / brillo detrás del logo. */
export function rays(scene: Phaser.Scene, x: number, y: number, size: number, tint = 0xfff0a0, alpha = 0.4) {
  const r = scene.add.image(x, y, 'rays').setDisplaySize(size, size).setTint(tint).setAlpha(alpha);
  scene.tweens.add({ targets: r, angle: 360, duration: 24000, repeat: -1 });
  return r;
}

export function confetti(scene: Phaser.Scene, x: number, y: number, n = 26, depth = 990) {
  const cols = [0xff5a62, 0x37a2ff, 0x4ed83a, 0xffc021, 0xdb7bff, 0xffffff];
  for (let i = 0; i < n; i++) {
    const s = scene.add.image(x, y, i % 4 ? 'confetti' : 'star4').setTint(Phaser.Utils.Array.GetRandom(cols)).setDepth(depth).setScale(Phaser.Math.FloatBetween(0.6, 1.1));
    const a = Phaser.Math.FloatBetween(-Math.PI, 0);
    const d = Phaser.Math.Between(90, 330);
    const dur = Phaser.Math.Between(700, 1200);
    scene.tweens.add({ targets: s, x: x + Math.cos(a) * d, duration: dur, ease: 'Cubic.Out' });
    scene.tweens.add({ targets: s, y: { value: y + Math.sin(a) * d, duration: dur * 0.45, ease: 'Cubic.Out' }, angle: Phaser.Math.Between(-500, 500) });
    scene.tweens.add({ targets: s, y: y + 260, alpha: 0, delay: dur * 0.45, duration: dur * 0.7, ease: 'Cubic.In', onComplete: () => s.destroy() });
  }
}

/** Fondo ilustrado de la época a pantalla completa, con velo opcional para leer mejor. */
export function menuBackdrop(scene: Phaser.Scene, eraId: string, veil = 0) {
  scene.add.image(360, 640, `menu_${eraId}`);
  if (veil) scene.add.rectangle(360, 640, 720, 1280, 0x120a34, veil);
}

export function audioToggles(scene: Phaser.Scene, x: number, y: number, depth = 0) {
  const make = (bx: number, ic: string, isOn: () => boolean, toggle: () => void) => {
    const b = roundButton(scene, bx, y, 76, 'purple', ic, () => {
      toggle();
      draw();
    }).setDepth(depth);
    const slash = scene.add.rectangle(0, 0, 58, 9, 0xff4a55).setStrokeStyle(4, INK).setAngle(45);
    b.add(slash);
    const draw = () => {
      b.bg.setTexture(`round_${isOn() ? 'purple' : 'gray'}`);
      b.im.setAlpha(isOn() ? 1 : 0.5);
      slash.setVisible(!isOn());
    };
    draw();
    return b;
  };
  return [make(x, 'ic_music', () => audio.musicOn, () => audio.toggleMusic()), make(x + 84, 'ic_sound', () => audio.sfxOn, () => audio.toggleSfx())];
}

/** Ventana de premio con el objeto dando saltos y las monedas ganadas. */
export function rewardPopup(scene: Phaser.Scene, title: string, ic: string, coins: number, note: string, onClose: () => void) {
  const c = scene.add.container(0, 0).setDepth(3000);
  const dim = scene.add.rectangle(360, 640, 720, 1280, 0x0b0826, 0.75).setInteractive();
  const rb = ribbon(scene, 360, 390, 560, title, 'orange', 48);
  const im = icon(scene, 360, 580, ic, 230);
  c.add([dim, rays(scene, 360, 580, 1000, 0xffe27a, 0.6), panel(scene, 360, 640, 540, 520, 'purple'), rb.g, rb.t, im]);
  c.add([icon(scene, 280, 744, 'ic_coin', 84), txt(scene, 390, 744, `+${coins}`, 58, '#ffe27a', 10), fit(txt(scene, 360, 812, note, 26, '#ffffff', 6), 460)]);
  c.add(button(scene, 360, 910, 320, 116, '¡GENIAL!', 'green', () => (c.destroy(), onClose()), 46));
  scene.tweens.add({ targets: im, angle: { from: -7, to: 7 }, yoyo: true, repeat: -1, duration: 260 });
  audio.upgrade();
  confetti(scene, 360, 560, 40, 3100);
  return c;
}

/** Autores de la música (su licencia pide mencionarlos) y del resto de recursos. */
export function creditsPopup(scene: Phaser.Scene) {
  const c = scene.add.container(0, 0).setDepth(3000);
  const rb = ribbon(scene, 360, 250, 460, 'CRÉDITOS', 'orange', 46);
  const body = [
    'MÚSICA (adaptada a bucle)',
    'Alexandr Zhelanov (CC BY 3.0 / 4.0): So, let see, what you can · Heroic Minority · Epic Fall · Battle 2 · low-fi · Futuristic junk',
    'Johan Brodd (CC BY 3.0): A wintertale',
    'Matthew Pablo (CC BY 3.0): Red Doors 2.0',
    'Zander Noriega (CC BY 3.0): Fight Them Until We Cant',
    'Obtenida de opengameart.org\ncreativecommons.org/licenses/by/3.0\ncreativecommons.org/licenses/by/4.0',
    'ARTE 3D Y SONIDOS: Quaternius y Kenney (CC0)',
    'ÍCONOS: Fluent Emoji, Microsoft (MIT)',
  ].join('\n\n');
  const t = scene.add.text(360, 620, body, { fontFamily: 'Arial, sans-serif', fontSize: '24px', color: '#ffffff', align: 'center', wordWrap: { width: 520 } }).setOrigin(0.5);
  c.add([scene.add.rectangle(360, 640, 720, 1280, 0x0b0826, 0.75).setInteractive(), panel(scene, 360, 640, 620, 780, 'purple'), rb.g, rb.t, t]);
  c.add(button(scene, 360, 1040, 300, 106, 'CERRAR', 'green', () => c.destroy(), 42));
}
