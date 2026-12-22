import Phaser from 'phaser';
import { ERAS, eraUnlocked, loadSave, menuEra } from '../data';
import { audio } from '../audio';
import { unitSprite } from '../game/Units';
import { ERA_SKIN, button, fit, icon, menuBackdrop, picture, ribbon, txt } from '../ui';

/** Supervivencia: un cartel por época con su récord. */
export class SurvivalScene extends Phaser.Scene {
  constructor() {
    super('Survival');
  }

  create() {
    const shown = ERAS[menuEra(loadSave(), this.registry.get('eraIndex'))];
    audio.playMusic(`menu_${shown.id}`);
    const save = loadSave();
    menuBackdrop(this, shown.id, 0.5);
    ribbon(this, 360, 70, 600, 'SUPERVIVENCIA', 'red', 46);

    ERAS.forEach((era, i) => {
      const y = 262 + i * 236;
      const ok = eraUnlocked(save, i);
      const { img } = picture(this, 360, y, 680, 226, `battle_${era.id}`, ok ? ERA_SKIN[i] : 'lock', 0.62);
      this.add.rectangle(360, y - 2, 634, 176, 0x120a34, ok ? 0.28 : 0.6);
      const u = unitSprite(this, 126, y + 74, era.id, 'heavy', 'e', 1.15);
      txt(this, 350, y - 52, ok ? era.name.toUpperCase() : '? ? ?', 32, ok ? '#ffe27a' : '#b9b2d8', 8);
      if (!ok) {
        img.setTint(0x1d1640);
        u.stop().setTintFill(0x07040f);
        icon(this, 580, y - 4, 'ic_lock', 92);
        fit(txt(this, 350, y + 20, eraUnlocked(save, i - 1) ? `Termina la campaña de\n${ERAS[i - 1].name}` : 'Época sin descubrir', 22, '#ffffff', 6), 300);
        return;
      }
      const rec = save.survival[era.id];
      icon(this, 236, y + 16, 'ic_trophy', 62);
      txt(this, 366, y + 4, rec ? `OLEADA ${rec.waves}` : 'SIN RÉCORD', 28, '#ffffff', 7);
      if (rec) txt(this, 366, y + 40, `${rec.score} pts`, 22, '#8ff0ff', 6);
      button(this, 576, y, 176, 104, 'JUGAR', 'green', () => {
        this.registry.set('eraIndex', i);
        this.scene.start('Game', { eraIndex: i, mode: 'survival', level: 1 });
      }, 36);
    });

    button(this, 360, 1220, 280, 88, 'VOLVER', 'orange', () => this.scene.start('Mode'), 34, 'g_back');
  }
}
