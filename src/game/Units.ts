import Phaser from 'phaser';
import type { UnitKind } from '../data';
import META from './units.json';

/** Hojas de sprites: cuadros 0-7 caminar, 8-15 atacar. Miran a la derecha. */
export const FRAME = 168;
const meta = META as Record<string, { h: number; cx: number; by: number }>;

const BODY_H: Record<UnitKind, number> = { infantry: 84, archer: 84, flyer: 72, heavy: 118 };
const MAX_FRAME: Record<UnitKind, number> = { infantry: 140, archer: 134, flyer: 120, heavy: 196 };

export type Side = 'p' | 'e';
export const unitKey = (era: string, kind: UnitKind, side: Side) => `u_${era}_${kind}_${side}`;

/** Hoja grande (cuadros de 336) para los jefes. */
export const bossKey = (era: string) => `u_${era}_boss`;

/** Orienta el sprite sin que "salte" (el origen se refleja junto con la imagen). */
export function face(spr: Phaser.GameObjects.Sprite, left: boolean) {
  if (spr.flipX === left && spr.getData('faced')) return;
  const m = spr.getData('m') as { cx: number; by: number };
  spr.setFlipX(left).setOrigin(left ? 1 - m.cx : m.cx, m.by).setData('faced', true);
}

export function unitSprite(scene: Phaser.Scene, x: number, y: number, era: string, kind: UnitKind, side: Side, size = 1) {
  const key = unitKey(era, kind, side);
  const m = meta[key.slice(2)];
  const sc = Math.min(BODY_H[kind] / (m.h * FRAME), MAX_FRAME[kind] / FRAME) * size;
  const spr = scene.add.sprite(x, y, key, 0).setScale(sc);
  spr.setData({ m, sc, bodyH: m.h * FRAME * sc });
  face(spr, side === 'e');
  spr.play({ key: `${key}_walk`, startFrame: Phaser.Math.Between(0, 7) });
  return spr;
}

export function createUnitAnims(scene: Phaser.Scene, key: string) {
  scene.anims.create({ key: `${key}_walk`, frames: scene.anims.generateFrameNumbers(key, { start: 0, end: 7 }), frameRate: 12, repeat: -1 });
  scene.anims.create({ key: `${key}_atk`, frames: scene.anims.generateFrameNumbers(key, { start: 8, end: 15 }), frameRate: 20 });
}
