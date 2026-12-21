import Phaser from 'phaser';
import { darken, lighten, INK_COLOR } from './game/Art';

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

export interface Button extends Phaser.GameObjects.Container {
  setEnabled(v: boolean): void;
  label: Phaser.GameObjects.Text;
}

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
): Button {
  const c = scene.add.container(x, y) as Button;
  const g = scene.add.graphics();
  let enabled = true;
  const draw = (pressed: boolean) => {
    g.clear();
    const col = enabled ? color : 0x777788;
    const off = pressed ? 4 : 0;
    g.fillStyle(INK_COLOR, 1);
    g.fillRoundedRect(-w / 2 - 4, -h / 2 - 4 + 8, w + 8, h + 8, 22);
    g.fillStyle(darken(col, 0.3), 1);
    g.fillRoundedRect(-w / 2, -h / 2 + 8, w, h, 18);
    g.fillStyle(col, 1);
    g.fillRoundedRect(-w / 2, -h / 2 + off, w, h - 6, 18);
    g.lineStyle(5, INK_COLOR, 1);
    g.strokeRoundedRect(-w / 2 - 2, -h / 2 - 2 + off, w + 4, h + 4 - off + 6, 20);
    g.fillStyle(lighten(col, 0.5), 0.6);
    g.fillRoundedRect(-w / 2 + 12, -h / 2 + 6 + off, w * 0.5, 8, 4);
    t.y = off - 2;
  };
  const t = txt(scene, 0, 0, label, size);
  c.add([g, t]);
  c.label = t;
  draw(false);
  c.setSize(w, h + 8);
  c.setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => enabled && draw(true));
  c.on('pointerout', () => draw(false));
  c.on('pointerup', () => {
    if (!enabled) return;
    draw(false);
    scene.tweens.add({ targets: c, scale: { from: 0.92, to: 1 }, duration: 160, ease: 'Back.Out' });
    onClick();
  });
  c.setEnabled = (v: boolean) => {
    enabled = v;
    draw(false);
  };
  return c;
}

/** Panel tipo tarjeta cartoon. */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, color = 0xfff3d6) {
  const g = scene.add.graphics();
  g.fillStyle(INK_COLOR, 1);
  g.fillRoundedRect(x - w / 2 - 5, y - h / 2 - 5 + 8, w + 10, h + 10, 30);
  g.fillStyle(color, 1);
  g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 26);
  g.lineStyle(6, INK_COLOR, 1);
  g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 26);
  return g;
}

export function popText(scene: Phaser.Scene, x: number, y: number, s: string, color = '#ffeb3b', size = 40) {
  const t = txt(scene, x, y, s, size, color).setDepth(1000).setScale(0.2);
  scene.tweens.add({ targets: t, scale: 1, duration: 250, ease: 'Back.Out' });
  scene.tweens.add({ targets: t, y: y - 70, alpha: 0, delay: 600, duration: 500, onComplete: () => t.destroy() });
  return t;
}
