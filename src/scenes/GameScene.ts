import Phaser from 'phaser';
import { Coach } from '../game/Coach';
import {
  BASE_STATS,
  DIFFICULTY,
  Perk,
  SKILL_LEVELS,
  levelMult,
  upgradeCost,
  ZONE,
  extraPaint,
  isBossLevel,
  isTitanLevel,
  levelPower,
  levelTheme,
  levelWaves,
  starChest,
  BIG_CHEST,
  ERAS,
  Era,
  KINDS,
  KIND_COLORS,
  LEVELS_PER_ERA,
  UnitKind,
  eraMult,
  levelUpCoins,
  loadSave,
  playerLevel,
  writeSave,
} from '../data';
import { Board, COLS, Piece, ROWS, helpfulPiece } from '../game/Board';
import { bossKey, face, unitKey, unitSprite } from '../game/Units';
import { INK, audioToggles, bar, button, confetti, fit, icon, panel, pill, popText, rays, ribbon, roundButton, txt } from '../ui';
import { audio } from '../audio';

type Mode = 'campaign' | 'survival';

interface Unit {
  side: 0 | 1; // 0 = jugador, 1 = enemigo
  kind: UnitKind;
  hp: number;
  maxHp: number;
  atk: number;
  range: number;
  speed: number;
  cd: number;
  t: number;
  flying: boolean;
  hitsAir: boolean;
  x: number;
  baseY: number;
  spr: Phaser.GameObjects.Sprite;
  ring: Phaser.GameObjects.Image;
  alive: boolean;
  rank: number; // 0-2: cada fusión de 3 iguales sube uno
  badge?: Phaser.GameObjects.Container;
  phase: number;
  boss: boolean;
  special: number; // segundos para el siguiente golpe especial (jefe)
  lunge: number; // desplazamiento visual al atacar
  spread: number; // lugar propio en la fila, para no amontonarse
  push: number; // empujón pendiente (px)
  key: string; // hoja de animación
  tier: number; // jefe: zona (1-4), 5 = titán
  rage: boolean;
  crown?: Phaser.GameObjects.Image;
  retreat: number; // regresa a casa hasta esta x (0 = no)
}

// --- Distribución de pantalla (720x1280 vertical) ---
const GROUND_Y = 594;
const BATTLE_BOTTOM = 688;
const ZOOM = 1.25; // tamaño de personajes, base y portal en la batalla
const FLY_H = 185;
const BASE_X = 70;
const PORTAL_X = 650;
const FIRST_BREAK = 12; // segundos para armar unidades antes de la 1a oleada
const WAVE_BREAK = 7;
const SWIRL_SX = 0.43 * ZOOM;
const SWIRL_SY = 0.62 * ZOOM;
const PORTAL_SC = 0.92 * ZOOM;
const PLAYER_MAX_X = PORTAL_X - 40; // donde se frenan al llegar al portal
const CARD_X = 55; // tarjetas de tropas, a la izquierda del tablero
const cardY = (i: number) => 758 + i * 118;
const SIDE_X = 665; // pintura, poder y racha, a la derecha
const CELL = 70;
const BS = CELL / 64; // escala de los bloques (textura de 64)
const BOARD_X = (720 - COLS * CELL) / 2;
const BOARD_Y = 727;
const TRAY_Y = 1230;
const TRAY_XS = [128, 360, 592];
const ENERGY_PER_UNIT = 4;
const PAINT_START = 3;
const PAINT_MAX = 5;
const RALLY_X = 400; // hasta dónde avanzan entre oleadas
const ARMY_MAX = 9; // tropas propias a la vez en el campo
const RANK_POWER = [1, 3.3, 11]; // fuerza de cada rango (3 iguales → 1 mejor)
const RANK_SIZE = [1, 1.2, 1.42];
const HOLD_X = 520; // hasta dónde persiguen mientras el portal tiene escudo
const POWER_CELLS = 60; // celdas limpiadas para cargar el poder
const POWER_XY = [SIDE_X, 880] as const;
const STREAK_GRACE = 3; // piezas sin limpiar que aguanta la racha
const POWERS: Record<string, [string, string]> = {
  piedra: ['ic_rock', '¡LLUVIA DE ROCAS!'],
  castillos: ['ic_fire', '¡BOLAS DE FUEGO!'],
  actualidad: ['ic_rocket', '¡BOMBARDEO!'],
  futuro: ['ic_bolt', '¡RAYO ORBITAL!'],
};
const trayScale = (p: Piece) => Math.min(0.66, 82 / (p.h * CELL), 190 / (p.w * CELL));

/** Qué lanza cada unidad a distancia: textura, tamaño y tinte. */
const SHOTS: Record<string, [string, number, number?]> = {
  piedra_p: ['ic_rock', 30],
  piedra_e: ['glow', 32, 0x9dff6a],
  castillos_p: ['glow', 36, 0x5ff0ff],
  castillos_e: ['ic_fire', 38],
  actualidad_p: ['glow', 26, 0xffe27a],
  actualidad_e: ['ic_rocket', 40],
  futuro_p: ['glow', 34, 0x5ff0ff],
  futuro_e: ['glow', 34, 0xff5fd0],
};

type Buffs = { kind: Record<UnitKind, number>; coins: number; speed: number; armor: number; need: number };
interface Card {
  id: string;
  title: string;
  desc: string;
  icon: string;
  tone: 'red' | 'blue' | 'green' | 'purple' | 'orange';
  apply: () => void;
}

export class GameScene extends Phaser.Scene {
  private era!: Era;
  private eraIndex = 0;
  private mode: Mode = 'campaign';
  private level = 1;

  private board = new Board();
  private cellImgs: (Phaser.GameObjects.Image | null)[][] = [];
  private pieces: (Piece | null)[] = [null, null, null];
  private pieceViews: (Phaser.GameObjects.Container | null)[] = [null, null, null];
  private dragIndex = -1;
  private dragOffset = new Phaser.Math.Vector2();
  private ghost!: Phaser.GameObjects.Container;

  private units: Unit[] = [];
  private fx!: Phaser.GameObjects.Graphics;
  private energy: Record<UnitKind, number> = { infantry: 0, archer: 0, flyer: 0, heavy: 0 };
  private meterG!: Phaser.GameObjects.Graphics;
  private paint = PAINT_START;
  power = 0;
  private powerG!: Phaser.GameObjects.Graphics;
  private powerBtn!: Phaser.GameObjects.Container & { bg: Phaser.GameObjects.Image };
  private streak = 0;
  private sinceClear = 0;
  private streakView!: Phaser.GameObjects.Container;
  private streakT!: Phaser.GameObjects.Text;
  private cardSpr: Phaser.GameObjects.Sprite[] = [];
  private danger!: Phaser.GameObjects.Rectangle;
  private nextWave: UnitKind[] = [];
  private preview?: Phaser.GameObjects.Container;
  private dmgTexts = 0;
  private boss: Unit | null = null;
  private bossPending = false;
  private bossBar?: Phaser.GameObjects.Container;
  private bossFill?: ReturnType<typeof bar>;
  private coach?: Coach;
  private tutStep = 0; // 0 = sin tutorial
  private blocking = false;
  private dragPointer = -1;
  private wasShielded = false;
  private portalLabel!: Phaser.GameObjects.Text;
  private fullMsg = 0;
  private unitCount = 0;
  private lastFlash = 0;
  private paintT!: Phaser.GameObjects.Text;
  private paintBtn!: Phaser.GameObjects.Container;
  private paintBadge?: Phaser.GameObjects.Container;
  private dragStart = new Phaser.Math.Vector2();

  private baseMax = 100;
  private baseHp = 100;
  private buffs!: Buffs;
  cards: Card[] | null = null; // cartas en pantalla
  private baseImg!: Phaser.GameObjects.Image;
  private portalImg!: Phaser.GameObjects.Image;
  private portalSwirl!: Phaser.GameObjects.Container;
  private portalHp = 1;
  private portalMaxHp = 1;
  private portalBar!: Phaser.GameObjects.Graphics;
  private portalDown = false;
  private wave = 0;
  private totalWaves = 0;
  private spawnQueue: UnitKind[] = [];
  private spawnTimer = 0;
  private spawnInterval = 1.8;
  private breakTimer = 0;
  private waveState: 'break' | 'spawning' | 'fighting' = 'break';

  private coinsEarned = 0;
  private score = 0;
  private kills = 0;
  private over = false;
  private paused = false;

  private hudWave!: Phaser.GameObjects.Text;
  private hudCoins!: Phaser.GameObjects.Text;
  private hudScore!: Phaser.GameObjects.Text;
  private hpBar!: ReturnType<typeof bar>;
  private hpT!: Phaser.GameObjects.Text;
  private overlay?: Phaser.GameObjects.Container;
  private countdown!: Phaser.GameObjects.Text;
  private countdownSub!: Phaser.GameObjects.Text;
  private lastCount = -1;

  constructor() {
    super('Game');
  }

  init(data: { eraIndex: number; mode: Mode; level: number }) {
    cachedSave = null;
    this.eraIndex = data.eraIndex ?? 0;
    this.era = ERAS[this.eraIndex];
    this.mode = data.mode ?? 'campaign';
    this.level = data.level ?? 1;
    this.board = new Board();
    this.units = [];
    this.pieces = [null, null, null];
    this.pieceViews = [null, null, null];
    this.energy = { infantry: 0, archer: 0, flyer: 0, heavy: 0 };
    this.baseMax = 100 + 10 * this.perk('wall');
    this.baseHp = this.baseMax;
    this.buffs = { kind: { infantry: 1, archer: 1, flyer: 1, heavy: 1 }, coins: 1, speed: 1, armor: 1, need: ENERGY_PER_UNIT };
    this.cards = null;
    this.wave = 0;
    this.totalWaves = this.mode === 'campaign' ? levelWaves(this.level) : Infinity;
    this.spawnQueue = [];
    this.waveState = 'break';
    this.breakTimer = FIRST_BREAK;
    this.coinsEarned = 0;
    this.score = 0;
    this.kills = 0;
    this.over = false;
    this.paused = false;
    this.dragIndex = -1;
    this.overlay = undefined;
    this.portalDown = false;
    this.paint = PAINT_START + extraPaint(loadSave());
    this.power = 0;
    this.streak = 0;
    this.sinceClear = 0;
    this.boss = null;
    this.bossBar = undefined;
    this.coach = undefined;
    this.paintBadge = undefined;
    this.tutStep = 0;
    this.blocking = false;
    this.wasShielded = false;
    this.fullMsg = 0;
    this.lastFlash = 0;
    this.unitCount = 0;
    this.preview = undefined;
    this.dmgTexts = 0;
    // el jefe protege el portal en el último nivel de cada época
    this.bossPending = this.mode === 'campaign' && isBossLevel(this.level);
    cachedSave = null;
  }

  private perk(p: Perk) {
    return loadSaveCached().perks?.[p] ?? 0;
  }

  create() {
    audio.playMusic(this.mode === 'survival' ? 'supervivencia' : this.era.id);
    // Campo de batalla
    this.add.image(360, BATTLE_BOTTOM, `battle_${this.era.id}`).setOrigin(0.5, 1).setScale(BATTLE_BOTTOM / 678);
    const swirl = this.add.image(0, 0, `swirl_${this.era.id}`);
    this.tweens.add({ targets: swirl, angle: -360, duration: 2600, repeat: -1 });
    this.portalSwirl = this.add.container(PORTAL_X + 14, GROUND_Y - 92 * ZOOM, [swirl]).setScale(SWIRL_SX, SWIRL_SY);
    this.portalImg = this.add.image(PORTAL_X + 14, GROUND_Y + 14, `portal_${this.era.id}`).setOrigin(0.5, 1);
    this.portalBar = this.add.graphics().setDepth(940);
    this.portalLabel = txt(this, 658, GROUND_Y - 214 * ZOOM - 17, 'PORTAL', 20, '#ffffff', 5).setDepth(940);
    this.resetPortal();
    this.baseImg = this.add.image(BASE_X - 2, GROUND_Y + 12, `base_${this.era.id}`).setOrigin(0.5, 1).setScale(0.86 * ZOOM);
    this.baseImg.setDepth(GROUND_Y - 60);
    this.buildAmbient();
    this.danger = this.add.rectangle(360, BATTLE_BOTTOM / 2, 700, BATTLE_BOTTOM - 20).setStrokeStyle(22, 0xff2d3d).setDepth(935).setVisible(false);
    this.tweens.add({ targets: this.danger, alpha: { from: 0.15, to: 0.75 }, yoyo: true, repeat: -1, duration: 420 });
    this.fx = this.add.graphics().setDepth(900);

    // Zona inferior (tablero con marco de la época)
    this.add.image(360, BATTLE_BOTTOM, `under_${this.era.id}`).setOrigin(0.5, 0);
    this.add.rectangle(360, BATTLE_BOTTOM, 720, 7, INK);
    this.add.image(360, BOARD_Y + (ROWS * CELL) / 2, `board_${this.era.id}`).setScale((COLS * CELL) / 512);
    this.cellImgs = Array.from({ length: ROWS }, () => Array(COLS).fill(null));

    // Tarjetas de tropas: se llenan con los cubos de su color
    KINDS.forEach((k, i) => {
      const card = this.add.graphics({ x: CARD_X, y: cardY(i) });
      card.fillStyle(INK, 1).fillRoundedRect(-50, -54, 100, 108, 20);
      card.fillStyle(KIND_COLORS[k], 1).fillRoundedRect(-45, -49, 90, 98, 16);
      card.fillStyle(0x1d1b4a, 0.82).fillRoundedRect(-39, -43, 78, 86, 12);
      card.fillStyle(KIND_COLORS[k], 0.35).fillEllipse(0, 14, 62, 18);
      const u = unitSprite(this, CARD_X, cardY(i) + 20, this.era.id, k, 'p', k === 'heavy' ? 0.46 : 0.68).stop();
      u.setFrame(2);
      this.cardSpr[i] = u;
      txt(this, CARD_X, cardY(i) - 38, ['CERCA', 'LEJOS', 'AIRE', 'FUERTE'][i], 19, '#ffffff', 5).setDepth(3);
    });
    this.meterG = this.add.graphics();
    this.drawMeters();

    // Bandeja
    for (let i = 0; i < 3; i++) {
      this.add.image(TRAY_XS[i], TRAY_Y, 'slot').setDisplaySize(224, 96);
      const z = this.add.zone(TRAY_XS[i], TRAY_Y, 232, 104).setInteractive({ useHandCursor: true });
      z.on('pointerdown', (p: Phaser.Input.Pointer) => this.startDrag(i, p));
    }
    // Pintura: tocar una pieza (sin arrastrar) cambia su color
    this.paintBtn = roundButton(this, SIDE_X, 748, 84, 'purple', 'ic_palette', () => this.paintHelp()).setDepth(20);
    this.paintBtn.add((this.paintT = txt(this, 28, 30, '', 30, '#ffffff', 7)));
    if (loadSave().tutorial && !loadSave().paintHelp) {
      const b = this.add.container(SIDE_X - 34, 716, [this.add.image(0, 0, 'round_red').setDisplaySize(40, 42), txt(this, 0, -2, '?', 28, '#ffffff', 5)]).setDepth(22);
      this.tweens.add({ targets: b, y: '-=8', yoyo: true, repeat: -1, duration: 320 });
      this.paintBadge = b;
    }
    txt(this, SIDE_X, 804, 'COLOR', 20, '#ffffff', 5);
    this.drawPaint();
    // Poder especial de la época
    this.powerBtn = roundButton(this, POWER_XY[0], POWER_XY[1], 100, 'gray', POWERS[this.era.id][0], () => this.castPower()).setDepth(20);
    this.powerG = this.add.graphics().setDepth(21);
    txt(this, SIDE_X, 952, 'PODER', 20, '#ffffff', 5);
    this.drawPower();
    // Racha
    this.streakT = txt(this, 0, 30, '', 30, '#ffe27a', 7);
    this.streakView = this.add.container(SIDE_X, 1040, [icon(this, 0, -8, 'ic_fire', 66), this.streakT, txt(this, 0, 64, 'RACHA', 20, '#ffffff', 5)]).setDepth(20).setVisible(false);
    this.ghost = this.add.container(0, 0).setDepth(50).setVisible(false);
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.moveDrag(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.endDrag(p));
    this.input.on('pointerupoutside', () => this.cancelDrag());
    this.game.events.on(Phaser.Core.Events.BLUR, this.cancelDrag, this);
    this.events.once('shutdown', () => this.game.events.off(Phaser.Core.Events.BLUR, this.cancelDrag, this));

    this.buildHud();
    this.countdownSub = txt(this, 360, 200, '', 30, '#ffffff', 7).setDepth(960).setVisible(false);
    this.countdown = txt(this, 360, 262, '', 84, '#ffd23f', 14).setDepth(960).setVisible(false);
    this.lastCount = -1;
    this.refillPieces();
    this.showPreview();
    // Guardia: tropas gratis al empezar
    for (let i = 0; i < Math.ceil(this.perk('guard') / 3); i++) this.time.delayedCall(2500 + i * 350, () => this.spawnPlayer(KINDS[i % 4], 0));
    if (!loadSave().tutorial) this.time.delayedCall(2300, () => this.startTutorial());

    const intro = this.mode === 'campaign' ? `${this.era.name}\nNivel ${this.level}${isTitanLevel(this.level) ? '\n¡TITÁN FINAL!' : isBossLevel(this.level) ? '\n¡JEFE!' : { none: '', flyer: '\n¡Horda voladora!', heavy: '\n¡Horda de gigantes!', infantry: '\n¡Estampida!' }[levelTheme(this.level) ?? 'none']}` : `${this.era.name}\nSupervivencia`;
    const t = txt(this, 360, 270, intro, 56, '#ffe27a', 13).setDepth(1000).setScale(0);
    this.tweens.add({ targets: t, scale: 1, duration: 400, ease: 'Back.Out' });
    this.tweens.add({ targets: t, alpha: 0, delay: 1800, duration: 400, onComplete: () => t.destroy() });

    (window as unknown as { gameScene: GameScene }).gameScene = this;
  }

  // ------------------------------------------------------------------ HUD
  private buildHud() {
    roundButton(this, 50, 50, 78, 'orange', 'g_pause', () => this.togglePause()).setDepth(960);
    pill(this, 258, 48, 310, 72).setDepth(955);
    this.hudWave = txt(this, 258, 34, '', 24, '#ffffff', 6).setDepth(960);
    this.hudScore = txt(this, 258, 63, '', 20, '#8ff0ff', 5).setDepth(960);
    this.hpBar = bar(this, 588, 32, 226, 'green', 26);
    this.hpBar.track.setDepth(955);
    this.hpBar.fill.setDepth(956);
    this.hpT = txt(this, 598, 31, '', 20, '#ffffff', 5).setDepth(960);
    icon(this, 474, 32, 'ic_heart', 54).setDepth(960);
    pill(this, 618, 82, 160, 44).setDepth(955);
    icon(this, 546, 82, 'ic_coin', 52).setDepth(960);
    this.hudCoins = txt(this, 632, 82, '0', 27, '#ffe27a', 6).setDepth(960);
    this.updateHud();
  }

  private updateHud() {
    const n = Math.max(1, this.wave);
    fit(this.hudWave.setText(this.mode === 'campaign' ? `NIVEL ${this.level} · OLEADA ${n}/${this.totalWaves}` : `OLEADA ${n}`), 280);
    this.hudScore.setText(`${this.score} pts`);
    fit(this.hudCoins.setText(`${this.coinsEarned}`), 100);
    const pct = Math.max(0, this.baseHp / this.baseMax);
    this.hpBar.fill.setTexture(pct > 0.35 ? 'bar_green' : 'bar_red');
    this.hpBar.set(pct);
    this.danger.setVisible(pct > 0 && pct <= 0.35);
    this.hpT.setText(`TU BASE  ${Math.max(0, Math.ceil(this.baseHp))}`);
  }

  private drawPaint() {
    this.paintT.setText(`${this.paint}`);
    this.paintBtn.setAlpha(this.paint ? 1 : 0.55);
  }

  private addPaint() {
    if (this.paint >= PAINT_MAX + extraPaint(loadSaveCached())) return;
    this.paint++;
    this.drawPaint();
    this.tweens.add({ targets: this.paintBtn, scale: { from: 1.35, to: 1 }, duration: 350, ease: 'Back.Out' });
  }

  /** Cambia la pieza al siguiente color. Solo el primer cambio de cada pieza gasta pintura. */
  recolor(i: number) {
    const p = this.pieces[i];
    if (!p || this.over || this.paused || this.blocking) return;
    if (!p.painted) {
      if (this.paint <= 0) {
        popText(this, 360, 1130, '¡Sin pintura! Haz combos para ganar más', '#ff9a9a', 28);
        audio.invalid();
        return;
      }
      this.paint--;
      this.drawPaint();
    }
    this.pieces[i] = { ...p, painted: true, kind: KINDS[(KINDS.indexOf(p.kind) + 1) % KINDS.length] };
    this.buildPieceView(i, true);
    audio.paint();
    this.checkMoves();
    if (this.tutStep === 3) this.tutorial(4);
  }

  private drawMeters() {
    const g = this.meterG;
    g.clear();
    KINDS.forEach((k, i) => {
      for (let p = 0; p < this.buffs.need; p++) {
        const px = CARD_X - 39 + p * 20;
        const y = cardY(i) + 23;
        const on = p < this.energy[k];
        g.fillStyle(on ? 0xffffff : INK, 1).fillRoundedRect(px, y, 18, 20, 6);
        g.fillStyle(KIND_COLORS[k], on ? 1 : 0.3).fillRoundedRect(px + 2, y + 2, 14, 16, 5);
        if (on) g.fillStyle(0xffffff, 0.6).fillRoundedRect(px + 4, y + 4, 9, 4, 2);
      }
    });
  }

  // ------------------------------------------------------------------ TUTORIAL
  private startTutorial() {
    if (this.over || this.wave > 0) return;
    if (this.paused) return void this.time.delayedCall(500, () => this.startTutorial());
    this.cancelDrag();
    // tablero preparado: a la fila 4 le faltan dos cubos
    this.board.reset();
    this.cellImgs.forEach((row) => row.forEach((img, c) => (img?.destroy(), (row[c] = null))));
    for (let c = 0; c < 4; c++) {
      this.board.grid[3][c] = 'infantry';
      this.cellImgs[3][c] = this.add.image(BOARD_X + (c + 0.5) * CELL, BOARD_Y + 3.5 * CELL, 'block_infantry').setScale(BS).setDepth(10);
    }
    this.pieces = [
      { cells: [[0, 0], [0, 1]], kind: 'infantry', w: 2, h: 1 },
      { cells: [[0, 0], [1, 0]], kind: 'infantry', w: 1, h: 2 },
      { cells: [[0, 0], [0, 1], [0, 2]], kind: 'heavy', w: 3, h: 1 },
    ];
    for (let i = 0; i < 3; i++) this.buildPieceView(i, true);
    this.coach = new Coach(this, () => this.endTutorial());
    this.tutorial(1);
  }

  private tutorial(step: number) {
    if (!this.coach || this.over) return;
    this.tutStep = step;
    const n = this.era.unitNames;
    const next = () => this.tutorial(step + 1);
    const slot = (i: number) => ({ x: TRAY_XS[i] - 114, y: TRAY_Y - 50, w: 228, h: 98 });
    const row = { x: BOARD_X - 6, y: BOARD_Y + 3 * CELL - 6, w: COLS * CELL + 12, h: CELL + 12 };
    if (step === 1)
      this.coach.show({
        text: 'Arrastra esta pieza al hueco para completar la fila',
        y: 470,
        holes: [slot(0), row],
        drag: [TRAY_XS[0], TRAY_Y, BOARD_X + 5 * CELL, BOARD_Y + 3.5 * CELL],
      });
    else if (step === 2) {
      this.coach.clear();
      // se deja ver cómo los cubos llenan la tarjeta y sale la tropa
      this.time.delayedCall(1900, () => {
        if (this.tutStep !== 2) return;
        this.coach?.show({
          text: `¡Salió tu ${n.infantry}! Cada 4 cubos de un color que explotas llaman a la tropa de esa tarjeta`,
          y: 296,
          holes: [{ x: 2, y: cardY(0) - 58, w: 108, h: 118 }, { x: 4, y: 400, w: 380, h: 270 }],
          next,
        });
      });
    } else if (step === 3)
      this.coach.show({
        text: '¿Quieres otra tropa? Toca esta pieza SIN arrastrarla y cambia de color. Cada pieza gasta 1 pintura',
        y: 470,
        holes: [slot(1), { x: SIDE_X - 50, y: 700, w: 100, h: 122 }],
        tap: [TRAY_XS[1], TRAY_Y],
      });
    else if (step === 4)
      this.coach.show({
        text: 'Rojo pelea de cerca\nAzul dispara de lejos\nVerde vuela\nAmarillo es lento pero muy fuerte\n¡3 tropas iguales se FUSIONAN en una mejor!',
        y: 450,
        holes: [{ x: 2, y: cardY(0) - 58, w: 108, h: 474 }],
        next,
      });
    else if (step === 5)
      this.coach.show({
        text: 'Aquí ves qué enemigos vienen. Contra los que vuelan solo sirven azul y verde',
        y: 560,
        holes: [{ x: 140, y: 290, w: 440, h: 136 }],
        next,
      });
    else if (step === 6)
      this.coach.show({
        text:
          this.mode === 'campaign'
            ? 'Resiste las oleadas. En la última cae el escudo del PORTAL: ¡destrúyelo! Pierdes si TU BASE llega a 0'
            : 'Aguanta todas las oleadas que puedas. Pierdes si TU BASE llega a 0',
        y: 900,
        holes: [{ x: 560, y: 286, w: 158, h: 336 }, { x: 440, y: 4, w: 276, h: 56 }],
        next,
      });
    else if (step === 7)
      this.coach.show({
        text: 'Limpiar líneas también carga tu PODER. Cuando brille en rojo, tócalo para golpear a todos los enemigos',
        y: 470,
        holes: [{ x: SIDE_X - 54, y: 816, w: 108, h: 152 }],
        next,
      });
    else this.endTutorial();
  }

  private endTutorial() {
    this.tutStep = 0;
    this.coach?.destroy();
    this.coach = undefined;
    const sv = loadSave();
    sv.tutorial = true;
    writeSave(sv);
    this.paint = PAINT_START + extraPaint(loadSave());
    this.drawPaint();
    this.breakTimer = FIRST_BREAK;
    popText(this, 360, 470, '¡A JUGAR!', '#a4f58a', 72);
  }

  // ------------------------------------------------------------------ PIEZAS
  private refillPieces() {
    for (let i = 0; i < 3; i++) {
      this.pieces[i] = helpfulPiece(this.board, i === 0 ? 0.55 : 0.2);
      this.buildPieceView(i, true);
    }
    this.checkMoves();
  }

  private buildPieceView(i: number, animate = false) {
    this.pieceViews[i]?.destroy();
    this.pieceViews[i] = null;
    const p = this.pieces[i];
    if (!p) return;
    const c = this.add.container(0, 0).setDepth(100);
    for (const [r, col] of p.cells) c.add(this.add.image(col * CELL + CELL / 2, r * CELL + CELL / 2, `block_${p.kind}`).setScale(BS));
    this.pieceViews[i] = c;
    this.placeInTray(i);
    if (animate) {
      const s = c.scale;
      c.setScale(0);
      this.tweens.add({ targets: c, scale: s, duration: 300, delay: i * 80, ease: 'Back.Out', onUpdate: () => this.placeInTray(i, c.scale) });
    }
  }

  private placeInTray(i: number, scale?: number) {
    const c = this.pieceViews[i];
    const p = this.pieces[i];
    if (!c || !p) return;
    scale ??= trayScale(p);
    c.setScale(scale);
    c.x = TRAY_XS[i] - (p.w * CELL * scale) / 2;
    c.y = TRAY_Y - (p.h * CELL * scale) / 2;
  }

  private startDrag(i: number, ptr: Phaser.Input.Pointer) {
    if (this.over || this.paused || this.blocking || !this.pieces[i] || !this.pieceViews[i] || this.dragIndex >= 0) return;
    if (this.tutStep && (this.tutStep === 1 ? i !== 0 : this.tutStep !== 3 || i !== 1)) return;
    this.dragPointer = ptr.id;
    const p = this.pieces[i]!;
    this.dragIndex = i;
    this.dragStart.set(ptr.x, ptr.y);
    this.tweens.killTweensOf(this.pieceViews[i]!);
    audio.pick();
    const c = this.pieceViews[i]!;
    c.setScale(1).setDepth(800);
    // con el dedo, la pieza flota por encima para que se vea; con el mouse va centrada en el cursor
    this.dragOffset.set((p.w * CELL) / 2, ptr.wasTouch ? p.h * CELL + 50 : (p.h * CELL) / 2);
    this.moveDrag(ptr);
  }

  /** Lugar válido más cercano a la pieza (perdona hasta casi una casilla de error). */
  private dragCell(i = this.dragIndex): { row: number; col: number } | null {
    const c = this.pieceViews[i];
    const p = this.pieces[i];
    if (!c || !p) return null;
    const fx = (c.x - BOARD_X) / CELL;
    const fy = (c.y - BOARD_Y) / CELL;
    let best: { row: number; col: number } | null = null;
    let bestD = 0.95;
    for (let row = Math.floor(fy); row <= Math.floor(fy) + 1; row++)
      for (let col = Math.floor(fx); col <= Math.floor(fx) + 1; col++) {
        const d = Math.hypot(row - fy, col - fx);
        if (d < bestD && this.board.canPlace(p, row, col)) {
          bestD = d;
          best = { row, col };
        }
      }
    return best;
  }

  private moveDrag(ptr: Phaser.Input.Pointer) {
    if (this.dragIndex < 0 || ptr.id !== this.dragPointer) return;
    const c = this.pieceViews[this.dragIndex]!;
    c.x = ptr.x - this.dragOffset.x;
    c.y = ptr.y - this.dragOffset.y;
    const p = this.pieces[this.dragIndex]!;
    const pos = this.dragCell();
    this.ghost.removeAll(true);
    this.resetCellHighlights();
    if (pos) {
      this.ghost.setVisible(true).setPosition(BOARD_X + pos.col * CELL, BOARD_Y + pos.row * CELL);
      for (const [r, col] of p.cells)
        this.ghost.add(this.add.image(col * CELL + CELL / 2, r * CELL + CELL / 2, `block_${p.kind}`).setScale(BS).setAlpha(0.45));
      this.highlightClears(p, pos.row, pos.col);
    } else {
      this.ghost.setVisible(false);
    }
  }

  /** Resalta las filas/columnas que se completarían. */
  private highlightClears(p: Piece, row: number, col: number) {
    const filled = (r: number, c: number) =>
      this.board.grid[r][c] !== null || p.cells.some(([pr, pc]) => pr + row === r && pc + col === c);
    for (let r = 0; r < ROWS; r++) {
      let full = true;
      for (let c = 0; c < COLS; c++) if (!filled(r, c)) full = false;
      if (full) for (let c = 0; c < COLS; c++) this.cellImgs[r][c]?.setTintFill(0xffffaa);
    }
    for (let c = 0; c < COLS; c++) {
      let full = true;
      for (let r = 0; r < ROWS; r++) if (!filled(r, c)) full = false;
      if (full) for (let r = 0; r < ROWS; r++) this.cellImgs[r][c]?.setTintFill(0xffffaa);
    }
  }

  private resetCellHighlights() {
    for (const row of this.cellImgs) for (const img of row) img?.clearTint();
  }

  /** Devuelve la pieza a la bandeja (pausa, fin de partida o dedo fuera de la pantalla). */
  private cancelDrag() {
    const i = this.dragIndex;
    if (i < 0) return;
    this.dragIndex = -1;
    this.ghost.setVisible(false).removeAll(true);
    this.resetCellHighlights();
    this.pieceViews[i]?.setDepth(100);
    this.placeInTray(i);
  }

  private endDrag(ptr: Phaser.Input.Pointer) {
    if (this.dragIndex < 0 || ptr.id !== this.dragPointer) return;
    const i = this.dragIndex;
    this.dragIndex = -1;
    this.ghost.setVisible(false).removeAll(true);
    this.resetCellHighlights();
    const p = this.pieces[i]!;
    if (Phaser.Math.Distance.Between(ptr.x, ptr.y, this.dragStart.x, this.dragStart.y) < 14) {
      // toque sin arrastrar = cambiar color
      this.pieceViews[i]!.setDepth(100);
      this.placeInTray(i);
      this.recolor(i);
      return;
    }
    const pos = this.dragCell(i);
    if (pos && (!this.tutStep || (this.tutStep === 1 && pos.row === 3 && pos.col === 4))) {
      this.placePiece(i, pos.row, pos.col);
    } else {
      const c = this.pieceViews[i]!;
      c.setDepth(100);
      this.placeInTray(i);
      audio.invalid();
    }
  }

  /** Coloca la pieza i (también usado por pruebas automáticas). */
  placePiece(i: number, row: number, col: number): boolean {
    const p = this.pieces[i];
    if (!p || !this.board.canPlace(p, row, col)) return false;
    this.board.place(p, row, col);
    this.pieceViews[i]?.destroy();
    this.pieceViews[i] = null;
    this.pieces[i] = null;
    for (const [r, c] of p.cells) {
      const img = this.add
        .image(BOARD_X + (col + c) * CELL + CELL / 2, BOARD_Y + (row + r) * CELL + CELL / 2, `block_${p.kind}`)
        .setDepth(10);
      img.setScale(BS * 1.25);
      this.tweens.add({ targets: img, scale: BS, duration: 180, ease: 'Back.Out' });
      this.cellImgs[row + r][col + c] = img;
    }
    this.score += p.cells.length;
    audio.place();
    const cleared = this.resolveClears();
    if (this.tutStep === 1) this.tutorial(2);
    if (cleared) {
      this.streak++;
      this.sinceClear = 0;
      this.onStreak();
    } else if (this.streak && ++this.sinceClear >= STREAK_GRACE) {
      this.streak = 0;
      this.streakView.setVisible(false);
    }
    if (this.pieces.every((x) => x === null)) this.refillPieces();
    else this.checkMoves();
    this.updateHud();
    return true;
  }

  /** Cada limpieza seguida multiplica puntos; cada 3 regala una tropa ya fusionada. */
  private onStreak() {
    if (this.streak < 2) return;
    this.streakView.setVisible(true);
    this.streakT.setText(`x${this.streak}`);
    this.tweens.add({ targets: this.streakView, scale: { from: 1.5, to: 1 }, duration: 300, ease: 'Back.Out' });
    this.coinsEarned += this.streak;
    if (this.streak % 3 === 0) {
      popText(this, 360, BOARD_Y + 350, `¡RACHA x${this.streak}! Tropa gratis`, '#ffb05a', 40);
      this.time.delayedCall(700, () => this.spawnPlayer(Phaser.Utils.Array.GetRandom(KINDS), 1));
    }
  }

  // ------------------------------------------------------------------ PODER ESPECIAL
  private drawPower() {
    const g = this.powerG;
    const ready = this.power >= 1;
    g.clear();
    this.powerBtn.bg.setTexture(ready ? 'round_red' : 'round_gray');
    if (!ready) {
      g.lineStyle(9, INK, 1).strokeCircle(POWER_XY[0], POWER_XY[1], 52);
      if (this.power > 0) {
        g.lineStyle(6, 0xffb02e, 1).beginPath();
        g.arc(POWER_XY[0], POWER_XY[1], 52, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.power);
        g.strokePath();
      }
    }
  }

  private chargePower(cells: number) {
    if (this.power >= 1) return;
    this.power = Math.min(1, this.power + cells / POWER_CELLS);
    this.drawPower();
    if (this.power >= 1) {
      this.tweens.add({ targets: this.powerBtn, scale: 1.16, yoyo: true, repeat: -1, duration: 320 });
      popText(this, 420, POWER_XY[1], '¡Poder listo! Tócalo →', '#ffb05a', 32);
    }
  }

  castPower() {
    if (this.over || this.paused) return;
    if (this.power < 1) {
      popText(this, 400, POWER_XY[1], 'Limpia líneas para cargarlo', '#ffe27a', 28);
      return;
    }
    const foes = this.units.filter((u) => u.alive && u.side === 1);
    if (!foes.length) {
      popText(this, 400, POWER_XY[1], 'Espera a los enemigos', '#ffe27a', 28);
      return;
    }
    this.power = 0;
    this.tweens.killTweensOf(this.powerBtn);
    this.powerBtn.setScale(1);
    this.drawPower();
    const [tex, name] = POWERS[this.era.id];
    popText(this, 360, 210, name, '#ffb05a', 58);
    const dmg = 75 * eraMult(this.eraIndex) * (1 + 0.05 * (playerLevel(loadSaveCached().xp) - 1)) * (1 + 0.15 * this.perk('power')) * (this.mode === 'campaign' ? levelPower(this.eraIndex, this.level) : 1);
    foes.forEach((u, n) => {
      const m = icon(this, u.x - 170, -60, tex, 96).setDepth(930);
      if (tex === 'ic_rocket') m.setAngle(100);
      this.tweens.add({
        targets: m,
        x: u.x,
        y: u.baseY - 30,
        ...(tex === 'ic_rock' ? { angle: 400 } : {}),
        delay: n * 90,
        duration: 380,
        ease: 'Quad.In',
        onComplete: () => {
          m.destroy();
          const b = icon(this, u.x, u.baseY - 30, 'ic_boom', 70).setDepth(931);
          this.tweens.add({ targets: b, displayWidth: 170, displayHeight: 170, alpha: 0, duration: 300, onComplete: () => b.destroy() });
          this.cameras.main.shake(120, 0.008);
          if (n % 2 === 0) audio.boom();
          if (!u.alive || this.over) return;
          u.hp -= dmg;
          if (u.hp <= 0) this.killUnit(u);
        },
      });
    });
  }

  // ------------------------------------------------------------------ JEFE
  private spawnBoss() {
    const u = this.makeUnit(1, 'heavy', 0);
    const camp = this.mode === 'campaign';
    const tier = camp ? Math.ceil(this.level / ZONE) : Math.min(4, this.wave / 5);
    const titan = tier === 5;
    u.boss = true;
    u.tier = tier;
    u.hp = u.maxHp = u.hp * (titan ? (this.eraIndex === 1 ? 7.1 : 6.2) : camp ? 2.9 + 0.35 * tier : 2.6);
    if (titan) {
      u.atk *= 1.45;
      u.range += 26;
      u.speed *= 0.85;
    }
    u.special = 5;
    // hoja de doble resolución: a este tamaño la normal se ve borrosa
    const size = titan ? 2.05 : 1.4 + 0.07 * tier;
    const sc = ((u.spr.getData('sc') as number) * size) / 2;
    u.key = bossKey(this.era.id);
    u.spr.setData({ sc, bodyH: (u.spr.getData('bodyH') as number) * size });
    u.spr.play(`${u.key}_walk`);
    u.baseY = GROUND_Y + 14;
    u.spr.setDepth(u.baseY);
    u.ring.y = u.baseY;
    this.tweens.killTweensOf(u.spr);
    this.tweens.add({ targets: u.spr, scale: sc, duration: 600, ease: 'Back.Out' });
    u.ring.setScale(size * ZOOM);
    u.crown = icon(this, u.x, 0, 'ic_crown', titan ? 92 : 58).setDepth(u.baseY + 1);
    this.boss = u;
    this.bossPending = false;
    this.bossBar?.destroy();
    this.bossFill = bar(this, 360, 142, titan ? 560 : 420, 'red', titan ? 36 : 28);
    const name = `${titan ? 'TITÁN' : tier >= 3 ? 'REY' : 'JEFE'} ${this.era.enemyNames.heavy.toUpperCase()}`;
    this.bossBar = this.add.container(0, 0, [this.bossFill.track, this.bossFill.fill, icon(this, titan ? 80 : 150, 138, 'ic_crown', titan ? 82 : 62), txt(this, 370, 141, name, titan ? 29 : 23, '#ffffff', 6)]).setDepth(945);
    popText(this, 360, 250, titan ? '¡EL TITÁN DESPERTÓ!' : '¡LLEGÓ EL JEFE!', '#ff6b6b', titan ? 72 : 62);
    this.cameras.main.shake(titan ? 1100 : 500, titan ? 0.018 : 0.01);
    if (titan) this.cameras.main.flash(500, 255, 60, 40);
    audio.playMusic('jefe');
    audio.boom();
  }

  /** Golpe especial. Cada zona suma un ataque: pisotón → refuerzos → lluvia de rocas → furia. El titán los tiene todos. */
  private bossStomp(u: Unit) {
    const titan = u.tier === 5;
    u.special = (titan ? 5.5 : 7) * (u.rage ? 0.7 : 1);
    u.spr.play(`${u.key}_atk`);
    this.cameras.main.shake(260, titan ? 0.02 : 0.012);
    audio.boom();
    const w = this.add.image(u.x, GROUND_Y, 'ring_e').setScale(0.5).setDepth(GROUND_Y + 40);
    this.tweens.add({ targets: w, scale: titan ? 6.5 : 4, alpha: 0, duration: 450, onComplete: () => w.destroy() });
    const reach = titan ? 260 : 170;
    for (const o of this.units) {
      if (!o.alive || o.side === 1 || o.flying || Math.abs(o.x - u.x) > reach) continue;
      o.hp -= u.atk * (titan ? 0.6 : 0.8);
      o.push = titan ? 95 : 55;
      if (o.hp <= 0) this.killUnit(o);
    }
    if (u.tier >= 2 && this.units.filter((o) => o.alive && o.side === 1).length < 8) {
      for (let i = 0; i < (titan ? 2 : 1); i++) this.makeUnit(1, titan && i ? 'archer' : 'infantry', 0);
      popText(this, 330, 330, '¡Refuerzos!', '#ff9a8a', 30);
    }
    if (u.tier >= 3) {
      const foes = Phaser.Utils.Array.Shuffle(this.units.filter((o) => o.alive && o.side === 0)).slice(0, titan ? 3 : 2);
      foes.forEach((o, i) => {
        const m = icon(this, o.x + 120, -60, 'ic_rock', titan ? 110 : 84).setTint(0xffa07a).setDepth(930);
        this.tweens.add({
          targets: m,
          x: o.x,
          y: o.baseY - 20,
          angle: -300,
          delay: 250 + i * 160,
          duration: 480,
          ease: 'Quad.In',
          onComplete: () => {
            m.destroy();
            const b = icon(this, o.x, o.baseY - 20, 'ic_boom', 60).setDepth(931);
            this.tweens.add({ targets: b, displayWidth: 130, displayHeight: 130, alpha: 0, duration: 280, onComplete: () => b.destroy() });
            if (!o.alive || this.over) return;
            o.hp -= u.atk * 0.7;
            if (o.hp <= 0) this.killUnit(o);
          },
        });
      });
    }
  }

  private bossRage(u: Unit) {
    u.rage = true;
    u.speed *= 1.4;
    u.cd *= 0.7;
    u.special = Math.min(u.special, 1.2);
    u.spr.setTint(0xff9a80);
    popText(this, 360, 250, '¡ESTÁ FURIOSO!', '#ff6b6b', 60);
    this.cameras.main.shake(500, 0.014);
    audio.boom();
  }

  private resolveClears(): boolean {
    const res = this.board.clearLines();
    if (res.lines === 0) return false;
    this.chargePower(res.cells.length);
    const gained: Record<UnitKind, number> = { infantry: 0, archer: 0, flyer: 0, heavy: 0 };
    res.cells.forEach((cell, idx) => {
      const img = this.cellImgs[cell.r][cell.c];
      this.cellImgs[cell.r][cell.c] = null;
      gained[cell.kind]++;
      if (img) {
        img.setDepth(700);
        const fl = this.add.image(img.x, img.y, 'glow').setScale(0.5).setTint(KIND_COLORS[cell.kind]).setDepth(701);
        this.tweens.add({ targets: fl, scale: 1.1, alpha: 0, duration: 380, delay: idx * 12, onComplete: () => fl.destroy() });
        this.tweens.add({
          targets: img,
          scale: BS * 1.35,
          duration: 120,
          delay: idx * 12,
          yoyo: true,
          onComplete: () => {
            const ki = KINDS.indexOf(cell.kind);
            this.tweens.add({
              targets: img,
              x: CARD_X,
              y: cardY(ki) + 30,
              scale: 0.3,
              alpha: 0.6,
              duration: 380,
              ease: 'Cubic.In',
              onComplete: () => img.destroy(),
            });
          },
        });
      }
    });
    this.cameras.main.shake(120 + res.lines * 60, 0.004 * res.lines);
    audio.clear(res.lines);
    const coins = Math.ceil(res.cells.length / 2);
    this.coinsEarned += coins;
    this.score += res.cells.length * 10 * res.lines * Math.max(1, this.streak + 1);
    const praise = ['¡BIEN!', '¡GENIAL!', '¡INCREÍBLE!', '¡BRUTAL!'][Math.min(3, res.lines - 1)];
    popText(this, 360, BOARD_Y + 190, praise, ['#ffe27a', '#8ff0ff', '#ff9ae0', '#ffb05a'][Math.min(3, res.lines - 1)], 52 + res.lines * 12);
    if (res.lines > 1) {
      popText(this, 360, BOARD_Y + 280, `COMBO x${res.lines} · +1 pintura`, '#ffffff', 34);
      confetti(this, 360, BOARD_Y + 220, 16 + res.lines * 8);
      this.addPaint();
    }

    this.time.delayedCall(520, () => {
      for (const k of KINDS) {
        this.energy[k] += gained[k];
        while (this.energy[k] >= this.buffs.need) {
          this.energy[k] -= this.buffs.need;
          this.spawnPlayer(k, 0);
        }
      }
      if (res.lines >= 2) {
        // Tropa ya fusionada del color dominante
        const best = KINDS.reduce((a, b) => (gained[b] > gained[a] ? b : a));
        for (let n = 1; n < res.lines; n++) this.spawnPlayer(best, 1);
      }
      this.drawMeters();
      this.updateHud();
    });
    return true;
  }

  private checkMoves() {
    if (this.blocking) return;
    const remaining = this.pieces.map((p, i) => ({ p, i })).filter((o) => o.p);
    remaining.forEach(({ p, i }) => this.pieceViews[i]?.setAlpha(this.board.fitsAnywhere(p!) ? 1 : 0.35));
    if (remaining.length && remaining.every(({ p }) => !this.board.fitsAnywhere(p!))) {
      // Tablero bloqueado: castigo a la base y limpieza (una sola vez)
      this.blocking = true;
      this.time.delayedCall(400, () => {
        if (this.over) return;
        popText(this, 360, BOARD_Y + 160, '¡TABLERO LLENO!', '#ff6b6b', 54);
        popText(this, 360, BOARD_Y + 240, 'Ninguna pieza cabía: tu base pierde 15', '#ffffff', 30);
        audio.blocked();
        this.damageBase(15);
        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++) {
            const img = this.cellImgs[r][c];
            if (img) this.tweens.add({ targets: img, alpha: 0, scale: 0, duration: 300, delay: (r + c) * 20, onComplete: () => img.destroy() });
            this.cellImgs[r][c] = null;
          }
        this.board.reset();
        for (let i = 0; i < 3; i++) {
          this.pieceViews[i]?.destroy();
          this.pieceViews[i] = null;
          this.pieces[i] = null;
        }
        this.time.delayedCall(500, () => {
          this.blocking = false;
          this.refillPieces();
        });
      });
    }
  }

  // ------------------------------------------------------------------ BATALLA
  private unitMult(side: 0 | 1, kind: UnitKind): number {
    const em = eraMult(this.eraIndex);
    if (side === 0) {
      const lvl = loadSaveCached().unitLevels[kind];
      return em * levelMult(lvl);
    }
    if (this.mode === 'survival') return em * DIFFICULTY.survivalPower[this.eraIndex] * (1 + 0.07 * (this.wave - 1)) * Math.pow(1.1, Math.max(0, this.wave - 8));
    return em * levelPower(this.eraIndex, this.level) * (1 + DIFFICULTY.wavePower * (this.wave - 1));
  }

  private makeUnit(side: 0 | 1, kind: UnitKind, rank: number, atX?: number): Unit {
    const s = BASE_STATS[kind];
    const m = this.unitMult(side, kind) * RANK_POWER[rank] * (side === 0 ? this.buffs.kind[kind] : 1);
    const x = atX ?? (side === 0 ? BASE_X + 30 + Math.random() * 50 : PORTAL_X);
    const baseY = s.flying ? GROUND_Y - FLY_H + Phaser.Math.Between(-34, 26) : GROUND_Y + Phaser.Math.Between(-40, 26);
    const spr = unitSprite(this, x, baseY, this.era.id, kind, side === 0 ? 'p' : 'e', RANK_SIZE[rank] * ZOOM).setDepth(baseY);
    const sc = spr.getData('sc') as number;
    const ring = this.add.image(x, GROUND_Y + (baseY > GROUND_Y - 50 ? baseY - GROUND_Y : 0), `ring_${side === 0 ? 'p' : 'e'}`).setDepth(GROUND_Y - 50);
    ring.setScale(ZOOM * (kind === 'heavy' ? 1 : 0.62) * RANK_SIZE[rank]).setAlpha(s.flying ? 0.45 : 0.85);
    spr.setScale(0);
    this.tweens.add({ targets: spr, scale: sc, duration: 300, ease: 'Back.Out' });
    let badge: Phaser.GameObjects.Container | undefined;
    if (rank) {
      const n = rank + 1;
      badge = this.add.container(x, baseY, Array.from({ length: n }, (_, i) => icon(this, (i - (n - 1) / 2) * 22, i === 1 && n === 3 ? -5 : 0, 'ic_star', 26))).setDepth(903);
    }
    const u: Unit = {
      side,
      kind,
      hp: s.hp * m,
      maxHp: s.hp * m,
      atk: s.atk * m,
      range: s.range,
      speed: s.speed * (side === 1 ? 0.75 : 1) * Phaser.Math.FloatBetween(0.9, 1.1),
      cd: s.cd,
      t: 0.3,
      flying: s.flying,
      hitsAir: s.hitsAir,
      x,
      baseY,
      spr,
      ring,
      alive: true,
      rank,
      badge,
      phase: Math.random() * 10,
      boss: false,
      special: 0,
      lunge: 0,
      spread: ((this.unitCount++ * 0.618) % 1) * (side === 0 ? 130 : 70),
      push: 0,
      retreat: 0,
      key: unitKey(this.era.id, kind, side === 0 ? 'p' : 'e'),
      tier: 0,
      rage: false,
    };
    this.units.push(u);
    return u;
  }

  spawnPlayer(kind: UnitKind, rank: number) {
    if (this.over) return;
    const army = this.units.filter((o) => o.alive && o.side === 0);
    const joins = army.filter((o) => o.kind === kind && o.rank === rank).length >= 2;
    if (army.length >= ARMY_MAX && !joins) {
      // ejército lleno: el refuerzo cura a todos
      for (const o of army) o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.25);
      if (this.time.now - this.fullMsg > 2500) popText(this, 250, 250, 'Ejército lleno: ¡tropas curadas!', '#a4f58a', 30), (this.fullMsg = this.time.now);
      return;
    }
    const ki = KINDS.indexOf(kind);
    const spr = this.cardSpr[ki];
    this.tweens.add({ targets: spr, y: cardY(ki) - 4, yoyo: true, duration: 130, ease: 'Quad.Out', onComplete: () => spr.setY(cardY(ki) + 20) });
    const comet = this.add.image(CARD_X, cardY(ki), 'glow').setTint(KIND_COLORS[kind]).setScale(rank ? 1.3 : 0.9).setDepth(905);
    const trail = this.add.particles(0, 0, 'glow', { follow: comet, tint: KIND_COLORS[kind], scale: { start: rank ? 0.8 : 0.5, end: 0 }, lifespan: 260, frequency: 16 }).setDepth(904);
    this.tweens.add({ targets: comet, x: { value: BASE_X + 60, ease: 'Linear' }, y: { value: GROUND_Y - 30, ease: 'Back.In' }, duration: 330, onComplete: () => {
      comet.destroy();
      trail.destroy();
      if (!this.over) this.land(kind, rank);
    } });
  }

  private land(kind: UnitKind, rank: number) {
    const u = this.makeUnit(0, kind, rank);
    audio.spawn(kind, rank > 0);
    const dust = this.add.image(u.x, u.ring.y, 'ring_p').setScale(0.4).setDepth(GROUND_Y - 49);
    this.tweens.add({ targets: dust, scale: rank ? 2.6 : 1.7, alpha: 0, duration: 380, onComplete: () => dust.destroy() });
    // destello de invocación
    const s = this.add.image(u.x, u.baseY - 40, 'glow').setScale(0.4).setTint(KIND_COLORS[kind]).setDepth(901);
    this.tweens.add({ targets: s, scale: 1.8, alpha: 0, duration: 420, onComplete: () => s.destroy() });
    this.time.delayedCall(420, () => this.tryMerge());
  }

  /** Tres tropas iguales del mismo rango se funden en una mucho más fuerte. */
  private tryMerge() {
    if (this.over || this.tutStep) return;
    for (const k of KINDS)
      for (let rank = 0; rank < RANK_POWER.length - 1; rank++) {
        const same = this.units.filter((u) => u.alive && u.side === 0 && u.kind === k && u.rank === rank);
        if (same.length < 3) continue;
        const trio = same.sort((a, b) => b.x - a.x).slice(0, 3);
        const x = trio.reduce((a, u) => a + u.x, 0) / 3;
        for (const u of trio) {
          u.alive = false;
          u.ring.destroy();
          u.badge?.destroy();
          this.tweens.killTweensOf(u.spr);
          this.tweens.add({ targets: u.spr, x, scale: 0.1, angle: 240, duration: 300, ease: 'Cubic.In', onComplete: () => u.spr.destroy() });
        }
        this.time.delayedCall(290, () => {
          if (this.over) return;
          const n = this.makeUnit(0, k, rank + 1, x);
          const y = n.baseY - 50;
          const ray = this.add.image(x, y, 'rays').setTint(KIND_COLORS[k]).setDisplaySize(60, 60).setDepth(902);
          this.tweens.add({ targets: ray, displayWidth: 330, displayHeight: 330, angle: 90, alpha: 0, duration: 620, onComplete: () => ray.destroy() });
          popText(this, x, y - 70, rank ? '¡SUPER FUSIÓN!' : '¡FUSIÓN!', '#ffe27a', rank ? 50 : 40);
          if (rank) confetti(this, x, y, 24), this.cameras.main.shake(160, 0.007);
          audio.upgrade();
          this.time.delayedCall(420, () => this.tryMerge());
        });
        return;
      }
  }

  private buildWave(w: number): UnitKind[] {
    const camp = this.mode === 'campaign';
    // los tipos aparecen poco a poco en la primera época
    const lv = camp ? (this.eraIndex ? this.level + 3 : [1, 2, 2, 3, 3, 3][this.level - 1] ?? 4) : 1 + Math.floor(w / 2);
    const theme = camp ? levelTheme(this.level) : null;
    const count = camp ? 2 + Math.min(2, Math.ceil(this.level / 3)) + Math.floor(this.level / 13) + Math.ceil(w * 0.9) + (theme === 'infantry' ? 2 : 0) : 3 + Math.ceil(w * 1.2);
    const pool: [UnitKind, number][] = [['infantry', 5]];
    if (lv >= 2 || (!camp && w >= 2)) pool.push(['archer', 3]);
    if (lv >= 3 || (!camp && w >= 3)) pool.push(['flyer', 3]);
    if (lv >= 4 || (!camp && w >= 4)) pool.push(['heavy', 1.2]);
    for (const p of pool) if (p[0] === theme) p[1] *= theme === 'heavy' ? 3 : 4;
    const total = pool.reduce((a, p) => a + p[1], 0);
    const out: UnitKind[] = [];
    for (let i = 0; i < count; i++) {
      let r = Math.random() * total;
      for (const [k, wt] of pool) {
        r -= wt;
        if (r <= 0) {
          out.push(k);
          break;
        }
      }
    }
    if (camp && w === this.totalWaves && this.level % ZONE === 4) out.push('heavy');
    return out;
  }

  private startWave() {
    this.wave++;
    if (this.mode === 'survival' && !this.portalDown) {
      const ratio = this.portalHp / this.portalMaxHp;
      this.portalMaxHp = this.portalHpFor();
      this.portalHp = this.portalMaxHp * ratio;
      this.drawPortalBar();
    }
    this.spawnQueue = this.nextWave;
    const pv = this.preview;
    this.preview = undefined;
    if (pv) this.tweens.killTweensOf(pv), pv.destroy();
    this.spawnInterval = this.mode === 'campaign' ? 2.9 - this.level * 0.035 : Math.max(0.8, 2.7 - this.wave * 0.08);
    this.spawnTimer = 0;
    this.waveState = 'spawning';
    if (this.mode === 'campaign' ? this.bossPending && this.wave === this.totalWaves : this.wave % 5 === 0) this.time.delayedCall(2500, () => !this.over && !this.portalDown && this.waveState !== 'break' && this.spawnBoss());
    const label = this.mode === 'campaign' && this.wave === this.totalWaves ? '¡ÚLTIMA OLEADA!' : `OLEADA ${this.wave}`;
    popText(this, 360, 260, label, '#ff6b6b', 56);
    if (label === '¡ÚLTIMA OLEADA!' && !this.bossPending) popText(this, 360, 330, '¡El portal perdió su escudo!', '#8ff0ff', 32);
    audio.waveStart();
    this.updateHud();
  }

  private damageBase(d: number) {
    this.baseHp -= d * this.buffs.armor;
    audio.baseHit();
    this.baseImg.setTintFill(0xffffff);
    this.time.delayedCall(80, () => this.baseImg.clearTint());
    this.tweens.killTweensOf(this.baseImg);
    this.baseImg.x = BASE_X - 2;
    this.tweens.add({ targets: this.baseImg, x: BASE_X - 6, yoyo: true, duration: 50, repeat: 1 });
    this.updateHud();
    if (this.baseHp <= 0) this.finish(false);
  }

  private nearestHittable(u: Unit): Unit | null {
    let best: Unit | null = null;
    let bestD = Infinity;
    for (const o of this.units) {
      if (!o.alive || o.side === u.side || (o.flying && !u.hitsAir)) continue;
      const d = Math.abs(o.x - u.x);
      if (d < bestD) {
        best = o;
        bestD = d;
      }
    }
    return best;
  }

  private findTarget(u: Unit): Unit | null {
    let best: Unit | null = null;
    let bestD = Infinity;
    for (const o of this.units) {
      if (!o.alive || o.side === u.side) continue;
      if (o.flying && !u.hitsAir) continue;
      // también se puede atacar a quien ya pasó por debajo/detrás
      const d = Math.abs(o.x - u.x);
      if (d <= u.range + (o.tier === 5 ? 50 : o.boss ? 34 : o.kind === 'heavy' ? 20 : 0) && d < bestD) {
        best = o;
        bestD = d;
      }
    }
    return best;
  }

  private damageText(o: Unit, dmg: number, mine: boolean) {
    if (this.dmgTexts > 9) return;
    this.dmgTexts++;
    const t = txt(this, o.x + Phaser.Math.Between(-16, 16), o.baseY - 85, `${Math.round(dmg)}`, dmg > 30 ? 34 : 25, mine ? '#ffffff' : '#ff9a8a', 6).setDepth(906);
    this.tweens.add({ targets: t, y: t.y - 46, alpha: 0, duration: 520, ease: 'Cubic.Out', onComplete: () => (t.destroy(), this.dmgTexts--) });
  }

  /** Partículas de ambiente de cada época. */
  private buildAmbient() {
    const A: Record<string, [string, number[], number, number]> = {
      piedra: ['glow', [0xfff3a0, 0xc8ff9a], 0.16, -12],
      castillos: ['confetti', [0xffb7d5, 0xffffff], 0.5, 26],
      actualidad: ['confetti', [0xd9e27a, 0xf0b060], 0.45, 30],
      futuro: ['glow', [0x6ff0ff, 0xff8af0], 0.2, -34],
    };
    const [tex, tint, sc, vy] = A[this.era.id];
    this.add
      .particles(0, 0, tex, {
        x: { min: -20, max: 720 },
        y: vy > 0 ? { min: 90, max: 420 } : { min: 260, max: BATTLE_BOTTOM - 30 },
        speedX: { min: 12, max: 40 },
        speedY: { min: vy * 0.6, max: vy * 1.4 },
        rotate: { min: 0, max: 360 },
        scale: { min: sc * 0.5, max: sc },
        alpha: { values: [0, 0.85, 0.85, 0] },
        tint,
        lifespan: 5200,
        frequency: 260,
      })
      .setDepth(GROUND_Y - 70);
  }

  /** Avisa qué viene en la próxima oleada para poder elegir los colores que convienen. */
  private showPreview() {
    this.nextWave = this.buildWave(this.wave + 1);
    this.preview?.destroy();
    const kinds = KINDS.filter((k) => this.nextWave.includes(k));
    const boss = this.mode === 'campaign' ? this.bossPending && this.wave + 1 === this.totalWaves : (this.wave + 1) % 5 === 0;
    const n = kinds.length + (boss ? 1 : 0);
    const c = this.add.container(360, 356).setDepth(958);
    c.add(pill(this, 0, 0, n * 104 + 36, 76));
    kinds.forEach((k, i) => {
      const x = (i - (n - 1) / 2) * 104;
      const u = unitSprite(this, x - 20, 27, this.era.id, k, 'e', k === 'heavy' ? 0.42 : 0.62).stop();
      u.setFrame(2);
      c.add([u, txt(this, x + 28, 6, `x${this.nextWave.filter((q) => q === k).length}`, 26, '#ffffff', 6)]);
    });
    if (boss) c.add([icon(this, ((n - 1) / 2) * 104, -10, 'ic_crown', 46), txt(this, ((n - 1) / 2) * 104, 22, 'JEFE', 20, '#ff8a8a', 5)]);
    c.add(txt(this, 0, -44, 'VIENEN', 20, '#ff9a8a', 5));
    if (kinds.includes('flyer')) c.add(txt(this, 0, 56, 'Contra voladores: cubos azules y verdes', 22, '#a4f58a', 6));
    c.setScale(0);
    this.tweens.add({ targets: c, scale: 1, duration: 320, delay: this.wave ? 1100 : 2000, ease: 'Back.Out' });
    this.preview = c;
  }

  private attack(u: Unit, target: Unit | null) {
    u.spr.play(`${u.key}_atk`);
    this.tweens.add({ targets: u, lunge: u.spr.flipX ? -12 : 12, duration: 80, yoyo: true, onComplete: () => (u.lunge = 0) });
    const toPortal = !target && u.side === 0;
    const tx = target ? target.x : toPortal ? PORTAL_X : BASE_X;
    const ty = target ? target.baseY - 40 : GROUND_Y - (toPortal ? 90 : 65);
    const dmg = u.atk;
    const hit = () => {
      if (target) {
        if (!target.alive) return;
        let d = dmg;
        if (u.side === 0) {
          const lvl = loadSaveCached().unitLevels[u.kind];
          if (lvl >= SKILL_LEVELS[1] && Math.random() < 0.2) d *= 2;
          if (lvl >= SKILL_LEVELS[0]) {
            if (u.kind === 'archer' && Math.random() < 0.35) d *= 2;
            if (u.kind === 'flyer') u.hp = Math.min(u.maxHp, u.hp + d * 0.3);
            if (u.kind === 'heavy' && !target.boss && Math.random() < 0.4) target.x = Math.min(PORTAL_X - 70, target.x + 34);
            if (u.kind === 'infantry')
              for (const o of this.units)
                if (o !== target && o.alive && o.side === 1 && !o.flying && Math.abs(o.x - target.x) < 70) {
                  o.hp -= d * 0.4;
                  if (o.hp <= 0) this.killUnit(o);
                }
          }
        }
        target.hp -= d;
        this.damageText(target, d, u.side === 0);
        if (u.range <= 80) audio.hit(u.kind === 'heavy');
        // un destello blanco completo taparía a los personajes grandes
        if (target.boss || target.rank || target.kind === 'heavy') target.spr.setTint(0xffc4b8);
        else target.spr.setTintFill(0xffffff);
        this.time.delayedCall(70, () => {
          if (!target.spr.active) return;
          if (target.rage) target.spr.setTint(0xff9a80);
          else target.spr.clearTint();
        });
        const st = this.add.image(tx, ty - 6, 'star4').setTint(u.side === 0 ? 0xffffff : 0xffb0a0).setScale(0.3).setAngle(Phaser.Math.Between(0, 90)).setDepth(904);
        this.tweens.add({ targets: st, scale: u.kind === 'heavy' ? 1.7 : 1, alpha: 0, duration: 200, onComplete: () => st.destroy() });
        if (target.hp <= 0) this.killUnit(target);
      } else if (toPortal) {
        this.damagePortal(dmg / eraMult(this.eraIndex), tx, ty);
      } else {
        this.damageBase(dmg / eraMult(this.eraIndex) / 2);
      }
    };
    if (u.range > 80) {
      audio.shoot(u.side === 1);
      const [tex, size, tint] = SHOTS[`${this.era.id}_${u.side === 0 ? 'p' : 'e'}`];
      const b = this.add.image(u.x + (u.spr.flipX ? -30 : 30), u.baseY - 56, tex).setDisplaySize(size * ZOOM, size * ZOOM).setDepth(902);
      if (tint) b.setTint(tint);
      const rocket = tex === 'ic_rocket';
      if (rocket) b.setAngle(Phaser.Math.RadToDeg(Math.atan2(ty - b.y, tx - b.x)) + 45);
      this.tweens.add({ targets: b, x: tx, y: ty, ...(tint || rocket ? {} : { angle: 360 }), delay: 110, duration: 240, onComplete: () => (b.destroy(), hit()) });
    } else {
      this.time.delayedCall(130, hit);
    }
  }

  private portalHpFor(): number {
    if (this.mode === 'campaign') return (560 + 14 * this.level) * levelPower(this.eraIndex, this.level);
    return 220 + 60 * Math.max(1, this.wave);
  }

  private resetPortal() {
    this.portalMaxHp = this.portalHpFor();
    this.portalHp = this.portalMaxHp;
    this.portalDown = false;
    this.portalImg.setAlpha(1).setScale(PORTAL_SC).clearTint();
    this.portalSwirl.setVisible(true).setScale(SWIRL_SX, SWIRL_SY);
    this.drawPortalBar();
  }

  /** En el nivel del jefe el portal no recibe daño hasta derrotarlo. */
  private shielded() {
    // el portal solo es vulnerable mientras hay oleada
    if (this.tutStep || this.waveState === 'break') return true;
    return this.mode === 'campaign' && (this.wave < this.totalWaves || (isBossLevel(this.level) && (this.bossPending || !!this.boss)));
  }

  private drawPortalBar() {
    const g = this.portalBar;
    g.clear();
    this.portalLabel.setVisible(!this.portalDown).setText(this.shielded() ? 'CON ESCUDO' : 'PORTAL').setColor(this.shielded() ? '#8ff0ff' : '#ffffff');
    if (this.portalDown) return;
    const w = 96;
    const x = 720 - w - 14;
    const y = GROUND_Y - 214 * ZOOM;
    const pct = Math.max(0, this.portalHp / this.portalMaxHp);
    g.fillStyle(INK, 1).fillRoundedRect(x - 3, y - 3, w + 6, 16, 7);
    g.fillStyle(this.shielded() ? 0x6fd8ff : 0xd98aff, 1).fillRoundedRect(x, y, Math.max(6, w * pct), 10, 5);
  }

  private damagePortal(d: number, x: number, y: number) {
    if (this.portalDown || this.over) return;
    if (this.shielded()) {
      const sh = this.add.image(x, y, 'ic_shield').setDisplaySize(54, 54).setDepth(941);
      this.tweens.add({ targets: sh, y: y - 40, alpha: 0, duration: 420, onComplete: () => sh.destroy() });
      return;
    }
    this.portalHp -= d;
    audio.portalHit();
    if (this.time.now - this.lastFlash > 260) {
      this.lastFlash = this.time.now;
      this.portalImg.setTint(0xffa0a0);
      this.time.delayedCall(90, () => this.portalImg.clearTint());
    }
    this.tweens.add({ targets: this.portalImg, scaleX: 0.86, duration: 60, yoyo: true });
    const s = this.add.image(x + Phaser.Math.Between(-10, 10), y + Phaser.Math.Between(-20, 20), 'spark').setTint(0xffeb3b).setDepth(903);
    this.tweens.add({ targets: s, scale: 2.5, alpha: 0, duration: 220, onComplete: () => s.destroy() });
    this.drawPortalBar();
    if (this.portalHp <= 0) this.destroyPortal();
  }

  private destroyPortal() {
    this.portalDown = true;
    this.drawPortalBar();
    this.cameras.main.shake(400, 0.012);
    audio.boom();
    for (let i = 0; i < 18; i++) {
      const s = this.add.image(PORTAL_X + 10, GROUND_Y - 90, 'glow').setScale(0.6).setTint(Phaser.Utils.Array.GetRandom([0xb388ff, 0xffeb3b, 0xff6ec7])).setDepth(950);
      const a = Math.random() * Math.PI * 2;
      const r = Phaser.Math.Between(60, 140);
      this.tweens.add({ targets: s, x: s.x + Math.cos(a) * r, y: s.y + Math.sin(a) * r, scale: 0.2, alpha: 0, duration: 600, onComplete: () => s.destroy() });
    }
    const bm = icon(this, PORTAL_X, GROUND_Y - 100, 'ic_boom', 60).setDepth(951);
    this.tweens.add({ targets: bm, displayWidth: 300, displayHeight: 300, alpha: 0, duration: 500, onComplete: () => bm.destroy() });
    confetti(this, 560, 330, 30);
    this.tweens.add({ targets: [this.portalImg, this.portalSwirl], scale: 0, duration: 450, ease: 'Back.In' });
    const bonus = this.mode === 'campaign' ? 20 : 15 + 2 * this.wave;
    this.coinsEarned += bonus;
    this.score += 200;
    popText(this, 400, 220, `¡PORTAL DESTRUIDO! +${bonus}`, '#ffd23f', 40);
    // los enemigos que quedan huyen/desaparecen
    for (const u of this.units) if (u.alive && u.side === 1) this.killUnit(u);
    this.spawnQueue = [];
    if (this.mode === 'campaign') {
      this.time.delayedCall(1200, () => this.finish(true));
    } else {
      // supervivencia: se salta a la siguiente oleada y el portal renace más fuerte
      this.waveState = 'break';
      this.breakTimer = WAVE_BREAK;
      this.showPreview();
      // la tropa vuelve a casa a prepararse
      for (const u of this.units) if (u.alive && u.side === 0) u.retreat = BASE_X + 60 + Math.random() * 160;
      this.time.delayedCall(3000, () => {
        if (this.over) return;
        this.resetPortal();
        this.portalImg.setScale(0);
        this.portalSwirl.setScale(0);
        this.tweens.add({ targets: this.portalImg, scale: PORTAL_SC, duration: 500, ease: 'Back.Out' });
        this.tweens.add({ targets: this.portalSwirl, scaleX: SWIRL_SX, scaleY: SWIRL_SY, duration: 500, ease: 'Back.Out' });
      });
    }
    this.updateHud();
  }

  private killUnit(u: Unit) {
    u.alive = false;
    u.ring.destroy();
    u.badge?.destroy();
    if (u === this.boss) {
      this.boss = null;
      u.crown?.destroy();
      this.bossBar?.destroy();
      this.bossBar = undefined;
      if (this.mode === 'survival') audio.playMusic('supervivencia');
      const prize = u.tier === 5 ? 150 : 30;
      this.coinsEarned += prize;
      this.score += 300;
      confetti(this, u.x, 380, 40);
      popText(this, 360, 200, `${u.tier === 5 ? '¡TITÁN' : '¡JEFE'} DERROTADO! +${prize}`, '#ffe27a', 48);
      audio.boom();
      // sin su jefe, el portal de la campaña se derrumba
      if (this.mode === 'campaign' && !this.portalDown) this.time.delayedCall(500, () => !this.over && !this.portalDown && this.destroyPortal());
    }
    if (u.side === 0) audio.allyDie();
    if (u.side === 1) {
      audio.enemyDie();
      this.time.delayedCall(550, () => audio.coin());
      this.kills++;
      this.coinsEarned += 1;
      this.score += 5;
      const c = icon(this, u.x, u.baseY - 40, 'ic_coin', 40).setDepth(965);
      this.tweens.add({ targets: c, x: 546, y: 82, duration: 600, ease: 'Cubic.In', onComplete: () => c.destroy() });
    }
    for (let i = 0; i < 6; i++) {
      const s = this.add.image(u.x, u.baseY - 30, 'spark').setTint(u.side === 0 ? KIND_COLORS[u.kind] : 0xb388ff).setDepth(903);
      const a = Math.random() * Math.PI * 2;
      this.tweens.add({ targets: s, x: u.x + Math.cos(a) * 50, y: u.baseY - 30 + Math.sin(a) * 50, alpha: 0, scale: 0.2, duration: 400, onComplete: () => s.destroy() });
    }
    this.tweens.add({
      targets: u.spr,
      angle: u.side === 0 ? -90 : 90,
      alpha: 0,
      y: u.spr.y - 20,
      duration: 350,
      onComplete: () => u.spr.destroy(),
    });
    this.updateHud();
  }

  update(_time: number, deltaMs: number) {
    if (this.over || this.paused) return;
    const dt = Math.min(deltaMs / 1000, 0.05);

    if (this.shielded() !== this.wasShielded) {
      this.wasShielded = this.shielded();
      this.drawPortalBar();
    }

    // Oleadas (en pausa durante el tutorial)
    if (this.tutStep) {
      this.countdown.setVisible(false);
      this.countdownSub.setVisible(false);
    } else if (this.waveState === 'break') {
      this.breakTimer -= dt;
      const n = Math.ceil(this.breakTimer);
      const show = this.breakTimer > 0 && !this.portalDown && (this.wave === 0 ? this.breakTimer < FIRST_BREAK - 2 : this.breakTimer < WAVE_BREAK - 1.3);
      this.countdown.setVisible(show);
      this.countdownSub.setVisible(show);
      if (show && n !== this.lastCount) {
        this.lastCount = n;
        this.countdownSub.setText(this.wave === 0 ? '¡ARMA TU EJÉRCITO! OLEADA EN' : `OLEADA ${this.wave + 1} EN`);
        this.countdown.setText(`${n}`).setScale(1.5);
        audio.tick(n);
        this.tweens.add({ targets: this.countdown, scale: 1, duration: 300, ease: 'Back.Out' });
        if (n <= 3) this.countdown.setColor('#ff6b6b');
        else this.countdown.setColor('#ffd23f');
      }
      if (this.breakTimer <= 0) {
        this.countdown.setVisible(false);
        this.countdownSub.setVisible(false);
        this.startWave();
      }
    } else if (this.waveState === 'spawning') {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.spawnQueue.length && !this.portalDown) {
        this.makeUnit(1, this.spawnQueue.shift()!, 0);
        this.spawnTimer = this.spawnInterval * Phaser.Math.FloatBetween(0.7, 1.3);
      }
      if (!this.spawnQueue.length) this.waveState = 'fighting';
    } else if (!this.portalDown && !(this.bossPending && this.wave >= this.totalWaves) && !this.units.some((u) => u.alive && u.side === 1)) {
      if (this.mode === 'campaign' && this.wave >= this.totalWaves) {
        this.finish(true);
        return;
      }
      this.waveState = 'break';
      this.breakTimer = WAVE_BREAK;
      this.showPreview();
      for (const u of this.units) if (u.alive && u.side === 0 && u.x > RALLY_X) u.retreat = RALLY_X - u.spread;
      if (this.mode === 'survival') this.score += 50 * this.wave;
      popText(this, 360, 260, '¡OLEADA SUPERADA!', '#a4f58a', 48);
      this.addPaint();
      if (this.mode === 'campaign' ? this.wave % 2 === 1 : this.wave % 3 === 0) this.time.delayedCall(900, () => this.showCards());
    }

    // Unidades
    for (const u of this.units) {
      if (!u.alive) continue;
      u.t -= dt;
      u.phase += dt;
      if (u.tier >= 4 && !u.rage && u.hp < u.maxHp / 2) this.bossRage(u);
      if (u.boss && (u.special -= dt) <= 0) this.bossStomp(u);
      if (u.push > 0) {
        const d = Math.min(u.push, 320 * dt);
        u.push -= d;
        u.x = Math.max(BASE_X + 20, u.x - d);
      }
      // entre oleadas esperan a media pista; durante la oleada avanzan hasta el portal
      const held = this.shielded() && !this.boss;
      const maxX = (held ? RALLY_X : PLAYER_MAX_X - (u.flying ? 0 : 30)) - u.spread;
      if (u.retreat && (u.x <= u.retreat || this.waveState !== 'break')) u.retreat = 0;
      // los enemigos salen del portal antes de pelear, para que siempre se les pueda alcanzar
      const target = u.retreat || (u.side === 1 && u.x > PORTAL_X - 65) ? null : this.findTarget(u);
      const chase = !target && u.side === 0 ? this.nearestHittable(u) : null;
      let attackingBase = false;
      if (!target && u.side === 1 && u.x - BASE_X <= u.range + 40 + u.spread * 0.5) attackingBase = true;
      // al llegar a la orilla, las tropas golpean el portal
      // (pero si un enemigo se les coló hacia la base, primero van por él)
      const defend = !!chase && chase.x < u.x - 10;
      if (!target && u.side === 0 && !u.retreat && !defend && !this.portalDown && !this.shielded() && (u.x >= maxX - 1 || PORTAL_X - u.x <= u.range + 45)) attackingBase = true;
      if (target || attackingBase) {
        if (u.t <= 0) {
          u.t = u.cd / (u.side === 0 ? this.buffs.speed : 1);
          this.attack(u, target);
        }
        if (!target) face(u.spr, u.side === 1);
        else if (Math.abs(target.x - u.x) > 12) face(u.spr, target.x < u.x);
      } else {
        // si hay un enemigo cerca de la orilla se acercan todo lo que puedan; si no, esperan en su lugar
        const limit = chase && chase.x > u.x ? (held ? HOLD_X : PLAYER_MAX_X - (u.flying ? 0 : 30)) : maxX;
        const before = u.x;
        if (u.retreat) u.x -= u.speed * 3 * dt;
        else if (u.side === 1) u.x -= u.speed * dt;
        else if (defend) u.x = Math.max(BASE_X + 20, u.x - u.speed * dt);
        else if (u.x < limit) u.x = Math.min(limit, u.x + u.speed * dt);
        const walk = `${u.key}_walk`;
        if (Math.abs(u.x - before) > 0.01 || u.flying) {
          if (!u.spr.anims.isPlaying || u.spr.anims.getName() !== walk) u.spr.play(walk);
        } else if (u.spr.anims.isPlaying && u.spr.anims.getName() === walk) {
          u.spr.stop();
          u.spr.setFrame(0);
        }
        face(u.spr, u.x < before - 0.01 || (u.side === 1 && u.x <= before));
      }
      u.spr.y = u.baseY + (u.flying ? Math.sin(u.phase * 4) * 7 : 0);
      u.spr.x = u.x + u.lunge;
      u.ring.x = u.x;
      u.badge?.setPosition(u.x, u.spr.y - (u.spr.getData('bodyH') as number) - 26);
      u.crown?.setPosition(u.x, u.spr.y - (u.spr.getData('bodyH') as number) - 12);
    }
    this.units = this.units.filter((u) => u.alive || u.spr.active);

    // Barras de vida
    this.fx.clear();
    if (this.boss) this.bossFill?.set(this.boss.hp / this.boss.maxHp);
    for (const u of this.units) {
      if (!u.alive || u.boss || u.hp >= u.maxHp) continue;
      const w = 44;
      const y = u.spr.y - (u.spr.getData('bodyH') as number) - 12;
      this.fx.fillStyle(INK, 1).fillRoundedRect(u.x - w / 2 - 3, y - 3, w + 6, 13, 5);
      this.fx.fillStyle(u.side === 0 ? 0x4ee06b : 0xff4d5e, 1).fillRoundedRect(u.x - w / 2, y, Math.max(6, w * Math.max(0, u.hp / u.maxHp)), 7, 3);
    }
  }

  // ------------------------------------------------------------------ FIN / PAUSA
  private leave() {
    this.tweens.resumeAll();
    this.time.paused = false;
    audio.duck(false);
    this.scene.start(this.mode === 'campaign' ? 'Campaign' : 'Survival');
  }

  // ------------------------------------------------------------------ CARTAS
  private deck(): Card[] {
    const n = this.era.unitNames;
    const tones = { infantry: 'red', archer: 'blue', flyer: 'green', heavy: 'orange' } as const;
    const boost = KINDS.map((k): Card => ({
      id: k, title: n[k], desc: '+40% de vida\ny ataque', icon: '', tone: tones[k],
      apply: () => {
        this.buffs.kind[k] *= 1.4;
        for (const u of this.units) if (u.alive && u.side === 0 && u.kind === k) (u.hp *= 1.4), (u.maxHp *= 1.4), (u.atk *= 1.4);
      },
    }));
    const gift = Phaser.Utils.Array.GetRandom(KINDS);
    const all: Card[] = [
      ...boost,
      { id: 'gift', title: 'Refuerzo', desc: `Llega un ${n[gift]}\nya fusionado`, icon: 'ic_gift', tone: 'purple', apply: () => this.spawnPlayer(gift, 1) },
      { id: 'speed', title: 'Furia', desc: 'Todos atacan\n25% más rápido', icon: 'ic_swords', tone: 'red', apply: () => (this.buffs.speed *= 1.25) },
      { id: 'coins', title: 'Botín', desc: '+40% de monedas\nen esta partida', icon: 'ic_coin', tone: 'orange', apply: () => (this.buffs.coins += 0.4) },
      { id: 'armor', title: 'Armadura', desc: 'Tu base recibe\n30% menos daño', icon: 'ic_shield', tone: 'blue', apply: () => (this.buffs.armor *= 0.7) },
      { id: 'paint', title: 'Pintura', desc: '+3 cambios\nde color', icon: 'ic_palette', tone: 'purple', apply: () => ((this.paint += 3), this.drawPaint()) },
    ];
    if (this.power < 0.7) all.push({ id: 'power', title: 'Energía', desc: 'Tu poder queda\ncargado', icon: POWERS[this.era.id][0], tone: 'orange', apply: () => this.chargePower(POWER_CELLS) });
    if (this.baseHp < this.baseMax * 0.85) all.push({ id: 'heal', title: 'Reparar', desc: 'Tu base recupera\n40% de vida', icon: 'ic_heart', tone: 'green', apply: () => ((this.baseHp = Math.min(this.baseMax, this.baseHp + this.baseMax * 0.4)), this.updateHud()) });
    if (this.buffs.need > 3) all.push({ id: 'need', title: 'Prisa', desc: 'Basta con 3 cubos\npor tropa', icon: 'ic_sparkles', tone: 'green', apply: () => ((this.buffs.need = 3), this.drawMeters()) });
    return Phaser.Utils.Array.Shuffle(all).slice(0, 3);
  }

  /** Entre oleadas se elige 1 de 3 ventajas para el resto de la partida. */
  private showCards(paid = 0) {
    if (this.over || this.waveState !== 'break') return;
    if (this.paused && !paid) {
      if (this.overlay) this.time.delayedCall(400, () => this.showCards());
      return;
    }
    if (!paid) this.togglePause(true);
    this.overlay?.destroy();
    this.cards = this.deck();
    const o = this.add.container(0, 0).setDepth(2000);
    this.overlay = o;
    const rb = ribbon(this, 360, 320, 600, 'ELIGE UNA CARTA', 'purple', 46);
    o.add([this.add.rectangle(360, 640, 720, 1280, 0x0b0826, 0.78).setInteractive(), rays(this, 360, 620, 1100, 0x8a6cff, 0.35), rb.g, rb.t]);
    this.cards.forEach((c, i) => {
      const k = KINDS.find((q) => q === c.id);
      const card = this.add.container(126 + i * 234, 620);
      const col = { red: 0xff4a55, blue: 0x2ea0ff, green: 0x46c22e, purple: 0xa052ff, orange: 0xff9a1f }[c.tone];
      const g = this.add.graphics();
      g.fillStyle(INK, 1).fillRoundedRect(-108, -180, 216, 368, 30);
      g.fillStyle(0xffd042, 1).fillRoundedRect(-102, -174, 204, 356, 25);
      g.fillStyle(col, 1).fillRoundedRect(-94, -166, 188, 340, 19);
      g.fillStyle(0x1d1b4a, 0.9).fillRoundedRect(-86, 24, 172, 142, 14);
      card.add([g, rays(this, 0, -72, 170, 0xffffff, 0.35)]);
      if (k) card.add(unitSprite(this, 0, -8, this.era.id, k, 'p', k === 'heavy' ? 0.95 : 1.3));
      else card.add(icon(this, 0, -72, c.icon, 124));
      card.add([fit(txt(this, 0, 52, c.title.toUpperCase(), 27, '#ffe27a', 7), 160), fit(txt(this, 0, 110, c.desc, 21, '#ffffff', 5), 160)]);
      card.add(this.add.zone(0, 0, 216, 368).setInteractive({ useHandCursor: true }).on('pointerup', () => this.pickCard(i)));
      o.add(card);
    });
    const cost = 25 * (paid + 1);
    const save = loadSave();
    const again = button(this, 360, 890, 380, 92, `OTRAS · ${cost}`, 'blue', () => {
      const sv = loadSave();
      if (sv.coins < cost) return;
      sv.coins -= cost;
      writeSave(sv);
      cachedSave = null;
      this.showCards(paid + 1);
    }, 32, 'ic_coin');
    again.setEnabled(save.coins >= cost);
    o.add([again, txt(this, 360, 956, `Tienes ${save.coins} monedas`, 22, '#ffe27a', 6)]);
    audio.star(1);
  }

  pickCard(i: number) {
    const c = this.cards?.[i];
    if (!c) return;
    this.cards = null;
    this.togglePause();
    this.breakTimer = Math.max(this.breakTimer, 5);
    c.apply();
    audio.upgrade();
    popText(this, 360, 420, `¡${c.title.toUpperCase()}!`, '#ffe27a', 54);
  }

  /** Explica para qué sirve cambiar el color; la batalla se detiene mientras se lee. */
  private paintHelp() {
    if (this.over || this.paused || this.tutStep) return;
    this.togglePause(true);
    const sv = loadSave();
    if (!sv.paintHelp) {
      sv.paintHelp = true;
      writeSave(sv);
      this.paintBadge?.destroy();
      this.paintBadge = undefined;
    }
    const rb = ribbon(this, 360, 250, 580, 'CAMBIAR COLOR', 'purple', 44);
    const o = this.add.container(0, 0).setDepth(2000);
    o.add([this.add.rectangle(360, 640, 720, 1280, 0x000000, 0.7).setInteractive(), panel(this, 360, 640, 640, 800, 'night'), rb.g, rb.t]);
    o.add(txt(this, 360, 344, 'El color de la pieza decide\nqué tropa sale a pelear', 32, '#ffe27a', 7));
    KINDS.forEach((k, i) => {
      const x = 126 + i * 156;
      const u = unitSprite(this, x, 580, this.era.id, k, 'p', 0.8);
      o.add([this.add.image(x, 446, `block_${k}`).setDisplaySize(62, 62), u, fit(txt(this, x, 606, ['CERCA', 'LEJOS', 'VUELA', 'FUERTE'][i], 24, '#ffffff', 6), 140)]);
      if (i < 3) o.add(this.add.image(x + 78, 446, 'g_play').setDisplaySize(30, 32));
    });
    o.add([
      fit(txt(this, 360, 682, '1. Toca una pieza de abajo SIN arrastrarla', 27, '#ffffff', 6), 560),
      fit(txt(this, 360, 726, '2. Sigue tocando hasta el color que quieras', 27, '#ffffff', 6), 560),
      fit(txt(this, 360, 770, '3. Arrástrala al tablero', 27, '#ffffff', 6), 560),
      txt(this, 360, 838, 'Ejemplo: ¿vienen enemigos voladores?\nPonla azul o verde', 26, '#a4f58a', 6),
      icon(this, 118, 922, 'ic_palette', 62),
      fit(txt(this, 384, 922, `Tienes ${this.paint}. Cada pieza gasta 1.\nGanas más con combos y oleadas`, 25, '#ffffff', 6), 450),
    ]);
    o.add(button(this, 360, 1036, 340, 108, '¡ENTENDIDO!', 'green', () => this.togglePause(), 40));
    this.overlay = o;
  }

  /** `silent` detiene el juego sin mostrar el menú de pausa. */
  private togglePause(silent = false) {
    if (this.over) return;
    this.paused = !this.paused;
    this.cancelDrag();
    if (this.paused) {
      this.tweens.pauseAll();
      this.time.paused = true;
      audio.duck(true);
      if (silent) return;
      this.overlay = this.add.container(0, 0).setDepth(2000);
      const dim = this.add.rectangle(360, 640, 720, 1280, 0x000000, 0.6).setInteractive();
      const rb = ribbon(this, 360, 400, 440, 'PAUSA', 'purple', 58);
      this.overlay.add([dim, panel(this, 360, 610, 540, 480, 'night'), rb.g, rb.t]);
      this.overlay.add(button(this, 360, 530, 400, 112, 'CONTINUAR', 'green', () => this.togglePause(), 40, 'g_play'));
      this.overlay.add(button(this, 360, 652, 400, 104, 'SALIR', 'red', () => this.leave(), 38, 'g_home'));
      this.overlay.add(audioToggles(this, 318, 764, 2001));
    } else {
      this.tweens.resumeAll();
      this.time.paused = false;
      audio.duck(false);
      this.overlay?.destroy();
      this.overlay = undefined;
    }
  }

  private finish(victory: boolean) {
    if (this.over) return;
    this.over = true;
    this.cancelDrag();
    audio.stopMusic();
    if (victory || this.mode === 'survival') audio.victory();
    else audio.defeat();
    const save = loadSave();
    let xp = 0;
    let stars = 0;
    const bossLeft = this.boss ? Math.ceil((this.boss.hp / this.boss.maxHp) * 100) : 0;
    let newRecord = false;
    if (this.mode === 'campaign') {
      if (victory) {
        stars = this.baseHp > this.baseMax * 0.7 ? 3 : this.baseHp > this.baseMax * 0.35 ? 2 : 1;
        const bonus = 30 + 150 * this.eraIndex + 4 * this.level;
        this.coinsEarned += bonus;
        xp = 25 + 40 * this.eraIndex + 4 * this.level;
        const done = save.progress[this.era.id] ?? 0;
        const best = (save.stars[this.era.id] ??= []);
        best[this.level - 1] = Math.max(best[this.level - 1] ?? 0, stars);
        if (this.level > done) save.progress[this.era.id] = this.level;
      } else {
        xp = 5;
      }
    } else {
      const wavesDone = Math.max(0, this.wave - 1);
      xp = wavesDone * 8;
      const rec = save.survival[this.era.id];
      if (!rec || wavesDone > rec.waves || (wavesDone === rec.waves && this.score > rec.score)) {
        save.survival[this.era.id] = { waves: wavesDone, score: this.score };
        newRecord = wavesDone > 0;
      }
    }
    this.coinsEarned = Math.round(this.coinsEarned * (this.mode === 'survival' ? 0.55 : 1) * this.buffs.coins * (1 + 0.06 * this.perk('fortune')));
    const before = playerLevel(save.xp);
    save.xp += xp;
    const lvl = playerLevel(save.xp);
    let levelBonus = 0;
    for (let l = before + 1; l <= lvl; l++) levelBonus += levelUpCoins(l);
    save.coins += this.coinsEarned + levelBonus;
    save.chest += victory ? 2 : 1;
    writeSave(save);
    cachedSave = null;

    const o = this.add.container(0, 0).setDepth(2000);
    o.add(this.add.rectangle(360, 640, 720, 1280, 0x000000, 0.65).setInteractive());
    const good = victory || this.mode === 'survival';
    if (good) o.add(rays(this, 360, 470, 1100, victory ? 0xffe27a : 0x8ff0ff, 0.55));
    o.add(panel(this, 360, 680, 640, 660, good ? 'purple' : 'night'));
    const rb = ribbon(this, 360, 366, 640, this.mode === 'survival' ? '¡BUEN INTENTO!' : victory ? '¡VICTORIA!' : 'DERROTA', victory ? 'orange' : good ? 'blue' : 'red', 66);
    o.add([rb.g, rb.t]);
    if (victory) {
      confetti(this, 200, 420, 34, 2100);
      confetti(this, 520, 420, 34, 2100);
    }
    if (this.mode === 'campaign') {
      for (let i = 0; i < 3; i++) {
        const on = i < stars;
        const st = icon(this, 220 + i * 140, i === 1 ? 480 : 500, 'ic_star', 10).setAngle((i - 1) * 10);
        if (!on) st.setTint(0x2a2350);
        o.add(st);
        const sz = i === 1 ? 156 : 126;
        this.tweens.add({ targets: st, displayWidth: sz, displayHeight: sz, duration: 380, delay: 700 + i * 280, ease: 'Back.Out', onStart: () => on && audio.star(i) });
      }
    } else {
      o.add(icon(this, 176, 494, newRecord ? 'ic_crown' : 'ic_trophy', 130));
      o.add(txt(this, 420, 474, `${Math.max(0, this.wave - 1)} ${this.wave === 2 ? 'OLEADA' : 'OLEADAS'}`, 58, '#ffe27a', 11));
      o.add(fit(txt(this, 420, 532, newRecord ? '¡NUEVO RÉCORD!' : 'resistidas', 30, newRecord ? '#ff9ae0' : '#ffffff', 7), 360));
    }
    const close = !victory && this.mode === 'campaign' ? (bossLeft ? `¡Al jefe le quedaba ${bossLeft}% de vida!` : `Llegaste a la oleada ${this.wave} de ${this.totalWaves}`) : '';
    o.add(close ? fit(txt(this, 360, 600, close, 30, '#ffb05a', 7), 540) : txt(this, 360, 600, `${this.score} pts  ·  ${this.kills} ${this.kills === 1 ? 'enemigo' : 'enemigos'}`, 28, '#ffffff', 6));
    o.add(pill(this, 226, 664, 220, 60));
    o.add(icon(this, 140, 664, 'ic_coin', 72));
    o.add(txt(this, 240, 664, `+${this.coinsEarned}`, 34, '#ffe27a', 7));
    o.add(pill(this, 494, 664, 220, 60));
    o.add(icon(this, 408, 664, 'ic_bolt', 68));
    o.add(txt(this, 508, 664, `+${xp} XP`, 34, '#8ff0ff', 7));

    if (levelBonus) {
      const lt = txt(this, 360, 1066, `¡SUBISTE A NIVEL ${lvl}! +${levelBonus} monedas`, 36, '#a4f58a', 9);
      o.add(fit(lt, 640));
      this.tweens.add({ targets: lt, y: 1056, yoyo: true, repeat: -1, duration: 350 });
    }

    if (victory && this.mode === 'campaign') {
      const z = Math.floor((this.level - 1) / ZONE);
      const c = starChest(save, this.eraIndex, z);
      const big = starChest(save, this.eraIndex, BIG_CHEST).ready;
      if (!c.opened || big) {
        const ready = c.ready || big;
        const y = levelBonus ? 1134 : 1076;
        const im = icon(this, 150, y, big ? 'ic_chestbig' : 'ic_chest', 88);
        o.add([im, fit(txt(this, 400, y, big ? '¡COFRE GRANDE listo en el mapa!' : ready ? '¡Cofre listo en el mapa!' : `Cofre de zona: ${c.got}/${c.need} estrellas`, 30, ready ? '#a4f58a' : '#ffffff', 7), 400)]);
        if (ready) this.tweens.add({ targets: im, angle: { from: -9, to: 9 }, yoyo: true, repeat: -1, duration: 200 });
      }
    }

    // Siguiente meta: cuánto falta para la próxima mejora
    const want = KINDS.reduce((a, k) => (save.unitLevels[k] < save.unitLevels[a] ? k : a));
    const cost = upgradeCost(save.unitLevels[want]);
    const ready = save.coins >= cost;
    o.add(unitSprite(this, 124, 780, this.era.id, want, 'p', want === 'heavy' ? 0.56 : 0.8));
    const goal = bar(this, 412, 768, 420, ready ? 'green' : 'purple', 30);
    goal.set(Math.min(1, save.coins / cost));
    o.add([goal.track, goal.fill, txt(this, 412, 767, `${Math.min(save.coins, cost)}/${cost}`, 22, '#ffffff', 6)]);
    o.add(fit(txt(this, 412, 734, ready ? `¡Ya puedes mejorar: ${this.era.unitNames[want]}!` : `Te faltan ${cost - save.coins} para mejorar: ${this.era.unitNames[want]}`, 25, ready ? '#a4f58a' : '#ffe27a', 6), 440));

    const next = victory && this.mode === 'campaign';
    const lastOfEra = this.level >= LEVELS_PER_ERA;
    const nextEra = lastOfEra ? this.eraIndex + 1 : this.eraIndex;
    const retry = () => this.scene.start('Game', { eraIndex: this.eraIndex, mode: this.mode, level: this.level });
    if (next && nextEra < ERAS.length)
      o.add(
        button(this, 360, 862, 460, 112, lastOfEra ? '¡NUEVA ÉPOCA!' : 'SIGUIENTE', 'green', () => {
          this.registry.set('eraIndex', nextEra);
          this.scene.start('Game', { eraIndex: nextEra, mode: 'campaign', level: lastOfEra ? 1 : this.level + 1 });
        }, 46, 'g_next'),
      );
    else o.add(button(this, 360, 862, 460, 112, 'REINTENTAR', 'orange', retry, 46, 'g_retry'));
    const shop = button(this, 236, 966, 236, 88, 'MEJORAR', ready ? 'green' : 'purple', () => this.scene.start('Shop'), 30, 'ic_hammer');
    o.add([shop, button(this, 486, 966, 236, 88, 'MENÚ', 'blue', () => this.scene.start(this.mode === 'campaign' ? 'Campaign' : 'Survival'), 30, 'g_home')]);
    if (ready) this.tweens.add({ targets: shop, scale: 1.07, yoyo: true, repeat: -1, duration: 330 });
  }
}

// Lectura de guardado cacheada para no parsear localStorage en cada invocación
let cachedSave: ReturnType<typeof loadSave> | null = null;
function loadSaveCached() {
  if (!cachedSave) cachedSave = loadSave();
  return cachedSave;
}
