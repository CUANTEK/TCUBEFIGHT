import Phaser from 'phaser';
import { ERAS, LEVELS_PER_ERA, eraUnlocked, loadSave } from '../data';
import { audio } from '../audio';
import { face, unitSprite } from '../game/Units';
import { Button, ERA_SKIN, INK, button, fit, icon, menuBackdrop, panel, pulse, ribbon, roundButton, txt } from '../ui';

const NODES: [number, number][] = [
  [150, 965],
  [470, 915],
  [250, 770],
  [560, 660],
  [300, 520],
];

/** Mapa de campaña: camino de piedras con niveles y botón "JUGAR NIVEL X". */
export class CampaignScene extends Phaser.Scene {
  constructor() {
    super('Campaign');
  }

  create() {
    audio.playMusic('menu');
    const save = loadSave();
    const eraIndex: number = this.registry.get('eraIndex') ?? 0;
    const era = ERAS[eraIndex];
    const unlocked = eraUnlocked(save, eraIndex);
    const done = save.progress[era.id] ?? 0;
    menuBackdrop(this, era.id, 0.12);

    ribbon(this, 360, 66, 440, 'CAMPAÑA', 'purple', 48);
    panel(this, 360, 205, 500, 128, ERA_SKIN[eraIndex]);
    txt(this, 360, 178, `ÉPOCA ${eraIndex + 1} DE ${ERAS.length}`, 22, '#8ff0ff', 6);
    fit(txt(this, 360, 214, era.name.toUpperCase(), 40, '#ffe27a', 9), 420);
    const change = (d: number) => {
      this.registry.set('eraIndex', eraIndex + d);
      this.scene.restart();
    };
    if (eraIndex > 0) roundButton(this, 62, 202, 92, 'orange', 'g_back', () => change(-1));
    if (eraIndex < ERAS.length - 1) pulse(this, roundButton(this, 658, 202, 92, 'orange', 'g_play', () => change(1)));

    // Camino de losas
    const g = this.add.graphics();
    for (let i = 0; i < NODES.length - 1; i++) {
      const [x1, y1] = NODES[i];
      const [x2, y2] = NODES[i + 1];
      const mx = (x1 + x2) / 2 + (i % 2 ? -110 : 110);
      const my = (y1 + y2) / 2 + 20;
      const n = Math.round(Phaser.Math.Distance.Between(x1, y1, x2, y2) / 40);
      for (let j = 1; j < n; j++) {
        const t = j / n;
        const x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * mx + t * t * x2;
        const y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * my + t * t * y2 + 10;
        g.fillStyle(INK, 1).fillEllipse(x, y + 4, 38, 26);
        g.fillStyle(i < done ? 0xc98a1a : 0x8c86a8, 1).fillEllipse(x, y + 1, 31, 20);
        g.fillStyle(i < done ? 0xffdc5a : 0xe6e2f5, 1).fillEllipse(x, y - 2, 30, 17);
      }
    }

    // Jefe de la época esperando al final
    const [bx, by] = NODES[LEVELS_PER_ERA - 1];
    this.add.image(bx + 150, by + 20, 'ring_e');
    const boss = unitSprite(this, bx + 150, by + 20, era.id, 'heavy', 'e', 1.05);
    icon(this, bx + 150, by - (boss.getData('bodyH') as number) + 2, 'ic_crown', 52);

    let selected = Math.min(done, LEVELS_PER_ERA - 1);
    let play: Button | null = null;
    const hero = unitSprite(this, 0, 0, era.id, 'infantry', 'p', 0.95).setDepth(20);
    const select = (i: number) => {
      selected = i;
      const [x, y] = NODES[i];
      face(hero, false);
      this.tweens.add({ targets: hero, x: x - 4, y: y - 24, duration: 260, ease: 'Sine.Out' });
      play?.label.setText(`JUGAR NIVEL ${i + 1}`);
    };
    hero.setPosition(NODES[selected][0] - 4, NODES[selected][1] - 24);
    NODES.forEach(([x, y], i) => {
      const playable = unlocked && i <= done;
      const img = this.add.image(x, y, `node_${i < done ? 'done' : playable ? 'now' : 'lock'}`);
      if (playable) txt(this, x, y - 1, `${i + 1}`, 46, '#ffffff', 9);
      else icon(this, x, y - 6, 'ic_lock', 54);
      const got = save.stars[era.id]?.[i] ?? 1;
      if (i < done)
        for (let s = 0; s < 3; s++) {
          const st = icon(this, x - 36 + s * 36, y + (s === 1 ? 62 : 54), 'ic_star', 38);
          if (s >= got) st.setTint(0x3a3458);
        }
      if (i === done && playable) this.tweens.add({ targets: img, scale: 1.08, yoyo: true, repeat: -1, duration: 500 });
      if (playable)
        img.setInteractive({ useHandCursor: true }).on('pointerup', () => {
          audio.pick();
          select(i);
        });
    });

    if (unlocked) {
      play = button(this, 400, 1160, 560, 130, `JUGAR NIVEL ${selected + 1}`, 'green', () => this.scene.start('Game', { eraIndex, mode: 'campaign', level: selected + 1 }), 46, 'ic_swords');
      pulse(this, play);
    } else {
      hero.setVisible(false);
      panel(this, 400, 1160, 560, 150, 'lock');
      icon(this, 180, 1158, 'ic_lock', 80);
      txt(this, 430, 1138, 'BLOQUEADA', 36, '#ff9a9a', 8);
      fit(txt(this, 430, 1178, `Completa ${ERAS[eraIndex - 1].name}`, 24, '#ffffff', 6), 380);
    }
    roundButton(this, 66, 1160, 96, 'orange', 'g_back', () => this.scene.start('Mode'));
  }
}
