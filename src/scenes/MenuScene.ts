import Phaser from 'phaser';
import {
  ERAS,
  KINDS,
  LEVELS_PER_ERA,
  eraUnlocked,
  loadSave,
  playerLevel,
  xpForLevel,
} from '../data';
import { drawEraBackground, INK_COLOR } from '../game/Art';
import { button, panel, txt } from '../ui';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    const save = loadSave();
    let eraIndex: number = this.registry.get('eraIndex') ?? 0;
    const era = ERAS[eraIndex];
    const unlocked = eraUnlocked(save, eraIndex);

    drawEraBackground(this, era, 0, 0, 720, 1280, 760);

    // Título
    const title = txt(this, 360, 110, 'TCUBE\nFIGHT', 96, '#ffd23f', 14).setLineSpacing(-20);
    this.tweens.add({ targets: title, scale: 1.05, yoyo: true, repeat: -1, duration: 900, ease: 'Sine.InOut' });
    title.setAngle(-4);

    // Jugador: nivel, XP, monedas
    const lvl = playerLevel(save.xp);
    panel(this, 360, 262, 640, 84, 0x2b1d4a);
    txt(this, 120, 262, `NV ${lvl}`, 38, '#7cf3ff');
    const cur = xpForLevel(lvl);
    const next = xpForLevel(lvl + 1);
    const pct = Phaser.Math.Clamp((save.xp - cur) / (next - cur), 0, 1);
    const bar = this.add.graphics();
    bar.fillStyle(INK_COLOR, 1).fillRoundedRect(190, 246, 260, 32, 14);
    bar.fillStyle(0x7cf3ff, 1).fillRoundedRect(194, 250, Math.max(16, 252 * pct), 24, 10);
    txt(this, 320, 262, `${save.xp - cur}/${next - cur} XP`, 20, '#ffffff', 5);
    this.add.image(520, 262, 'coin').setScale(0.8);
    txt(this, 600, 262, `${save.coins}`, 36, '#ffd23f');

    // Selector de época
    panel(this, 360, 470, 640, 300, unlocked ? 0xfff3d6 : 0xb0a8c0);
    txt(this, 360, 352, `ÉPOCA ${eraIndex + 1}: ${era.name.toUpperCase()}`, 34, '#ffffff');
    const change = (d: number) => {
      const n = Phaser.Math.Wrap(eraIndex + d, 0, ERAS.length);
      this.registry.set('eraIndex', n);
      this.scene.restart();
    };
    button(this, 70, 470, 70, 90, '<', 0xff8c42, () => change(-1), 44);
    button(this, 650, 470, 70, 90, '>', 0xff8c42, () => change(1), 44);

    KINDS.forEach((k, i) => {
      const x = 165 + i * 130;
      const img = this.add.image(x, 450, `u_${era.id}_${k}_p`).setScale(1.05);
      if (!unlocked) img.setTint(0x222222);
      this.tweens.add({
        targets: img,
        y: 440,
        yoyo: true,
        repeat: -1,
        duration: 420 + i * 60,
        ease: 'Sine.InOut',
      });
      txt(this, x, 528, unlocked ? era.unitNames[k] : '???', 18, '#ffffff', 5);
    });
    if (!unlocked) {
      txt(this, 360, 590, 'Completa la época anterior', 26, '#ff6b6b', 6);
    }

    // Niveles de campaña
    const done = save.progress[era.id] ?? 0;
    txt(this, 360, 670, 'CAMPAÑA', 40, '#ffffff');
    for (let i = 0; i < LEVELS_PER_ERA; i++) {
      const x = 120 + i * 120;
      const playable = unlocked && i <= done;
      const b = button(
        this,
        x,
        750,
        96,
        96,
        `${i + 1}`,
        i < done ? 0x4ee06b : 0xff4d5e,
        () => this.scene.start('Game', { eraIndex, mode: 'campaign', level: i + 1 }),
        44,
      );
      b.setEnabled(playable);
      if (i < done) this.add.image(x + 34, 712, 'star').setScale(0.6);
    }

    // Supervivencia con récord por época
    const rec = save.survival[era.id];
    const sb = button(
      this,
      360,
      900,
      540,
      100,
      'SUPERVIVENCIA',
      0x9b5cff,
      () => this.scene.start('Game', { eraIndex, mode: 'survival', level: 1 }),
      42,
    );
    sb.setEnabled(unlocked);
    txt(
      this,
      360,
      975,
      rec ? `Récord ${era.name}: oleada ${rec.waves} · ${rec.score} pts` : `Sin récord en ${era.name}`,
      24,
      '#ffeb3b',
      6,
    );

    button(this, 360, 1080, 540, 100, 'MEJORAS', 0x3fa9ff, () => this.scene.start('Shop'), 42);

    txt(this, 360, 1210, 'Junta líneas con bloques de color:\ncada color invoca su tipo de unidad', 22, '#ffffff', 5);
  }
}
