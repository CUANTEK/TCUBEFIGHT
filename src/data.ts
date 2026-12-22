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
    unitNames: { infantry: 'Cavernícola', archer: 'Lancera', flyer: 'Ptero', heavy: 'Mamut' },
    enemyNames: { infantry: 'Raptor', archer: 'Hongo', flyer: 'Murciélago', heavy: 'T-Rex' },
  },
  {
    id: 'castillos',
    name: 'Era de Castillos',
    unitNames: { infantry: 'Caballero', archer: 'Mago', flyer: 'Dragoncito', heavy: 'Coloso' },
    enemyNames: { infantry: 'Esqueleto', archer: 'Demonio', flyer: 'Espectro', heavy: 'Orco' },
  },
  {
    id: 'actualidad',
    name: 'Actualidad',
    unitNames: { infantry: 'Policía', archer: 'Soldado', flyer: 'Dron', heavy: 'Tanque' },
    enemyNames: { infantry: 'Zombi', archer: 'Zombi bazuca', flyer: 'Vampiro', heavy: 'Zombi gigante' },
  },
  {
    id: 'futuro',
    name: 'Futurista',
    unitNames: { infantry: 'Astronauta', archer: 'Robot láser', flyer: 'Platillo', heavy: 'Mecha' },
    enemyNames: { infantry: 'Alien', archer: 'Robot rosa', flyer: 'Medusa', heavy: 'Mecha alien' },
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
  perks: Record<Perk, number>; // mejoras de la base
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
    perks: { wall: 0, power: 0, fortune: 0, guard: 0 },
    mapV: 2,
    paintHelp: false,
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
  return Math.round((55 * Math.pow(lvl, 1.5)) / 5) * 5;
}

export function eraUnlocked(save: SaveData, eraIndex: number): boolean {
  if (eraIndex === 0) return true;
  return eraUnlocked(save, eraIndex - 1) && (save.progress[ERAS[eraIndex - 1].id] ?? 0) >= LEVELS_PER_ERA;
}

/** Época que muestran los menús: la elegida si ya está abierta; si no, la más avanzada. */
export function menuEra(save: SaveData, chosen: number | undefined): number {
  if (chosen !== undefined && eraUnlocked(save, chosen)) return chosen;
  let last = 0;
  while (last < ERAS.length - 1 && eraUnlocked(save, last + 1)) last++;
  return last;
}

// ---------- Mejoras ----------
export type Perk = 'wall' | 'power' | 'fortune' | 'guard';
export const PERKS: Perk[] = ['wall', 'power', 'fortune', 'guard'];
export const PERK_MAX = 15;
export const PERK_INFO: Record<Perk, { name: string; icon: string; tone: string; desc: (l: number) => string }> = {
  wall: { name: 'Muralla', icon: 'ic_shield', tone: '#8fd0ff', desc: (l) => `Vida de tu base: ${100 + 10 * l}` },
  power: { name: 'Poder', icon: 'ic_bolt', tone: '#ffb05a', desc: (l) => `Daño del poder: +${15 * l}%` },
  fortune: { name: 'Fortuna', icon: 'ic_coin', tone: '#ffe27a', desc: (l) => `Monedas por partida: +${6 * l}%` },
  guard: { name: 'Guardia', icon: 'ic_swords', tone: '#a4f58a', desc: (l) => `Tropas al empezar: ${Math.ceil(l / 3)}` },
};
export const perkCost = (l: number) => Math.round((90 * Math.pow(l + 1, 1.6)) / 5) * 5;

/** Habilidades que se ganan al subir de nivel cada tropa. */
export const SKILL_LEVELS = [5, 10] as const;
export const SKILLS: Record<UnitKind, [string, string]> = {
  infantry: ['Golpe giratorio', 'Crítico x2'],
  archer: ['Doble tiro', 'Crítico x2'],
  flyer: ['Robavida', 'Crítico x2'],
  heavy: ['Empujón', 'Crítico x2'],
};

export const levelMult = (lvl: number) => 1 + 0.15 * (lvl - 1);
/** Fuerza del jugador, comparable con la recomendada de cada nivel. */
export const playerForce = (save: SaveData) =>
  Math.round(25 * KINDS.reduce((a, k) => a + levelMult(save.unitLevels[k]), 0) + 3 * PERKS.reduce((a, p) => a + (save.perks[p] ?? 0), 0));
/** Nivel de tropas con el que cada nivel de campaña resulta parejo. */
const GEAR = [
  [1, 6],
  [6, 9],
  [9, 12],
  [12, 15],
];
export const levelForce = (eraIndex: number, level: number) => {
  const [a, b] = GEAR[eraIndex];
  const t = (level - 1) / (LEVELS_PER_ERA - 1);
  return Math.round((100 * levelMult(a + (b - a) * t) * (isTitanLevel(level) ? 1.06 : 1)) / 5) * 5;
};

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
  // fuerza enemiga frente a unas tropas del nivel recomendado, al inicio y al final de cada época
  edge: [
    [0.95, 1.6],
    [1.5, 1.6],
    [1.6, 1.7],
    [1.7, 1.75],
  ],
  survivalPower: [1, 1.25, 1.5, 1.75],
  wavePower: 0.22, // cuánto crece por oleada (el ejército se fusiona y también crece)
};

export const isBossLevel = (level: number) => level % ZONE === 0;
export const isTitanLevel = (level: number) => level === LEVELS_PER_ERA;

export function levelWaves(level: number): number {
  if (level <= 2) return 2 + level;
  if (isTitanLevel(level)) return 6;
  return level % ZONE === 4 ? 6 : 5;
}

/** Fuerza de los enemigos: sube durante la época y da un respiro después de cada jefe. */
export function levelPower(eraIndex: number, level: number): number {
  const [a, b] = DIFFICULTY.edge[eraIndex];
  const t = Math.min(1, (level - 1) / (eraIndex ? LEVELS_PER_ERA - 1 : 11)); // la primera época enseña y luego aprieta
  const rest = isTitanLevel(level) ? 0.98 : isBossLevel(level) ? 0.95 : level % ZONE === 1 && level > 1 ? 0.92 : 1;
  return (levelForce(eraIndex, level) / 100) * (a + (b - a) * t) * rest;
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

/** ¿Hay alguna mejora que ya se pueda pagar? */
export const canUpgrade = (save: SaveData) => KINDS.some((k) => save.coins >= upgradeCost(save.unitLevels[k])) || PERKS.some((p) => (save.perks[p] ?? 0) < PERK_MAX && save.coins >= perkCost(save.perks[p] ?? 0));
