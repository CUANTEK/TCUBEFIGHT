import Phaser from 'phaser';
import { canUpgrade, levelForce, playerForce, BIG_CHEST, ERAS, LEVELS_PER_ERA, ZONE, ZONES, eraUnlocked, isBossLevel, isTitanLevel, levelStars, loadSave, openStarChest, starChest, writeSave } from '../data';
import { audio } from '../audio';
import { bossKey, unitSprite } from '../game/Units';
import { bar, rays, Button, ERA_SKIN, INK, button, fit, icon, menuBackdrop, panel, pill, popText, pulse, rewardPopup, ribbon, roundButton, txt } from '../ui';

// El mapa vive en x = 2000..2720 y lo muestra una cámara propia que se desliza
const MX = 2000;
const VIEW_Y = 282;
const VIEW_H = 800;
const STEP = 158;
const CHEST_GAP = 190;

/** Mapa de campaña: 25 niveles, jefe y cofre cada 5, y titán con cofre grande al final. */
export class CampaignScene extends Phaser.Scene {
  constructor() {
    super('Campaign');
  }

  /** Época sin descubrir: todo en sombras, sin contar nada de ella. */
  private hidden(eraIndex: number) {
    const save = loadSave();
    const era = ERAS[eraIndex];
    const prev = ERAS[eraIndex - 1];
    this.add.image(360, 640, `menu_${era.id}`).setTintFill(0x140d2e);
    this.add.image(360, 640, `menu_${era.id}`).setTint(0x2a2150).setAlpha(0.55);
    rays(this, 360, 620, 900, 0x8a6cff, 0.25);
    ribbon(this, 360, 66, 440, 'CAMPAÑA', 'purple', 48);
    panel(this, 360, 205, 500, 136, 'lock');
    txt(this, 360, 202, '? ? ?', 60, '#b9b2d8', 10);
    roundButton(this, 62, 202, 92, 'orange', 'g_back', () => {
      this.registry.set('eraIndex', eraIndex - 1);
      this.scene.restart();
    });
    (['archer', 'heavy', 'infantry'] as const).forEach((k, i) => {
      const u = unitSprite(this, 150 + i * 210, 800, era.id, k, 'p', i === 1 ? 1.9 : 1.7).stop();
      u.setTintFill(0x07040f);
      this.tweens.add({ targets: u, scaleY: u.scaleY * 1.03, yoyo: true, repeat: -1, duration: 900 + i * 130 });
    });
    const q = txt(this, 360, 440, '?', 190, '#8a6cff', 18);
    this.tweens.add({ targets: q, y: 424, yoyo: true, repeat: -1, duration: 900, ease: 'Sine.InOut' });
    const done = Math.min(save.progress[prev.id] ?? 0, LEVELS_PER_ERA);
    const open = eraUnlocked(save, eraIndex - 1);
    panel(this, 360, 990, 620, 210, 'night');
    icon(this, 112, 966, 'ic_lock', 84);
    fit(txt(this, 400, 940, 'ÉPOCA SIN DESCUBRIR', 34, '#ffe27a', 8), 440);
    fit(txt(this, 400, 984, open ? `Completa los ${LEVELS_PER_ERA} niveles de ${prev.name}` : 'Completa la época anterior', 24, '#ffffff', 6), 440);
    if (open) {
      bar(this, 400, 1034, 420, 'purple', 26).set(done / LEVELS_PER_ERA);
      txt(this, 400, 1033, `${done}/${LEVELS_PER_ERA}`, 22, '#ffffff', 6);
    }
    button(this, 360, 1178, 300, 100, 'VOLVER', 'orange', () => this.scene.start('Mode'), 38, 'g_back');
  }

  create() {
    const save = loadSave();
    const eraIndex: number = this.registry.get('eraIndex') ?? 0;
    const era = ERAS[eraIndex];
    const unlocked = eraUnlocked(save, eraIndex);
    if (!unlocked) return this.hidden(eraIndex);
    audio.playMusic(`menu_${era.id}`); // cada época tiene su tema
    const done = Math.min(save.progress[era.id] ?? 0, LEVELS_PER_ERA);
    menuBackdrop(this, era.id, 0.2);

    // ---- encabezado
    ribbon(this, 360, 66, 440, 'CAMPAÑA', 'purple', 48);
    panel(this, 360, 205, 500, 136, ERA_SKIN[eraIndex]);
    fit(txt(this, 360, 186, era.name.toUpperCase(), 40, '#ffe27a', 9), 420);
    const total = starChest(save, eraIndex, BIG_CHEST);
    icon(this, 296, 232, 'ic_star', 38);
    txt(this, 374, 234, `${total.got}/${total.need}`, 28, '#ffffff', 6);
    const change = (d: number) => {
      this.registry.set('eraIndex', eraIndex + d);
      this.scene.restart();
    };
    if (eraIndex > 0) roundButton(this, 62, 202, 92, 'orange', 'g_back', () => change(-1));
    if (eraIndex < ERAS.length - 1) roundButton(this, 658, 202, 92, 'orange', 'g_play', () => change(1));

    // ---- posiciones: de abajo hacia arriba
    type Stop = { x: number; y: number; level?: number; chest?: number };
    const stops: Stop[] = [];
    const height = 200 + LEVELS_PER_ERA * STEP + ZONES * CHEST_GAP + 330;
    let y = height - 130;
    for (let l = 1; l <= LEVELS_PER_ERA; l++) {
      stops.push({ x: MX + (isBossLevel(l) ? 270 : 360 + Math.round(Math.sin(l * 1.25) * 205)), y, level: l });
      y -= STEP;
      if (isBossLevel(l)) {
        y -= isTitanLevel(l) ? 150 : 20;
        stops.push({ x: MX + 360, y, chest: l / ZONE - 1 });
        y -= CHEST_GAP - 20;
      }
    }
    stops.push({ x: MX + 360, y: y - 20, chest: BIG_CHEST });

    const cam = this.cameras.add(0, VIEW_Y, 720, VIEW_H);
    cam.setBounds(MX, 0, 720, height);
    const g = this.add.graphics();
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i];
      const b = stops[i + 1];
      const walked = (a.level ?? stops[i - 1].level!) <= done;
      const n = Math.round(Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y) / 42);
      for (let j = 1; j < n; j++) {
        const x = Phaser.Math.Linear(a.x, b.x, j / n);
        const py = Phaser.Math.Linear(a.y, b.y, j / n) + 12;
        g.fillStyle(INK, 1).fillEllipse(x, py + 4, 36, 24);
        g.fillStyle(walked ? 0xc98a1a : 0x8c86a8, 1).fillEllipse(x, py + 1, 29, 18);
        g.fillStyle(walked ? 0xffdc5a : 0xe6e2f5, 1).fillEllipse(x, py - 2, 28, 15);
      }
    }

    let selected = Math.min(done, LEVELS_PER_ERA - 1) + 1;
    let play: Button | null = null;
    let dragged = 0;
    const at = (l: number) => stops.find((s) => s.level === l)!;
    const hero = unitSprite(this, at(selected).x - 4, at(selected).y - 24, era.id, 'infantry', 'p', 0.9).setDepth(20).setVisible(unlocked);
    const label = (l: number) => (isTitanLevel(l) ? `TITÁN · NIVEL ${l}` : isBossLevel(l) ? `JEFE · NIVEL ${l}` : `JUGAR NIVEL ${l}`);

    for (const s of stops) {
      if (s.level) {
        const l = s.level;
        const playable = unlocked && l <= done + 1;
        const boss = isBossLevel(l);
        const titan = isTitanLevel(l);
        const k = titan ? 1.35 : boss ? 1.18 : 0.94;
        const img = this.add.image(s.x, s.y, `node_${l <= done ? 'done' : playable ? 'now' : 'lock'}`).setScale(k);
        if (playable) txt(this, s.x, s.y - 1, `${l}`, 44 * k, '#ffffff', 9);
        else icon(this, s.x, s.y - 6, 'ic_lock', 50 * k);
        if (boss) {
          const bx = s.x + (titan ? 235 : 190);
          this.add.image(bx, s.y + 26, 'ring_e').setScale(titan ? 2 : 1.35);
          const b = unitSprite(this, bx, s.y + 28, era.id, 'heavy', 'e', titan ? 2 : 1.2);
          b.setScale(b.scale / 2).play(`${bossKey(era.id)}_walk`);
          if (l <= done) b.stop().setTint(0x8d88a8);
          icon(this, bx, s.y + 20 - (b.getData('bodyH') as number), 'ic_crown', titan ? 86 : 50);
        }
        if (l <= done) {
          const got = levelStars(save, era.id, l);
          for (let i = 0; i < 3; i++) {
            const st = icon(this, s.x - 34 + i * 34, s.y + (i === 1 ? 60 : 53) * k, 'ic_star', 36);
            if (i >= got) st.setTint(0x3a3458);
          }
        }
        if (l === done + 1 && playable) this.tweens.add({ targets: img, scale: k * 1.08, yoyo: true, repeat: -1, duration: 500 });
        if (playable)
          img.setInteractive({ useHandCursor: true }).on('pointerup', () => {
            if (dragged > 14) return;
            audio.pick();
            selected = l;
            this.tweens.add({ targets: hero, x: s.x - 4, y: s.y - 24, duration: 260, ease: 'Sine.Out' });
            play?.label.setText(label(l));
            showForce();
          });
      } else {
        const i = s.chest!;
        const big = i === BIG_CHEST;
        const c = starChest(save, eraIndex, i);
        const im = icon(this, s.x, s.y, big ? 'ic_chestbig' : 'ic_chest', big ? 210 : 124).setInteractive({ useHandCursor: true });
        const ty = s.y + (big ? 124 : 80);
        if (c.opened) {
          im.setTint(0x77718f);
          icon(this, s.x + 40, s.y + 34, 'g_check', 60);
          txt(this, s.x, ty, 'ABIERTO', 24, '#cfc9e6', 6);
        } else {
          pill(this, s.x, ty, big ? 210 : 170, 48);
          if (!c.ready) icon(this, s.x - (big ? 72 : 54), ty, 'ic_star', 38);
          txt(this, s.x + (c.ready ? 0 : 18), ty, c.ready ? '¡ABRIR!' : `${c.got}/${c.need}`, 26, c.ready ? '#a4f58a' : '#ffffff', 6);
          if (big) txt(this, s.x, s.y - 128, 'COFRE GRANDE', 34, '#ffe27a', 8);
          if (c.ready) this.tweens.add({ targets: im, angle: { from: -8, to: 8 }, yoyo: true, repeat: -1, duration: 230 });
        }
        im.on('pointerup', () => {
          if (dragged > 14 || c.opened) return;
          if (!c.ready) {
            audio.invalid();
            const [a, b] = big ? [1, LEVELS_PER_ERA] : [i * ZONE + 1, (i + 1) * ZONE];
            popText(this, MX + 360, s.y - 40, `Consigue 3 estrellas en los niveles ${a} a ${b}`, '#ffe27a', 28);
            return;
          }
          const sv = loadSave();
          const coins = openStarChest(sv, eraIndex, i);
          writeSave(sv);
          this.registry.set('mapScroll', cam.scrollY);
          cam.setVisible(false);
          rewardPopup(this, big ? '¡COFRE GRANDE!' : '¡COFRE ABIERTO!', big ? 'ic_chestbig' : 'ic_chest', coins, big ? '¡Y 1 pintura inicial extra para siempre!' : `Zona ${i + 1} completada con 3 estrellas`, () => this.scene.restart());
        });
      }
    }

    // ---- deslizar con el dedo, el mouse o la rueda
    const start = this.registry.get('mapScroll') as number | undefined;
    this.registry.remove('mapScroll');
    let scroll = start ?? at(selected).y - VIEW_H * 0.6;
    let vel = 0;
    let last: number | null = null;
    const inside = (p: Phaser.Input.Pointer) => cam.visible && p.y > VIEW_Y && p.y < VIEW_Y + VIEW_H;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      dragged = 0;
      vel = 0;
      last = inside(p) ? p.y : null;
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.isDown || last === null) return;
      vel = last - p.y;
      scroll += vel;
      dragged += Math.abs(vel);
      last = p.y;
    });
    this.input.on('pointerup', () => (last = null));
    this.input.on('pointerupoutside', () => (last = null));
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => (scroll += dy * 0.8));
    const onUpdate = () => {
      if (last === null) {
        scroll += vel;
        vel *= 0.93;
      }
      scroll = Phaser.Math.Clamp(scroll, 0, height - VIEW_H);
      cam.scrollX = MX;
      cam.scrollY = scroll;
    };
    onUpdate();
    this.events.on('update', onUpdate);
    this.events.once('shutdown', () => this.events.off('update', onUpdate));

    // ---- pie
    const f = this.add.graphics();
    f.fillStyle(INK, 1).fillRect(0, VIEW_Y - 5, 720, 5).fillRect(0, VIEW_Y + VIEW_H, 720, 5);
    // Fuerza: compara tus mejoras con lo que pide el nivel
    const force = playerForce(save);
    const need = txt(this, 400, 1112, '', 25, '#ffffff', 6);
    const showForce = () => {
      const f = levelForce(eraIndex, selected);
      const weak = force < f * 0.95;
      fit(need.setScale(1).setText(weak ? `Tu fuerza ${force} · pide ${f}  ¡MEJORA!` : `Tu fuerza ${force} · pide ${f}`), 460).setColor(weak ? '#ff8d8d' : '#a4f58a');
    };
    showForce();
    play = button(this, 372, 1190, 450, 118, label(selected), 'green', () => this.scene.start('Game', { eraIndex, mode: 'campaign', level: selected }), 38, 'ic_swords');
    pulse(this, play);
    const up = roundButton(this, 656, 1190, 100, 'orange', 'ic_hammer', () => this.scene.start('Shop'));
    if (canUpgrade(save)) this.tweens.add({ targets: up, angle: { from: -7, to: 7 }, yoyo: true, repeat: -1, duration: 260 });
    roundButton(this, 66, 1190, 96, 'orange', 'g_back', () => this.scene.start('Mode'));
  }
}
