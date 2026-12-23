import { MONSTER_DEFS } from '../data/monsterDefs';
import type { EnemyState } from '../types/game';
import { drawTintedSprite, type LoadedAssets } from './spriteLoader';

/**
 * Renders an enemy using its configured `spriteMapping` atlas if loaded;
 * otherwise draws cohesive Gothic Castlevania procedural art matched to the same
 * hitbox and anchor coordinates so future monster sheets drop in seamlessly.
 */
export function drawEnemy(
  ctx: CanvasRenderingContext2D,
  enemy: EnemyState,
  assets: LoadedAssets,
  time: number,
): void {
  const def = MONSTER_DEFS[enemy.type];
  const deathDuration = def.isBoss ? 1.4 : 0.62;
  const fadeStart = deathDuration * 0.6;
  const fadeAlpha = enemy.dead
    ? enemy.deathTimer <= fadeStart
      ? 1
      : Math.max(0, 1 - (enemy.deathTimer - fadeStart) / (deathDuration - fadeStart))
    : enemy.teleportAlpha;

  if (fadeAlpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha *= fadeAlpha;

  // Ground contact shadow (only for grounded enemies or boss near floor)
  if (enemy.type !== 'crimson_bat') {
    const shadowW = def.isBoss ? 48 : enemy.type === 'bone_knight' ? 28 : 22;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(enemy.x, enemy.y + 1, shadowW, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Try mapped external sprite sheet first (with Phase 2 override for bosses)
  const mappedSheet = assets.monsterSheets[enemy.type];
  const mapping = def.spriteMapping;
  const activeAnimSet =
    enemy.phase === 2 && mapping?.phase2Animations
      ? mapping.phase2Animations
      : mapping?.animations;
  const mappedAnim =
    activeAnimSet?.[enemy.animState] ??
    mapping?.animations[enemy.animState] ??
    activeAnimSet?.idle ??
    mapping?.animations.idle ??
    mapping?.animations.move;

  if (mappedSheet && mapping && mappedAnim && mappedAnim.frames.length > 0) {
    const frameIndex = mappedAnim.loop
      ? Math.floor(enemy.animTime * mappedAnim.fps) % mappedAnim.frames.length
      : Math.min(mappedAnim.frames.length - 1, Math.floor(enemy.animTime * mappedAnim.fps));
    const frame = mappedAnim.frames[frameIndex];
    const flipX = mapping.defaultFacingRight ? enemy.facing === -1 : enemy.facing === 1;

    ctx.translate(enemy.x, enemy.y);
    if (flipX) ctx.scale(-1, 1);

    const dw = frame.w * mapping.scale;
    const dh = frame.h * mapping.scale;
    const dx = -frame.anchorX * mapping.scale;
    const dy = -frame.anchorY * mapping.scale;

    drawTintedSprite(
      ctx,
      mappedSheet,
      frame.x,
      frame.y,
      frame.w,
      frame.h,
      dx,
      dy,
      dw,
      dh,
      '#fff4d2',
      enemy.hurtFlash > 0 ? Math.min(0.9, enemy.hurtFlash * 6) : 0,
    );
    ctx.restore();
    return;
  }

  // Procedural Gothic Castlevania art fallback (before monster sheet upload)
  ctx.translate(enemy.x, enemy.y);
  ctx.scale(enemy.facing, 1);

  if (enemy.hurtFlash > 0) {
    ctx.filter = 'brightness(2.1) contrast(1.2)';
  }

  switch (enemy.type) {
    case 'ghoul_stalker':
      drawGhoulStalker(ctx, enemy, time);
      break;
    case 'crimson_bat':
      drawCrimsonBat(ctx, enemy, time);
      break;
    case 'bone_knight':
      drawBoneKnight(ctx, enemy, time);
      break;
    case 'gargoyle_lancer':
      drawGargoyleLancer(ctx, enemy, time);
      break;
    case 'dread_archon':
      drawDreadArchon(ctx, enemy, time);
      break;
  }

  ctx.filter = 'none';
  ctx.restore();
}

function drawGhoulStalker(ctx: CanvasRenderingContext2D, e: EnemyState, time: number): void {
  const walk = e.animState === 'move' ? Math.sin(time * 9 + e.id) : 0;
  const lunge = e.animState === 'attack' ? 8 : 0;

  // Tattered lower legs
  ctx.strokeStyle = '#3d4f49';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, -24);
  ctx.lineTo(-10 - walk * 9, -2);
  ctx.moveTo(6, -24);
  ctx.lineTo(10 + walk * 9, -2);
  ctx.stroke();

  // Ragged gothic cloak coat
  const coatGrad = ctx.createLinearGradient(0, -60, 0, -14);
  coatGrad.addColorStop(0, '#3a4642');
  coatGrad.addColorStop(1, '#1d2424');
  ctx.fillStyle = coatGrad;
  ctx.beginPath();
  ctx.moveTo(-14, -54);
  ctx.lineTo(13 + lunge * 0.4, -54);
  ctx.lineTo(18 + walk * 4, -14);
  ctx.lineTo(6, -20);
  ctx.lineTo(-2, -11);
  ctx.lineTo(-11, -18);
  ctx.lineTo(-20 - walk * 4, -12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0e1312';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Exposed rib accents
  ctx.strokeStyle = '#a8b3a6';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-4 + lunge * 0.3, -47 + i * 6);
    ctx.lineTo(7 + lunge * 0.3, -46 + i * 6);
    ctx.stroke();
  }

  // Hunched ghoul head
  ctx.fillStyle = '#6c8077';
  ctx.beginPath();
  ctx.ellipse(5 + lunge * 0.6, -63, 12, 11, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#121817';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Wild jaw / fangs
  ctx.fillStyle = '#252d2b';
  ctx.beginPath();
  ctx.moveTo(6 + lunge * 0.6, -57);
  ctx.lineTo(16 + lunge * 0.6, -55);
  ctx.lineTo(13 + lunge * 0.6, -51);
  ctx.lineTo(4 + lunge * 0.6, -53);
  ctx.closePath();
  ctx.fill();

  // Glowing sickly amber-green eyes
  ctx.fillStyle = '#d4ff63';
  ctx.beginPath();
  ctx.arc(10 + lunge * 0.6, -65, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(190, 255, 80, 0.35)';
  ctx.beginPath();
  ctx.arc(10 + lunge * 0.6, -65, 6.5, 0, Math.PI * 2);
  ctx.fill();

  // Outstretched claw arm
  ctx.strokeStyle = '#6c8077';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(6, -46);
  ctx.lineTo(20 + lunge, -42 + walk * 3);
  ctx.stroke();
  ctx.strokeStyle = '#dce7de';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20 + lunge, -42 + walk * 3);
  ctx.lineTo(27 + lunge, -37 + walk * 3);
  ctx.moveTo(19 + lunge, -40 + walk * 3);
  ctx.lineTo(26 + lunge, -33 + walk * 3);
  ctx.stroke();
}

function drawCrimsonBat(ctx: CanvasRenderingContext2D, e: EnemyState, time: number): void {
  const flap = Math.sin(time * 16 + e.id * 1.3);
  const wingY = flap * 18;
  const cy = -32;

  // Back wing
  ctx.fillStyle = '#5a1622';
  ctx.strokeStyle = '#18080c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, cy);
  ctx.quadraticCurveTo(-20, cy - 22 + wingY * 0.7, -34, cy - 6 + wingY);
  ctx.quadraticCurveTo(-22, cy + 4 + wingY * 0.5, -14, cy + 6);
  ctx.quadraticCurveTo(-8, cy + 2, -4, cy + 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Body
  ctx.fillStyle = '#36131c';
  ctx.beginPath();
  ctx.ellipse(0, cy + 2, 11, 13, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Front wing
  ctx.fillStyle = '#801f2d';
  ctx.beginPath();
  ctx.moveTo(2, cy - 2);
  ctx.quadraticCurveTo(-10, cy - 26 + wingY, -24, cy - 12 + wingY * 1.1);
  ctx.quadraticCurveTo(-14, cy - 1 + wingY * 0.5, -6, cy + 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ears
  ctx.fillStyle = '#4f1924';
  ctx.beginPath();
  ctx.moveTo(2, cy - 9);
  ctx.lineTo(6, cy - 22);
  ctx.lineTo(10, cy - 8);
  ctx.closePath();
  ctx.fill();

  // Crimson eyes
  ctx.fillStyle = '#ff5964';
  ctx.beginPath();
  ctx.arc(6, cy - 2, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 70, 85, 0.45)';
  ctx.beginPath();
  ctx.arc(6, cy - 2, 6, 0, Math.PI * 2);
  ctx.fill();
}

function drawBoneKnight(ctx: CanvasRenderingContext2D, e: EnemyState, time: number): void {
  const walk = e.animState === 'move' ? Math.sin(time * 7 + e.id) : 0;
  const raise = e.telegraph > 0 || e.animState === 'attack' ? 1 : 0;

  // Tattered crimson cape
  ctx.fillStyle = '#5c1824';
  ctx.beginPath();
  ctx.moveTo(-8, -74);
  ctx.quadraticCurveTo(-28 - walk * 5, -45, -24 + Math.sin(time * 5 + e.id) * 4, -8);
  ctx.lineTo(-4, -18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1b070a';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Armored greaves
  ctx.strokeStyle = '#6f7989';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-7, -34);
  ctx.lineTo(-9 - walk * 8, -3);
  ctx.moveTo(7, -34);
  ctx.lineTo(9 + walk * 8, -3);
  ctx.stroke();

  // Dark iron cuirass
  const armGrad = ctx.createLinearGradient(-16, -78, 16, -30);
  armGrad.addColorStop(0, '#5a6373');
  armGrad.addColorStop(0.5, '#313742');
  armGrad.addColorStop(1, '#1d2129');
  ctx.fillStyle = armGrad;
  ctx.beginPath();
  ctx.roundRect(-16, -76, 32, 44, 6);
  ctx.fill();
  ctx.strokeStyle = '#0f1117';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Aged bronze trim
  ctx.strokeStyle = '#a88a58';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-14, -64);
  ctx.lineTo(14, -64);
  ctx.moveTo(0, -76);
  ctx.lineTo(0, -34);
  ctx.stroke();

  // Pauldrons
  ctx.fillStyle = '#4c5566';
  ctx.beginPath();
  ctx.arc(-15, -69, 9, Math.PI, 0);
  ctx.arc(15, -69, 9, Math.PI, 0);
  ctx.fill();
  ctx.stroke();

  // Skull helm
  ctx.fillStyle = '#d9d2bf';
  ctx.beginPath();
  ctx.ellipse(2, -87, 11, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1d1c19';
  ctx.stroke();

  // Crowned iron helm crest
  ctx.fillStyle = '#424957';
  ctx.beginPath();
  ctx.moveTo(-10, -88);
  ctx.lineTo(-4, -104);
  ctx.lineTo(3, -97);
  ctx.lineTo(10, -102);
  ctx.lineTo(12, -88);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing red eyes
  ctx.fillStyle = '#ff4d4d';
  ctx.fillRect(3, -89, 4, 3);
  ctx.fillRect(9, -89, 3, 3);

  // Shield on front side
  ctx.fillStyle = '#333a47';
  ctx.strokeStyle = '#b4945e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(10, -68);
  ctx.lineTo(25, -62);
  ctx.lineTo(22, -36);
  ctx.lineTo(10, -28);
  ctx.lineTo(4, -40);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bone spear
  const angle = raise ? -0.35 : 0.12;
  ctx.save();
  ctx.translate(4, raise ? -70 : -56);
  ctx.rotate(angle);
  ctx.strokeStyle = '#e5dcc5';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(32, 0);
  ctx.stroke();
  // Spearhead
  ctx.fillStyle = raise ? '#ff9f5a' : '#cfd6de';
  ctx.beginPath();
  ctx.moveTo(30, -5);
  ctx.lineTo(46, 0);
  ctx.lineTo(30, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawGargoyleLancer(ctx: CanvasRenderingContext2D, e: EnemyState, time: number): void {
  const hover = e.perched ? 0 : Math.sin(time * 9 + e.id) * 6;
  const wingFlap = e.perched ? -0.6 : Math.sin(time * 12 + e.id) * 0.45;
  const stoneTint = e.perched ? '#6b727a' : '#4e5b6e';
  const accent = e.perched ? '#8e96a0' : '#ff6b4a';

  ctx.save();
  ctx.translate(0, hover);

  // Large bat-like stone wings
  ctx.save();
  ctx.translate(-8, -56);
  ctx.rotate(wingFlap);
  ctx.fillStyle = e.perched ? '#4b5159' : '#2f3a4a';
  ctx.strokeStyle = '#12161d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-34, -30);
  ctx.lineTo(-42, -6);
  ctx.lineTo(-26, -2);
  ctx.lineTo(-30, 14);
  ctx.lineTo(-10, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Legs
  ctx.strokeStyle = stoneTint;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-6, -30);
  ctx.lineTo(-12, -4);
  ctx.moveTo(7, -30);
  ctx.lineTo(10, -8);
  ctx.stroke();

  // Muscular gargoyle torso
  ctx.fillStyle = stoneTint;
  ctx.beginPath();
  ctx.moveTo(-14, -70);
  ctx.lineTo(14, -70);
  ctx.lineTo(10, -30);
  ctx.lineTo(-10, -30);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#10151c';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Horned head
  ctx.fillStyle = stoneTint;
  ctx.beginPath();
  ctx.arc(4, -80, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2d333d';
  ctx.beginPath();
  ctx.moveTo(-2, -88);
  ctx.lineTo(-10, -106);
  ctx.lineTo(4, -90);
  ctx.moveTo(6, -89);
  ctx.lineTo(12, -104);
  ctx.lineTo(12, -86);
  ctx.fill();

  // Eyes glow when awakened
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(9, -81, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Glowing gothic lance
  ctx.strokeStyle = '#9aa5b5';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-12, -46);
  ctx.lineTo(40, -32);
  ctx.stroke();
  ctx.fillStyle = e.perched ? '#7f8996' : '#ff9452';
  ctx.beginPath();
  ctx.moveTo(36, -39);
  ctx.lineTo(54, -28);
  ctx.lineTo(34, -26);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawDreadArchon(ctx: CanvasRenderingContext2D, e: EnemyState, time: number): void {
  const floatY = Math.sin(time * 3.4) * 7;
  const p2 = e.phase === 2;
  const cloakWave = Math.sin(time * 5.2) * 10;
  const attackSwing = e.animState === 'attack' ? Math.sin(Math.min(1, e.animTime * 4) * Math.PI) : 0;

  ctx.save();
  ctx.translate(0, floatY);

  // Dark aura halo
  const auraGrad = ctx.createRadialGradient(0, -82, 18, 0, -82, p2 ? 98 : 78);
  auraGrad.addColorStop(0, p2 ? 'rgba(220, 40, 50, 0.32)' : 'rgba(190, 60, 75, 0.16)');
  auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.arc(0, -82, p2 ? 98 : 78, 0, Math.PI * 2);
  ctx.fill();

  // Orbiting ancient runes
  for (let i = 0; i < (p2 ? 5 : 3); i++) {
    const a = time * (p2 ? 2.4 : 1.3) + (i * Math.PI * 2) / (p2 ? 5 : 3);
    const rx = Math.cos(a) * 56;
    const ry = -84 + Math.sin(a) * 28;
    ctx.fillStyle = p2 ? '#ff6a4d' : '#d89b52';
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(a);
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }

  // Sweeping gothic crimson cloak
  const cloakGrad = ctx.createLinearGradient(0, -135, 0, 0);
  cloakGrad.addColorStop(0, p2 ? '#781422' : '#4f121d');
  cloakGrad.addColorStop(1, '#14080d');
  ctx.fillStyle = cloakGrad;
  ctx.beginPath();
  ctx.moveTo(-26, -124);
  ctx.lineTo(26, -124);
  ctx.quadraticCurveTo(40 + cloakWave * 0.4, -60, 46 + cloakWave * 0.7, -8);
  ctx.lineTo(18, -22);
  ctx.lineTo(0, -6);
  ctx.lineTo(-22, -20);
  ctx.lineTo(-50 + cloakWave * 0.8, -6);
  ctx.quadraticCurveTo(-40, -62, -26, -124);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#190609';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Heavy iron & brass armor torso
  const torsoGrad = ctx.createLinearGradient(-22, -126, 22, -52);
  torsoGrad.addColorStop(0, '#444b59');
  torsoGrad.addColorStop(0.5, '#252a33');
  torsoGrad.addColorStop(1, '#14171f');
  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.moveTo(-24, -120);
  ctx.lineTo(24, -120);
  ctx.lineTo(16, -54);
  ctx.lineTo(-16, -54);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#c49d56';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Spiked pauldrons
  for (const dir of [-1, 1]) {
    ctx.fillStyle = '#313745';
    ctx.beginPath();
    ctx.moveTo(dir * 16, -120);
    ctx.lineTo(dir * 38, -128);
    ctx.lineTo(dir * 34, -104);
    ctx.lineTo(dir * 18, -104);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c49d56';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Crowned horned helm
  ctx.fillStyle = '#20242d';
  ctx.beginPath();
  ctx.ellipse(2, -135, 16, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c49d56';
  ctx.stroke();

  // Great horns
  ctx.fillStyle = '#e0d6c1';
  ctx.beginPath();
  ctx.moveTo(-10, -142);
  ctx.quadraticCurveTo(-30, -158, -22, -176);
  ctx.quadraticCurveTo(-12, -158, -4, -148);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(12, -142);
  ctx.quadraticCurveTo(32, -158, 24, -176);
  ctx.quadraticCurveTo(14, -158, 6, -148);
  ctx.closePath();
  ctx.fill();

  // Blazing visor eyes
  ctx.fillStyle = p2 ? '#ff3b30' : '#ffb84d';
  ctx.fillRect(1, -138, 6, 4);
  ctx.fillRect(10, -138, 5, 4);
  ctx.fillStyle = p2 ? 'rgba(255,60,40,0.45)' : 'rgba(255,180,70,0.35)';
  ctx.beginPath();
  ctx.arc(8, -136, 12, 0, Math.PI * 2);
  ctx.fill();

  // Dread Scythe
  ctx.save();
  ctx.translate(16, -88);
  ctx.rotate(-0.4 + attackSwing * 1.45 - (e.telegraph > 0 ? 0.55 : 0));
  ctx.strokeStyle = '#5c4b3c';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-48, 22);
  ctx.lineTo(54, -46);
  ctx.stroke();

  // Crescent energy scythe blade
  const bladeGrad = ctx.createLinearGradient(25, -75, 78, -10);
  bladeGrad.addColorStop(0, '#fff2de');
  bladeGrad.addColorStop(0.35, p2 ? '#ff4242' : '#d8dde8');
  bladeGrad.addColorStop(1, p2 ? '#8f1120' : '#637185');
  ctx.fillStyle = bladeGrad;
  ctx.beginPath();
  ctx.moveTo(46, -44);
  ctx.quadraticCurveTo(90, -28, 86, 26);
  ctx.quadraticCurveTo(66, -14, 34, -30);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = p2 ? '#ff8b78' : '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}
