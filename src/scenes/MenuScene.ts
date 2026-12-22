import Phaser from 'phaser';
import { CHEST_GOAL, ERAS, KINDS, chestCoins, claimDaily, dailyReady, loadSave, playerLevel, upgradeCost, writeSave, xpForLevel, menuEra } from '../data';
import { audio } from '../audio';
import { unitSprite } from '../game/Units';
import { audioToggles, bar, button, creditsPopup, fit, icon, menuBackdrop, pill, popText, pulse, rays, rewardPopup, roundButton, txt } from '../ui';

/** Portada: logo, el ejército de la época marchando y un gran botón JUGAR. */
export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    const save = loadSave();
    const era = ERAS[menuEra(loadSave(), this.registry.get('eraIndex'))];
    audio.playMusic(`menu_${era.id}`);
    menuBackdrop(this, era.id);

    // Nivel y monedas
    const lvl = playerLevel(save.xp);
    const cur = xpForLevel(lvl);
    const next = xpForLevel(lvl + 1);
    bar(this, 226, 56, 290, 'cyan', 28).set((save.xp - cur) / (next - cur));
    txt(this, 240, 56, `${save.xp - cur}/${next - cur} XP`, 20, '#ffffff', 5);
    this.add.image(64, 56, 'round_blue').setDisplaySize(84, 88);
    txt(this, 64, 51, `${lvl}`, 38, '#ffffff', 8);
    pill(this, 584, 56, 220, 54);
    icon(this, 490, 56, 'ic_coin', 66);
    fit(txt(this, 600, 56, `${save.coins}`, 32, '#ffe27a', 6), 140);

    rays(this, 360, 300, 900, 0xfff2b0, 0.35);
    const logo = this.add.image(360, 310, 'logo').setScale(0.4);
    this.tweens.add({ targets: logo, scale: 1.02, duration: 600, ease: 'Back.Out' });
    this.tweens.add({ targets: logo, y: 322, angle: { from: -1.2, to: 1.2 }, yoyo: true, repeat: -1, duration: 1500, ease: 'Sine.InOut' });

    // El ejército marcha y persigue a un enemigo por el camino
    const march = (x: number, y: number, kind: (typeof KINDS)[number], side: 'p' | 'e') => {
      this.add.image(x, y, `ring_${side}`).setScale(kind === 'heavy' ? 1.15 : 0.85).setAlpha(kind === 'flyer' ? 0.4 : 0.8);
      const u = unitSprite(this, x, y - (kind === 'flyer' ? 96 : 0), era.id, kind, side, 1.3);
      if (kind === 'flyer') this.tweens.add({ targets: u, y: u.y - 16, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.InOut' });
    };
    march(104, 890, 'heavy', 'p');
    march(300, 868, 'flyer', 'p');
    march(270, 926, 'infantry', 'p');
    march(408, 912, 'archer', 'p');
    march(610, 906, 'heavy', 'e');

    // Cofre (se llena jugando) y regalo diario
    const badge = (x: number, y: number) => {
      const b = this.add.image(x, y, 'round_red').setDisplaySize(40, 42);
      const t = txt(this, x, y - 2, '!', 28, '#ffffff', 5);
      this.tweens.add({ targets: [b, t], y: '-=8', yoyo: true, repeat: -1, duration: 320 });
    };
    const chestReady = save.chest >= CHEST_GOAL;
    const chest = icon(this, 92, 620, 'ic_chest', 128).setInteractive({ useHandCursor: true });
    pill(this, 92, 696, 116, 44);
    txt(this, 92, 696, chestReady ? '¡ABRIR!' : `${save.chest}/${CHEST_GOAL}`, 24, chestReady ? '#a4f58a' : '#ffffff', 5);
    if (chestReady) badge(144, 574);
    chest.on('pointerup', () => {
      const sv = loadSave();
      if (sv.chest < CHEST_GOAL) {
        popText(this, 360, 740, `Juega partidas para llenar el cofre (${sv.chest}/${CHEST_GOAL})`, '#ffe27a', 28);
        return;
      }
      const coins = chestCoins(sv);
      sv.chest -= CHEST_GOAL;
      sv.coins += coins;
      writeSave(sv);
      rewardPopup(this, '¡COFRE ABIERTO!', 'ic_chest', coins, 'Sigue jugando para llenar el próximo', () => this.scene.restart());
    });
    const gift = icon(this, 628, 620, 'ic_gift', 112).setInteractive({ useHandCursor: true });
    const canGift = dailyReady(save);
    pill(this, 628, 696, 124, 44);
    txt(this, 628, 696, canGift ? '¡GRATIS!' : 'MAÑANA', 23, canGift ? '#a4f58a' : '#ffffff', 5);
    if (canGift) badge(676, 574);
    else gift.setAlpha(0.6);
    gift.on('pointerup', () => {
      const sv = loadSave();
      if (!dailyReady(sv)) return;
      const { coins, day } = claimDaily(sv);
      writeSave(sv);
      rewardPopup(this, 'REGALO DIARIO', 'ic_gift', coins, `Día ${day} de 7 · ¡vuelve mañana por más!`, () => this.scene.restart());
    });

    pulse(this, button(this, 360, 1056, 470, 136, 'JUGAR', 'green', () => this.scene.start('Mode'), 70, 'g_play'));
    button(this, 360, 1194, 380, 104, 'MEJORAS', 'orange', () => this.scene.start('Shop'), 42, 'ic_hammer');
    if (KINDS.some((k) => save.coins >= upgradeCost(save.unitLevels[k]))) badge(536, 1150);
    // Repetir el tutorial cuando se quiera
    const help = roundButton(this, 672, 140, 72, 'blue', 'ic_star', () => {
      const sv = loadSave();
      sv.tutorial = false;
      writeSave(sv);
      this.scene.start('Game', { eraIndex: 0, mode: 'campaign', level: 1 });
    });
    txt(this, 360, 1264, 'Créditos', 20, '#ffffff', 5)
      .setInteractive({ useHandCursor: true })
      .on('pointerup', () => creditsPopup(this));
    help.im.setVisible(false);
    help.add(txt(this, 0, -1, '?', 44, '#ffffff', 8));
    const [, s] = audioToggles(this, 84, 1194);
    s.x = 636;
  }
}
