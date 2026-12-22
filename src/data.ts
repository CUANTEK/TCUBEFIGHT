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

export const LEVELS_PER_ERA = 25;
export const ZONE = 5; // cada 5 niveles hay jefe y cofre
export const ZONES = LEVELS_PER_ERA / ZONE;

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
  chests: Record<string, number[]>; // cofres de estrellas ya abiertos (0-4 por zona, 5 = el grande)
  eraOpen: Record<string, boolean>; // épocas abiertas cuando cada una tenía 5 niveles
  mapV: number;
  paintHelp: boolean; // ya abrió la explicación del botón COLOR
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
    chests: {},
    eraOpen: {},
    mapV: 2,
    paintHelp: false,
  };
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const old = JSON.parse(raw);
    const save: SaveData = { ...defaultSave(), ...old };
    // antes cada época tenía 5 niveles: quien ya las había abierto las conserva
    if (!old.mapV) for (let i = 1; i < ERAS.length; i++) if ((save.progress[ERAS[i - 1].id] ?? 0) >= 5) save.eraOpen[ERAS[i].id] = true;
    return save;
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
  if (eraIndex === 0 || save.eraOpen[ERAS[eraIndex].id]) return true;
  return (save.progress[ERAS[eraIndex - 1].id] ?? 0) >= LEVELS_PER_ERA;
}

/** Época que muestran los menús: la elegida si ya está abierta; si no, la más avanzada. */
export function menuEra(save: SaveData, chosen: number | undefined): number {
  if (chosen !== undefined && eraUnlocked(save, chosen)) return chosen;
  let last = 0;
  while (last < ERAS.length - 1 && eraUnlocked(save, last + 1)) last++;
  return last;
}

// ---------- Premios ----------
/** Estrellas de un nivel (los niveles ganados antes de que existieran cuentan como 1). */
export const levelStars = (save: SaveData, era: string, level: number) =>
  level <= (save.progress[era] ?? 0) ? (save.stars[era]?.[level - 1] ?? 1) : 0;

export const BIG_CHEST = ZONES; // índice del cofre grande de la época

/** Estado de un cofre de estrellas: exige 3 estrellas en todos sus niveles. */
export function starChest(save: SaveData, eraIndex: number, i: number) {
  const era = ERAS[eraIndex].id;
  const from = i === BIG_CHEST ? 1 : i * ZONE + 1;
  const to = i === BIG_CHEST ? LEVELS_PER_ERA : from + ZONE - 1;
  let got = 0;
  for (let l = from; l <= to; l++) got += levelStars(save, era, l);
  const need = (to - from + 1) * 3;
  const opened = !!save.chests[era]?.includes(i);
  return { got, need, opened, ready: got >= need && !opened, coins: i === BIG_CHEST ? 1500 + 900 * eraIndex : 200 + 60 * i + 180 * eraIndex };
}

export function openStarChest(save: SaveData, eraIndex: number, i: number): number {
  const c = starChest(save, eraIndex, i);
  if (!c.ready) return 0;
  (save.chests[ERAS[eraIndex].id] ??= []).push(i);
  save.coins += c.coins;
  return c.coins;
}

/** Cada cofre grande regala una pintura inicial extra para siempre. */
export const extraPaint = (save: SaveData) => ERAS.filter((e) => save.chests[e.id]?.includes(BIG_CHEST)).length;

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
  // fuerza enemiga en el primer y el último nivel de cada época
  power: [
    [0.82, 1.5],
    [1.5, 1.9],
    [1.9, 2.3],
    [2.25, 2.6],
  ],
  survivalPower: [0.82, 1.04, 1.26, 1.48],
  wavePower: 0.04,
};

export const isBossLevel = (level: number) => level % ZONE === 0;
export const isTitanLevel = (level: number) => level === LEVELS_PER_ERA;

export function levelWaves(level: number): number {
  if (level === 1) return 2;
  if (isTitanLevel(level)) return 4;
  if (isBossLevel(level)) return 3;
  return level % ZONE === 4 ? 4 : 3;
}

/** Fuerza de los enemigos: sube durante la época y da un respiro después de cada jefe. */
export function levelPower(eraIndex: number, level: number): number {
  const [a, b] = DIFFICULTY.power[eraIndex];
  const wave = isTitanLevel(level) ? 1.03 : isBossLevel(level) ? 0.95 : level % ZONE === 1 && level > 1 ? 0.94 : 1;
  return (a + ((b - a) * (level - 1)) / (LEVELS_PER_ERA - 1)) * wave;
}

/** Niveles con horda especial. */
export function levelTheme(level: number): 'flyer' | 'heavy' | 'infantry' | null {
  if (level < 7 || isBossLevel(level)) return null;
  return ([null, null, 'infantry', 'flyer', 'heavy'] as const)[level % ZONE] ?? null;
}

/** Multiplicador de poder por época (unidades y enemigos crecen juntos). */
export function eraMult(eraIndex: number): number {
  return 1 + 0.6 * eraIndex;
}
