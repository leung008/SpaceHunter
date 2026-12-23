import type { EnemyTypeId, MonsterDef, MonsterSpriteMapping } from '../types/game';
import monsterAtlasRaw from './monsterAtlas.json';

const MONSTER_ATLAS = monsterAtlasRaw as Record<EnemyTypeId, MonsterSpriteMapping>;

/**
 * Canonical monster definitions for SpaceHunter — Stage 1.
 *
 * All 5 monsters are texture-mapped from `assets_raw/Monster_Sheet.jpeg`
 * into `public/assets/sprites/monsters/stage1_monsters.png` via `npm run extract-monsters`.
 * Press F2 in-game to inspect hitboxes, foot anchors, and current `animState`.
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
    spriteMapping: MONSTER_ATLAS.ghoul_stalker,
  },
  crimson_bat: {
    id: 'crimson_bat',
    displayName: 'Crimson Bat',
    maxHp: 28,
    hitbox: { w: 46, h: 34, offsetY: -16 },
    contactDamage: 10,
    scoreValue: 100,
    powerDropWeight: 0.9,
    spriteMapping: MONSTER_ATLAS.crimson_bat,
  },
  bone_knight: {
    id: 'bone_knight',
    displayName: 'Bone Knight',
    maxHp: 110,
    hitbox: { w: 48, h: 96, offsetY: 0 },
    contactDamage: 18,
    scoreValue: 260,
    powerDropWeight: 1.35,
    spriteMapping: MONSTER_ATLAS.bone_knight,
  },
  gargoyle_lancer: {
    id: 'gargoyle_lancer',
    displayName: 'Gargoyle Lancer',
    maxHp: 85,
    hitbox: { w: 54, h: 86, offsetY: -8 },
    contactDamage: 16,
    scoreValue: 240,
    powerDropWeight: 1.25,
    spriteMapping: MONSTER_ATLAS.gargoyle_lancer,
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
    spriteMapping: MONSTER_ATLAS.dread_archon,
  },
};
