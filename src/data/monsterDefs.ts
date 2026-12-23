import type { EnemyTypeId, MonsterDef } from '../types/game';

/**
 * Canonical monster definitions for SpaceHunter — Stage 1.
 *
 * To map your upcoming monster sprite sheet onto any monster:
 *   1. Place the transparent PNG atlas in `public/assets/sprites/monsters/`.
 *   2. Fill in `spriteMapping` on that monster entry below.
 *   3. Press F2 in-game to inspect hitboxes, foot anchors, and current `animState`.
 *
 * Example `spriteMapping`:
 *   spriteMapping: {
 *     sheetUrl: './assets/sprites/monsters/ghoul_stalker.png',
 *     scale: 0.72,
 *     defaultFacingRight: true,
 *     animations: {
 *       idle:   { fps: 6,  loop: true,  frames: [{ x: 0, y: 0, w: 96, h: 120, anchorX: 48, anchorY: 116 }] },
 *       move:   { fps: 10, loop: true,  frames: [{ x: 96, y: 0, w: 96, h: 120, anchorX: 48, anchorY: 116 }] },
 *       attack: { fps: 12, loop: false, frames: [{ x: 192, y: 0, w: 120, h: 120, anchorX: 48, anchorY: 116 }] },
 *       hurt:   { fps: 8,  loop: false, frames: [{ x: 312, y: 0, w: 96, h: 120, anchorX: 48, anchorY: 116 }] },
 *       death:  { fps: 10, loop: false, frames: [{ x: 408, y: 0, w: 110, h: 120, anchorX: 55, anchorY: 116 }] },
 *     },
 *   }
 */
export const MONSTER_DEFS: Record<EnemyTypeId, MonsterDef> = {
  ghoul_stalker: {
    id: 'ghoul_stalker',
    displayName: 'Ghoul Stalker',
    maxHp: 48,
    hitbox: { w: 40, h: 74, offsetY: 0 },
    contactDamage: 12,
    scoreValue: 120,
    powerDropWeight: 1.0,
    spriteMapping: null,
  },
  crimson_bat: {
    id: 'crimson_bat',
    displayName: 'Crimson Bat',
    maxHp: 28,
    hitbox: { w: 46, h: 34, offsetY: -16 },
    contactDamage: 10,
    scoreValue: 100,
    powerDropWeight: 0.9,
    spriteMapping: null,
  },
  bone_knight: {
    id: 'bone_knight',
    displayName: 'Bone Knight',
    maxHp: 110,
    hitbox: { w: 48, h: 96, offsetY: 0 },
    contactDamage: 18,
    scoreValue: 260,
    powerDropWeight: 1.35,
    spriteMapping: null,
  },
  gargoyle_lancer: {
    id: 'gargoyle_lancer',
    displayName: 'Gargoyle Lancer',
    maxHp: 85,
    hitbox: { w: 54, h: 86, offsetY: -8 },
    contactDamage: 16,
    scoreValue: 240,
    powerDropWeight: 1.25,
    spriteMapping: null,
  },
  dread_archon: {
    id: 'dread_archon',
    displayName: 'Dread Archon',
    isBoss: true,
    maxHp: 920,
    hitbox: { w: 78, h: 148, offsetY: 0 },
    contactDamage: 24,
    scoreValue: 2500,
    powerDropWeight: 0,
    spriteMapping: null,
  },
};
