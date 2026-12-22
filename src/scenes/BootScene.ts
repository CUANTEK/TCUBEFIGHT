import Phaser from 'phaser';
import { ERAS, KINDS, loadSave, menuEra } from '../data';
import { ICONS, UI } from '../game/assetlist';
import { FRAME, bossKey, createUnitAnims, unitKey } from '../game/Units';
import { txt } from '../ui';

/** Carga todo el arte con una barra de progreso. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    const title = txt(this, 360, 560, 'TCUBE FIGHT', 76, '#ffd23f', 14);
    this.tweens.add({ targets: title, scale: 1.05, yoyo: true, repeat: -1, duration: 500, ease: 'Sine.InOut' });
    this.add.rectangle(360, 680, 468, 44, 0x1c1333).setStrokeStyle(5, 0xffd042);
    const bar = this.add.rectangle(134, 680, 1, 30, 0x58d52a).setOrigin(0, 0.5);
    const pct = txt(this, 360, 680, '0%', 24, '#ffffff', 5);
    this.load.on('progress', (v: number) => {
      bar.width = 452 * v;
      pct.setText(`${Math.round(v * 100)}%`);
    });

    this.load.setPath('assets/');
    for (const k of UI) this.load.image(k, `ui/${k}.webp`);
    for (const k of ICONS) this.load.image(`ic_${k}`, `icons/${k}.webp`);
    for (const era of ERAS) {
      for (const k of ['battle', 'menu', 'base', 'portal']) this.load.image(`${k}_${era.id}`, `bg/${k}_${era.id}.webp`);
      this.load.spritesheet(bossKey(era.id), `units/${era.id}_boss.webp`, { frameWidth: FRAME * 2, frameHeight: FRAME * 2 });
      for (const kind of KINDS)
        for (const s of ['p', 'e'] as const) {
          const key = unitKey(era.id, kind, s);
          this.load.spritesheet(key, `units/${key.slice(2)}.webp`, { frameWidth: FRAME, frameHeight: FRAME });
        }
    }
  }

  create() {
    for (const era of ERAS) for (const kind of KINDS) for (const s of ['p', 'e'] as const) createUnitAnims(this, unitKey(era.id, kind, s));
    for (const era of ERAS) createUnitAnims(this, bossKey(era.id));
    this.registry.set('eraIndex', menuEra(loadSave(), undefined));
    this.scene.start('Menu');
  }
}
