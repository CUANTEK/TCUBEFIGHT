import Phaser from 'phaser';
import { ERAS, LEVELS_PER_ERA, eraUnlocked, loadSave } from '../data';
import { drawEraBackground } from '../game/Art';
import { audio } from '../audio';
import { INK, P, ball, dark, light } from '../game/Draw';
import { Button, button, drawIcon, panel, pulse, ribbon, txt } from '../ui';

/** Mapa de campaña: camino con niveles y botón claro "JUGAR NIVEL X". */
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
    drawEraBackground(this, era, 0, 0, 720, 1280, 330);

    ribbon(this, 360, 70, 420, 'CAMPAÑA', 0x7c4dff, 46);

    // Selector de época
    panel(this, 360, 200, 520, 100, 0x2b1d4a);
    txt(this, 360, 186, `ÉPOCA ${eraIndex + 1} de ${ERAS.length}`, 22, '#7cf3ff', 5);
    txt(this, 360, 218, era.name.toUpperCase(), 36, '#ffd23f', 8);
    const change = (d: number) => {
      const n = eraIndex + d;
      if (n < 0 || n >= ERAS.length) return;
      this.registry.set('eraIndex', n);
      this.scene.restart();
    };
    const prev = button(this, 70, 200, 84, 84, '', 0xff8c42, () => change(-1), 30, 'back');
    const nextB = button(this, 650, 200, 84, 84, '', 0xff8c42, () => change(1), 30, 'play');
    prev.setEnabled(eraIndex > 0);
    nextB.setEnabled(eraIndex < ERAS.length - 1);
    prev.label.setVisible(false);
    nextB.label.setVisible(false);

    // Camino serpenteante
    const nodes: P[] = [
      [170, 930],
      [510, 820],
      [220, 690],
      [520, 560],
      [290, 430],
    ];
    const g = this.add.graphics();
    const path: P[] = [];
    for (let i = 0; i < nodes.length - 1; i++) {
      const [x1, y1] = nodes[i];
      const [x2, y2] = nodes[i + 1];
      for (let t = 0; t < 1; t += 0.05) {
        const mx = (x1 + x2) / 2 + (i % 2 ? -90 : 90);
        const x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * mx + t * t * x2;
        const y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * ((y1 + y2) / 2) + t * t * y2;
        path.push([x, y]);
      }
    }
    path.push(nodes[nodes.length - 1]);
    for (const [w, c] of [[44, INK], [34, light(era.ground, 0.35)]] as [number, number][]) {
      g.lineStyle(w, c, 1);
      g.beginPath();
      g.moveTo(path[0][0], path[0][1]);
      for (const [x, y] of path) g.lineTo(x, y);
      g.strokePath();
    }
    g.fillStyle(dark(era.ground, 0.1), 1);
    for (let i = 0; i < path.length; i += 3) g.fillCircle(path[i][0], path[i][1], 4);

    // Nodos
    let selected = Math.min(done, LEVELS_PER_ERA - 1);
    const playBtn = { b: null as Button | null };
    const ringG = this.add.graphics();
    const marker = this.add.image(0, 0, `u_${era.id}_infantry_p`).setOrigin(0.5, 0.95).setScale(0.75).setDepth(20);
    this.tweens.add({ targets: marker, scaleY: 0.7, yoyo: true, repeat: -1, duration: 300 });
    const select = (i: number) => {
      selected = i;
      const [x, y] = nodes[i];
      ringG.clear();
      ringG.lineStyle(8, 0xffffff, 1);
      ringG.strokeCircle(x, y, 64);
      ringG.lineStyle(4, INK, 1);
      ringG.strokeCircle(x, y, 68);
      marker.setPosition(x + 6, y - 50);
      playBtn.b?.label.setText(`JUGAR NIVEL ${i + 1}`);
    };
    nodes.forEach(([x, y], i) => {
      const playable = unlocked && i <= done;
      const completed = i < done;
      const color = completed ? 0x4ee06b : playable ? 0xffc93c : 0x8a84a3;
      const ng = this.add.graphics();
      ng.fillStyle(0x000000, 0.25).fillCircle(x + 3, y + 10, 52);
      ball(ng, x, y, 52, color, 7);
      if (playable) txt(this, x, y + 2, `${i + 1}`, 56, '#ffffff', 10);
      else drawIcon(ng, 'lock', x, y, 2.2);
      if (completed) for (let s = 0; s < 3; s++) this.add.image(x - 34 + s * 34, y + 58, 'star').setScale(0.55);
      if (i === done && playable) {
        const bubble = txt(this, x + 90, y - 40, '¡AQUÍ!', 28, '#ff4d5e', 7);
        this.tweens.add({ targets: bubble, x: x + 100, yoyo: true, repeat: -1, duration: 500 });
      }
      const z = this.add.zone(x, y, 120, 120).setInteractive({ useHandCursor: playable });
      z.on('pointerup', () => {
        if (playable) select(i);
      });
    });

    // Botón jugar (explícito)
    if (unlocked) {
      playBtn.b = button(
        this,
        360,
        1110,
        520,
        116,
        `JUGAR NIVEL ${selected + 1}`,
        0x4ee06b,
        () => this.scene.start('Game', { eraIndex, mode: 'campaign', level: selected + 1 }),
        46,
        'play',
      );
      pulse(this, playBtn.b);
      select(selected);
      txt(this, 360, 1030, 'Toca un nivel para elegirlo', 22, '#ffffff', 5);
    } else {
      marker.setVisible(false);
      panel(this, 360, 1110, 600, 130, 0x2b1d4a);
      txt(this, 360, 1095, 'BLOQUEADA', 34, '#ff6b6b', 7);
      txt(this, 360, 1135, `Completa ${ERAS[eraIndex - 1].name} para entrar`, 24, '#ffffff', 5);
    }

    button(this, 110, 1235, 190, 70, 'VOLVER', 0xff8c42, () => this.scene.start('Mode'), 26, 'back');
  }
}
