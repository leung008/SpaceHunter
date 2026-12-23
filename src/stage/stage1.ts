import type {
  Candelabra,
  EnemySpawn,
  Platform,
  StageTorch,
  StaticPickupSpawn,
} from '../types/game';

export const STAGE_WIDTH = 6200;
export const STAGE_HEIGHT = 720;
export const GROUND_Y = 608;
export const BOSS_TRIGGER_X = 4980;
export const BOSS_GATE_X = 4920;
export const BOSS_ARENA_LEFT = 4920;
export const BOSS_ARENA_RIGHT = 6200;

export interface ZoneMarker {
  startX: number;
  endX: number;
  name: string;
}

export const STAGE_ZONES: ZoneMarker[] = [
  { startX: 0, endX: 1550, name: 'Outer Drawbridge' },
  { startX: 1550, endX: 3150, name: 'Sunken Viaduct' },
  { startX: 3150, endX: 4880, name: 'Grand Nave' },
  { startX: 4880, endX: 6200, name: 'Sanctum Arena' },
];

export function getZoneName(x: number): string {
  for (const z of STAGE_ZONES) {
    if (x >= z.startX && x < z.endX) return z.name;
  }
  return 'Sanctum Arena';
}

export const STAGE_PLATFORMS: Platform[] = [
  // Zone 1: Outer Drawbridge & Courtyard (0..1550)
  { x: -120, y: GROUND_Y, w: 1700, h: 160, kind: 'stone', moss: true },
  { x: 520, y: 492, w: 190, h: 24, kind: 'ledge', oneWay: true, railing: true },
  { x: 860, y: 432, w: 220, h: 24, kind: 'ledge', oneWay: true, railing: true },
  { x: 1210, y: 485, w: 210, h: 24, kind: 'ledge', oneWay: true, railing: true },

  // Zone 2: Sunken Viaduct & Moonlit Crypt (1550..3150) — misty chasms crossed with jump/flight
  { x: 1580, y: GROUND_Y, w: 200, h: 160, kind: 'stone', moss: true },
  // Chasm 1 (1780..2010 = 230px gap) with crumbling pier
  { x: 1845, y: 540, w: 110, h: 26, kind: 'bridge', oneWay: true },
  // Central viaduct island
  { x: 2010, y: GROUND_Y, w: 500, h: 160, kind: 'stone', moss: true },
  // Elevated secret alcove reachable via jetpack hover
  { x: 2140, y: 422, w: 160, h: 24, kind: 'ledge', oneWay: true, railing: true },
  { x: 2320, y: 278, w: 210, h: 28, kind: 'alcove', oneWay: true, railing: true, moss: true },
  // Chasm 2 (2510..2790 = 280px gap) with broken floating pier
  { x: 2595, y: 506, w: 110, h: 26, kind: 'bridge', oneWay: true },
  // Crypt landing
  { x: 2790, y: GROUND_Y, w: 390, h: 160, kind: 'stone', moss: true },
  { x: 2880, y: 472, w: 180, h: 24, kind: 'ledge', oneWay: true, railing: true },

  // Zone 3: Grand Nave & Stained-Glass Gallery (3150..4880)
  { x: 3180, y: GROUND_Y, w: 1740, h: 160, kind: 'stone' },
  // Multi-tier cathedral balconies showcasing Enhanced Armor extended flying
  { x: 3310, y: 458, w: 230, h: 24, kind: 'ledge', oneWay: true, railing: true },
  { x: 3630, y: 366, w: 250, h: 24, kind: 'ledge', oneWay: true, railing: true },
  { x: 3980, y: 458, w: 240, h: 24, kind: 'ledge', oneWay: true, railing: true },
  { x: 4310, y: 366, w: 250, h: 24, kind: 'ledge', oneWay: true, railing: true },

  // Zone 4: Sanctum Boss Arena (4880..6200)
  { x: 4920, y: GROUND_Y, w: 1420, h: 160, kind: 'stone' },
  // Elevated tactical stone ledges inside boss arena
  { x: 5110, y: 432, w: 210, h: 24, kind: 'ledge', oneWay: true, railing: true },
  { x: 5790, y: 432, w: 210, h: 24, kind: 'ledge', oneWay: true, railing: true },
];

export const STAGE_TORCHES: StageTorch[] = [
  { x: 180, y: 518, radius: 170, tint: 'amber' },
  { x: 740, y: 518, radius: 170, tint: 'amber' },
  { x: 1320, y: 518, radius: 170, tint: 'amber' },
  { x: 2090, y: 518, radius: 175, tint: 'moon' },
  { x: 2420, y: 208, radius: 165, tint: 'amber' },
  { x: 2940, y: 518, radius: 175, tint: 'amber' },
  { x: 3440, y: 498, radius: 195, tint: 'moon' },
  { x: 3860, y: 498, radius: 205, tint: 'amber' },
  { x: 4280, y: 498, radius: 205, tint: 'moon' },
  { x: 4680, y: 518, radius: 185, tint: 'crimson' },
  { x: 5120, y: 518, radius: 200, tint: 'crimson' },
  { x: 5560, y: 500, radius: 240, tint: 'crimson' },
  { x: 5980, y: 518, radius: 200, tint: 'crimson' },
];

export function createInitialCandelabra(): Candelabra[] {
  return [
    { id: 1, x: 360, y: GROUND_Y, broken: false, drop: 'gem', kind: 'stand' },
    { id: 2, x: 965, y: 432, broken: false, drop: 'power_core', kind: 'wall' },
    { id: 3, x: 1120, y: GROUND_Y, broken: false, drop: 'gem', kind: 'stand' },
    { id: 4, x: 1460, y: GROUND_Y, broken: false, drop: 'health_vial', kind: 'chalice' },
    { id: 5, x: 2210, y: 422, broken: false, drop: 'gem', kind: 'stand' },
    { id: 6, x: 2475, y: 278, broken: false, drop: 'health_vial', kind: 'chalice' },
    { id: 7, x: 2970, y: 472, broken: false, drop: 'gem', kind: 'wall' },
    { id: 8, x: 3425, y: 458, broken: false, drop: 'gem', kind: 'stand' },
    { id: 9, x: 4100, y: 458, broken: false, drop: 'gem', kind: 'wall' },
    { id: 10, x: 4700, y: GROUND_Y, broken: false, drop: 'health_vial', kind: 'chalice' },
  ];
}

export const STATIC_PICKUP_SPAWNS: StaticPickupSpawn[] = [
  // Secret alcove reward reachable via jetpack flight
  { kind: 'power_core', x: 2415, y: 240 },
];

export const STAGE_ENEMY_SPAWNS: EnemySpawn[] = [
  // Zone 1: Outer Drawbridge & Courtyard
  { type: 'ghoul_stalker', x: 640, y: GROUND_Y, facing: -1, patrolMinX: 460, patrolMaxX: 830 },
  { type: 'crimson_bat', x: 760, y: 390, facing: -1 },
  { type: 'ghoul_stalker', x: 960, y: GROUND_Y, facing: -1, patrolMinX: 790, patrolMaxX: 1140 },
  { type: 'crimson_bat', x: 1140, y: 340, facing: -1 },
  { type: 'ghoul_stalker', x: 1270, y: GROUND_Y, facing: -1, patrolMinX: 1120, patrolMaxX: 1470 },
  { type: 'ghoul_stalker', x: 1410, y: GROUND_Y, facing: -1, patrolMinX: 1210, patrolMaxX: 1520 },
  { type: 'crimson_bat', x: 1380, y: 365, facing: -1 },

  // Zone 2: Sunken Viaduct & Moonlit Crypt
  { type: 'gargoyle_lancer', x: 2050, y: 375, facing: -1, perched: false },
  { type: 'bone_knight', x: 2210, y: GROUND_Y, facing: -1, patrolMinX: 2030, patrolMaxX: 2460 },
  { type: 'crimson_bat', x: 2340, y: 360, facing: -1 },
  { type: 'ghoul_stalker', x: 2400, y: GROUND_Y, facing: -1, patrolMinX: 2060, patrolMaxX: 2480 },
  { type: 'gargoyle_lancer', x: 2740, y: 370, facing: -1, perched: true },
  { type: 'bone_knight', x: 2940, y: GROUND_Y, facing: -1, patrolMinX: 2800, patrolMaxX: 3150 },
  { type: 'crimson_bat', x: 3060, y: 335, facing: -1 },

  // Zone 3: Grand Nave — Iconic Monster Gauntlet Hall (perfect for Enhanced Armor & Super Beam!)
  { type: 'ghoul_stalker', x: 3490, y: GROUND_Y, facing: -1, patrolMinX: 3250, patrolMaxX: 3760 },
  { type: 'bone_knight', x: 3680, y: GROUND_Y, facing: -1, patrolMinX: 3460, patrolMaxX: 3920 },
  { type: 'ghoul_stalker', x: 3810, y: GROUND_Y, facing: -1, patrolMinX: 3550, patrolMaxX: 4060 },
  { type: 'crimson_bat', x: 3880, y: 465, facing: -1 },
  { type: 'gargoyle_lancer', x: 3960, y: 495, facing: -1, perched: false },
  { type: 'ghoul_stalker', x: 4040, y: GROUND_Y, facing: -1, patrolMinX: 3780, patrolMaxX: 4280 },
  { type: 'bone_knight', x: 4180, y: GROUND_Y, facing: -1, patrolMinX: 3950, patrolMaxX: 4460 },
  { type: 'ghoul_stalker', x: 4290, y: GROUND_Y, facing: -1, patrolMinX: 4020, patrolMaxX: 4540 },
  { type: 'crimson_bat', x: 4380, y: 450, facing: -1 },
  { type: 'gargoyle_lancer', x: 4480, y: 500, facing: -1, perched: false },
  { type: 'bone_knight', x: 4570, y: GROUND_Y, facing: -1, patrolMinX: 4280, patrolMaxX: 4720 },

  // Zone 4: Sanctum Boss Arena
  { type: 'dread_archon', x: 5890, y: GROUND_Y, facing: -1, patrolMinX: 5010, patrolMaxX: 6090 },
];
