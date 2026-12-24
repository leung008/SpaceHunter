import { PLAYER_ATLAS, drawTintedSprite, type LoadedAssets } from '../assets/spriteLoader';
import type { SoundEngine } from '../audio/soundEngine';
import type { InputState } from '../engine/input';
import type { ParticleSystem } from '../engine/particles';
import { GROUND_Y, STAGE_WIDTH } from '../stage/stage1';
import type { ArmorForm, Platform, PlayerAnimName, Rect } from '../types/game';

export const PLAYER_SCALE = 0.635;
export const CORES_FOR_ENHANCED = 3;
export const MAX_PLAYER_HP = 3;
export const ENHANCED_DURATION = 8.0;

export interface PlayerStatsConfig {
  maxFuel: number;
  fuelRechargeRate: number;
  flySpeedX: number;
  flyLift: number;
  fireCooldown: number;
  meleeCooldown: number;
  meleeDamage: number;
  meleeReach: number;
}

export const ARMOR_CONFIG: Record<ArmorForm, PlayerStatsConfig> = {
  normal: {
    maxFuel: 1.35, // Short-term jet flight
    fuelRechargeRate: 1.15,
    flySpeedX: 315,
    flyLift: 600,
    fireCooldown: 0.21,
    meleeCooldown: 0.36,
    meleeDamage: 35,
    meleeReach: 78,
  },
  enhanced: {
    maxFuel: 3.4, // 2.5x longer flying time in Enhanced Armor!
    fuelRechargeRate: 1.95,
    flySpeedX: 415,
    flyLift: 680,
    fireCooldown: 0.145,
    meleeCooldown: 0.3,
    meleeDamage: 68,
    meleeReach: 108,
  },
};

export interface SuperBeamState {
  phase: 'none' | 'charge' | 'active';
  timer: number;
  facing: 1 | -1;
  originX: number;
  originY: number;
  length: number;
  height: number;
  tickAccum: number;
  killedThisBeam: number;
}

export class Player {
  x = 180;
  y = GROUND_Y;
  vx = 0;
  vy = 0;
  facing: 1 | -1 = 1;

  readonly width = 34;
  readonly height = 82;

  form: ArmorForm = 'normal';
  hp = MAX_PLAYER_HP;
  displayHp = MAX_PLAYER_HP;
  maxHp = MAX_PLAYER_HP;

  fuel = ARMOR_CONFIG.normal.maxFuel;
  powerCores = 0;
  superCharge = 0; // 0..100; jumps to 100 on Enhanced Armor transformation!
  enhancedTimer = 0;

  grounded = true;
  coyoteTimer = 0;
  airTime = 0;
  flying = false;
  dropThroughTimer = 0;
  lastSafeX = 180;
  lastSafeY = GROUND_Y;

  animName: PlayerAnimName = 'idle';
  animTime = 0;
  shootAnimTimer = 0;
  fireCooldown = 0;
  meleeTimer = 0;
  meleeCooldown = 0;
  meleeHitIds = new Set<number>();

  invulnTimer = 0;
  hurtTimer = 0;
  transformTimer = 0;
  transformTotal = 0.55;
  afterimageTimer = 0;

  superBeam: SuperBeamState = {
    phase: 'none',
    timer: 0,
    facing: 1,
    originX: 0,
    originY: 0,
    length: 1320,
    height: 112,
    tickAccum: 0,
    killedThisBeam: 0,
  };

  reset(): void {
    this.x = 180;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.form = 'normal';
    this.hp = MAX_PLAYER_HP;
    this.displayHp = MAX_PLAYER_HP;
    this.maxHp = MAX_PLAYER_HP;
    this.fuel = ARMOR_CONFIG.normal.maxFuel;
    this.powerCores = 0;
    this.superCharge = 0;
    this.enhancedTimer = 0;
    this.grounded = true;
    this.coyoteTimer = 0;
    this.airTime = 0;
    this.flying = false;
    this.dropThroughTimer = 0;
    this.lastSafeX = 180;
    this.lastSafeY = GROUND_Y;
    this.animName = 'idle';
    this.animTime = 0;
    this.shootAnimTimer = 0;
    this.fireCooldown = 0;
    this.meleeTimer = 0;
    this.meleeCooldown = 0;
    this.meleeHitIds.clear();
    this.invulnTimer = 0;
    this.hurtTimer = 0;
    this.transformTimer = 0;
    this.afterimageTimer = 0;
    this.superBeam = {
      phase: 'none',
      timer: 0,
      facing: 1,
      originX: 0,
      originY: 0,
      length: 1320,
      height: 112,
      tickAccum: 0,
      killedThisBeam: 0,
    };
  }

  get config(): PlayerStatsConfig {
    return ARMOR_CONFIG[this.form];
  }

  getHitbox(): Rect {
    return {
      x: this.x - this.width / 2,
      y: this.y - this.height,
      w: this.width,
      h: this.height,
    };
  }

  getMeleeHitbox(): Rect | null {
    if (this.meleeTimer <= 0 || this.meleeTimer > 0.24 || this.meleeTimer < 0.05) {
      return null;
    }
    const reach = this.config.meleeReach;
    return {
      x: this.facing === 1 ? this.x - 4 : this.x - reach + 4,
      y: this.y - this.height - 6,
      w: reach,
      h: this.height + 10,
    };
  }

  getMuzzleWorldPos(): { x: number; y: number } {
    const atlas = PLAYER_ATLAS[this.form];
    const isFly = this.animName === 'fly';
    const ox = (isFly ? atlas.muzzleOffset.flyX : atlas.muzzleOffset.standX) * PLAYER_SCALE;
    const oy = (isFly ? atlas.muzzleOffset.flyY : atlas.muzzleOffset.standY) * PLAYER_SCALE;
    return {
      x: this.x + this.facing * ox,
      y: this.y + oy,
    };
  }

  collectPowerCore(
    particles: ParticleSystem,
    sound: SoundEngine,
    onTransformStart: () => void,
  ): void {
    if (this.form === 'normal') {
      this.powerCores = Math.min(CORES_FOR_ENHANCED, this.powerCores + 1);
      sound.playOrbCollect(this.powerCores);

      if (this.powerCores >= CORES_FOR_ENHANCED) {
        this.startEnhancedTransformation(particles, sound, onTransformStart);
      } else {
        particles.spawnText(
          this.x,
          this.y - 96,
          `ARMOR CORE ${this.powerCores}/${CORES_FOR_ENHANCED}`,
          '#ffd66b',
          18,
          1.1,
        );
        particles.spawnRing(this.x, this.y - 46, '#ffd15c', 95, 0.35);
      }
    } else {
      // Bonus core in Enhanced Armor: refill Super Beam (strict 8s timer & HP unaffected)
      this.superCharge = Math.min(100, this.superCharge + 40);
      sound.playOrbCollect(3);
      particles.spawnText(this.x, this.y - 96, '+40% SUPER', '#ffe07a', 17, 1.0);
      particles.spawnRing(this.x, this.y - 46, '#ffe07a', 110, 0.38);
    }
  }

  startEnhancedTransformation(
    particles: ParticleSystem,
    sound: SoundEngine,
    onTransformStart: () => void,
  ): void {
    this.powerCores = CORES_FOR_ENHANCED;
    this.form = 'enhanced';
    this.enhancedTimer = ENHANCED_DURATION;
    this.fuel = ARMOR_CONFIG.enhanced.maxFuel;
    this.superCharge = 100; // Immediately ready to unleash the Super Beam!
    this.transformTimer = this.transformTotal;
    this.invulnTimer = 1.65;
    this.vx = 0;
    this.vy = -120;
    this.flying = false;
    this.animName = 'idle';
    this.animTime = 0;

    sound.playTransformFanfare();
    particles.spawnRing(this.x, this.y - 52, '#ffe88a', 260, 0.6);
    particles.spawnRing(this.x, this.y - 52, '#ffae38', 180, 0.48);
    particles.spawnBurst(this.x, this.y - 52, 42, '#ffe074', 120, 440, 6, -40, 0.65);
    particles.spawnText(this.x, this.y - 122, `ENHANCED ARMOR! (${ENHANCED_DURATION}s)`, '#ffe680', 24, 1.5);
    particles.spawnText(this.x, this.y - 94, 'SUPER BEAM READY', '#ffd052', 16, 1.6);
    onTransformStart();
  }

  revertToNormalArmor(particles: ParticleSystem, sound: SoundEngine): void {
    this.form = 'normal';
    this.enhancedTimer = 0;
    this.powerCores = 0;
    this.superCharge = 0;
    this.fuel = Math.min(this.fuel, ARMOR_CONFIG.normal.maxFuel);
    sound.playRevertToNormal();
    particles.spawnRing(this.x, this.y - 48, '#5ee7ff', 145, 0.45);
    particles.spawnBurst(this.x, this.y - 48, 22, '#7ce8ff', 80, 220, 4, -20, 0.42);
    particles.spawnText(this.x, this.y - 102, 'NORMAL ARMOR', '#7ce8ff', 20, 1.2);
  }

  tryStartSuperBeam(sound: SoundEngine, particles: ParticleSystem): boolean {
    if (this.form !== 'enhanced') return false;
    if (this.superCharge < 100) return false;
    if (this.superBeam.phase !== 'none') return false;
    if (this.transformTimer > 0) return false;

    this.superCharge = 0;
    this.superBeam = {
      phase: 'charge',
      timer: 0.22,
      facing: this.facing,
      originX: 0,
      originY: 0,
      length: 1320,
      height: 112,
      tickAccum: 0,
      killedThisBeam: 0,
    };
    this.invulnTimer = Math.max(this.invulnTimer, 1.25);
    this.animName = 'shoot';
    this.animTime = 0;
    this.vx *= 0.25;
    this.vy = 0;
    this.flying = false;

    sound.playSuperBeamCharge();
    const muzzle = this.getMuzzleWorldPos();
    particles.spawnRing(muzzle.x, muzzle.y, '#fff2b2', 110, 0.22);
    particles.spawnText(this.x, this.y - 118, 'HYPERION BEAM!', '#fff1a6', 24, 1.1);
    return true;
  }

  damage(_amount: number, knockDir: 1 | -1, sound: SoundEngine, particles: ParticleSystem): boolean {
    if (this.invulnTimer > 0 || this.transformTimer > 0 || this.superBeam.phase !== 'none') {
      return false;
    }
    this.hp = Math.max(0, this.hp - 1);
    this.invulnTimer = 1.25;
    this.hurtTimer = 0.18;
    this.vx = knockDir * 220;
    this.vy = -210;
    this.grounded = false;
    this.flying = false;
    sound.playPlayerHurt();
    particles.spawnBurst(this.x, this.y - 46, 16, '#ff6157', 80, 240, 4.5, 280, 0.35);
    particles.spawnText(this.x, this.y - 90, '-1 HP', '#ff7066', 18, 0.75);
    return true;
  }

  update(
    dt: number,
    input: InputState,
    platforms: Platform[],
    minWorldX: number,
    maxWorldX: number,
    sound: SoundEngine,
    particles: ParticleSystem,
    assets: LoadedAssets,
    onShoot: () => void,
    onConsumeJump: () => void,
    onSuperFire: () => void,
  ): void {
    // Smooth delayed damage trail for the 3-segment HP gauge
    if (this.displayHp > this.hp) {
      this.displayHp = Math.max(this.hp, this.displayHp - dt * 2.5);
    } else {
      this.displayHp = this.hp;
    }

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.meleeCooldown > 0) this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);
    if (this.meleeTimer > 0) this.meleeTimer = Math.max(0, this.meleeTimer - dt);
    if (this.shootAnimTimer > 0) this.shootAnimTimer = Math.max(0, this.shootAnimTimer - dt);
    if (this.dropThroughTimer > 0) this.dropThroughTimer = Math.max(0, this.dropThroughTimer - dt);

    // Passive slow Super Beam recharge & 8-second countdown in Enhanced Armor
    if (this.form === 'enhanced') {
      if (this.superBeam.phase === 'none' && this.superCharge < 100) {
        this.superCharge = Math.min(100, this.superCharge + dt * 5.8);
      }
      if (this.transformTimer <= 0) {
        this.enhancedTimer = Math.max(0, this.enhancedTimer - dt);
        if (this.enhancedTimer <= 0 && this.superBeam.phase === 'none') {
          this.revertToNormalArmor(particles, sound);
        }
      }
    }

    // Transformation cinematic lock
    if (this.transformTimer > 0) {
      this.transformTimer = Math.max(0, this.transformTimer - dt);
      this.vy = Math.min(this.vy + 400 * dt, 0);
      this.y += this.vy * dt;
      if (Math.random() < 0.7) {
        particles.spawn({
          x: this.x + (Math.random() - 0.5) * 64,
          y: this.y - Math.random() * 10,
          vx: (Math.random() - 0.5) * 35,
          vy: -160 - Math.random() * 200,
          size: 4 + Math.random() * 4,
          color: Math.random() > 0.35 ? '#ffe378' : '#ffffff',
          life: 0.35,
        });
      }
      sound.setJetpackActive(false, true);
      this.animTime += dt;
      return;
    }

    // Super Beam state machine (locks player in iconic blaster stance)
    if (this.superBeam.phase !== 'none') {
      sound.setJetpackActive(false, true);
      this.facing = this.superBeam.facing;
      this.animName = 'shoot';
      const muzzle = this.getMuzzleWorldPos();
      this.superBeam.originX = muzzle.x;
      this.superBeam.originY = muzzle.y;
      this.superBeam.timer -= dt;

      if (this.superBeam.phase === 'charge') {
        this.animTime = 0.05;
        // Converging golden plasma energy particles toward blaster tip
        for (let i = 0; i < 3; i++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 42 + Math.random() * 44;
          particles.spawn({
            x: muzzle.x + Math.cos(ang) * dist,
            y: muzzle.y + Math.sin(ang) * dist,
            vx: -Math.cos(ang) * 260,
            vy: -Math.sin(ang) * 260,
            size: 4.5,
            color: i === 0 ? '#ffffff' : '#ffd859',
            life: 0.16,
          });
        }
        if (this.superBeam.timer <= 0) {
          this.superBeam.phase = 'active';
          this.superBeam.timer = 0.96;
          this.superBeam.tickAccum = 0;
          this.animTime = 0.16;
          sound.playSuperBeamFire();
          particles.spawnRing(muzzle.x, muzzle.y, '#fff5bf', 180, 0.3);
          onSuperFire();
        }
      } else if (this.superBeam.phase === 'active') {
        // Hold peak muzzle flash frame on Row 5 (frame 3)
        this.animTime = 0.165;
        // Slight heroic recoil sparks
        if (Math.random() < 0.85) {
          const bx = muzzle.x + this.facing * (Math.random() * 980);
          particles.spawn({
            x: bx,
            y: muzzle.y + (Math.random() - 0.5) * 90,
            vx: this.facing * (120 + Math.random() * 200),
            vy: (Math.random() - 0.5) * 180,
            size: 3.5 + Math.random() * 4,
            color: Math.random() > 0.4 ? '#fff4b0' : '#ffaa2b',
            life: 0.22,
          });
        }
        if (this.superBeam.timer <= 0) {
          this.superBeam.phase = 'none';
          this.animTime = 0;
        }
      }
      return;
    }

    // Trigger Super Beam if requested & ready
    if (input.superPressed && this.tryStartSuperBeam(sound, particles)) {
      return;
    }

    const cfg = this.config;
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (moveDir !== 0 && this.hurtTimer <= 0 && this.meleeTimer <= 0.12) {
      this.facing = moveDir as 1 | -1;
    }

    // Horizontal acceleration
    const moveSpeed = this.flying ? cfg.flySpeedX : this.form === 'enhanced' ? 320 : 280;
    if (this.hurtTimer <= 0) {
      const targetVx = moveDir * moveSpeed;
      const accel = this.grounded ? 2600 : this.flying ? 1750 : 1450;
      if (this.vx < targetVx) {
        this.vx = Math.min(targetVx, this.vx + accel * dt);
      } else if (this.vx > targetVx) {
        this.vx = Math.max(targetVx, this.vx - accel * dt);
      }
    }

    // Coyote timer
    if (this.grounded) {
      this.coyoteTimer = 0.1;
      this.airTime = 0;
      this.fuel = Math.min(cfg.maxFuel, this.fuel + cfg.fuelRechargeRate * dt);
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      this.airTime += dt;
    }

    // Drop through one-way platforms
    if (this.grounded && input.down && input.jumpPressed) {
      this.dropThroughTimer = 0.22;
      this.grounded = false;
      this.y += 4;
      this.vy = 90;
      onConsumeJump();
    } else if (input.jumpPressed && this.coyoteTimer > 0) {
      // Snappy jump takeoff
      this.vy = this.form === 'enhanced' ? -585 : -545;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.flying = false;
      sound.playJump();
      onConsumeJump();
      particles.spawnBurst(
        this.x,
        this.y - 4,
        7,
        this.form === 'enhanced' ? '#ffda6b' : '#7ae8ff',
        40,
        120,
        3.5,
        100,
        0.24,
      );
    }

    // Jetpack flight (hold Jump after 0.16s airborne OR press/hold Shift/L anytime with fuel!)
    const wantsFly =
      (input.flyHeld && this.fuel > 0.04) ||
      (!this.grounded && input.jumpHeld && this.airTime > 0.16 && this.fuel > 0.04);

    if (wantsFly && this.hurtTimer <= 0) {
      this.flying = true;
      this.grounded = false;
      this.fuel = Math.max(0, this.fuel - dt);

      // Gentle upward lift / hover cap
      const maxClimb = this.form === 'enhanced' ? -275 : -225;
      if (input.jumpHeld || input.flyHeld) {
        this.vy -= cfg.flyLift * dt;
        if (this.vy < maxClimb) {
          this.vy = maxClimb;
        }
      }
      // Also prevent sinking fast while horizontal jetting
      if (moveDir !== 0 && !input.down && this.vy > 40) {
        this.vy = Math.max(40, this.vy - 950 * dt);
      }

      // Thruster flame particles
      if (Math.random() < 0.85) {
        const col = this.form === 'enhanced' ? '#ffd659' : '#6ce7ff';
        const col2 = this.form === 'enhanced' ? '#ff932b' : '#ffffff';
        particles.spawn({
          x: this.x - this.facing * 18 + (Math.random() - 0.5) * 8,
          y: this.y - 34 + (Math.random() - 0.5) * 14,
          vx: -this.facing * (120 + Math.random() * 140) + (Math.random() - 0.5) * 30,
          vy: 70 + Math.random() * 110,
          size: this.form === 'enhanced' ? 6 : 4.5,
          color: Math.random() > 0.35 ? col : col2,
          life: 0.22,
          gravity: -20,
        });
      }
    } else {
      this.flying = false;
    }

    sound.setJetpackActive(this.flying, this.form === 'enhanced');

    // Variable jump height cut when releasing jump early
    if (!this.flying && !input.jumpHeld && this.vy < -240) {
      this.vy += 1200 * dt;
    }

    // Gravity
    const gravity = this.flying ? 260 : 1280;
    this.vy = Math.min(760, this.vy + gravity * dt);

    // Move & resolve platform collisions
    const prevY = this.y;
    this.x += this.vx * dt;
    this.x = Math.max(minWorldX + 24, Math.min(Math.min(maxWorldX, STAGE_WIDTH) - 24, this.x));
    this.y += this.vy * dt;

    this.grounded = false;
    for (const p of platforms) {
      if (this.x + this.width * 0.42 <= p.x || this.x - this.width * 0.42 >= p.x + p.w) {
        continue;
      }
      if (p.oneWay && this.dropThroughTimer > 0) continue;
      if (this.vy >= 0 && prevY <= p.y + 10 && this.y >= p.y) {
        this.y = p.y;
        this.vy = 0;
        this.grounded = true;
        if (p.kind === 'stone') {
          this.lastSafeX = this.x;
          this.lastSafeY = p.y;
        }
        break;
      }
    }

    // Clamp ceiling height so player stays inside cathedral view
    if (this.y < 102) {
      this.y = 102;
      if (this.vy < 0) this.vy = 0;
    }

    // Combat actions: Energy Blade Melee & Blaster Gun
    if (input.meleePressed && this.meleeCooldown <= 0) {
      this.meleeTimer = 0.3;
      this.meleeCooldown = cfg.meleeCooldown;
      this.meleeHitIds.clear();
      this.shootAnimTimer = 0;
      this.animName = 'melee';
      this.animTime = 0;
      sound.playMeleeSlash(this.form === 'enhanced');
    } else if ((input.shootHeld || input.shootPressed) && this.fireCooldown <= 0 && this.meleeTimer <= 0.08) {
      this.fireCooldown = cfg.fireCooldown;
      this.shootAnimTimer = 0.24;
      onShoot();
    }

    // Animation selection
    let nextAnim: PlayerAnimName = 'idle';
    if (this.meleeTimer > 0) {
      nextAnim = 'melee';
    } else if (this.flying) {
      nextAnim = Math.abs(this.vx) > 95 ? 'fly' : 'jump';
    } else if (!this.grounded) {
      nextAnim = 'jump';
    } else if (this.shootAnimTimer > 0 && Math.abs(this.vx) < 40) {
      nextAnim = 'shoot';
    } else if (Math.abs(this.vx) > 35) {
      nextAnim = 'run';
    } else if (this.shootAnimTimer > 0) {
      nextAnim = 'shoot';
    }

    if (nextAnim !== this.animName) {
      this.animName = nextAnim;
      this.animTime = 0;
    } else {
      this.animTime += dt;
    }

    // Golden winged afterimages while flying/dashing in Enhanced Armor
    if (this.form === 'enhanced' && (this.flying || Math.abs(this.vx) > 290)) {
      this.afterimageTimer -= dt;
      if (this.afterimageTimer <= 0) {
        this.afterimageTimer = 0.055;
        const img = assets.playerSheets[this.form];
        const anim = PLAYER_ATLAS[this.form].animations[this.animName];
        if (img && anim.frames.length > 0) {
          const fi = Math.floor(this.animTime * anim.fps) % anim.frames.length;
          const f = anim.frames[fi];
          particles.spawnAfterimage({
            img,
            sx: f.x,
            sy: f.y,
            sw: f.w,
            sh: f.h,
            x: this.x,
            y: this.y,
            anchorX: f.anchorX,
            anchorY: f.anchorY,
            scale: PLAYER_SCALE,
            facing: this.facing,
            life: 0.22,
            tint: '#ffd659',
          });
        }
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, assets: LoadedAssets, time: number): void {
    const img = assets.playerSheets[this.form];
    const atlas = PLAYER_ATLAS[this.form];
    const anim = atlas.animations[this.animName];

    // Blink briefly during post-hit invulnerability (never during transform/beam)
    if (
      this.invulnTimer > 0 &&
      this.transformTimer <= 0 &&
      this.superBeam.phase === 'none' &&
      Math.floor(time * 18) % 2 === 0
    ) {
      ctx.save();
      ctx.globalAlpha = 0.55;
    } else {
      ctx.save();
    }

    // Ground contact shadow
    if (this.grounded) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(this.x, this.y + 1, 22, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle golden ambient aura when Enhanced Armor is active
    if (this.form === 'enhanced') {
      const auraR = this.transformTimer > 0 ? 115 : this.superBeam.phase !== 'none' ? 88 : 58;
      const ag = ctx.createRadialGradient(this.x, this.y - 48, 8, this.x, this.y - 48, auraR);
      ag.addColorStop(0, this.transformTimer > 0 ? 'rgba(255, 240, 150, 0.55)' : 'rgba(255, 200, 68, 0.22)');
      ag.addColorStop(1, 'rgba(255, 160, 20, 0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(this.x, this.y - 48, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (img && anim.frames.length > 0) {
      const frameIndex = anim.loop
        ? Math.floor(this.animTime * anim.fps) % anim.frames.length
        : Math.min(anim.frames.length - 1, Math.floor(this.animTime * anim.fps));
      const f = anim.frames[frameIndex];

      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.scale(this.facing, 1);

      const dx = -f.anchorX * PLAYER_SCALE;
      const dy = -f.anchorY * PLAYER_SCALE;
      const dw = f.w * PLAYER_SCALE;
      const dh = f.h * PLAYER_SCALE;

      let tintColor = '#ffffff';
      let tintAlpha = 0;
      if (this.transformTimer > 0) {
        tintColor = '#fff1a8';
        tintAlpha = Math.sin((this.transformTimer / this.transformTotal) * Math.PI) * 0.85;
      } else if (this.hurtTimer > 0) {
        tintColor = '#ff9898';
        tintAlpha = 0.72;
      }

      drawTintedSprite(ctx, img, f.x, f.y, f.w, f.h, dx, dy, dw, dh, tintColor, tintAlpha);
      ctx.restore();
    } else {
      // Fallback block only while sheet finishes loading
      ctx.fillStyle = this.form === 'enhanced' ? '#e8b63a' : '#c93c3c';
      ctx.fillRect(this.x - 16, this.y - 80, 32, 80);
    }

    ctx.restore();

    // Diegetic mini fuel gauge beneath player ONLY while airborne/flying or recharging
    if (this.flying || this.fuel < this.config.maxFuel - 0.02) {
      const ratio = Math.max(0, Math.min(1, this.fuel / this.config.maxFuel));
      const barW = this.form === 'enhanced' ? 58 : 42;
      const barH = 5;
      const bx = this.x - barW / 2;
      const by = this.y + 10;
      ctx.fillStyle = 'rgba(8, 12, 20, 0.82)';
      ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
      ctx.fillStyle =
        this.form === 'enhanced'
          ? ratio > 0.25
            ? '#ffd354'
            : '#ff8a38'
          : ratio > 0.25
            ? '#52e3ff'
            : '#ff7058';
      ctx.fillRect(bx, by, barW * ratio, barH);
    }
  }
}
