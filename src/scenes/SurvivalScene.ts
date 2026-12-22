import Phaser from 'phaser';
import { ERAS, eraUnlocked, loadSave } from '../data';
import { drawEraBackground } from '../game/Art';
import { audio } from '../audio';
import { button, drawIcon, panel, ribbon, txt } from '../ui';

/** Supervivencia: una tarjeta por época con su récord y botón JUGAR. */
export class SurvivalScene extends Phaser.Scene {
  constructor() {
    super('Survival');
  }

  create() {
    audio.playMusic('menu');
    const save = loadSave();
    const eraIndex: number = this.registry.get('eraIndex') ?? 0;
    drawEraBackground(this, ERAS[eraIndex], 0, 0, 720, 1280, 1180);
    this.add.rectangle(360, 640, 720, 1280, 0x1a1036, 0.3);

    ribbon(this, 360, 70, 520, 'SUPERVIVENCIA', 0xff6b3d, 44);
    txt(this, 360, 150, 'Aguanta todas las oleadas que puedas.\nCada época guarda su propio récord.', 24, '#ffffff', 6);

    ERAS.forEach((era, i) => {
      const y = 320 + i * 220;
      const ok = eraUnlocked(save, i);
      panel(this, 360, y, 650, 196, ok ? [0x8d6e63, 0x78909c, 0x5c6bc0, 0x4a2a8a][i] : 0x6d6787);
      const u = this.add.image(110, y + 70, `u_${era.id}_heavy_e`).setOrigin(0.5, 0.95).setScale(0.95);
      if (!ok) u.setTint(0x222222);
      txt(this, 330, y - 52, era.name.toUpperCase(), 32, '#ffd23f', 8);
      const rec = save.survival[era.id];
      const g = this.add.graphics();
      drawIcon(g, 'trophy', 222, y + 2, 1.2, 0xffd23f);
      txt(this, 345, y + 2, rec ? `Récord: oleada ${rec.waves}` : 'Sin récord', 26, '#ffffff', 6);
      if (rec) txt(this, 345, y + 40, `${rec.score} pts`, 22, '#7cf3ff', 5);
      if (ok) {
        button(this, 570, y + 10, 160, 100, 'JUGAR', 0x4ee06b, () => {
          this.registry.set('eraIndex', i);
          this.scene.start('Game', { eraIndex: i, mode: 'survival', level: 1 });
        }, 32);
      } else {
        drawIcon(g, 'lock', 570, y + 4, 2.4);
        txt(this, 330, y + 70, 'Completa la campaña anterior', 18, '#ffffff', 5);
      }
    });

    button(this, 360, 1215, 320, 90, 'VOLVER', 0xff8c42, () => this.scene.start('Mode'), 36, 'back');
  }
}
