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
  infantry: { hp: 60, atk: 10, range: 34, speed: 55, cd: 0.8, flying: false, hitsAir: false },
  archer: { hp: 34, atk: 8, range: 190, speed: 42, cd: 1.0, flying: false, hitsAir: true },
  flyer: { hp: 30, atk: 7, range: 70, speed: 85, cd: 0.7, flying: true, hitsAir: true },
  heavy: { hp: 170, atk: 22, range: 40, speed: 26, cd: 1.6, flying: false, hitsAir: false },
};

export interface Era {
  id: string;
  name: string;
  sky: [number, number];
  ground: number;
  groundTop: number;
  accent: number;
  enemyBody: Record<UnitKind, number>;
  unitNames: Record<UnitKind, string>;
  enemyNames: Record<UnitKind, string>;
}

export const ERAS: Era[] = [
  {
    id: 'piedra',
    name: 'Edad de Piedra',
    sky: [0xffb86b, 0xffe3a3],
    ground: 0x8a5a2b,
    groundTop: 0x6fbf3f,
    accent: 0x8b5a2b,
    enemyBody: { infantry: 0x9b59b6, archer: 0x7d3c98, flyer: 0x6c3483, heavy: 0x5b2c6f },
    unitNames: { infantry: 'Cavernícola', archer: 'Hondero', flyer: 'Pterodáctilo', heavy: 'Mamut' },
    enemyNames: { infantry: 'Raptor', archer: 'Lanzapiedras', flyer: 'Murciélago', heavy: 'T-Rex' },
  },
  {
    id: 'castillos',
    name: 'Era de Castillos',
    sky: [0x6fa8ff, 0xcfe6ff],
    ground: 0x6b6b6b,
    groundTop: 0x4caf50,
    accent: 0xb0bec5,
    enemyBody: { infantry: 0x5c8f3a, archer: 0x4a7a2c, flyer: 0xc0392b, heavy: 0x3e6b27 },
    unitNames: { infantry: 'Caballero', archer: 'Arquero', flyer: 'Grifo', heavy: 'Paladín' },
    enemyNames: { infantry: 'Orco', archer: 'Goblin', flyer: 'Dragón', heavy: 'Troll' },
  },
  {
    id: 'actualidad',
    name: 'Actualidad',
    sky: [0x7ec8e3, 0xe0f7ff],
    ground: 0x555c66,
    groundTop: 0x8d99a6,
    accent: 0x37474f,
    enemyBody: { infantry: 0x7cb342, archer: 0x689f38, flyer: 0x424242, heavy: 0x558b2f },
    unitNames: { infantry: 'Soldado', archer: 'Francotirador', flyer: 'Helicóptero', heavy: 'Tanque' },
    enemyNames: { infantry: 'Zombi', archer: 'Escupidor', flyer: 'Cuervo mutante', heavy: 'Zombi gigante' },
  },
  {
    id: 'futuro',
    name: 'Futurista',
    sky: [0x1a0b3d, 0x5b2a9e],
    ground: 0x1c1c3a,
    groundTop: 0x00e5ff,
    accent: 0x00e5ff,
    enemyBody: { infantry: 0xff3df0, archer: 0xd500f9, flyer: 0xff6e40, heavy: 0xaa00ff },
    unitNames: { infantry: 'Androide', archer: 'Rifle láser', flyer: 'Dron', heavy: 'Mecha' },
    enemyNames: { infantry: 'Alien', archer: 'Artillero', flyer: 'Platillo', heavy: 'Coloso' },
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
}

const SAVE_KEY = 'tcubefight-save-v1';

export function defaultSave(): SaveData {
  return {
    coins: 0,
    xp: 0,
    unitLevels: { infantry: 1, archer: 1, flyer: 1, heavy: 1 },
    progress: {},
    survival: {},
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

/** Multiplicador de poder por época (unidades y enemigos crecen juntos). */
export function eraMult(eraIndex: number): number {
  return 1 + 0.6 * eraIndex;
}
