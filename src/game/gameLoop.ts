import { drawEnemy } from '../assets/monsterRenderer';
import { loadAllAssets, type LoadedAssets } from '../assets/spriteLoader';
import { SoundEngine } from '../audio/soundEngine';
import { MONSTER_DEFS } from '../data/monsterDefs';
import { Camera } from '../engine/camera';
import { InputManager } from '../engine/input';
import { ParticleSystem } from '../engine/particles';
import { EnemyManager, getEnemyHitbox } from '../entities/enemies';
import { PickupManager } from '../entities/pickups';
import { CORES_FOR_ENHANCED, ENHANCED_DURATION, Player } from '../entities/player';
import { ProjectileManager } from '../entities/projectiles';
import { BackgroundRenderer } from '../stage/backgroundRenderer';
import {
  BOSS_ARENA_LEFT,
  BOSS_ARENA_RIGHT,
  BOSS_TRIGGER_X,
  createInitialCandelabra,
  getZoneName,
  GROUND_Y,
  STAGE_ENEMY_SPAWNS,
  STAGE_PLATFORMS,
  STAGE_WIDTH,
  STATIC_PICKUP_SPAWNS,
} from '../stage/stage1';
import type { Candelabra, GameMode, HudSnapshot, Rect } from '../types/game';
import { HudRenderer } from './hudRenderer';

function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export interface SpaceHunterDebugHandle {
  getState: () => HudSnapshot & {
    playerX: number;
    playerY: number;
    flying: boolean;
    activeMobs: number;
    beamPhase: string;
    killedByBeam: number;
  };
  grantPowerUp: () => void;
  triggerSuperBeam: () => boolean;
  teleportToZone: (zone: 1 | 2 | 3 | 4) => void;
  toggleDebug: () => void;
}

declare global {
  interface Window {
    __SPACE_HUNTER__?: SpaceHunterDebugHandle;
  }
}

export class SpaceHunterGame {
  private ctx: CanvasRenderingContext2D;
  private onStateChange: (snapshot: HudSnapshot) => void;

  readonly input: InputManager;
  private sound = new SoundEngine();
  private camera = new Camera(STAGE_WIDTH);
  private bg = new BackgroundRenderer();
  private particles = new ParticleSystem();
  private player = new Player();
  private enemies = new EnemyManager();
  private pickups = new PickupManager();
  private projectiles = new ProjectileManager();
  private hud = new HudRenderer();

  private assets: LoadedAssets = {
    playerSheets: { normal: null, enhanced: null },
    monsterSheets: {},
    ready: false,
  };
  private candelabra: Candelabra[] = [];

  private mode: GameMode = 'title';
  private score = 0;
  private kills = 0;
  private elapsedSeconds = 0;
  private totalTime = 0;
  private hitstopTimer = 0;
  private flashAlpha = 0;
  private bossTriggered = false;
  private gateClosedProgress = 0;
  private bossDefeated = false;
  private debugOverlay = false;
  private lastKilledByBeam = 0;

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private accumulator = 0;
  private readonly fixedDt = 1 / 60;
  private externallyPaused = false;
  private lastHudPush = 0;

  constructor(
    canvas: HTMLCanvasElement,
    onStateChange: (snapshot: HudSnapshot) => void,
  ) {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;
    this.onStateChange = onStateChange;

    this.input = new InputManager(canvas, () => this.sound.unlock());
    this.resetWorld();
    this.installDebugHandle();

    loadAllAssets().then((loaded) => {
      this.assets = loaded;
    });
  }

  private installDebugHandle(): void {
    window.__SPACE_HUNTER__ = {
      getState: () => ({
        ...this.buildHudSnapshot(),
        playerX: Math.round(this.player.x),
        playerY: Math.round(this.player.y),
        flying: this.player.flying,
        activeMobs: this.enemies.enemies.filter((e) => !e.dead && !e.removed).length,
        beamPhase: this.player.superBeam.phase,
        killedByBeam: this.lastKilledByBeam,
      }),
      grantPowerUp: () => {
        this.player.collectPowerCore(this.particles, this.sound, () => {
          this.onTransformTriggered();
        });
        this.emitHudSnapshot();
      },
      triggerSuperBeam: () => {
        const ok = this.player.tryStartSuperBeam(this.sound, this.particles);
        if (ok) this.emitHudSnapshot();
        return ok;
      },
      teleportToZone: (zone: 1 | 2 | 3 | 4) => {
        const xMap = { 1: 180, 2: 2080, 3: 3440, 4: 5060 };
        this.player.x = xMap[zone];
        this.player.y = GROUND_Y;
        this.player.vx = 0;
        this.player.vy = 0;
        this.player.facing = 1;
        this.camera.reset(this.player.x);
        if (zone === 4) {
          this.triggerBossArena();
        }
        this.emitHudSnapshot();
      },
      toggleDebug: () => {
        this.debugOverlay = !this.debugOverlay;
      },
    };
  }

  resetWorld(): void {
    this.player.reset();
    this.enemies.reset(STAGE_ENEMY_SPAWNS);
    this.pickups.clear();
    this.projectiles.clear();
    this.particles.clear();
    this.candelabra = createInitialCandelabra();
    for (const sp of STATIC_PICKUP_SPAWNS) {
      this.pickups.spawn(sp.kind, sp.x, sp.y, 0, 0);
    }
    this.score = 0;
    this.kills = 0;
    this.elapsedSeconds = 0;
    this.hitstopTimer = 0;
    this.flashAlpha = 0;
    this.bossTriggered = false;
    this.gateClosedProgress = 0;
    this.bossDefeated = false;
    this.lastKilledByBeam = 0;
    this.sound.setBossMode(false);
    this.sound.setJetpackActive(false, false);
    this.camera.reset(this.player.x);
    this.emitHudSnapshot();
  }

  startGame(): void {
    this.sound.unlock();
    this.sound.startBgm();
    this.resetWorld();
    this.mode = 'playing';
    this.emitHudSnapshot();
  }

  togglePause(): void {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.sound.setJetpackActive(false, false);
      this.sound.setSuspended(true);
      this.emitHudSnapshot();
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      this.sound.setSuspended(false);
      this.lastFrameMs = performance.now();
      this.emitHudSnapshot();
    }
  }

  toggleMute(): void {
    this.sound.toggleMute();
    this.emitHudSnapshot();
  }

  /** Used by visibilitychange / contentvisibilityautostatechange to pause cleanly. */
  setExternallyPaused(paused: boolean): void {
    this.externallyPaused = paused;
    this.sound.setSuspended(paused || this.mode === 'paused');
    if (paused) {
      this.stopLoop();
    } else {
      this.startLoop();
    }
  }

  startLoop(): void {
    if (this.rafId !== null || this.externallyPaused) return;
    this.lastFrameMs = performance.now();
    this.rafId = window.requestAnimationFrame(this.loop);
  }

  stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  destroy(): void {
    this.stopLoop();
    this.sound.stopBgm();
    this.input.destroy();
  }

  private loop = (nowMs: number): void => {
    if (this.externallyPaused) {
      this.rafId = null;
      return;
    }
    const rawDt = (nowMs - this.lastFrameMs) / 1000;
    this.lastFrameMs = nowMs;
    // Clamp frame delta to avoid physics spikes after backgrounding
    const dt = Math.min(0.05, Math.max(0, rawDt));

    this.totalTime += dt;
    this.accumulator += dt;
    while (this.accumulator >= this.fixedDt) {
      this.step(this.fixedDt);
      this.accumulator -= this.fixedDt;
    }

    this.render();

    if (nowMs - this.lastHudPush > 90) {
      this.emitHudSnapshot();
      this.lastHudPush = nowMs;
    }

    this.rafId = window.requestAnimationFrame(this.loop);
  };

  private step(dt: number): void {
    this.input.tick(dt);
    const inp = this.input.sample();

    if (inp.mutePressed) {
      this.toggleMute();
    }
    if (inp.debugPressed) {
      this.debugOverlay = !this.debugOverlay;
    }

    if (this.mode === 'title') {
      if (inp.confirmPressed) {
        this.input.consumeJumpBuffer();
        this.startGame();
        return;
      }
      // Gentle living castle showcase behind title overlay
      this.camera.update(dt, 310 + Math.sin(this.totalTime * 0.25) * 90, GROUND_Y, 1);
      this.player.animName = 'idle';
      this.player.animTime += dt;
      return;
    }

    if (this.mode === 'paused') {
      if (inp.restartPressed) {
        this.input.consumeJumpBuffer();
        this.startGame();
        return;
      }
      if (inp.pausePressed || inp.confirmPressed || inp.meleePressed) {
        this.input.consumeJumpBuffer();
        this.togglePause();
        return;
      }
      this.particles.update(dt);
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.8);
      return;
    }

    if (this.mode === 'gameover' || this.mode === 'stageclear') {
      if (inp.confirmPressed) {
        this.input.consumeJumpBuffer();
        this.startGame();
        return;
      }
      this.particles.update(dt);
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.8);
      return;
    }

    if (inp.pausePressed) {
      this.togglePause();
      return;
    }

    if (inp.restartPressed) {
      this.toggleMute();
    }

    // Brief dramatic hitstop on transformation / beam burst
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.particles.update(dt * 0.35);
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.4);
      return;
    }

    this.elapsedSeconds += dt;
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.1);

    const minWorldX = this.bossTriggered ? BOSS_ARENA_LEFT : 0;
    const maxWorldX = this.bossTriggered ? BOSS_ARENA_RIGHT : STAGE_WIDTH;

    if (this.bossTriggered && this.gateClosedProgress < 1) {
      this.gateClosedProgress = Math.min(1, this.gateClosedProgress + dt * 3.4);
    }

    this.player.update(
      dt,
      inp,
      STAGE_PLATFORMS,
      minWorldX,
      maxWorldX,
      this.sound,
      this.particles,
      this.assets,
      () => this.firePlayerWeapon(),
      () => this.input.consumeJumpBuffer(),
      () => {
        this.camera.addShake(0.65);
        this.flashAlpha = 0.34;
        this.lastKilledByBeam = 0;
        this.input.rumble(520, 0.85, 0.65);
      },
    );

    // Trigger Boss Arena when crossing x = BOSS_TRIGGER_X
    if (!this.bossTriggered && this.player.x >= BOSS_TRIGGER_X) {
      this.triggerBossArena();
    }

    // Pitfall safety recovery in Zone 2 chasms (forgiving small HP penalty instead of instant death)
    if (this.player.y > 760) {
      this.player.x = this.player.lastSafeX;
      this.player.y = this.player.lastSafeY - 30;
      this.player.vx = 0;
      this.player.vy = -120;
      this.player.fuel = this.player.config.maxFuel;
      this.player.damage(1, -1, this.sound, this.particles);
      this.particles.spawnText(this.player.x, this.player.y - 96, 'RECOVERED', '#a8d8ff', 15, 0.9);
    }

    this.enemies.update(dt, this.player.x, this.player.y, this.projectiles, this.particles, this.totalTime);
    this.projectiles.update(dt, this.camera.x - 100, this.camera.x + this.camera.viewW + 100);
    this.pickups.update(dt, STAGE_PLATFORMS, this.player.x, this.player.y);
    this.particles.update(dt);

    // Handle active Hyperion Super Beam continuous obliteration!
    this.handleSuperBeamCollisions(dt);

    // Melee blade collisions
    this.handleMeleeCollisions();

    // Projectile collisions
    this.handleProjectileCollisions();

    // Player contact with enemies & pickups
    this.handlePlayerContacts();

    this.camera.update(dt, this.player.x, this.player.y, this.player.facing);

    // Defeat check
    if (this.player.hp <= 0) {
      this.mode = 'gameover';
      this.sound.setJetpackActive(false, false);
      this.emitHudSnapshot();
    }
  }

  private triggerBossArena(): void {
    this.bossTriggered = true;
    this.camera.lockArena(BOSS_ARENA_LEFT, BOSS_ARENA_RIGHT);
    this.camera.addShake(0.45);
    this.sound.setBossMode(true);
    this.enemies.awakenBoss(this.sound, this.particles);
  }

  private onTransformTriggered(): void {
    this.hitstopTimer = 0.08;
    this.flashAlpha = 0.58;
    this.camera.addShake(0.75);
    this.input.rumble(320, 0.75, 0.55);
    // Knock back nearby enemies dramatically during golden transformation shockwave
    for (const e of this.enemies.enemies) {
      if (e.dead || e.removed) continue;
      const dist = Math.hypot(e.x - this.player.x, e.y - this.player.y);
      if (dist < 280) {
        const dir = e.x >= this.player.x ? 1 : -1;
        this.enemies.damageEnemy(
          e,
          45,
          dir,
          this.sound,
          this.particles,
          (deadE, dropCore) => this.handleMobKilled(deadE, dropCore),
          this.player.powerCores,
          this.player.form === 'enhanced',
        );
      }
    }
  }

  private firePlayerWeapon(): void {
    const muzzle = this.player.getMuzzleWorldPos();
    const f = this.player.facing;

    if (this.player.form === 'normal') {
      this.sound.playNormalShot();
      this.projectiles.spawn({
        owner: 'player',
        kind: 'normal_bolt',
        x: muzzle.x,
        y: muzzle.y,
        vx: f * 760,
        vy: 0,
        radius: 8,
        damage: 24,
        life: 1.4,
        pierce: 1,
      });
      this.particles.spawnBurst(muzzle.x, muzzle.y, 4, '#7be8ff', 60, 180, 3, 0, 0.14);
    } else {
      // Enhanced Armor: heavy golden plasma lance + twin wing bolts!
      this.sound.playEnhancedShot();
      this.projectiles.spawn({
        owner: 'player',
        kind: 'enhanced_lance',
        x: muzzle.x + f * 4,
        y: muzzle.y,
        vx: f * 920,
        vy: 0,
        radius: 14,
        damage: 44,
        life: 1.35,
        pierce: 2,
      });
      for (const vy of [-82, 82]) {
        this.projectiles.spawn({
          owner: 'player',
          kind: 'enhanced_wing',
          x: muzzle.x - f * 12,
          y: muzzle.y + (vy < 0 ? -12 : 12),
          vx: f * 830,
          vy,
          radius: 7,
          damage: 16,
          life: 0.9,
          pierce: 1,
        });
      }
      this.particles.spawnBurst(muzzle.x, muzzle.y, 6, '#ffd966', 90, 240, 3.8, 0, 0.16);
      this.camera.addShake(0.08);
      this.input.rumble(45, 0.12, 0.25);
    }
  }

  private handleSuperBeamCollisions(dt: number): void {
    const beam = this.player.superBeam;
    if (beam.phase !== 'active') return;

    this.camera.setShakeFloor(0.42);
    beam.tickAccum += dt;
    const hitTick = beam.tickAccum >= 0.085;
    if (hitTick) {
      beam.tickAccum -= 0.085;
    }

    const bx = beam.facing === 1 ? beam.originX - 18 : beam.originX - beam.length;
    const beamRect: Rect = {
      x: bx,
      y: beam.originY - beam.height * 0.56,
      w: beam.length + 18,
      h: beam.height * 1.12,
    };

    // Vaporize enemy projectiles inside beam
    for (let i = this.projectiles.list.length - 1; i >= 0; i--) {
      const pr = this.projectiles.list[i];
      if (pr.owner === 'enemy') {
        const prRect: Rect = { x: pr.x - pr.radius, y: pr.y - pr.radius, w: pr.radius * 2, h: pr.radius * 2 };
        if (rectsOverlap(beamRect, prRect)) {
          this.particles.spawnBurst(pr.x, pr.y, 5, '#ffe88a', 60, 160, 3, 0, 0.2);
          this.projectiles.list.splice(i, 1);
        }
      }
    }

    // Break candelabra in beam path
    for (const c of this.candelabra) {
      if (c.broken) continue;
      const cr: Rect = { x: c.x - 16, y: c.y - 58, w: 32, h: 58 };
      if (rectsOverlap(beamRect, cr)) {
        this.breakCandelabra(c);
      }
    }

    // Obliterate EVERY non-boss mob in front of the character; heavy DPS on Boss!
    for (const e of this.enemies.enemies) {
      if (e.dead || e.removed) continue;
      if (!rectsOverlap(beamRect, getEnemyHitbox(e))) continue;

      const def = MONSTER_DEFS[e.type];
      if (!def.isBoss) {
        const killed = this.enemies.damageEnemy(
          e,
          9999,
          beam.facing,
          this.sound,
          this.particles,
          (deadE, dropCore) => this.handleMobKilled(deadE, dropCore),
          this.player.powerCores,
          true,
          true,
        );
        if (killed) {
          beam.killedThisBeam++;
          this.lastKilledByBeam = beam.killedThisBeam;
          if (beam.killedThisBeam >= 2) {
            this.particles.spawnText(
              e.x,
              e.y - 98,
              `OBLITERATED x${beam.killedThisBeam}!`,
              '#fff4a3',
              22,
              1.05,
            );
          }
        }
      } else if (hitTick) {
        this.enemies.damageEnemy(
          e,
          28,
          beam.facing,
          this.sound,
          this.particles,
          (deadE, dropCore) => this.handleMobKilled(deadE, dropCore),
          this.player.powerCores,
          true,
          true,
        );
      }
    }
  }

  private handleMeleeCollisions(): void {
    const meleeBox = this.player.getMeleeHitbox();
    if (!meleeBox) return;
    const enhanced = this.player.form === 'enhanced';

    // Slice enemy projectiles with melee blade!
    for (let i = this.projectiles.list.length - 1; i >= 0; i--) {
      const pr = this.projectiles.list[i];
      if (pr.owner === 'enemy') {
        const prRect: Rect = { x: pr.x - pr.radius, y: pr.y - pr.radius, w: pr.radius * 2, h: pr.radius * 2 };
        if (rectsOverlap(meleeBox, prRect)) {
          this.particles.spawnBurst(pr.x, pr.y, 7, enhanced ? '#ffe066' : '#7ae8ff', 70, 200, 3.5, 0, 0.22);
          this.projectiles.list.splice(i, 1);
          this.sound.playHit();
        }
      }
    }

    for (const c of this.candelabra) {
      if (c.broken) continue;
      if (rectsOverlap(meleeBox, { x: c.x - 16, y: c.y - 58, w: 32, h: 58 })) {
        this.breakCandelabra(c);
      }
    }

    for (const e of this.enemies.enemies) {
      if (e.dead || e.removed || this.player.meleeHitIds.has(e.id)) continue;
      if (rectsOverlap(meleeBox, getEnemyHitbox(e))) {
        this.player.meleeHitIds.add(e.id);
        this.camera.addShake(enhanced ? 0.25 : 0.14);
        this.enemies.damageEnemy(
          e,
          this.player.config.meleeDamage,
          this.player.facing,
          this.sound,
          this.particles,
          (deadE, dropCore) => this.handleMobKilled(deadE, dropCore),
          this.player.powerCores,
          enhanced,
        );
        if (enhanced && this.player.superBeam.phase === 'none') {
          this.player.superCharge = Math.min(100, this.player.superCharge + 7);
        }
      }
    }
  }

  private handleProjectileCollisions(): void {
    const pHit = this.player.getHitbox();

    for (let i = this.projectiles.list.length - 1; i >= 0; i--) {
      const pr = this.projectiles.list[i];
      const prRect: Rect = {
        x: pr.x - pr.radius,
        y: pr.y - pr.radius,
        w: pr.radius * 2,
        h: pr.radius * 2,
      };

      if (pr.owner === 'player') {
        let remove = false;
        // Candelabra
        for (const c of this.candelabra) {
          if (!c.broken && rectsOverlap(prRect, { x: c.x - 16, y: c.y - 58, w: 32, h: 58 })) {
            this.breakCandelabra(c);
            pr.pierce--;
            if (pr.pierce <= 0) {
              remove = true;
              break;
            }
          }
        }
        if (remove) {
          this.projectiles.list.splice(i, 1);
          continue;
        }

        // Enemies
        for (const e of this.enemies.enemies) {
          if (e.dead || e.removed || pr.hitIds.has(e.id)) continue;
          if (rectsOverlap(prRect, getEnemyHitbox(e))) {
            pr.hitIds.add(e.id);
            const dir = pr.vx >= 0 ? 1 : -1;
            this.enemies.damageEnemy(
              e,
              pr.damage,
              dir,
              this.sound,
              this.particles,
              (deadE, dropCore) => this.handleMobKilled(deadE, dropCore),
              this.player.powerCores,
              this.player.form === 'enhanced',
            );
            if (this.player.form === 'enhanced' && this.player.superBeam.phase === 'none') {
              this.player.superCharge = Math.min(100, this.player.superCharge + 3.5);
            }
            pr.pierce--;
            if (pr.pierce <= 0) {
              remove = true;
              break;
            }
          }
        }
        if (remove) {
          this.projectiles.list.splice(i, 1);
        }
      } else {
        // Enemy projectile hitting player
        if (rectsOverlap(prRect, pHit)) {
          const knockDir = pr.vx >= 0 ? 1 : -1;
          if (this.player.damage(pr.damage, knockDir, this.sound, this.particles)) {
            this.camera.addShake(0.32);
            this.input.rumble(150, 0.55, 0.35);
          }
          this.projectiles.list.splice(i, 1);
        }
      }
    }
  }

  private handlePlayerContacts(): void {
    const pHit = this.player.getHitbox();

    for (const e of this.enemies.enemies) {
      if (e.dead || e.removed || e.perched) continue;
      if (rectsOverlap(pHit, getEnemyHitbox(e))) {
        const def = MONSTER_DEFS[e.type];
        const knockDir = this.player.x >= e.x ? 1 : -1;
        if (this.player.damage(def.contactDamage, knockDir, this.sound, this.particles)) {
          this.camera.addShake(0.34);
          this.input.rumble(150, 0.55, 0.35);
        }
      }
    }

    for (let i = this.pickups.items.length - 1; i >= 0; i--) {
      const item = this.pickups.items[i];
      const itemRect: Rect = { x: item.x - 20, y: item.y - 20, w: 40, h: 40 };
      if (!rectsOverlap(pHit, itemRect)) continue;

      if (item.kind === 'power_core') {
        this.score += 250;
        this.player.collectPowerCore(this.particles, this.sound, () => {
          this.onTransformTriggered();
        });
      } else if (item.kind === 'health_vial') {
        if (this.player.hp < this.player.maxHp) {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
          this.sound.playOrbCollect(2);
          this.particles.spawnRing(this.player.x, this.player.y - 46, '#ff6b78', 88, 0.34);
          this.particles.spawnText(this.player.x, this.player.y - 88, '+1 HP', '#ff808e', 18, 0.95);
        } else {
          this.score += 150;
          this.sound.playOrbCollect(2);
          this.particles.spawnText(this.player.x, this.player.y - 88, 'HP FULL +150', '#ffe082', 16, 0.9);
        }
      } else if (item.kind === 'score_gem') {
        this.score += 100;
        this.sound.playCandelabraBreak();
        this.particles.spawnText(item.x, item.y - 24, '+100', '#7ce2ff', 14, 0.65);
      } else if (item.kind === 'boss_orb') {
        this.score += 5000;
        this.mode = 'stageclear';
        this.sound.setBossMode(false);
        this.sound.setJetpackActive(false, false);
        this.sound.playStageClear();
        this.particles.spawnRing(item.x, item.y, '#ffe88a', 320, 0.8);
      }

      this.pickups.items.splice(i, 1);
      this.emitHudSnapshot();
    }
  }

  private breakCandelabra(c: Candelabra): void {
    c.broken = true;
    this.sound.playCandelabraBreak();
    this.particles.spawnBurst(c.x, c.y - 34, 10, '#ffc766', 60, 170, 3.5, 220, 0.35);
    if (c.drop === 'power_core') {
      this.pickups.spawn('power_core', c.x, c.y - 28, (Math.random() - 0.5) * 60, -240);
    } else if (c.drop === 'health_vial') {
      this.pickups.spawn('health_vial', c.x, c.y - 28, 0, -220);
    } else {
      this.pickups.spawn('score_gem', c.x, c.y - 28, (Math.random() - 0.5) * 70, -200);
    }
  }

  private handleMobKilled(enemy: { type: keyof typeof MONSTER_DEFS; x: number; y: number }, dropCore: boolean): void {
    const def = MONSTER_DEFS[enemy.type];
    this.score += def.scoreValue;
    this.kills++;

    if (this.player.form === 'enhanced' && this.player.superBeam.phase === 'none') {
      this.player.superCharge = Math.min(100, this.player.superCharge + 14);
    }

    if (def.isBoss) {
      this.bossDefeated = true;
      this.flashAlpha = 0.65;
      this.camera.addShake(0.85);
      this.particles.spawnText(enemy.x, enemy.y - 160, 'VANQUISHED!', '#ffe58a', 30, 1.8);
      // Spawn iconic floating Stage Clear Magic Crystal Orb at arena center!
      this.pickups.spawn('boss_orb', 5560, 460, 0, -80);
    } else {
      // Independent random HP recovery tool drop on monster death
      const hpDropChance = this.player.hp < this.player.maxHp ? 0.38 : 0.22;
      const dropHp = Math.random() < hpDropChance;
      if (dropCore && dropHp) {
        this.pickups.spawn('power_core', enemy.x - 10, enemy.y - 36, -65, -260);
        this.pickups.spawn('health_vial', enemy.x + 10, enemy.y - 32, 65, -230);
      } else if (dropCore) {
        this.pickups.spawn('power_core', enemy.x, enemy.y - 36, (Math.random() - 0.5) * 75, -260);
      } else if (dropHp) {
        this.pickups.spawn('health_vial', enemy.x, enemy.y - 32, (Math.random() - 0.5) * 55, -225);
      }
    }
  }

  private buildHudSnapshot(): HudSnapshot {
    const boss = this.enemies.getBoss();
    const bossActive = Boolean(this.bossTriggered && boss && !boss.dead && !this.bossDefeated);
    return {
      mode: this.mode,
      form: this.player.form,
      hp: this.player.hp,
      displayHp: this.player.displayHp,
      maxHp: this.player.maxHp,
      fuel: this.player.fuel,
      maxFuel: this.player.config.maxFuel,
      powerCores: this.player.powerCores,
      coresNeeded: CORES_FOR_ENHANCED,
      superCharge: this.player.superCharge,
      superActive: this.player.superBeam.phase !== 'none',
      score: this.score,
      kills: this.kills,
      zoneName: getZoneName(this.player.x),
      bossActive,
      bossName: 'Dread Archon',
      bossHp: boss ? Math.max(0, boss.hp) : 0,
      bossMaxHp: boss ? boss.maxHp : 920,
      bossPhase: boss ? boss.phase : 1,
      muted: this.sound.isMuted(),
      debugOverlay: this.debugOverlay,
      transforming: this.player.transformTimer > 0,
      elapsedSeconds: this.elapsedSeconds,
      controlScheme: this.input.getControlScheme(),
      gamepadConnected: this.input.isGamepadConnected(),
      gamepadName: this.input.getGamepadName(),
      enhancedTimer: this.player.enhancedTimer,
      enhancedMaxDuration: ENHANCED_DURATION,
    };
  }

  private emitHudSnapshot(): void {
    this.onStateChange(this.buildHudSnapshot());
  }

  private render(): void {
    const ctx = this.ctx;
    const viewW = this.camera.viewW;
    const viewH = this.camera.viewH;
    const camX = this.camera.renderX;
    const camY = this.camera.renderY;

    ctx.clearRect(0, 0, viewW, viewH);

    // 1. Parallax gothic night sky, moon, mountains, cathedrals
    this.bg.renderSkyAndParallax(ctx, camX, camY, viewW, viewH, this.totalTime);

    // 2. World-space rendering
    ctx.save();
    ctx.translate(-camX, -camY);

    this.bg.renderWorldDecorBack(ctx, camX, viewW, this.totalTime);
    this.bg.renderPlatforms(ctx, STAGE_PLATFORMS, camX, viewW);
    this.bg.renderCandelabra(ctx, this.candelabra, camX, viewW, this.totalTime);

    // Pickups behind player
    this.pickups.render(ctx, this.totalTime);

    // Enemies
    for (const e of this.enemies.enemies) {
      if (e.removed) continue;
      if (e.x < camX - 180 || e.x > camX + viewW + 180) continue;
      drawEnemy(ctx, e, this.assets, this.totalTime);
    }

    // Enhanced Armor golden afterimages + Player
    this.particles.renderAfterimages(ctx);
    this.player.render(ctx, this.assets, this.totalTime);

    // Projectiles & Hyperion Super Beam
    this.projectiles.render(ctx, this.totalTime);
    this.projectiles.renderSuperBeam(ctx, this.player.superBeam, this.totalTime);

    // Particles & floating combat text
    this.particles.render(ctx);

    // Portcullis boss gate & drifting chasm mist in foreground
    this.bg.renderBossGateAndMist(ctx, camX, viewW, viewH, this.gateClosedProgress, this.totalTime);

    // Debug overlay (F2) for aligning upcoming monster sprite sheets
    if (this.debugOverlay) {
      this.hud.renderDebugOverlay(ctx, this.player, this.enemies.enemies);
    }

    ctx.restore();

    // 3. Dramatic golden screen flash during Transformation / Super Beam ignition
    if (this.flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(255, 240, 175, ${this.flashAlpha})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    // 4. Crisp Gothic HUD
    this.hud.render(ctx, this.buildHudSnapshot(), viewW, viewH, this.totalTime);
  }
}
