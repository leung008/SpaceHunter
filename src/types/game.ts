export type ArmorForm = 'normal' | 'enhanced';

export type ControlScheme = 'keyboard' | 'gamepad';

export type PlayerAnimName = 'idle' | 'run' | 'jump' | 'fly' | 'melee' | 'shoot';

export type EnemyAnimState = 'idle' | 'move' | 'attack' | 'hurt' | 'death';

export type EnemyTypeId =
  | 'ghoul_stalker'
  | 'crimson_bat'
  | 'bone_knight'
  | 'gargoyle_lancer'
  | 'dread_archon';

export type GameMode = 'title' | 'playing' | 'paused' | 'gameover' | 'stageclear';

export type PickupKind = 'power_core' | 'health_vial' | 'score_gem' | 'boss_orb';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SpriteFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  anchorX: number;
  anchorY: number;
}

export interface SpriteAnimation {
  fps: number;
  loop: boolean;
  frames: SpriteFrame[];
}

export interface PlayerSheetAtlas {
  image: string;
  width: number;
  height: number;
  muzzleOffset: {
    standX: number;
    standY: number;
    flyX: number;
    flyY: number;
  };
  animations: Record<PlayerAnimName, SpriteAnimation>;
}

export interface PlayerAtlasData {
  normal: PlayerSheetAtlas;
  enhanced: PlayerSheetAtlas;
}

export interface MonsterSpriteFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  anchorX: number;
  anchorY: number;
}

export interface MonsterSpriteMapping {
  /** Path under public/, e.g. "./assets/sprites/monsters/ghoul_sheet.png" */
  sheetUrl: string;
  /** Uniform draw scale relative to source pixel dimensions */
  scale: number;
  /** True if the source sprite faces RIGHT by default; false if it faces LEFT */
  defaultFacingRight: boolean;
  animations: Partial<
    Record<
      EnemyAnimState,
      {
        fps: number;
        loop: boolean;
        frames: MonsterSpriteFrame[];
      }
    >
  >;
  /** Optional Phase 2 / enraged animation override (used by Bosses like Dread Archon). */
  phase2Animations?: Partial<
    Record<
      EnemyAnimState,
      {
        fps: number;
        loop: boolean;
        frames: MonsterSpriteFrame[];
      }
    >
  >;
}

export interface MonsterDef {
  id: EnemyTypeId;
  displayName: string;
  isBoss?: boolean;
  maxHp: number;
  /** Hitbox dimensions centered horizontally on foot/body anchor X, extending up from Y */
  hitbox: {
    w: number;
    h: number;
    /** Offset from foot anchor Y to bottom of hitbox (0 for grounded, negative for floating) */
    offsetY: number;
  };
  contactDamage: number;
  scoreValue: number;
  /** Weight multiplier for random Solar Armor Core power-up drop */
  powerDropWeight: number;
  /**
   * Optional external sprite sheet mapping for future texture mapping.
   * Leave as null to use the built-in Gothic Castlevania procedural renderer.
   */
  spriteMapping: MonsterSpriteMapping | null;
}

export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'stone' | 'bridge' | 'ledge' | 'pillar' | 'alcove';
  oneWay?: boolean;
  railing?: boolean;
  moss?: boolean;
}

export interface Candelabra {
  id: number;
  x: number;
  y: number;
  broken: boolean;
  drop: 'gem' | 'power_core' | 'health_vial';
  kind: 'stand' | 'wall' | 'chalice';
}

export interface StageTorch {
  x: number;
  y: number;
  radius: number;
  tint: 'amber' | 'crimson' | 'moon';
}

export interface EnemySpawn {
  type: EnemyTypeId;
  x: number;
  y: number;
  facing?: 1 | -1;
  patrolMinX?: number;
  patrolMaxX?: number;
  perched?: boolean;
}

export interface StaticPickupSpawn {
  kind: PickupKind;
  x: number;
  y: number;
}

export interface EnemyState {
  id: number;
  type: EnemyTypeId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  animState: EnemyAnimState;
  animTime: number;
  stateTimer: number;
  attackCooldown: number;
  hurtFlash: number;
  dead: boolean;
  deathTimer: number;
  removed: boolean;
  patrolMinX: number;
  patrolMaxX: number;
  baseY: number;
  perched: boolean;
  awake: boolean;
  phase: 1 | 2;
  attackIndex: number;
  telegraph: number;
  teleportAlpha: number;
}

export interface Projectile {
  id: number;
  owner: 'player' | 'enemy';
  kind:
    | 'normal_bolt'
    | 'enhanced_lance'
    | 'enhanced_wing'
    | 'bone_spear'
    | 'dark_skull'
    | 'shockwave';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  pierce: number;
  hitIds: Set<number>;
  rotation: number;
}

export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  bobPhase: number;
  grounded: boolean;
}

export interface HudSnapshot {
  mode: GameMode;
  form: ArmorForm;
  hp: number;
  displayHp: number;
  maxHp: number;
  fuel: number;
  maxFuel: number;
  powerCores: number;
  coresNeeded: number;
  superCharge: number; // 0..100
  superActive: boolean;
  score: number;
  kills: number;
  zoneName: string;
  bossActive: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: 1 | 2;
  muted: boolean;
  debugOverlay: boolean;
  transforming: boolean;
  elapsedSeconds: number;
  controlScheme: ControlScheme;
  gamepadConnected: boolean;
  gamepadName: string;
  enhancedTimer: number;
  enhancedMaxDuration: number;
}
