import { MONSTER_DEFS } from '../data/monsterDefs';
import { getEnemyHitbox } from '../entities/enemies';
import type { Player } from '../entities/player';
import type { EnemyState, HudSnapshot } from '../types/game';

export class HudRenderer {
  render(
    ctx: CanvasRenderingContext2D,
    snap: HudSnapshot,
    viewW: number,
    viewH: number,
    time: number,
  ): void {
    if (snap.mode === 'title') return;

    const enhanced = snap.form === 'enhanced';

    // Top-Left Castlevania Gothic HUD Panel
    ctx.save();
    ctx.fillStyle = 'rgba(10, 14, 22, 0.80)';
    ctx.strokeStyle = enhanced ? 'rgba(222, 178, 72, 0.85)' : 'rgba(130, 146, 170, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(18, 16, enhanced ? 356 : 326, enhanced ? 136 : 94, 6);
    ctx.fill();
    ctx.stroke();

    // Armor Crest Emblem
    const crestX = 50;
    const crestY = enhanced ? 76 : 56;
    ctx.fillStyle = enhanced ? '#452809' : '#2a1116';
    ctx.strokeStyle = enhanced ? '#f2c14e' : '#cc4b4b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(crestX, crestY - 22);
    ctx.lineTo(crestX + 19, crestY - 11);
    ctx.lineTo(crestX + 15, crestY + 14);
    ctx.lineTo(crestX, crestY + 23);
    ctx.lineTo(crestX - 15, crestY + 14);
    ctx.lineTo(crestX - 19, crestY - 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner crest gem
    ctx.fillStyle = enhanced ? '#ffe066' : '#52e3ff';
    ctx.beginPath();
    ctx.moveTo(crestX, crestY - 10);
    ctx.lineTo(crestX + 7, crestY);
    ctx.lineTo(crestX, crestY + 10);
    ctx.lineTo(crestX - 7, crestY);
    ctx.closePath();
    ctx.fill();

    // Armor label
    ctx.font = '700 12px "Cinzel", Georgia, serif';
    ctx.fillStyle = enhanced ? '#ffd866' : '#e0e6f0';
    ctx.fillText(enhanced ? 'ENHANCED ARMOR' : 'NORMAL ARMOR', 82, 36);

    // 3 Armor Core sockets next to label (or countdown badge when Enhanced)
    const socketStartX = enhanced ? 248 : 220;
    for (let i = 0; i < snap.coresNeeded; i++) {
      const sx = socketStartX + i * 24;
      const sy = 32;
      const filled = i < snap.powerCores || enhanced;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 8);
      ctx.lineTo(sx + 7, sy);
      ctx.lineTo(sx, sy + 8);
      ctx.lineTo(sx - 7, sy);
      ctx.closePath();
      if (filled) {
        ctx.fillStyle = enhanced ? '#ffe378' : '#ffd052';
        ctx.fill();
        ctx.strokeStyle = '#fff5cc';
      } else {
        ctx.fillStyle = 'rgba(20, 26, 38, 0.9)';
        ctx.fill();
        ctx.strokeStyle = '#6c7a8f';
      }
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Discrete 3-Segment HP Cells with smooth white drain trail & 1-HP danger pulse
    const barX = 82;
    const cellW = 62;
    const cellGap = 7;
    const cellH = 14;
    const lowHpPulse = snap.hp === 1 ? 0.72 + Math.sin(time * 10) * 0.28 : 1;

    for (let i = 0; i < snap.maxHp; i++) {
      const cx = barX + i * (cellW + cellGap);
      ctx.fillStyle = '#090c12';
      ctx.fillRect(cx, 46, cellW, cellH);

      // Delayed white drain trail inside lost segment
      const segDelay = Math.max(0, Math.min(1, snap.displayHp - i));
      if (segDelay > 0.01) {
        ctx.fillStyle = '#f2e8cf';
        ctx.fillRect(cx, 46, cellW * segDelay, cellH);
      }

      if (i < snap.hp) {
        ctx.save();
        ctx.globalAlpha = lowHpPulse;
        const hpGrad = ctx.createLinearGradient(cx, 46, cx + cellW, 60);
        hpGrad.addColorStop(0, '#9e1928');
        hpGrad.addColorStop(0.6, '#e63946');
        hpGrad.addColorStop(1, '#ff6b72');
        ctx.fillStyle = hpGrad;
        ctx.fillRect(cx + 1, 47, cellW - 2, cellH - 2);
        ctx.fillStyle = 'rgba(255, 235, 235, 0.26)';
        ctx.fillRect(cx + 2, 48, cellW - 4, 3);
        ctx.restore();
      }

      ctx.strokeStyle = i < snap.hp ? '#d4747d' : '#4e586b';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(cx, 46, cellW, cellH);
    }

    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillStyle = snap.hp === 1 ? '#ff8080' : '#f7f0e1';
    ctx.fillText(`HP ${Math.ceil(snap.hp)}/${snap.maxHp}`, barX + snap.maxHp * (cellW + cellGap) + 2, 57);

    // Jet Fuel Bar — physically wider when Enhanced Armor (2.5x longer flight time!)
    const fuelW = enhanced ? 228 : 138;
    const fuelRatio = Math.max(0, Math.min(1, snap.fuel / snap.maxFuel));
    ctx.fillStyle = '#090c12';
    ctx.fillRect(barX, 68, fuelW, 11);
    const fg = ctx.createLinearGradient(barX, 0, barX + fuelW, 0);
    if (enhanced) {
      fg.addColorStop(0, '#d98a1c');
      fg.addColorStop(1, '#ffe066');
    } else {
      fg.addColorStop(0, '#1e88b8');
      fg.addColorStop(1, '#5ee7ff');
    }
    ctx.fillStyle = fg;
    ctx.fillRect(barX, 68, fuelW * fuelRatio, 11);
    ctx.strokeStyle = enhanced ? '#a88432' : '#3a556e';
    ctx.strokeRect(barX, 68, fuelW, 11);
    ctx.fillStyle = enhanced ? '#ffe082' : '#a9eaff';
    ctx.fillText(`JET`, barX + fuelW + 8, 77);

    // Enhanced Armor Countdown Bar + Super Beam Meter
    if (enhanced) {
      const timeW = 200;
      const timeRatio = Math.max(
        0,
        Math.min(1, snap.enhancedMaxDuration > 0 ? snap.enhancedTimer / snap.enhancedMaxDuration : 0),
      );
      const expiring = snap.enhancedTimer <= 2.0;
      const warnPulse = expiring ? 0.65 + Math.sin(time * 16) * 0.35 : 1;

      ctx.fillStyle = '#090c12';
      ctx.fillRect(barX, 88, timeW, 12);
      ctx.save();
      ctx.globalAlpha = warnPulse;
      const tg = ctx.createLinearGradient(barX, 0, barX + timeW, 0);
      if (expiring) {
        tg.addColorStop(0, '#b82525');
        tg.addColorStop(1, '#ff9848');
      } else {
        tg.addColorStop(0, '#cc8418');
        tg.addColorStop(1, '#ffe47a');
      }
      ctx.fillStyle = tg;
      ctx.fillRect(barX, 88, timeW * timeRatio, 12);
      ctx.restore();
      ctx.strokeStyle = expiring ? '#ff6f59' : '#b89438';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(barX, 88, timeW, 12);

      ctx.font = '700 11px system-ui, sans-serif';
      ctx.fillStyle = expiring ? '#ff967a' : '#ffe38a';
      ctx.fillText(`TIME ${Math.max(0, snap.enhancedTimer).toFixed(1)}s`, barX + timeW + 8, 98);

      const superW = 200;
      const superRatio = Math.max(0, Math.min(1, snap.superCharge / 100));
      const ready = snap.superCharge >= 100 && !snap.superActive;
      const pulse = 0.72 + Math.sin(time * 9) * 0.28;

      ctx.fillStyle = '#090c12';
      ctx.fillRect(barX, 110, superW, 15);
      const sg = ctx.createLinearGradient(barX, 0, barX + superW, 0);
      sg.addColorStop(0, '#e67e22');
      sg.addColorStop(0.6, '#ffcf48');
      sg.addColorStop(1, '#fff6c2');
      ctx.fillStyle = sg;
      ctx.fillRect(barX, 110, superW * superRatio, 15);
      ctx.strokeStyle = ready ? `rgba(255, 240, 150, ${pulse})` : '#66522e';
      ctx.lineWidth = ready ? 2 : 1.2;
      ctx.strokeRect(barX, 110, superW, 15);

      ctx.font = '700 11px system-ui, sans-serif';
      ctx.fillStyle = ready ? '#fff3a8' : '#d6b66f';
      const beamKey = snap.controlScheme === 'gamepad' ? 'BEAM [Y/RB]' : 'BEAM [U/E]';
      ctx.fillText(
        snap.superActive ? 'FIRING!' : ready ? beamKey : `BEAM ${Math.floor(snap.superCharge)}%`,
        barX + superW + 8,
        121,
      );
    } else {
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.fillStyle = '#a8b4c9';
      ctx.fillText(`Collect ${snap.coresNeeded - snap.powerCores} more core${snap.coresNeeded - snap.powerCores === 1 ? '' : 's'} to evolve`, barX, 98);
    }

    // Top-Right Stage Info & Score
    ctx.fillStyle = 'rgba(10, 14, 22, 0.76)';
    ctx.strokeStyle = 'rgba(130, 146, 170, 0.48)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(viewW - 284, 16, 266, 72, 6);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'right';
    ctx.font = '700 13px "Cinzel", Georgia, serif';
    ctx.fillStyle = '#e8dfd1';
    ctx.fillText(`STAGE 1 · ${snap.zoneName.toUpperCase()}`, viewW - 32, 38);

    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = '#ffd670';
    ctx.fillText(`SCORE ${snap.score.toLocaleString()}`, viewW - 32, 60);
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillStyle = '#9aa8bf';
    const padTag = snap.gamepadConnected ? '  ·  PAD' : '';
    ctx.fillText(`KILLS ${snap.kills}  ·  ${snap.muted ? 'MUTED [M]' : 'AUDIO [M]'}${padTag}  ·  F2`, viewW - 32, 78);

    // Compact bottom-center control legend strip
    ctx.textAlign = 'center';
    ctx.font = '500 11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(218, 226, 240, 0.68)';
    const controls =
      snap.controlScheme === 'gamepad'
        ? enhanced
          ? 'L-Stick/D-Pad Move  ·  A Jump (Hold Fly)  ·  LT/LB Jet  ·  X/RT Shoot  ·  B Blade  ·  Y/RB SUPER BEAM  ·  Start Pause'
          : 'L-Stick/D-Pad Move  ·  A Jump (Hold Fly)  ·  LT/LB Jet  ·  X/RT Shoot  ·  B Blade  ·  Start Pause'
        : enhanced
          ? 'A/D Move  ·  Space/W Jump (Hold to Fly)  ·  J/Click Shoot  ·  K/R-Click Blade  ·  U/E/F SUPER BEAM  ·  P Pause'
          : 'A/D Move  ·  Space/W Jump (Hold to Fly)  ·  Shift Jet  ·  J/Click Shoot  ·  K/R-Click Blade  ·  P Pause';
    ctx.fillText(controls, viewW / 2, viewH - 12);

    // Boss HP Bar at bottom-center when fighting Dread Archon
    if (snap.bossActive && snap.bossHp > 0) {
      const bw = 540;
      const bx = (viewW - bw) / 2;
      const by = viewH - 58;
      ctx.fillStyle = 'rgba(10, 10, 16, 0.85)';
      ctx.strokeStyle = snap.bossPhase === 2 ? '#ff5952' : '#c9a056';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx - 14, by - 22, bw + 28, 44, 6);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.font = '700 13px "Cinzel", Georgia, serif';
      ctx.fillStyle = snap.bossPhase === 2 ? '#ff8e80' : '#f2dfc2';
      ctx.fillText(
        snap.bossPhase === 2 ? `${snap.bossName.toUpperCase()} — PHASE II` : snap.bossName.toUpperCase(),
        viewW / 2,
        by - 6,
      );

      ctx.fillStyle = '#120c10';
      ctx.fillRect(bx, by + 2, bw, 12);
      const ratio = Math.max(0, Math.min(1, snap.bossHp / snap.bossMaxHp));
      const bg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      bg.addColorStop(0, '#78111e');
      bg.addColorStop(0.65, '#d62839');
      bg.addColorStop(1, '#ff7b54');
      ctx.fillStyle = bg;
      ctx.fillRect(bx, by + 2, bw * ratio, 12);
    }

    ctx.restore();
  }

  /** Toggleable F2 debug overlay to align upcoming monster sprite sheets cleanly. */
  renderDebugOverlay(
    ctx: CanvasRenderingContext2D,
    player: Player,
    enemies: EnemyState[],
  ): void {
    ctx.save();
    ctx.font = '600 11px ui-monospace, monospace';

    // Player hitbox & foot anchor
    const phb = player.getHitbox();
    ctx.strokeStyle = 'rgba(70, 255, 160, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(phb.x, phb.y, phb.w, phb.h);
    this.drawCrosshair(ctx, player.x, player.y, '#46ffa0');
    const muzzle = player.getMuzzleWorldPos();
    ctx.fillStyle = '#ffec5c';
    ctx.beginPath();
    ctx.arc(muzzle.x, muzzle.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(8, 12, 20, 0.72)';
    const pLabel = `player [${player.form}] ${player.animName}`;
    ctx.fillRect(phb.x - 2, phb.y - 40, ctx.measureText(pLabel).width + 6, 15);
    ctx.fillStyle = '#a0ffd0';
    ctx.fillText(pLabel, phb.x + 1, phb.y - 29);

    // Enemy hitboxes, foot anchors, and MonsterDef type/state labels
    for (const e of enemies) {
      if (e.dead || e.removed) continue;
      const hb = getEnemyHitbox(e);
      const def = MONSTER_DEFS[e.type];
      const mapped = Boolean(def.spriteMapping);
      ctx.strokeStyle = mapped ? 'rgba(90, 210, 255, 0.9)' : 'rgba(255, 140, 80, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(hb.x, hb.y, hb.w, hb.h);
      this.drawCrosshair(ctx, e.x, e.y, '#ff4d4d');
      const eLabel = `${e.type} · ${e.animState} (${Math.ceil(e.hp)})`;
      const ly = hb.y - 8 - (e.id % 2) * 14;
      ctx.fillStyle = 'rgba(8, 12, 20, 0.72)';
      ctx.fillRect(hb.x - 2, ly - 11, ctx.measureText(eLabel).width + 6, 14);
      ctx.fillStyle = '#ffd6b0';
      ctx.fillText(eLabel, hb.x + 1, ly);
    }

    ctx.restore();
  }

  private drawCrosshair(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 7, y);
    ctx.lineTo(x + 7, y);
    ctx.moveTo(x, y - 7);
    ctx.lineTo(x, y + 7);
    ctx.stroke();
  }
}
