import Phaser from 'phaser';
import { ERAS, KINDS, loadSave, playerLevel, xpForLevel } from '../data';
import { drawEraBackground } from '../game/Art';
import { audio } from '../audio';
import { INK, fillSmooth, squircle, strokeSmooth } from '../game/Draw';
import { audioToggles, button, panel, pulse, txt } from '../ui';

/** Pantalla de inicio: título, desfile de unidades y un gran botón JUGAR. */
export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    audio.playMusic('menu');
    const save = loadSave();
    const eraIndex: number = this.registry.get('eraIndex') ?? 0;
    const era = ERAS[eraIndex];
    drawEraBackground(this, era, 0, 0, 720, 1280, 820);

    // Logo
    const logo = this.add.container(360, 190);
    const lg = this.add.graphics();
    const plate = squircle(-270, -120, 540, 240, 60, 4, 11);
    fillSmooth(lg, plate.map(([x, y]) => [x + 6, y + 14]), 0x000000, 0.3);
    fillSmooth(lg, plate, 0x7c4dff);
    strokeSmooth(lg, plate, 9);
    fillSmooth(lg, squircle(-240, -104, 480, 60, 30, 2, 4), 0xb39dff, 0.6);
    // bloquecitos decorativos
    const colors = [0xff4d5e, 0x3fa9ff, 0x4ee06b, 0xffc93c];
    colors.forEach((c, i) => {
      const bx = -250 + i * 150 + (i % 2) * 20;
      const by = i % 2 ? 96 : -150;
      const b = squircle(bx, by, 46, 46, 12, 1.5, i + 20);
      fillSmooth(lg, b, c);
      strokeSmooth(lg, b, 5);
    });
    logo.add(lg);
    logo.add(txt(this, 0, -36, 'TCUBE', 104, '#ffd23f', 16));
    logo.add(txt(this, 0, 56, 'FIGHT', 104, '#ffffff', 16));
    logo.setAngle(-3);
    this.tweens.add({ targets: logo, angle: 3, yoyo: true, repeat: -1, duration: 1600, ease: 'Sine.InOut' });
    this.tweens.add({ targets: logo, y: 200, yoyo: true, repeat: -1, duration: 1100, ease: 'Sine.InOut' });

    // Tarjeta del jugador
    const lvl = playerLevel(save.xp);
    panel(this, 360, 400, 600, 96, 0x2b1d4a);
    txt(this, 130, 400, `NV ${lvl}`, 40, '#7cf3ff');
    const cur = xpForLevel(lvl);
    const next = xpForLevel(lvl + 1);
    const pct = Phaser.Math.Clamp((save.xp - cur) / (next - cur), 0, 1);
    const bar = this.add.graphics();
    const track = squircle(200, 384, 240, 32, 15, 0.8, 5);
    fillSmooth(bar, track, INK);
    if (pct > 0) fillSmooth(bar, squircle(204, 388, Math.max(28, 232 * pct), 24, 11, 0.4, 6), 0x7cf3ff);
    txt(this, 320, 400, `${save.xp - cur}/${next - cur} XP`, 20, '#ffffff', 5);
    this.add.image(510, 400, 'coin').setScale(0.85);
    txt(this, 590, 400, `${save.coins}`, 38, '#ffd23f');

    // Desfile de unidades sobre el suelo
    KINDS.forEach((k, i) => {
      const img = this.add.image(140 + i * 150, 826, `u_${era.id}_${k}_p`).setOrigin(0.5, 0.95).setScale(k === 'heavy' ? 1.0 : 0.85);
      this.tweens.add({ targets: img, y: 808, yoyo: true, repeat: -1, duration: 380 + i * 70, ease: 'Sine.InOut', delay: i * 120 });
    });

    // Botones principales
    const play = button(this, 360, 990, 480, 130, 'JUGAR', 0x4ee06b, () => this.scene.start('Mode'), 64, 'play');
    pulse(this, play);
    button(this, 360, 1140, 360, 100, 'MEJORAS', 0x3fa9ff, () => this.scene.start('Shop'), 40, 'up');
    const [, sfxT] = audioToggles(this, 82, 1142);
    sfxT.x = 638;

    txt(this, 360, 1236, 'Completa líneas: cada color invoca su tipo de unidad', 20, '#ffffff', 5);
  }
}
