import Phaser from 'phaser';
import { ERAS } from '../data';
import { drawEraBackground } from '../game/Art';
import { audio } from '../audio';
import { button, drawIcon, panel, ribbon, txt } from '../ui';

/** Elegir modo: Campaña o Supervivencia, con explicación clara. */
export class ModeScene extends Phaser.Scene {
  constructor() {
    super('Mode');
  }

  create() {
    audio.playMusic('menu');
    const eraIndex: number = this.registry.get('eraIndex') ?? 0;
    const era = ERAS[eraIndex];
    drawEraBackground(this, era, 0, 0, 720, 1280, 1160);
    this.add.rectangle(360, 640, 720, 1280, 0x1a1036, 0.35);

    ribbon(this, 360, 110, 520, '¿CÓMO JUGAR?', 0xff4d5e, 46);

    const card = (y: number, color: number, icon: 'map' | 'skull', title: string, desc: string, unitKey: string, target: string) => {
      panel(this, 360, y, 640, 380, color);
      const g = this.add.graphics();
      drawIcon(g, icon, 130, y - 110, 2.6);
      txt(this, 400, y - 120, title, 56, '#ffffff', 12);
      txt(this, 360, y - 20, desc, 26, '#ffffff', 6).setWordWrapWidth(560).setLineSpacing(6);
      const u = this.add.image(600, y + 120, unitKey).setScale(1.1).setOrigin(0.5, 0.95);
      this.tweens.add({ targets: u, y: y + 108, yoyo: true, repeat: -1, duration: 500, ease: 'Sine.InOut' });
      button(this, 300, y + 110, 360, 100, 'JUGAR', 0x4ee06b, () => this.scene.start(target), 46, 'play');
      // toda la tarjeta también es tocable
      this.add.zone(360, y - 60, 640, 240).setInteractive({ useHandCursor: true }).on('pointerup', () => this.scene.start(target));
    };

    card(
      420,
      0x7c4dff,
      'map',
      'CAMPAÑA',
      'Viaja por las épocas: Piedra, Castillos,\nActualidad y Futuro. ¡Gana niveles y desbloquea eras!',
      `u_${era.id}_infantry_p`,
      'Campaign',
    );
    card(
      840,
      0xff6b3d,
      'skull',
      'SUPERVIVENCIA',
      'Oleadas sin fin cada vez más difíciles.\n¡Bate tu récord en cada época!',
      `u_${era.id}_heavy_e`,
      'Survival',
    );

    button(this, 360, 1170, 320, 90, 'VOLVER', 0xff8c42, () => this.scene.start('Menu'), 36, 'back');
  }
}
