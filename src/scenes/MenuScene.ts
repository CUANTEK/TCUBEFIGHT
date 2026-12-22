import Phaser from 'phaser';
import { ERAS, KINDS, loadSave, playerLevel, xpForLevel } from '../data';
import { audio } from '../audio';
import { unitSprite } from '../game/Units';
import { audioToggles, bar, button, fit, icon, menuBackdrop, pill, pulse, rays, txt } from '../ui';

/** Portada: logo, el ejército de la época marchando y un gran botón JUGAR. */
export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    audio.playMusic('menu');
    const save = loadSave();
    const era = ERAS[this.registry.get('eraIndex') ?? 0];
    menuBackdrop(this, era.id);

    // Nivel y monedas
    const lvl = playerLevel(save.xp);
    const cur = xpForLevel(lvl);
    const next = xpForLevel(lvl + 1);
    bar(this, 226, 56, 290, 'cyan', 28).set((save.xp - cur) / (next - cur));
    txt(this, 240, 56, `${save.xp - cur}/${next - cur} XP`, 20, '#ffffff', 5);
    this.add.image(64, 56, 'round_blue').setDisplaySize(84, 88);
    txt(this, 64, 51, `${lvl}`, 38, '#ffffff', 8);
    pill(this, 584, 56, 220, 54);
    icon(this, 490, 56, 'ic_coin', 66);
    fit(txt(this, 600, 56, `${save.coins}`, 32, '#ffe27a', 6), 140);

    rays(this, 360, 300, 900, 0xfff2b0, 0.35);
    const logo = this.add.image(360, 310, 'logo').setScale(0.4);
    this.tweens.add({ targets: logo, scale: 1.02, duration: 600, ease: 'Back.Out' });
    this.tweens.add({ targets: logo, y: 322, angle: { from: -1.2, to: 1.2 }, yoyo: true, repeat: -1, duration: 1500, ease: 'Sine.InOut' });

    // El ejército marcha y persigue a un enemigo por el camino
    const march = (x: number, y: number, kind: (typeof KINDS)[number], side: 'p' | 'e') => {
      this.add.image(x, y, `ring_${side}`).setScale(kind === 'heavy' ? 1.15 : 0.85).setAlpha(kind === 'flyer' ? 0.4 : 0.8);
      const u = unitSprite(this, x, y - (kind === 'flyer' ? 96 : 0), era.id, kind, side, 1.3);
      if (kind === 'flyer') this.tweens.add({ targets: u, y: u.y - 16, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.InOut' });
    };
    march(104, 890, 'heavy', 'p');
    march(300, 868, 'flyer', 'p');
    march(270, 926, 'infantry', 'p');
    march(408, 912, 'archer', 'p');
    march(610, 906, 'heavy', 'e');

    pulse(this, button(this, 360, 1056, 470, 136, 'JUGAR', 'green', () => this.scene.start('Mode'), 70, 'g_play'));
    button(this, 360, 1194, 380, 104, 'MEJORAS', 'orange', () => this.scene.start('Shop'), 42, 'ic_hammer');
    const [, s] = audioToggles(this, 84, 1194);
    s.x = 636;
  }
}
