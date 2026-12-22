import Phaser from 'phaser';
import { audio } from '../audio';
import { button, icon, panel, txt } from '../ui';

export interface Hole {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Step {
  text: string;
  y: number; // centro del cartel
  holes: Hole[];
  drag?: [number, number, number, number]; // la mano arrastra de un punto a otro
  tap?: [number, number]; // la mano toca un punto
  next?: () => void; // si existe, se avanza tocando cualquier parte
}

/** Guía del tutorial: oscurece la pantalla salvo los huecos y señala con una mano. */
export class Coach {
  private items: Phaser.GameObjects.GameObject[] = [];
  private skip: Phaser.GameObjects.GameObject;

  constructor(
    private scene: Phaser.Scene,
    onSkip: () => void,
  ) {
    this.skip = button(scene, 612, 138, 180, 68, 'SALTAR', 'gray', onSkip, 26).setDepth(1600);
  }

  show(s: Step) {
    this.clear();
    const sc = this.scene;
    const rt = sc.add.renderTexture(360, 640, 720, 1280).setDepth(1500);
    rt.fill(0x0b0826, 0.74);
    const g = sc.make.graphics({}, false);
    const edge = sc.add.graphics().setDepth(1501).lineStyle(6, 0xffe27a, 1);
    g.fillStyle(0xffffff, 1);
    for (const h of s.holes) {
      g.fillRoundedRect(h.x, h.y, h.w, h.h, 20);
      edge.strokeRoundedRect(h.x, h.y, h.w, h.h, 20);
    }
    rt.erase(g);
    g.destroy();
    sc.tweens.add({ targets: edge, alpha: 0.35, yoyo: true, repeat: -1, duration: 450 });
    const t = txt(sc, 360, s.y - (s.next ? 16 : 0), s.text, 31, '#ffffff', 6).setDepth(1503).setLineSpacing(6);
    t.setWordWrapWidth(560);
    const box = panel(sc, 360, s.y, 640, t.height + (s.next ? 104 : 64), 'purple').setDepth(1502);
    this.items.push(rt, edge, t, box);
    if (s.next) {
      const n = txt(sc, 360, s.y + t.height / 2 + 16, 'Toca para seguir', 23, '#ffe27a', 5).setDepth(1503);
      sc.tweens.add({ targets: n, alpha: 0.4, yoyo: true, repeat: -1, duration: 500 });
      const z = sc.add.zone(360, 640, 720, 1280).setDepth(1510).setInteractive({ useHandCursor: true });
      const go = s.next;
      z.once('pointerdown', () => {
        audio.click();
        go();
      });
      this.items.push(n, z);
    }
    if (s.drag || s.tap) {
      const [x, y] = s.drag ?? s.tap!;
      const hand = icon(sc, x + 14, y + 48, 'ic_hand', 104).setDepth(1505);
      this.items.push(hand);
      if (s.drag) sc.tweens.add({ targets: hand, x: s.drag[2] + 14, y: s.drag[3] + 48, duration: 1100, hold: 350, repeatDelay: 350, repeat: -1, ease: 'Sine.InOut' });
      else sc.tweens.add({ targets: hand, y: y + 74, duration: 330, yoyo: true, repeat: -1 });
    }
  }

  clear() {
    for (const o of this.items) {
      this.scene.tweens.killTweensOf(o);
      o.destroy();
    }
    this.items = [];
  }

  destroy() {
    this.clear();
    this.skip.destroy();
  }
}
