import Phaser from 'phaser';
import { BASE_STATS, ERAS, KINDS, PERKS, PERK_INFO, PERK_MAX, SKILLS, SKILL_LEVELS, SaveData, levelMult, loadSave, menuEra, perkCost, playerForce, upgradeCost, writeSave } from '../data';
import { audio } from '../audio';
import { unitSprite } from '../game/Units';
import { bar, button, confetti, fit, icon, menuBackdrop, panel, pill, popText, rays, ribbon, txt } from '../ui';

const TONE = { infantry: '#ff8d8d', archer: '#8fd0ff', flyer: '#a4f58a', heavy: '#ffe27a' };

/** Tienda: pestaña de tropas (con habilidades por nivel) y pestaña de la base. */
export class ShopScene extends Phaser.Scene {
  constructor() {
    super('Shop');
  }

  create(data: { tab?: 'troops' | 'base' }) {
    const save = loadSave();
    const era = ERAS[menuEra(save, this.registry.get('eraIndex'))];
    const tab = data.tab ?? 'troops';
    audio.playMusic(`menu_${era.id}`);
    menuBackdrop(this, era.id, 0.4);

    ribbon(this, 360, 66, 460, 'MEJORAS', 'orange', 52);
    pill(this, 214, 154, 230, 54);
    icon(this, 114, 154, 'ic_coin', 66);
    fit(txt(this, 230, 154, `${save.coins}`, 33, '#ffe27a', 7), 140);
    pill(this, 506, 154, 270, 54);
    icon(this, 384, 154, 'ic_swords', 62);
    fit(txt(this, 522, 154, `FUERZA ${playerForce(save)}`, 28, '#ffffff', 7), 200);
    button(this, 194, 236, 300, 84, 'TROPAS', tab === 'troops' ? 'orange' : 'gray', () => this.scene.restart({ tab: 'troops' }), 34);
    button(this, 526, 236, 300, 84, 'BASE', tab === 'base' ? 'orange' : 'gray', () => this.scene.restart({ tab: 'base' }), 34);

    const buy = (y: number, cost: number, apply: (s: SaveData) => void, text: string) => {
      const b = button(this, 566, y, 190, 104, `${cost}`, 'green', () => {
        const sv = loadSave();
        if (sv.coins < cost) return;
        sv.coins -= cost;
        apply(sv);
        writeSave(sv);
        b.setEnabled(false);
        popText(this, 360, y - 30, text, '#a4f58a', 46);
        confetti(this, 128, y, 22);
        audio.upgrade();
        this.time.delayedCall(700, () => this.scene.restart({ tab }));
      }, 34, 'ic_coin');
      b.setEnabled(save.coins >= cost);
      if (save.coins < cost) txt(this, 566, y + 66, `Faltan ${cost - save.coins}`, 20, '#ff9a9a', 5);
    };

    if (tab === 'troops')
      KINDS.forEach((k, i) => {
        const y = 398 + i * 210;
        const lvl = save.unitLevels[k];
        const s = BASE_STATS[k];
        panel(this, 360, y, 680, 204, 'night');
        rays(this, 118, y - 4, 160, Phaser.Display.Color.HexStringToColor(TONE[k]).color, 0.5);
        unitSprite(this, 118, y + 52, era.id, k, 'p', k === 'heavy' ? 0.85 : 1.2);
        fit(txt(this, 206, y - 62, `${era.unitNames[k]} · Nv ${lvl}`, 29, TONE[k], 7).setOrigin(0, 0.5), 250);
        const stat = (x: number, ic: string, base: number) => {
          icon(this, x, y - 20, ic, 32);
          txt(this, x + 20, y - 20, `${Math.round(base * levelMult(lvl))}`, 23, '#ffffff', 5).setOrigin(0, 0.5);
          txt(this, x + 76, y - 20, `+${Math.max(1, Math.round(base * 0.15))}`, 19, '#a4f58a', 5).setOrigin(0, 0.5);
        };
        stat(222, 'ic_heart', s.hp);
        stat(348, 'ic_swords', s.atk);
        // próxima habilidad: la meta que da ganas de seguir subiendo
        const n = SKILL_LEVELS.findIndex((q) => lvl < q);
        if (n < 0) fit(txt(this, 206, y + 36, `${SKILLS[k].join(' + ')}`, 22, '#ffe27a', 6).setOrigin(0, 0.5), 250);
        else {
          const from = n ? SKILL_LEVELS[n - 1] : 1;
          bar(this, 328, y + 58, 240, 'purple', 22).set((lvl - from) / (SKILL_LEVELS[n] - from));
          fit(txt(this, 206, y + 24, `Nv ${SKILL_LEVELS[n]}: ${SKILLS[k][n]}`, 22, '#d9b8ff', 6).setOrigin(0, 0.5), 250);
        }
        buy(y - 10, upgradeCost(lvl), (sv) => (sv.unitLevels[k] += 1), lvl + 1 === SKILL_LEVELS[Math.max(0, n)] ? `¡${SKILLS[k][Math.max(0, n)].toUpperCase()}!` : '¡NIVEL ARRIBA!');
      });
    else
      PERKS.forEach((p, i) => {
        const y = 398 + i * 210;
        const lvl = save.perks[p] ?? 0;
        const info = PERK_INFO[p];
        panel(this, 360, y, 680, 204, 'night');
        rays(this, 118, y - 4, 160, Phaser.Display.Color.HexStringToColor(info.tone).color, 0.5);
        icon(this, 118, y - 4, info.icon, 112);
        fit(txt(this, 206, y - 56, `${info.name} · Nv ${lvl}`, 30, info.tone, 7).setOrigin(0, 0.5), 250);
        fit(txt(this, 206, y - 8, info.desc(lvl), 23, '#ffffff', 5).setOrigin(0, 0.5), 250);
        if (lvl >= PERK_MAX) {
          txt(this, 566, y, 'MÁXIMO', 32, '#ffe27a', 7);
          return;
        }
        fit(txt(this, 206, y + 34, `Siguiente: ${info.desc(lvl + 1).split(': ')[1]}`, 22, '#a4f58a', 5).setOrigin(0, 0.5), 250);
        buy(y - 10, perkCost(lvl), (sv) => (sv.perks = { ...sv.perks, [p]: lvl + 1 }), '¡MEJORADO!');
      });

    button(this, 360, 1214, 280, 88, 'VOLVER', 'orange', () => this.scene.start('Menu'), 34, 'g_back');
  }
}
