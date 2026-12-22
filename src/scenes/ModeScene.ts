import Phaser from 'phaser';
import { ERAS, UnitKind, loadSave, menuEra } from '../data';
import { audio } from '../audio';
import { unitSprite } from '../game/Units';
import { PanelSkin, button, icon, menuBackdrop, picture, ribbon, txt } from '../ui';

/** Elegir modo: dos carteles ilustrados. */
export class ModeScene extends Phaser.Scene {
  constructor() {
    super('Mode');
  }

  create() {
    const era = ERAS[menuEra(loadSave(), this.registry.get('eraIndex'))];
    audio.playMusic(`menu_${era.id}`);
    menuBackdrop(this, era.id, 0.45);

    const card = (y: number, skin: PanelSkin, tone: 'purple' | 'red', ic: string, title: string, desc: string, cast: [number, UnitKind, 'p' | 'e'][], target: string) => {
      const go = () => this.scene.start(target);
      const { frame } = picture(this, 360, y, 660, 470, `battle_${era.id}`, skin, 0.4);
      frame.setInteractive({ useHandCursor: true }).on('pointerup', () => (audio.click(), go()));
      for (const [x, k, s] of cast) {
        this.add.image(x, y + 112, `ring_${s}`).setScale(k === 'heavy' ? 1.1 : 0.8);
        unitSprite(this, x, y + 112 - (k === 'flyer' ? 80 : 0), era.id, k, s, 1.2);
      }
      ribbon(this, 360, y - 212, 540, title, tone, 50);
      icon(this, 96, y - 206, ic, 104).setAngle(-10);
      txt(this, 360, y - 124, desc, 25, '#ffffff', 7);
      button(this, 360, y + 196, 320, 104, 'JUGAR', 'green', go, 48, 'g_play');
    };
    card(330, 'purple', 'purple', 'ic_map', 'CAMPAÑA', 'Conquista tu época y descubre la siguiente', [[130, 'archer', 'p'], [250, 'infantry', 'p'], [530, 'heavy', 'e']], 'Campaign');
    card(860, 'red', 'red', 'ic_skull', 'SUPERVIVENCIA', 'Oleadas sin fin: ¡rompe tu récord!', [[160, 'heavy', 'p'], [390, 'infantry', 'e'], [490, 'archer', 'e'], [590, 'flyer', 'e']], 'Survival');

    button(this, 360, 1200, 280, 92, 'VOLVER', 'orange', () => this.scene.start('Menu'), 34, 'g_back');
  }
}
