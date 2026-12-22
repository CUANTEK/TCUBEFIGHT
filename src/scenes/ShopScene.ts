import Phaser from 'phaser';
import { BASE_STATS, ERAS, KINDS, KIND_LABEL, loadSave, upgradeCost, writeSave, menuEra } from '../data';
import { audio } from '../audio';
import { unitSprite } from '../game/Units';
import { button, confetti, fit, icon, menuBackdrop, panel, pill, popText, rays, ribbon, txt } from '../ui';

const TONE = { infantry: '#ff8d8d', archer: '#8fd0ff', flyer: '#a4f58a', heavy: '#ffe27a' };

export class ShopScene extends Phaser.Scene {
  constructor() {
    super('Shop');
  }

  create() {
    const save = loadSave();
    const era = ERAS[menuEra(loadSave(), this.registry.get('eraIndex'))];
    audio.playMusic(`menu_${era.id}`);
    menuBackdrop(this, era.id, 0.4);

    ribbon(this, 360, 72, 460, 'MEJORAS', 'orange', 54);
    pill(this, 372, 168, 220, 56);
    icon(this, 280, 168, 'ic_coin', 70);
    fit(txt(this, 390, 168, `${save.coins}`, 34, '#ffe27a', 7), 140);

    KINDS.forEach((k, i) => {
      const y = 316 + i * 214;
      panel(this, 360, y, 670, 202, 'night');
      rays(this, 128, y - 4, 160, Phaser.Display.Color.HexStringToColor(TONE[k]).color, 0.5);
      unitSprite(this, 128, y + 58, era.id, k, 'p', k === 'heavy' ? 0.85 : 1.25);
      icon(this, 236, y - 56, `block_${k}`, 44);
      const name = fit(txt(this, 0, y - 56, era.unitNames[k], 32, TONE[k], 7), 200);
      name.setOrigin(0, 0.5).setX(264);
      const lvl = save.unitLevels[k];
      const s = BASE_STATS[k];
      const now = 1 + 0.15 * (lvl - 1);
      txt(this, 218, y - 14, `Nivel ${lvl} · ${KIND_LABEL[k]}`, 21, '#ffffff', 5).setOrigin(0, 0.5);
      const stat = (row: number, ic: string, base: number, col: string) => {
        icon(this, 234, y + 22 + row * 36, ic, 32);
        txt(this, 258, y + 22 + row * 36, `${Math.round(base * now)}`, 23, '#ffffff', 5).setOrigin(0, 0.5);
        txt(this, 322, y + 22 + row * 36, `+${Math.max(1, Math.round(base * 0.15))}`, 21, col, 5).setOrigin(0, 0.5);
      };
      stat(0, 'ic_heart', s.hp, '#a4f58a');
      stat(1, 'ic_swords', s.atk, '#a4f58a');

      const cost = upgradeCost(lvl);
      const buy = () => {
        const sv = loadSave();
        const c = upgradeCost(sv.unitLevels[k]);
        if (sv.coins < c) {
          popText(this, 552, y - 40, '¡Faltan monedas!', '#ff8d8d', 26);
          audio.invalid();
          return;
        }
        sv.coins -= c;
        sv.unitLevels[k] += 1;
        writeSave(sv);
        popText(this, 360, y - 30, '¡NIVEL ARRIBA!', '#a4f58a', 48);
        confetti(this, 128, y, 22);
        audio.upgrade();
        this.time.delayedCall(900, () => this.scene.restart());
      };
      const b = button(this, 556, y, 200, 108, `${cost}`, 'green', buy, 36, 'ic_coin');
      b.setEnabled(save.coins >= cost);
    });

    button(this, 360, 1204, 280, 92, 'VOLVER', 'orange', () => this.scene.start('Menu'), 34, 'g_back');
  }
}
