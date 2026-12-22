export type UnitKind = 'infantry' | 'archer' | 'flyer' | 'heavy';
export const KINDS: UnitKind[] = ['infantry', 'archer', 'flyer', 'heavy'];

/** Color de bloque = tipo de unidad (igual en todas las épocas para que se aprenda). */
export const KIND_COLORS: Record<UnitKind, number> = {
  infantry: 0xff4d5e,
  archer: 0x3fa9ff,
  flyer: 0x4ee06b,
  heavy: 0xffc93c,
};

export const KIND_LABEL: Record<UnitKind, string> = {
  infantry: 'Tierra',
  archer: 'Distancia',
  flyer: 'Voladora',
  heavy: 'Pesada',
};

export interface UnitStats {
  hp: number;
  atk: number;
  range: number;
  speed: number;
  cd: number;
  flying: boolean;
  hitsAir: boolean;
}

export const BASE_STATS: Record<UnitKind, UnitStats> = {
  infantry: { hp: 60, atk: 10, range: 46, speed: 55, cd: 0.8, flying: false, hitsAir: false },
  archer: { hp: 34, atk: 8, range: 190, speed: 42, cd: 1.0, flying: false, hitsAir: true },
  flyer: { hp: 30, atk: 7, range: 70, speed: 85, cd: 0.7, flying: true, hitsAir: true },
  heavy: { hp: 170, atk: 22, range: 54, speed: 26, cd: 1.6, flying: false, hitsAir: false },
};

export interface Era {
  id: string;
  name: string;
  unitNames: Record<UnitKind, string>;
  enemyNames: Record<UnitKind, string>;
}

export const ERAS: Era[] = [
  {
    id: 'piedra',
    name: 'Edad de Piedra',
    unitNames: { infantry: 'Dino', archer: 'Yeti', flyer: 'Abejorro', heavy: 'Triceratops' },
    enemyNames: { infantry: 'Raptor', archer: 'Hongo', flyer: 'Pterodáctilo', heavy: 'T-Rex' },
  },
  {
    id: 'castillos',
    name: 'Era de Castillos',
    unitNames: { infantry: 'Pirata', archer: 'Mago', flyer: 'Dragoncito', heavy: 'Ninja' },
    enemyNames: { infantry: 'Esqueleto', archer: 'Demonio', flyer: 'Espectro', heavy: 'Orco' },
  },
  {
    id: 'actualidad',
    name: 'Actualidad',
    unitNames: { infantry: 'Recluta', archer: 'Soldado', flyer: 'Dron', heavy: 'Tanque' },
    enemyNames: { infantry: 'Zombi', archer: 'Zombi bazuca', flyer: 'Murciélago', heavy: 'Tanque rojo' },
  },
  {
    id: 'futuro',
    name: 'Futurista',
    unitNames: { infantry: 'Ranastronauta', archer: 'Robot láser', flyer: 'Dron láser', heavy: 'Mecha rana' },
    enemyNames: { infantry: 'Alien', archer: 'Robot rosa', flyer: 'Medusa', heavy: 'Mecha flamenco' },
  },
];

export const LEVELS_PER_ERA = 5;

// ---------- Guardado ----------
export interface SaveData {
  coins: number;
  xp: number;
  unitLevels: Record<UnitKind, number>;
  progress: Record<string, number>; // niveles completados por época
  survival: Record<string, { waves: number; score: number }>;
  stars: Record<string, number[]>; // mejores estrellas por nivel
  chest: number; // puntos acumulados para abrir el cofre
  lastDaily: string; // fecha local del último regalo (AAAA-MM-DD)
  dailyStreak: number;
  tutorial: boolean; // ya vio el tutorial
}

const SAVE_KEY = 'tcubefight-save-v1';

export function defaultSave(): SaveData {
  return {
    coins: 0,
    xp: 0,
    unitLevels: { infantry: 1, archer: 1, flyer: 1, heavy: 1 },
    progress: {},
    survival: {},
    stars: {},
    chest: 0,
    lastDaily: '',
    dailyStreak: 0,
    tutorial: false,
  };
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    return { ...defaultSave(), ...JSON.parse(raw) };
  } catch {
    return defaultSave();
  }
}

export function writeSave(s: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    /* sin almacenamiento disponible */
  }
}

export function playerLevel(xp: number): number {
  return Math.floor(Math.sqrt(xp / 40)) + 1;
}

export function xpForLevel(lvl: number): number {
  return (lvl - 1) * (lvl - 1) * 40;
}

export function upgradeCost(lvl: number): number {
  return Math.round(40 * Math.pow(lvl, 1.5));
}

export function eraUnlocked(save: SaveData, eraIndex: number): boolean {
  if (eraIndex === 0) return true;
  return (save.progress[ERAS[eraIndex - 1].id] ?? 0) >= LEVELS_PER_ERA;
}

// ---------- Premios ----------
export const CHEST_GOAL = 5; // victoria = 2 puntos, cualquier otra partida = 1
export const chestCoins = (save: SaveData) => 60 + 12 * playerLevel(save.xp) + Math.floor(Math.random() * 60);
export const levelUpCoins = (lvl: number) => 20 + 10 * lvl;

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const dailyReady = (save: SaveData) => save.lastDaily < dayKey(new Date());

/** Cobra el regalo diario: crece durante 7 días seguidos y se reinicia si se falta uno. */
export function claimDaily(save: SaveData): { coins: number; day: number } {
  const y = new Date();
  y.setDate(y.getDate() - 1);
  save.dailyStreak = save.lastDaily === dayKey(y) ? (save.dailyStreak % 7) + 1 : 1;
  save.lastDaily = dayKey(new Date());
  const coins = [40, 55, 70, 90, 110, 140, 250][save.dailyStreak - 1];
  save.coins += coins;
  return { coins, day: save.dailyStreak };
}

/** Dificultad de campaña, ajustada con partidas simuladas. */
export const DIFFICULTY = {
  waves: [2, 3, 3, 4, 3],
  eraPower: [0.82, 1.04, 1.26, 1.48],
  levelPower: 0.12,
  wavePower: 0.04,
};

/** Multiplicador de poder por época (unidades y enemigos crecen juntos). */
export function eraMult(eraIndex: number): number {
  return 1 + 0.6 * eraIndex;
}
