import Phaser from 'phaser';
import {
  BASE_STATS,
  ERAS,
  Era,
  KINDS,
  KIND_COLORS,
  LEVELS_PER_ERA,
  UnitKind,
  eraMult,
  loadSave,
  writeSave,
} from '../data';
import { Board, COLS, Piece, ROWS, randomPiece } from '../game/Board';
import { INK_COLOR, drawEraBackground } from '../game/Art';
import { ball, fillSmooth, squircle, strokeSmooth } from '../game/Draw';
import { audioToggles, button, panel, popText, txt } from '../ui';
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
  spr: Phaser.GameObjects.Image;
  alive: boolean;
  elite: boolean;
  phase: number;
}

// --- Distribución de pantalla (720x1280 vertical) ---
const HUD_H = 96;
const BATTLE_TOP = HUD_H;
const GROUND_Y = 470;
const BATTLE_BOTTOM = 548;
const BASE_X = 70;
const PORTAL_X = 662;
const FIRST_BREAK = 12; // segundos para armar unidades antes de la 1a oleada
const WAVE_BREAK = 7;
const SWIRL_SX = 0.42;
const SWIRL_SY = 0.7;
const PLAYER_MAX_X = PORTAL_X - 40; // donde se frenan al llegar al portal
const METER_Y = 584;
const CELL = 64;
const BOARD_X = (720 - COLS * CELL) / 2;
const BOARD_Y = 628;
const TRAY_Y = 1200;
const TRAY_XS = [130, 360, 590];
const TRAY_SCALE = 0.5;
const ENERGY_PER_UNIT = 4;
const BASE_MAX_HP = 100;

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

  private baseHp = BASE_MAX_HP;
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
  private hpBar!: Phaser.GameObjects.Graphics;
  private overlay?: Phaser.GameObjects.Container;
  private countdown!: Phaser.GameObjects.Text;
  private countdownSub!: Phaser.GameObjects.Text;
  private lastCount = -1;

  constructor() {
    super('Game');
  }

  init(data: { eraIndex: number; mode: Mode; level: number }) {
    this.eraIndex = data.eraIndex ?? 0;
    this.era = ERAS[this.eraIndex];
    this.mode = data.mode ?? 'campaign';
    this.level = data.level ?? 1;
    this.board = new Board();
    this.units = [];
    this.pieces = [null, null, null];
    this.pieceViews = [null, null, null];
    this.energy = { infantry: 0, archer: 0, flyer: 0, heavy: 0 };
    this.baseHp = BASE_MAX_HP;
    this.wave = 0;
    this.totalWaves = this.mode === 'campaign' ? 2 + Math.ceil(this.level / 2) : Infinity;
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
    cachedSave = null;
  }

  create() {
    audio.playMusic(this.era.id);
    // Campo de batalla
    drawEraBackground(this, this.era, 0, BATTLE_TOP, 720, BATTLE_BOTTOM - BATTLE_TOP, GROUND_Y);
    const swirl = this.add.image(0, 0, `swirl_${this.era.id}`);
    this.tweens.add({ targets: swirl, angle: -360, duration: 2600, repeat: -1 });
    this.portalSwirl = this.add.container(PORTAL_X + 10, GROUND_Y - 58, [swirl]).setScale(SWIRL_SX, SWIRL_SY);
    this.portalImg = this.add.image(PORTAL_X + 10, GROUND_Y + 8, `portal_${this.era.id}`).setOrigin(0.5, 1).setScale(0.75);
    this.portalBar = this.add.graphics().setDepth(940);
    this.resetPortal();
    this.baseImg = this.add.image(BASE_X - 10, GROUND_Y + 8, `base_${this.era.id}`).setOrigin(0.5, 1).setScale(0.8);
    this.baseImg.setDepth(GROUND_Y - 1);
    this.fx = this.add.graphics().setDepth(900);

    // Zona inferior (tablero)
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x3a2766, 0x3a2766, 0x1d1236, 0x1d1236, 1);
    bg.fillRect(0, BATTLE_BOTTOM, 720, 1280 - BATTLE_BOTTOM);
    bg.lineStyle(6, INK_COLOR, 1).lineBetween(0, BATTLE_BOTTOM, 720, BATTLE_BOTTOM);
    const frameC = [0x9c6b3c, 0x8e9aa6, 0x607d8b, 0x3a2f7a][this.eraIndex];
    panel(this, 360, BOARD_Y + (ROWS * CELL) / 2, COLS * CELL + 44, ROWS * CELL + 44, frameC);
    const inner = this.add.graphics();
    const ip = squircle(BOARD_X - 6, BOARD_Y - 6, COLS * CELL + 12, ROWS * CELL + 12, 18, 1, 77);
    fillSmooth(inner, ip, 0x24173f);
    strokeSmooth(inner, ip, 5);
    // remaches / luces en las esquinas
    for (const [cx, cy] of [[BOARD_X - 12, BOARD_Y - 12], [BOARD_X + COLS * CELL + 12, BOARD_Y - 12], [BOARD_X - 12, BOARD_Y + ROWS * CELL + 12], [BOARD_X + COLS * CELL + 12, BOARD_Y + ROWS * CELL + 12]])
      ball(inner, cx, cy, 9, this.eraIndex === 3 ? 0x00e5ff : 0xffd23f, 3.5);
    const grid = this.add.graphics();
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        grid.fillStyle((r + c) % 2 ? 0x2f2152 : 0x35265c, 1);
        grid.fillRoundedRect(BOARD_X + c * CELL + 3, BOARD_Y + r * CELL + 3, CELL - 6, CELL - 6, 10);
      }
    this.cellImgs = Array.from({ length: ROWS }, () => Array(COLS).fill(null));

    // Medidores de energía por tipo
    this.meterG = this.add.graphics();
    KINDS.forEach((k, i) => {
      const x = 80 + i * 172;
      this.add.image(x - 34, METER_Y, `u_${this.era.id}_${k}_p`).setScale(0.48);
    });
    this.drawMeters();

    // Bandeja
    for (let i = 0; i < 3; i++) {
      const z = this.add.zone(TRAY_XS[i], TRAY_Y, 220, 150).setInteractive();
      z.on('pointerdown', (p: Phaser.Input.Pointer) => this.startDrag(i, p));
    }
    this.ghost = this.add.container(0, 0).setDepth(50).setVisible(false);
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.moveDrag(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.endDrag(p));

    this.buildHud();
    this.countdownSub = txt(this, 360, 200, '', 30, '#ffffff', 7).setDepth(960).setVisible(false);
    this.countdown = txt(this, 360, 262, '', 84, '#ffd23f', 14).setDepth(960).setVisible(false);
    this.lastCount = -1;
    this.refillPieces();

    const intro = this.mode === 'campaign' ? `${this.era.name}\nNivel ${this.level}` : `${this.era.name}\nSupervivencia`;
    const t = txt(this, 360, 300, intro, 56, '#ffd23f', 12).setDepth(1000).setScale(0);
    this.tweens.add({ targets: t, scale: 1, duration: 400, ease: 'Back.Out' });
    this.tweens.add({ targets: t, alpha: 0, delay: 1800, duration: 400, onComplete: () => t.destroy() });

    (window as unknown as { gameScene: GameScene }).gameScene = this;
  }

  // ------------------------------------------------------------------ HUD
  private buildHud() {
    const g = this.add.graphics().setDepth(950);
    g.fillStyle(0x2b1d4a, 1).fillRect(0, 0, 720, HUD_H);
    g.lineStyle(6, INK_COLOR, 1).lineBetween(0, HUD_H, 720, HUD_H);
    const pause = button(this, 50, 46, 72, 64, '', 0xff8c42, () => this.togglePause(), 32, 'pause').setDepth(960);
    pause.label.setVisible(false);
    void pause;
    this.hudWave = txt(this, 250, 30, '', 26, '#ffffff', 6).setDepth(960);
    this.hudScore = txt(this, 250, 66, '', 22, '#7cf3ff', 5).setDepth(960);
    this.add.image(470, 30, 'heart').setScale(0.6).setDepth(960);
    this.hpBar = this.add.graphics().setDepth(960);
    this.add.image(560, 70, 'coin').setScale(0.55).setDepth(960);
    this.hudCoins = txt(this, 630, 70, '0', 28, '#ffd23f', 6).setDepth(960);
    this.updateHud();
  }

  private updateHud() {
    const wl = this.mode === 'campaign' ? `Oleada ${Math.max(1, this.wave)}/${this.totalWaves}` : `Oleada ${Math.max(1, this.wave)}`;
    this.hudWave.setText(this.mode === 'campaign' ? `Nivel ${this.level} · ${wl}` : `Supervivencia · ${wl}`);
    this.hudScore.setText(`${this.score} pts`);
    this.hudCoins.setText(`${this.coinsEarned}`);
    const pct = Math.max(0, this.baseHp / BASE_MAX_HP);
    this.hpBar.clear();
    this.hpBar.fillStyle(INK_COLOR, 1).fillRoundedRect(494, 16, 206, 28, 12);
    this.hpBar.fillStyle(pct > 0.35 ? 0x4ee06b : 0xff4d5e, 1).fillRoundedRect(498, 20, Math.max(10, 198 * pct), 20, 9);
  }

  private drawMeters() {
    const g = this.meterG;
    g.clear();
    KINDS.forEach((k, i) => {
      const x = 80 + i * 172;
      for (let p = 0; p < ENERGY_PER_UNIT; p++) {
        const px = x - 8 + p * 24;
        g.fillStyle(INK_COLOR, 1).fillRoundedRect(px - 2, METER_Y - 13, 24, 26, 7);
        g.fillStyle(p < this.energy[k] ? KIND_COLORS[k] : 0x4a3a70, 1).fillRoundedRect(px, METER_Y - 11, 20, 22, 6);
      }
    });
  }

  // ------------------------------------------------------------------ PIEZAS
  private refillPieces() {
    for (let i = 0; i < 3; i++) {
      this.pieces[i] = randomPiece();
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
    for (const [r, col] of p.cells) c.add(this.add.image(col * CELL + CELL / 2, r * CELL + CELL / 2, `block_${p.kind}`));
    this.pieceViews[i] = c;
    this.placeInTray(i);
    if (animate) {
      const s = c.scale;
      c.setScale(0);
      this.tweens.add({ targets: c, scale: s, duration: 300, delay: i * 80, ease: 'Back.Out', onUpdate: () => this.placeInTray(i, c.scale) });
    }
  }

  private placeInTray(i: number, scale = TRAY_SCALE) {
    const c = this.pieceViews[i];
    const p = this.pieces[i];
    if (!c || !p) return;
    c.setScale(scale);
    c.x = TRAY_XS[i] - (p.w * CELL * scale) / 2;
    c.y = TRAY_Y - (p.h * CELL * scale) / 2;
  }

  private startDrag(i: number, ptr: Phaser.Input.Pointer) {
    if (this.over || this.paused || !this.pieces[i] || this.dragIndex >= 0) return;
    const p = this.pieces[i]!;
    if (!this.board.fitsAnywhere(p)) return;
    this.dragIndex = i;
    audio.pick();
    const c = this.pieceViews[i]!;
    c.setScale(1).setDepth(800);
    // la pieza flota por encima del dedo para que se vea
    this.dragOffset.set((p.w * CELL) / 2, p.h * CELL + 50);
    this.moveDrag(ptr);
  }

  private dragCell(i = this.dragIndex): { row: number; col: number } | null {
    const c = this.pieceViews[i];
    if (!c) return null;
    const col = Math.round((c.x - BOARD_X) / CELL);
    const row = Math.round((c.y - BOARD_Y) / CELL);
    return { row, col };
  }

  private moveDrag(ptr: Phaser.Input.Pointer) {
    if (this.dragIndex < 0) return;
    const c = this.pieceViews[this.dragIndex]!;
    c.x = ptr.x - this.dragOffset.x;
    c.y = ptr.y - this.dragOffset.y;
    const p = this.pieces[this.dragIndex]!;
    const pos = this.dragCell()!;
    this.ghost.removeAll(true);
    this.resetCellHighlights();
    if (this.board.canPlace(p, pos.row, pos.col)) {
      this.ghost.setVisible(true).setPosition(BOARD_X + pos.col * CELL, BOARD_Y + pos.row * CELL);
      for (const [r, col] of p.cells)
        this.ghost.add(this.add.image(col * CELL + CELL / 2, r * CELL + CELL / 2, `block_${p.kind}`).setAlpha(0.4));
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

  private endDrag(_ptr: Phaser.Input.Pointer) {
    if (this.dragIndex < 0) return;
    const i = this.dragIndex;
    this.dragIndex = -1;
    this.ghost.setVisible(false).removeAll(true);
    this.resetCellHighlights();
    const p = this.pieces[i]!;
    const pos = this.dragCell(i)!;
    if (this.board.canPlace(p, pos.row, pos.col)) {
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
      img.setScale(1.25);
      this.tweens.add({ targets: img, scale: 1, duration: 180, ease: 'Back.Out' });
      this.cellImgs[row + r][col + c] = img;
    }
    this.score += p.cells.length;
    audio.place();
    this.resolveClears();
    if (this.pieces.every((x) => x === null)) this.refillPieces();
    else this.checkMoves();
    this.updateHud();
    return true;
  }

  private resolveClears() {
    const res = this.board.clearLines();
    if (res.lines === 0) return;
    const gained: Record<UnitKind, number> = { infantry: 0, archer: 0, flyer: 0, heavy: 0 };
    res.cells.forEach((cell, idx) => {
      const img = this.cellImgs[cell.r][cell.c];
      this.cellImgs[cell.r][cell.c] = null;
      gained[cell.kind]++;
      if (img) {
        img.setDepth(700);
        this.tweens.add({
          targets: img,
          scale: 1.4,
          duration: 120,
          delay: idx * 12,
          yoyo: true,
          onComplete: () => {
            const ki = KINDS.indexOf(cell.kind);
            this.tweens.add({
              targets: img,
              x: 80 + ki * 172 + 20,
              y: METER_Y,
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
    const coins = res.cells.length;
    this.coinsEarned += coins;
    this.score += res.cells.length * 10 * res.lines;
    popText(this, 360, BOARD_Y + 200, res.lines > 1 ? `¡COMBO x${res.lines}!` : '¡LÍNEA!', res.lines > 1 ? '#ff6ec7' : '#ffeb3b', res.lines > 1 ? 64 : 48);

    this.time.delayedCall(520, () => {
      for (const k of KINDS) {
        this.energy[k] += gained[k];
        while (this.energy[k] >= ENERGY_PER_UNIT) {
          this.energy[k] -= ENERGY_PER_UNIT;
          this.spawnPlayer(k, false);
        }
      }
      if (res.lines >= 2) {
        // Unidad élite del color dominante
        const best = KINDS.reduce((a, b) => (gained[b] > gained[a] ? b : a));
        for (let n = 1; n < res.lines; n++) this.spawnPlayer(best, true);
      }
      this.drawMeters();
      this.updateHud();
    });
  }

  private checkMoves() {
    const remaining = this.pieces.map((p, i) => ({ p, i })).filter((o) => o.p);
    remaining.forEach(({ p, i }) => this.pieceViews[i]?.setAlpha(this.board.fitsAnywhere(p!) ? 1 : 0.35));
    if (remaining.length && remaining.every(({ p }) => !this.board.fitsAnywhere(p!))) {
      // Tablero bloqueado: castigo a la base y limpieza
      this.time.delayedCall(400, () => {
        if (this.over) return;
        popText(this, 360, BOARD_Y + 240, '¡BLOQUEADO! -15', '#ff6b6b', 52);
        audio.blocked();
        this.damageBase(15);
        for (let r = 0; r < ROWS; r++)
          for (let c = 0; c < COLS; c++) {
            const img = this.cellImgs[r][c];
            if (img) this.tweens.add({ targets: img, alpha: 0, scale: 0, duration: 300, delay: (r + c) * 20, onComplete: () => img.destroy() });
            this.cellImgs[r][c] = null;
          }
        this.board.reset();
        this.pieces.forEach((_, i) => this.pieceViews[i]?.destroy());
        this.time.delayedCall(500, () => this.refillPieces());
      });
    }
  }

  // ------------------------------------------------------------------ BATALLA
  private unitMult(side: 0 | 1, kind: UnitKind): number {
    const em = eraMult(this.eraIndex);
    if (side === 0) {
      const lvl = loadSaveCached().unitLevels[kind];
      return em * (1 + 0.15 * (lvl - 1));
    }
    if (this.mode === 'survival') return em * (1 + 0.1 * (this.wave - 1));
    return em * (1 + 0.12 * (this.level - 1) + 0.05 * (this.wave - 1));
  }

  private makeUnit(side: 0 | 1, kind: UnitKind, elite: boolean): Unit {
    const s = BASE_STATS[kind];
    const m = this.unitMult(side, kind) * (elite ? 1.8 : 1);
    const x = side === 0 ? BASE_X + 30 : PORTAL_X;
    const baseY = s.flying ? GROUND_Y - 150 + Phaser.Math.Between(-20, 20) : GROUND_Y + Phaser.Math.Between(-6, 14);
    const spr = this.add.image(x, baseY, `u_${this.era.id}_${kind}_${side === 0 ? 'p' : 'e'}`).setOrigin(0.5, 0.96);
    const sc = (kind === 'heavy' ? 0.74 : 0.58) * (elite ? 1.25 : 1);
    spr.setScale(0).setDepth(baseY);
    if (side === 1) spr.setFlipX(true);
    this.tweens.add({ targets: spr, scale: sc, duration: 300, ease: 'Back.Out' });
    spr.setData('sc', sc);
    if (elite) spr.setTint(0xfff6b0);
    const u: Unit = {
      side,
      kind,
      hp: s.hp * m,
      maxHp: s.hp * m,
      atk: s.atk * m,
      range: s.range,
      speed: s.speed * (side === 1 ? 0.75 : 1),
      cd: s.cd,
      t: 0.3,
      flying: s.flying,
      hitsAir: s.hitsAir,
      x,
      baseY,
      spr,
      alive: true,
      elite,
      phase: Math.random() * 10,
    };
    this.units.push(u);
    return u;
  }

  spawnPlayer(kind: UnitKind, elite: boolean) {
    if (this.over) return;
    const u = this.makeUnit(0, kind, elite);
    audio.spawn(kind, elite);
    if (elite) popText(this, u.x + 40, u.baseY - 90, '¡ÉLITE!', '#ffd23f', 30);
    // destello de invocación
    const s = this.add.image(u.x, u.baseY - 30, 'spark').setScale(1).setTint(KIND_COLORS[kind]).setDepth(901);
    this.tweens.add({ targets: s, scale: 6, alpha: 0, duration: 350, onComplete: () => s.destroy() });
  }

  private buildWave(): UnitKind[] {
    const w = this.wave;
    const lv = this.mode === 'campaign' ? this.level : 1 + Math.floor(w / 2);
    const count = this.mode === 'campaign' ? 3 + this.level + (w - 1) * 2 : 4 + w * 2;
    const pool: [UnitKind, number][] = [['infantry', 5]];
    if (lv >= 2 || w >= 2) pool.push(['archer', 3]);
    if (lv >= 3 || w >= 3) pool.push(['flyer', 3]);
    if (lv >= 4 || w >= 4) pool.push(['heavy', 1.2]);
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
    // jefe al final de la última oleada de campaña
    if (this.mode === 'campaign' && w === this.totalWaves && this.level >= 3) out.push('heavy');
    if (this.mode === 'survival' && w % 5 === 0) out.push('heavy', 'heavy');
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
    this.spawnQueue = this.buildWave();
    this.spawnInterval = this.mode === 'campaign' ? Math.max(1.4, 2.7 - this.level * 0.12) : Math.max(0.8, 2.7 - this.wave * 0.08);
    this.spawnTimer = 0;
    this.waveState = 'spawning';
    const label = this.mode === 'campaign' && this.wave === this.totalWaves ? '¡ÚLTIMA OLEADA!' : `OLEADA ${this.wave}`;
    popText(this, 360, 260, label, '#ff6b6b', 56);
    audio.waveStart();
    this.updateHud();
  }

  private damageBase(d: number) {
    this.baseHp -= d;
    audio.baseHit();
    this.baseImg.setTintFill(0xffffff);
    this.time.delayedCall(80, () => this.baseImg.clearTint());
    this.tweens.add({ targets: this.baseImg, x: this.baseImg.x - 4, yoyo: true, duration: 50, repeat: 1 });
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
      if (d <= u.range + (o.kind === 'heavy' ? 20 : 0) && d < bestD) {
        best = o;
        bestD = d;
      }
    }
    return best;
  }

  private attack(u: Unit, target: Unit | null) {
    const sc = u.spr.getData('sc') as number;
    this.tweens.add({ targets: u.spr, scaleX: sc * 1.2, scaleY: sc * 0.85, duration: 70, yoyo: true });
    const toPortal = !target && u.side === 0;
    const tx = target ? target.x : toPortal ? PORTAL_X : BASE_X;
    const ty = target ? target.baseY - 30 : GROUND_Y - (toPortal ? 70 : 50);
    const dmg = u.atk;
    const hit = () => {
      if (target) {
        if (!target.alive) return;
        target.hp -= dmg;
        if (u.range <= 80) audio.hit(u.kind === 'heavy');
        target.spr.setTintFill(0xffffff);
        this.time.delayedCall(70, () => {
          if (!target.spr.active) return;
          if (target.elite) target.spr.setTint(0xfff6b0);
          else target.spr.clearTint();
        });
        if (target.hp <= 0) this.killUnit(target);
      } else if (toPortal) {
        this.damagePortal(dmg / eraMult(this.eraIndex), tx, ty);
      } else {
        this.damageBase(dmg / eraMult(this.eraIndex) / 2);
      }
    };
    if (u.range > 80) {
      audio.shoot(u.side === 1);
      const color = u.side === 0 ? KIND_COLORS[u.kind] : 0xff3355;
      const b = this.add.image(u.x, u.baseY - 40, 'spark').setTint(color).setDepth(902).setScale(1.2);
      this.tweens.add({ targets: b, x: tx, y: ty, duration: 220, onComplete: () => (b.destroy(), hit()) });
    } else {
      hit();
    }
  }

  private portalHpFor(): number {
    if (this.mode === 'campaign') return 260 + 70 * this.level;
    return 220 + 60 * Math.max(1, this.wave);
  }

  private resetPortal() {
    this.portalMaxHp = this.portalHpFor();
    this.portalHp = this.portalMaxHp;
    this.portalDown = false;
    this.portalImg.setAlpha(1).setScale(0.75).clearTint();
    this.portalSwirl.setVisible(true).setScale(SWIRL_SX, SWIRL_SY);
    this.drawPortalBar();
  }

  private drawPortalBar() {
    const g = this.portalBar;
    g.clear();
    if (this.portalDown) return;
    const w = 96;
    const x = 720 - w - 14;
    const y = GROUND_Y - 172;
    const pct = Math.max(0, this.portalHp / this.portalMaxHp);
    g.fillStyle(INK_COLOR, 1).fillRoundedRect(x - 3, y - 3, w + 6, 16, 7);
    g.fillStyle(0xb388ff, 1).fillRoundedRect(x, y, Math.max(6, w * pct), 10, 5);
  }

  private damagePortal(d: number, x: number, y: number) {
    if (this.portalDown || this.over) return;
    this.portalHp -= d;
    audio.portalHit();
    this.portalImg.setTintFill(0xffffff);
    this.time.delayedCall(70, () => this.portalImg.clearTint());
    this.tweens.add({ targets: this.portalImg, scaleX: 0.7, duration: 60, yoyo: true });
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
      const s = this.add.image(PORTAL_X + 10, GROUND_Y - 70, 'spark').setTint(Phaser.Utils.Array.GetRandom([0xb388ff, 0xffeb3b, 0xff6ec7])).setDepth(950);
      const a = Math.random() * Math.PI * 2;
      const r = Phaser.Math.Between(60, 140);
      this.tweens.add({ targets: s, x: s.x + Math.cos(a) * r, y: s.y + Math.sin(a) * r, scale: 0.2, alpha: 0, duration: 600, onComplete: () => s.destroy() });
    }
    this.tweens.add({ targets: [this.portalImg, this.portalSwirl], scale: 0, duration: 450, ease: 'Back.In' });
    const bonus = this.mode === 'campaign' ? 20 : 15 + 5 * this.wave;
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
      this.time.delayedCall(3000, () => {
        if (this.over) return;
        this.resetPortal();
        this.portalImg.setScale(0);
        this.portalSwirl.setScale(0);
        this.tweens.add({ targets: this.portalImg, scale: 0.75, duration: 500, ease: 'Back.Out' });
        this.tweens.add({ targets: this.portalSwirl, scaleX: SWIRL_SX, scaleY: SWIRL_SY, duration: 500, ease: 'Back.Out' });
      });
    }
    this.updateHud();
  }

  private killUnit(u: Unit) {
    u.alive = false;
    if (u.side === 0) audio.allyDie();
    if (u.side === 1) {
      audio.enemyDie();
      this.time.delayedCall(550, () => audio.coin());
      this.kills++;
      this.coinsEarned += 1;
      this.score += 5;
      const c = this.add.image(u.x, u.baseY - 40, 'coin').setScale(0.5).setDepth(950);
      this.tweens.add({ targets: c, x: 560, y: 70, duration: 600, ease: 'Cubic.In', onComplete: () => c.destroy() });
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

    // Oleadas
    if (this.waveState === 'break') {
      this.breakTimer -= dt;
      const n = Math.ceil(this.breakTimer);
      const show = this.breakTimer > 0 && !this.portalDown && (this.wave === 0 ? this.breakTimer < FIRST_BREAK - 2 : true);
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
        this.makeUnit(1, this.spawnQueue.shift()!, false);
        this.spawnTimer = this.spawnInterval * Phaser.Math.FloatBetween(0.7, 1.3);
      }
      if (!this.spawnQueue.length) this.waveState = 'fighting';
    } else if (!this.units.some((u) => u.alive && u.side === 1)) {
      if (this.mode === 'campaign' && this.wave >= this.totalWaves) {
        this.finish(true);
        return;
      }
      this.waveState = 'break';
      this.breakTimer = WAVE_BREAK;
      if (this.mode === 'survival') this.score += 50 * this.wave;
      popText(this, 360, 260, '¡OLEADA SUPERADA!', '#4ee06b', 44);
    }

    // Unidades
    for (const u of this.units) {
      if (!u.alive) continue;
      u.t -= dt;
      u.phase += dt;
      const target = this.findTarget(u);
      let attackingBase = false;
      if (!target && u.side === 1 && u.x - BASE_X <= u.range + 40) attackingBase = true;
      // al llegar a la orilla, las unidades del jugador golpean el portal enemigo
      // (pero si un enemigo se les coló hacia la base, primero van por él)
      const sneaky = !target && u.side === 0 ? this.nearestHittable(u) : null;
      const defend = !!sneaky && sneaky.x < u.x - 10;
      if (!target && u.side === 0 && !defend && !this.portalDown && PORTAL_X - u.x <= u.range + 45) attackingBase = true;
      if (target || attackingBase) {
        if (u.t <= 0) {
          u.t = u.cd;
          this.attack(u, target);
        }
        u.spr.y = u.baseY + (u.flying ? Math.sin(u.phase * 4) * 5 : 0);
        if (u.side === 0 && target) u.spr.setFlipX(target.x < u.x);
        else if (u.side === 0) u.spr.setFlipX(false);
      } else {
        let dir = u.side === 0 ? 1 : -1;
        if (u.side === 0) {
          // perseguir al enemigo más cercano que pueda golpear (aunque se haya pasado)
          const chase = this.nearestHittable(u);
          if (chase && chase.x < u.x - 10) dir = -1;
          u.spr.setFlipX(dir < 0);
        }
        u.x += dir * u.speed * dt;
        if (u.side === 0) u.x = Phaser.Math.Clamp(u.x, BASE_X + 20, PLAYER_MAX_X - (u.flying ? 0 : 30));
        u.spr.y = u.baseY - (u.flying ? Math.sin(u.phase * 4) * 8 : Math.abs(Math.sin(u.phase * 9)) * 7);
      }
      u.spr.x = u.x;
    }
    this.units = this.units.filter((u) => u.alive || u.spr.active);

    // Barras de vida
    this.fx.clear();
    for (const u of this.units) {
      if (!u.alive || u.hp >= u.maxHp) continue;
      const w = 44;
      const y = u.spr.y - 108 * (u.spr.getData('sc') as number) - 4;
      this.fx.fillStyle(INK_COLOR, 1).fillRect(u.x - w / 2 - 2, y - 2, w + 4, 10);
      this.fx.fillStyle(u.side === 0 ? 0x4ee06b : 0xff4d5e, 1).fillRect(u.x - w / 2, y, w * Math.max(0, u.hp / u.maxHp), 6);
    }
  }

  // ------------------------------------------------------------------ FIN / PAUSA
  private togglePause() {
    if (this.over) return;
    this.paused = !this.paused;
    if (this.paused) {
      this.tweens.pauseAll();
      this.time.paused = true;
      audio.duck(true);
      this.overlay = this.add.container(0, 0).setDepth(2000);
      const dim = this.add.rectangle(360, 640, 720, 1280, 0x000000, 0.6).setInteractive();
      this.overlay.add([dim, panel(this, 360, 600, 520, 460)]);
      this.overlay.add(txt(this, 360, 450, 'PAUSA', 64, '#ffd23f', 12));
      this.overlay.add(button(this, 360, 560, 380, 96, 'CONTINUAR', 0x4ee06b, () => this.togglePause(), 38));
      this.overlay.add(audioToggles(this, 318, 790, 2001));
      this.overlay.add(button(this, 360, 680, 380, 96, 'SALIR', 0xff4d5e, () => this.scene.start(this.mode === 'campaign' ? 'Campaign' : 'Survival'), 38, 'home'));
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
    this.dragIndex = -1;
    audio.stopMusic();
    if (victory || this.mode === 'survival') audio.victory();
    else audio.defeat();
    const save = loadSave();
    let xp = 0;
    let stars = 0;
    let newRecord = false;
    if (this.mode === 'campaign') {
      if (victory) {
        stars = this.baseHp > 70 ? 3 : this.baseHp > 35 ? 2 : 1;
        const bonus = 15 + 5 * (this.eraIndex * LEVELS_PER_ERA + this.level);
        this.coinsEarned += bonus;
        xp = 20 + 10 * (this.eraIndex * LEVELS_PER_ERA + this.level);
        const done = save.progress[this.era.id] ?? 0;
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
    save.coins += this.coinsEarned;
    save.xp += xp;
    writeSave(save);
    cachedSave = null;

    const o = this.add.container(0, 0).setDepth(2000);
    o.add(this.add.rectangle(360, 640, 720, 1280, 0x000000, 0.65).setInteractive());
    o.add(panel(this, 360, 640, 600, 640, victory ? 0xfff3d6 : 0xe8dcff));
    const title = this.mode === 'survival' ? '¡FIN!' : victory ? '¡VICTORIA!' : 'DERROTA';
    const tt = txt(this, 360, 390, title, 76, victory ? '#ffd23f' : this.mode === 'survival' ? '#7cf3ff' : '#ff6b6b', 14).setScale(0);
    o.add(tt);
    this.tweens.add({ targets: tt, scale: 1, duration: 450, ease: 'Back.Out' });
    if (this.mode === 'campaign' && victory) {
      for (let i = 0; i < 3; i++) {
        const st = this.add.image(250 + i * 110, 490, i < stars ? 'star' : 'star_off').setScale(0);
        o.add(st);
        this.tweens.add({ targets: st, scale: 1.6, duration: 350, delay: 900 + i * 250, ease: 'Back.Out', onStart: () => i < stars && audio.star(i) });
      }
    }
    if (this.mode === 'survival') {
      o.add(txt(this, 360, 480, `Oleadas superadas: ${Math.max(0, this.wave - 1)}`, 34, '#ffffff', 7));
      if (newRecord) o.add(txt(this, 360, 528, `¡NUEVO RÉCORD EN ${this.era.name.toUpperCase()}!`, 26, '#ff6ec7', 6));
    }
    o.add(txt(this, 360, 585, `${this.score} pts · ${this.kills} enemigos`, 30, '#ffffff', 7));
    o.add(this.add.image(270, 645, 'coin'));
    o.add(txt(this, 340, 645, `+${this.coinsEarned}`, 38, '#ffd23f', 8));
    o.add(txt(this, 480, 645, `+${xp} XP`, 38, '#7cf3ff', 8));

    const next = victory && this.mode === 'campaign';
    if (next) {
      const lastOfEra = this.level >= LEVELS_PER_ERA;
      const nextEra = lastOfEra ? this.eraIndex + 1 : this.eraIndex;
      if (nextEra < ERAS.length) {
        o.add(
          button(this, 360, 745, 420, 96, lastOfEra ? '¡NUEVA ÉPOCA!' : 'SIGUIENTE', 0x4ee06b, () => {
            this.registry.set('eraIndex', nextEra);
            this.scene.start('Game', { eraIndex: nextEra, mode: 'campaign', level: lastOfEra ? 1 : this.level + 1 });
          }, 38),
        );
      }
    } else {
      o.add(
        button(this, 360, 745, 420, 96, 'REINTENTAR', 0xff8c42, () =>
          this.scene.start('Game', { eraIndex: this.eraIndex, mode: this.mode, level: this.level }), 38),
      );
    }
    o.add(button(this, 360, 870, 420, 96, 'MENÚ', 0x3fa9ff, () => this.scene.start(this.mode === 'campaign' ? 'Campaign' : 'Survival'), 38, 'home'));
  }
}

// Lectura de guardado cacheada para no parsear localStorage en cada invocación
let cachedSave: ReturnType<typeof loadSave> | null = null;
function loadSaveCached() {
  if (!cachedSave) cachedSave = loadSave();
  return cachedSave;
}
