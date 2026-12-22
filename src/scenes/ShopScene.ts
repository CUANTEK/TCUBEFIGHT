import Phaser from 'phaser';
import { BASE_STATS, ERAS, KINDS, KIND_COLORS, KIND_LABEL, loadSave, upgradeCost, writeSave } from '../data';
import { drawEraBackground } from '../game/Art';
import { audio } from '../audio';
import { button, panel, popText, txt } from '../ui';

export class ShopScene extends Phaser.Scene {
  constructor() {
    super('Shop');
  }

  create() {
    audio.playMusic('menu');
    const save = loadSave();
    const eraIndex: number = this.registry.get('eraIndex') ?? 0;
    const era = ERAS[eraIndex];
    drawEraBackground(this, era, 0, 0, 720, 1280, 1000);

    txt(this, 360, 90, 'MEJORAS', 72, '#ffd23f', 12);
    this.add.image(300, 175, 'coin');
    const coinsT = txt(this, 380, 175, `${save.coins}`, 44, '#ffd23f');
    txt(this, 360, 225, 'Sube el nivel base de cada tipo de unidad', 22, '#ffffff', 5);

    KINDS.forEach((k, i) => {
      const y = 340 + i * 190;
      panel(this, 360, y, 650, 165, 0xfff3d6);
      const g = this.add.graphics();
      g.fillStyle(KIND_COLORS[k], 1).fillRoundedRect(50, y - 70, 18, 140, 8);
      this.add.image(140, y - 5, `u_${era.id}_${k}_p`).setScale(1.2);
      txt(this, 330, y - 48, `${era.unitNames[k]}`, 32, '#ffffff', 7);
      txt(this, 330, y - 12, KIND_LABEL[k], 22, '#' + KIND_COLORS[k].toString(16).padStart(6, '0'), 6);
      const lvl = save.unitLevels[k];
      const mult = 1 + 0.15 * (lvl - 1);
      const s = BASE_STATS[k];
      const lvT = txt(this, 330, y + 26, `NV ${lvl}`, 30, '#7cf3ff', 7);
      const stT = txt(this, 330, y + 58, `Vida ${Math.round(s.hp * mult)} · Daño ${Math.round(s.atk * mult)}`, 20, '#ffffff', 5);
      const cost = upgradeCost(lvl);
      const b = button(this, 570, y, 170, 90, `${cost}`, 0x4ee06b, () => {
        const sv = loadSave();
        const c = upgradeCost(sv.unitLevels[k]);
        if (sv.coins < c) {
          popText(this, 570, y - 40, '¡Faltan monedas!', '#ff6b6b', 26);
          audio.invalid();
          return;
        }
        sv.coins -= c;
        sv.unitLevels[k] += 1;
        writeSave(sv);
        popText(this, 570, y - 40, '¡NIVEL UP!', '#4ee06b', 30);
        audio.upgrade();
        this.time.delayedCall(350, () => this.scene.restart());
      }, 32);
      this.add.image(510, y + 2, 'coin').setScale(0.55);
      b.label.x = 18;
      b.setEnabled(save.coins >= cost);
      void lvT;
      void stT;
    });
    void coinsT;

    button(this, 360, 1190, 400, 100, 'VOLVER', 0xff8c42, () => this.scene.start('Menu'), 40, 'back');
  }
}
