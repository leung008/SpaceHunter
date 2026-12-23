import type { SoundEngine } from '../audio/soundEngine';
import { MONSTER_DEFS } from '../data/monsterDefs';
import type { ParticleSystem } from '../engine/particles';
import { BOSS_ARENA_LEFT, BOSS_ARENA_RIGHT, GROUND_Y } from '../stage/stage1';
import type { EnemyAnimState, EnemySpawn, EnemyState, Rect } from '../types/game';
import type { ProjectileManager } from './projectiles';

function setAnimState(e: EnemyState, next: EnemyAnimState): void {
  if (e.animState !== next) {
    e.animState = next;
    e.animTime = 0;
  }
}

export function getEnemyHitbox(e: EnemyState): Rect {
  const hb = MONSTER_DEFS[e.type].hitbox;
  return {
    x: e.x - hb.w / 2,
    y: e.y + hb.offsetY - hb.h,
    w: hb.w,
    h: hb.h,
  };
}

export class EnemyManager {
  enemies: EnemyState[] = [];
  private nextId = 1;
  private mobsSincePowerDrop = 0;

  reset(spawns: EnemySpawn[]): void {
    this.enemies = spawns.map((s) => {
      const def = MONSTER_DEFS[s.type];
      return {
        id: this.nextId++,
        type: s.type,
        x: s.x,
        y: s.y,
        vx: 0,
        vy: 0,
        facing: s.facing ?? -1,
        hp: def.maxHp,
        maxHp: def.maxHp,
        animState: s.perched ? 'idle' : 'move',
        animTime: Math.random() * 2,
        stateTimer: 0,
        attackCooldown: 1.2 + Math.random() * 0.9,
        hurtFlash: 0,
        dead: false,
        deathTimer: 0,
        removed: false,
        patrolMinX: s.patrolMinX ?? s.x - 160,
        patrolMaxX: s.patrolMaxX ?? s.x + 160,
        baseY: s.y,
        perched: Boolean(s.perched),
        awake: !def.isBoss && !s.perched,
        phase: 1,
        attackIndex: 0,
        telegraph: 0,
        teleportAlpha: 1,
      };
    });
    this.mobsSincePowerDrop = 0;
  }

  getBoss(): EnemyState | undefined {
    return this.enemies.find((e) => e.type === 'dread_archon' && !e.removed);
  }

  awakenBoss(sound: SoundEngine, particles: ParticleSystem): void {
    const boss = this.getBoss();
    if (!boss || boss.awake) return;
    boss.awake = true;
    boss.attackCooldown = 1.1;
    sound.playBossRoar();
    particles.spawnRing(boss.x, boss.y - 82, '#ff4d4d', 220, 0.55);
    particles.spawnText(boss.x, boss.y - 185, 'DREAD ARCHON', '#ff9b7a', 26, 1.4);
  }

  damageEnemy(
    e: EnemyState,
    amount: number,
    knockDir: 1 | -1,
    sound: SoundEngine,
    particles: ParticleSystem,
    onMobKilled: (enemy: EnemyState, shouldDropPowerCore: boolean) => void,
    playerPowerCores: number,
    playerIsEnhanced: boolean,
    fromBeam = false,
  ): boolean {
    if (e.dead) return false;
    const def = MONSTER_DEFS[e.type];
    e.hp = Math.max(0, e.hp - amount);
    e.hurtFlash = 0.14;

    if (!def.isBoss && !fromBeam) {
      e.vx += knockDir * 120;
    }

    if (!fromBeam) {
      sound.playHit();
      particles.spawnBurst(e.x, e.y - def.hitbox.h * 0.5, 6, '#ffe6b5', 60, 170, 3.2, 120, 0.22);
      particles.spawnText(
        e.x + (Math.random() - 0.5) * 18,
        e.y - def.hitbox.h - 6,
        `${Math.round(amount)}`,
        '#fff2c9',
        14,
        0.55,
      );
    }

    // Dread Archon Phase 2 transition below 50% HP
    if (def.isBoss && e.phase === 1 && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
      e.phase = 2;
      sound.playBossRoar();
      particles.spawnRing(e.x, e.y - 86, '#a855f7', 260, 0.65);
      particles.spawnText(e.x, e.y - 188, 'ENRAGED PHASE II!', '#d8a6ff', 22, 1.3);
    }

    if (e.hp <= 0) {
      e.dead = true;
      setAnimState(e, 'death');
      e.deathTimer = 0;
      sound.playEnemyDeath();

      const burstColor = fromBeam ? '#ffdc61' : def.isBoss ? '#c084fc' : '#ff9c6e';
      particles.spawnBurst(
        e.x,
        e.y - def.hitbox.h * 0.5,
        def.isBoss ? 56 : fromBeam ? 24 : 18,
        burstColor,
        90,
        def.isBoss ? 390 : 280,
        def.isBoss ? 6.5 : 4.5,
        fromBeam ? -60 : 190,
        def.isBoss ? 0.9 : 0.48,
      );
      if (fromBeam || def.isBoss) {
        particles.spawnRing(e.x, e.y - def.hitbox.h * 0.5, burstColor, def.isBoss ? 250 : 110, 0.42);
      }

      // Smart random power-up drop chance + pity guarantee before reaching Enhanced Armor
      let dropCore = false;
      if (!def.isBoss) {
        if (!playerIsEnhanced && playerPowerCores < 3) {
          this.mobsSincePowerDrop++;
          const chance = 0.42 * def.powerDropWeight;
          if (Math.random() < chance || this.mobsSincePowerDrop >= 2) {
            dropCore = true;
            this.mobsSincePowerDrop = 0;
          }
        } else {
          // Occasional bonus core in Enhanced Armor (refills Super Beam + HP)
          if (Math.random() < 0.24 * def.powerDropWeight) {
            dropCore = true;
          }
        }
      }

      onMobKilled(e, dropCore);
      return true;
    }
    return false;
  }

  update(
    dt: number,
    playerX: number,
    playerY: number,
    projectiles: ProjectileManager,
    particles: ParticleSystem,
    time: number,
  ): void {
    for (const e of this.enemies) {
      if (e.removed) continue;
      e.animTime += dt;
      if (e.hurtFlash > 0) e.hurtFlash = Math.max(0, e.hurtFlash - dt);
      if (e.telegraph > 0) e.telegraph = Math.max(0, e.telegraph - dt);

      if (e.dead) {
        e.deathTimer += dt;
        const limit = e.type === 'dread_archon' ? 1.4 : 0.62;
        if (e.deathTimer >= limit) {
          e.removed = true;
        }
        continue;
      }

      const distX = playerX - e.x;
      const absDist = Math.abs(distX);

      // Pause distant mobs until approaching viewport
      if (e.type !== 'dread_archon' && absDist > 920) continue;

      switch (e.type) {
        case 'ghoul_stalker':
          this.updateGhoul(e, dt, distX, absDist);
          break;
        case 'crimson_bat':
          this.updateBat(e, dt, playerX, playerY, absDist, time);
          break;
        case 'bone_knight':
          this.updateBoneKnight(e, dt, distX, absDist, projectiles);
          break;
        case 'gargoyle_lancer':
          this.updateGargoyle(e, dt, playerX, playerY, absDist, time);
          break;
        case 'dread_archon':
          this.updateBoss(e, dt, playerX, projectiles, particles);
          break;
      }
    }
  }

  private updateGhoul(e: EnemyState, dt: number, distX: number, absDist: number): void {
    e.attackCooldown = Math.max(0, e.attackCooldown - dt);
    if (absDist < 340) {
      e.facing = distX >= 0 ? 1 : -1;
      const spd = absDist < 95 ? 165 : 108;
      e.vx += (e.facing * spd - e.vx) * Math.min(1, dt * 8);
      setAnimState(e, absDist < 95 ? 'attack' : 'move');
    } else {
      e.vx += (e.facing * 72 - e.vx) * Math.min(1, dt * 5);
      setAnimState(e, 'move');
      if (e.x <= e.patrolMinX) e.facing = 1;
      if (e.x >= e.patrolMaxX) e.facing = -1;
    }
    e.x = Math.max(e.patrolMinX - 40, Math.min(e.patrolMaxX + 40, e.x + e.vx * dt));
    e.y = GROUND_Y;
  }

  private updateBat(
    e: EnemyState,
    dt: number,
    playerX: number,
    playerY: number,
    absDist: number,
    time: number,
  ): void {
    if (absDist < 620) {
      e.facing = playerX >= e.x ? 1 : -1;
      const targetX = playerX - e.facing * 20;
      const targetY = playerY - 76 + Math.sin(time * 5 + e.id) * 56;
      const dx = targetX - e.x;
      const dy = targetY - e.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const spd = 148;
      e.vx += ((dx / len) * spd - e.vx) * Math.min(1, dt * 2.8);
      e.vy += ((dy / len) * spd - e.vy) * Math.min(1, dt * 3.2);
      e.x += e.vx * dt;
      e.y = Math.max(160, Math.min(GROUND_Y - 12, e.y + e.vy * dt));
      setAnimState(e, absDist < 190 ? 'attack' : 'move');
    } else {
      e.y = e.baseY + Math.sin(time * 3.4 + e.id) * 18;
      setAnimState(e, 'idle');
    }
  }

  private updateBoneKnight(
    e: EnemyState,
    dt: number,
    distX: number,
    absDist: number,
    projectiles: ProjectileManager,
  ): void {
    e.attackCooldown -= dt;
    if (absDist < 620) {
      e.facing = distX >= 0 ? 1 : -1;
    }

    if (e.telegraph > 0) {
      setAnimState(e, 'attack');
      e.vx *= Math.pow(0.05, dt);
      if (e.telegraph - dt <= 0) {
        // Throw spinning bone spear
        projectiles.spawn({
          owner: 'enemy',
          kind: 'bone_spear',
          x: e.x + e.facing * 24,
          y: e.y - 62,
          vx: e.facing * 350,
          vy: -20,
          radius: 11,
          damage: 14,
          life: 2.3,
          pierce: 1,
        });
      }
      e.x += e.vx * dt;
      return;
    }

    if (absDist < 540 && e.attackCooldown <= 0) {
      e.telegraph = 0.48;
      e.attackCooldown = 2.4 + Math.random() * 0.7;
      setAnimState(e, 'attack');
      return;
    }

    if (absDist < 420 && absDist > 150) {
      e.vx += (e.facing * 78 - e.vx) * Math.min(1, dt * 6);
      setAnimState(e, 'move');
    } else {
      e.vx += (e.facing * 52 - e.vx) * Math.min(1, dt * 4);
      if (e.x <= e.patrolMinX) e.facing = 1;
      if (e.x >= e.patrolMaxX) e.facing = -1;
      setAnimState(e, 'move');
    }
    e.x = Math.max(e.patrolMinX, Math.min(e.patrolMaxX, e.x + e.vx * dt));
    e.y = GROUND_Y;
  }

  private updateGargoyle(
    e: EnemyState,
    dt: number,
    playerX: number,
    playerY: number,
    absDist: number,
    time: number,
  ): void {
    if (e.perched) {
      setAnimState(e, 'idle');
      if (absDist < 460) {
        e.perched = false;
        e.awake = true;
        setAnimState(e, 'move');
      }
      return;
    }

    e.attackCooldown -= dt;
    e.facing = playerX >= e.x ? 1 : -1;

    if (e.stateTimer > 0) {
      // Dive attack
      e.stateTimer -= dt;
      e.x += e.vx * dt;
      e.y = Math.max(150, Math.min(GROUND_Y - 6, e.y + e.vy * dt));
      setAnimState(e, 'attack');
      return;
    }

    if (absDist < 540 && e.attackCooldown <= 0) {
      const dx = playerX - e.x;
      const dy = playerY - 48 - e.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      e.vx = (dx / d) * 320;
      e.vy = (dy / d) * 240;
      e.stateTimer = 0.65;
      e.attackCooldown = 2.6;
      setAnimState(e, 'attack');
      return;
    }

    const hoverY = Math.min(GROUND_Y - 120, playerY - 140) + Math.sin(time * 3.8 + e.id) * 28;
    const targetX = playerX - e.facing * 180;
    e.vx += ((targetX - e.x) * 1.4 - e.vx) * Math.min(1, dt * 3);
    e.vy += ((hoverY - e.y) * 2.2 - e.vy) * Math.min(1, dt * 3);
    e.x += Math.max(-180, Math.min(180, e.vx)) * dt;
    e.y = Math.max(170, Math.min(GROUND_Y - 60, e.y + Math.max(-150, Math.min(150, e.vy)) * dt));
    setAnimState(e, 'move');
  }

  private updateBoss(
    e: EnemyState,
    dt: number,
    playerX: number,
    projectiles: ProjectileManager,
    particles: ParticleSystem,
  ): void {
    if (!e.awake) {
      setAnimState(e, 'idle');
      e.y = GROUND_Y;
      return;
    }

    const p2 = e.phase === 2;
    e.attackCooldown -= dt;
    e.facing = playerX >= e.x ? 1 : -1;

    // Teleport fade recovery
    if (e.teleportAlpha < 1) {
      e.teleportAlpha = Math.min(1, e.teleportAlpha + dt * 2.6);
    }

    if (e.telegraph > 0) {
      e.telegraph -= dt;
      setAnimState(e, 'attack');
      if (e.telegraph <= 0) {
        const pattern = e.attackIndex % 3;
        e.attackIndex++;
        if (pattern === 0) {
          // Scythe Lunge + low dark shockwave
          e.vx = e.facing * (p2 ? 430 : 330);
          e.stateTimer = 0.52;
          projectiles.spawn({
            owner: 'enemy',
            kind: 'shockwave',
            x: e.x + e.facing * 42,
            y: GROUND_Y - 12,
            vx: e.facing * (p2 ? 410 : 330),
            vy: 0,
            radius: 22,
            damage: 20,
            life: 2.8,
            pierce: 1,
          });
        } else if (pattern === 1) {
          // Phantom Skull Barrage
          const count = p2 ? 5 : 3;
          for (let i = 0; i < count; i++) {
            const spread = (i - (count - 1) / 2) * 0.22;
            const ang = (e.facing === 1 ? 0 : Math.PI) + spread * (e.facing === 1 ? 1 : -1);
            projectiles.spawn({
              owner: 'enemy',
              kind: 'dark_skull',
              x: e.x + e.facing * 32,
              y: e.y - 96,
              vx: Math.cos(ang) * (p2 ? 360 : 300),
              vy: Math.sin(ang) * (p2 ? 360 : 300),
              radius: 14,
              damage: 18,
              life: 3.4,
              pierce: 1,
            });
          }
        } else {
          // Mist Teleport to opposite side of arena + twin ground shockwaves
          particles.spawnBurst(e.x, e.y - 80, 22, '#a855f7', 80, 260, 5, -40, 0.45);
          const toLeft = Math.abs(playerX - BOSS_ARENA_LEFT) > Math.abs(BOSS_ARENA_RIGHT - playerX);
          e.x = toLeft ? BOSS_ARENA_LEFT + 190 : BOSS_ARENA_RIGHT - 190;
          e.y = GROUND_Y;
          e.facing = playerX >= e.x ? 1 : -1;
          e.teleportAlpha = 0.2;
          particles.spawnRing(e.x, e.y - 80, '#c084fc', 180, 0.42);
          for (const dir of [-1, 1]) {
            projectiles.spawn({
              owner: 'enemy',
              kind: 'shockwave',
              x: e.x + dir * 32,
              y: GROUND_Y - 12,
              vx: dir * (p2 ? 370 : 290),
              vy: 0,
              radius: 22,
              damage: 18,
              life: 2.6,
              pierce: 1,
            });
          }
        }
        e.attackCooldown = p2 ? 1.55 : 2.15;
      }
      return;
    }

    if (e.stateTimer > 0) {
      e.stateTimer -= dt;
      e.x += e.vx * dt;
      e.vx *= Math.pow(0.18, dt);
      e.x = Math.max(BOSS_ARENA_LEFT + 70, Math.min(BOSS_ARENA_RIGHT - 70, e.x));
      return;
    }

    if (e.attackCooldown <= 0) {
      e.telegraph = p2 ? 0.42 : 0.56;
      setAnimState(e, 'attack');
      return;
    }

    // Stalk menacingly toward player
    const desiredDist = 260;
    const dx = playerX - e.x;
    if (Math.abs(dx) > desiredDist) {
      e.vx = Math.sign(dx) * (p2 ? 135 : 95);
      setAnimState(e, 'move');
    } else {
      e.vx *= Math.pow(0.1, dt);
      setAnimState(e, 'idle');
    }
    e.x = Math.max(BOSS_ARENA_LEFT + 70, Math.min(BOSS_ARENA_RIGHT - 70, e.x + e.vx * dt));
    e.y = GROUND_Y;
  }
}
