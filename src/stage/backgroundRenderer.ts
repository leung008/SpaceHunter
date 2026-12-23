import type { Candelabra, Platform } from '../types/game';
import { BOSS_GATE_X, GROUND_Y, STAGE_TORCHES } from './stage1';

export class BackgroundRenderer {
  renderSkyAndParallax(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
    time: number,
  ): void {
    // Deep midnight slate-blue Castlevania sky (no purple-on-dark cliché)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, viewH);
    skyGrad.addColorStop(0, '#070b14');
    skyGrad.addColorStop(0.45, '#10192b');
    skyGrad.addColorStop(0.82, '#1b2638');
    skyGrad.addColorStop(1, '#121821');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, viewW, viewH);

    // Subtle stars
    ctx.fillStyle = 'rgba(220, 232, 255, 0.72)';
    for (let i = 0; i < 64; i++) {
      const sx = ((i * 197 + 43) % (viewW + 240)) - (camX * 0.04) % (viewW + 240);
      const x = sx < -20 ? sx + viewW + 240 : sx;
      const sy = (i * 89 + 21) % 280;
      const tw = 0.45 + 0.55 * Math.sin(time * 2.2 + i * 1.7);
      ctx.globalAlpha = tw * 0.7;
      ctx.fillRect(x, sy, i % 5 === 0 ? 2.5 : 1.5, i % 5 === 0 ? 2.5 : 1.5);
    }
    ctx.globalAlpha = 1;

    // Large Pale Harvest Moon with mist halo
    const moonX = viewW * 0.74 - camX * 0.025;
    const moonY = 148 - camY * 0.05;
    const halo = ctx.createRadialGradient(moonX, moonY, 46, moonX, moonY, 260);
    halo.addColorStop(0, 'rgba(232, 236, 212, 0.34)');
    halo.addColorStop(0.35, 'rgba(155, 178, 204, 0.14)');
    halo.addColorStop(1, 'rgba(16, 25, 43, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 260, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ecead8';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 68, 0, Math.PI * 2);
    ctx.fill();
    // Subtle crater shading (separate paths so craters don't connect)
    ctx.fillStyle = 'rgba(152, 158, 168, 0.22)';
    ctx.beginPath();
    ctx.arc(moonX - 20, moonY - 14, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(moonX + 24, moonY + 12, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(moonX + 4, moonY + 26, 9, 0, Math.PI * 2);
    ctx.fill();

    // Parallax Layer 1: Distant jagged mountain range & castle spires
    this.drawMountainLayer(ctx, camX * 0.12, viewW, viewH, '#0d1522');

    // Parallax Layer 2: Distant gothic cathedral silhouettes & belfries
    this.drawCathedralSilhouettes(ctx, camX * 0.24, viewW, viewH);

    // Parallax Layer 3: Mid-ground ruined arches & viaduct columns
    this.drawMidgroundArches(ctx, camX * 0.45, viewW, viewH);

    // Low atmospheric drifting clouds across horizon
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 340 + time * 10 - camX * 0.18) % (viewW + 460)) - 200;
      const cy = 240 + (i % 3) * 48;
      const cw = 260 + (i % 2) * 110;
      const cg = ctx.createRadialGradient(cx, cy, 10, cx, cy, cw * 0.55);
      cg.addColorStop(0, 'rgba(102, 122, 152, 0.12)');
      cg.addColorStop(1, 'rgba(16, 24, 38, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw * 0.65, 36, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawMountainLayer(
    ctx: CanvasRenderingContext2D,
    scrollX: number,
    viewW: number,
    viewH: number,
    color: string,
  ): void {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, viewH);
    const step = 120;
    const startI = Math.floor(scrollX / step) - 1;
    const count = Math.ceil(viewW / step) + 3;
    for (let i = 0; i <= count; i++) {
      const idx = startI + i;
      const x = idx * step - scrollX;
      const ridge =
        Math.sin(idx * 1.13) * 58 + Math.cos(idx * 2.41) * 34 + 345;
      ctx.lineTo(x, ridge);
    }
    ctx.lineTo(viewW, viewH);
    ctx.closePath();
    ctx.fill();
  }

  private drawCathedralSilhouettes(
    ctx: CanvasRenderingContext2D,
    scrollX: number,
    viewW: number,
    viewH: number,
  ): void {
    const unit = 560;
    const start = Math.floor(scrollX / unit) - 1;
    const end = start + Math.ceil(viewW / unit) + 2;

    for (let i = start; i <= end; i++) {
      const bx = i * unit - scrollX;
      ctx.fillStyle = '#111a28';
      // Keep base wall
      ctx.fillRect(bx + 20, 380, 500, viewH - 380);

      // Tall central spire
      ctx.fillRect(bx + 170, 220, 96, 200);
      ctx.beginPath();
      ctx.moveTo(bx + 160, 220);
      ctx.lineTo(bx + 218, 108);
      ctx.lineTo(bx + 276, 220);
      ctx.closePath();
      ctx.fill();

      // Secondary belfry turret
      ctx.fillRect(bx + 360, 280, 74, 150);
      ctx.beginPath();
      ctx.moveTo(bx + 354, 280);
      ctx.lineTo(bx + 397, 196);
      ctx.lineTo(bx + 440, 280);
      ctx.closePath();
      ctx.fill();

      // Distant warm lit lancet windows
      ctx.fillStyle = 'rgba(214, 162, 86, 0.35)';
      ctx.fillRect(bx + 202, 260, 10, 34);
      ctx.fillRect(bx + 224, 260, 10, 34);
      ctx.fillRect(bx + 391, 314, 12, 28);
    }
  }

  private drawMidgroundArches(
    ctx: CanvasRenderingContext2D,
    scrollX: number,
    viewW: number,
    viewH: number,
  ): void {
    const unit = 320;
    const start = Math.floor(scrollX / unit) - 1;
    const end = start + Math.ceil(viewW / unit) + 2;

    for (let i = start; i <= end; i++) {
      const x = i * unit - scrollX;
      ctx.fillStyle = '#141b27';
      ctx.fillRect(x, 300, 42, viewH - 300);
      ctx.fillRect(x + 42, 300, unit - 42, 32);

      // Gothic pointed arch cutout spandrels
      ctx.fillStyle = '#141b27';
      ctx.beginPath();
      ctx.moveTo(x + 42, 332);
      ctx.lineTo(x + 128, 332);
      ctx.quadraticCurveTo(x + 64, 354, x + 42, 420);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(x + unit, 332);
      ctx.lineTo(x + unit - 86, 332);
      ctx.quadraticCurveTo(x + unit - 22, 354, x + unit, 420);
      ctx.closePath();
      ctx.fill();
    }
  }

  renderWorldDecorBack(
    ctx: CanvasRenderingContext2D,
    camX: number,
    viewW: number,
    time: number,
  ): void {
    // Zone 1 Gothic entrance battlement arch
    if (camX < 480) {
      ctx.fillStyle = '#1a202c';
      ctx.fillRect(0, 120, 74, GROUND_Y - 120);
      ctx.fillRect(0, 110, 210, 54);
      ctx.strokeStyle = '#364152';
      ctx.lineWidth = 2;
      ctx.strokeRect(0, 110, 210, 54);
    }

    // Zone 3: Grand Nave tall stained-glass lancet windows & moonlight shafts
    const windowXs = [3300, 3620, 3940, 4260, 4580];
    for (const wx of windowXs) {
      if (wx < camX - 240 || wx > camX + viewW + 240) continue;

      // Dark stone cathedral wall frame
      ctx.fillStyle = '#151b26';
      ctx.fillRect(wx - 70, 40, 140, GROUND_Y - 40);

      // Lancet window glass (deep slate-blue & amber lead tracery, Castlevania style)
      const wg = ctx.createLinearGradient(wx, 110, wx, 450);
      wg.addColorStop(0, '#5a82b5');
      wg.addColorStop(0.55, '#2b4363');
      wg.addColorStop(1, '#1a2638');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(wx - 42, 445);
      ctx.lineTo(wx - 42, 210);
      ctx.quadraticCurveTo(wx - 40, 130, wx, 96);
      ctx.quadraticCurveTo(wx + 40, 130, wx + 42, 210);
      ctx.lineTo(wx + 42, 445);
      ctx.closePath();
      ctx.fill();

      // Lead mullions + subtle amber diamond crest
      ctx.strokeStyle = '#10151e';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(wx, 96);
      ctx.lineTo(wx, 445);
      ctx.moveTo(wx - 42, 260);
      ctx.lineTo(wx + 42, 260);
      ctx.moveTo(wx - 42, 355);
      ctx.lineTo(wx + 42, 355);
      ctx.stroke();

      ctx.fillStyle = 'rgba(218, 168, 86, 0.55)';
      ctx.beginPath();
      ctx.moveTo(wx, 165);
      ctx.lineTo(wx + 18, 196);
      ctx.lineTo(wx, 227);
      ctx.lineTo(wx - 18, 196);
      ctx.closePath();
      ctx.fill();

      // Diagonal translucent moonlight shaft across the Nave
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const beamGrad = ctx.createLinearGradient(wx, 150, wx - 160, GROUND_Y);
      beamGrad.addColorStop(0, 'rgba(130, 175, 230, 0.14)');
      beamGrad.addColorStop(1, 'rgba(80, 120, 175, 0.01)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(wx - 36, 170);
      ctx.lineTo(wx + 36, 170);
      ctx.lineTo(wx - 90, GROUND_Y);
      ctx.lineTo(wx - 220, GROUND_Y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Swaying wrought-iron chandeliers in Zone 3 & Zone 4
    const chandelierXs = [3780, 4120, 5360, 5740];
    for (let i = 0; i < chandelierXs.length; i++) {
      const cx = chandelierXs[i];
      if (cx < camX - 180 || cx > camX + viewW + 180) continue;
      const sway = Math.sin(time * 1.1 + i * 2.1) * 0.035;
      ctx.save();
      ctx.translate(cx, 0);
      ctx.rotate(sway);
      ctx.strokeStyle = '#333b4a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 170);
      ctx.stroke();

      ctx.strokeStyle = '#8b6f47';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-64, 176);
      ctx.quadraticCurveTo(0, 198, 64, 176);
      ctx.stroke();

      for (const ox of [-56, -28, 0, 28, 56]) {
        const fy = 166 + (Math.abs(ox) === 56 ? -4 : Math.abs(ox) === 28 ? 2 : 5);
        ctx.fillStyle = '#d9cfb2';
        ctx.fillRect(ox - 3, fy, 6, 12);
        const flicker = Math.sin(time * 18 + ox + i) * 2;
        ctx.fillStyle = '#ffb84d';
        ctx.beginPath();
        ctx.ellipse(ox, fy - 5, 3.5, 6 + flicker * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Zone 4: Sanctum Boss Arena red banners & vaulted rose window
    if (camX + viewW > 4900) {
      const roseX = 5560;
      const roseY = 230;
      const roseGrad = ctx.createRadialGradient(roseX, roseY, 16, roseX, roseY, 128);
      roseGrad.addColorStop(0, 'rgba(205, 68, 72, 0.36)');
      roseGrad.addColorStop(0.6, 'rgba(92, 32, 46, 0.25)');
      roseGrad.addColorStop(1, 'rgba(18, 22, 34, 0)');
      ctx.fillStyle = roseGrad;
      ctx.beginPath();
      ctx.arc(roseX, roseY, 128, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#3a303b';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(roseX, roseY, 96, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(roseX, roseY);
        ctx.lineTo(roseX + Math.cos(a) * 96, roseY + Math.sin(a) * 96);
        ctx.stroke();
      }

      // Crimson sanctuary banners
      for (const bx of [5080, 5360, 5760, 6040]) {
        const wave = Math.sin(time * 2.2 + bx * 0.02) * 5;
        ctx.fillStyle = '#5c1824';
        ctx.beginPath();
        ctx.moveTo(bx - 22, 160);
        ctx.lineTo(bx + 22, 160);
        ctx.lineTo(bx + 22 + wave, 340);
        ctx.lineTo(bx + wave, 316);
        ctx.lineTo(bx - 22 + wave, 340);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#b48f52';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // Flickering gothic wall torches & ambient radial light
    for (let i = 0; i < STAGE_TORCHES.length; i++) {
      const t = STAGE_TORCHES[i];
      if (t.x < camX - t.radius || t.x > camX + viewW + t.radius) continue;
      const pulse = 0.88 + Math.sin(time * 11 + i * 2.7) * 0.12;
      const rg = ctx.createRadialGradient(t.x, t.y, 4, t.x, t.y, t.radius * pulse);
      if (t.tint === 'crimson') {
        rg.addColorStop(0, 'rgba(255, 110, 75, 0.25)');
        rg.addColorStop(1, 'rgba(180, 30, 40, 0)');
      } else if (t.tint === 'moon') {
        rg.addColorStop(0, 'rgba(140, 190, 240, 0.18)');
        rg.addColorStop(1, 'rgba(40, 70, 120, 0)');
      } else {
        rg.addColorStop(0, 'rgba(255, 178, 72, 0.25)');
        rg.addColorStop(1, 'rgba(200, 100, 20, 0)');
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.radius * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Iron sconce bracket
      ctx.fillStyle = '#2d333d';
      ctx.fillRect(t.x - 4, t.y + 4, 8, 22);
      ctx.fillRect(t.x - 10, t.y + 1, 20, 5);
      // Flame
      const fcol = t.tint === 'crimson' ? '#ff644a' : t.tint === 'moon' ? '#9fd3ff' : '#ffb84d';
      ctx.fillStyle = fcol;
      ctx.beginPath();
      ctx.ellipse(t.x, t.y - 6, 6, 11 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff6d6';
      ctx.beginPath();
      ctx.ellipse(t.x, t.y - 3, 3, 5 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  renderPlatforms(
    ctx: CanvasRenderingContext2D,
    platforms: Platform[],
    camX: number,
    viewW: number,
  ): void {
    for (const p of platforms) {
      if (p.x + p.w < camX - 40 || p.x > camX + viewW + 40) continue;

      if (p.kind === 'stone') {
        // Ashlar stone blocks with mortar lines and beveled highlights
        const g = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
        g.addColorStop(0, '#3a4250');
        g.addColorStop(0.14, '#272e3a');
        g.addColorStop(1, '#141820');
        ctx.fillStyle = g;
        ctx.fillRect(p.x, p.y, p.w, p.h);

        // Top cobblestone curb highlight
        ctx.fillStyle = '#505b6e';
        ctx.fillRect(p.x, p.y, p.w, 10);
        ctx.fillStyle = 'rgba(205, 222, 248, 0.22)';
        ctx.fillRect(p.x, p.y, p.w, 2);

        // Ashlar seams
        ctx.strokeStyle = 'rgba(10, 13, 18, 0.65)';
        ctx.lineWidth = 2;
        const startX = Math.max(p.x, Math.floor(camX / 64) * 64 - 64);
        const endX = Math.min(p.x + p.w, camX + viewW + 64);
        for (let row = 0; row < 4; row++) {
          const ry = p.y + 12 + row * 34;
          if (ry > p.y + p.h) break;
          ctx.beginPath();
          ctx.moveTo(startX, ry);
          ctx.lineTo(endX, ry);
          ctx.stroke();

          const off = (row % 2) * 32;
          for (let bx = startX - off; bx < endX; bx += 64) {
            if (bx >= p.x && bx <= p.x + p.w) {
              ctx.beginPath();
              ctx.moveTo(bx, ry);
              ctx.lineTo(bx, Math.min(p.y + p.h, ry + 34));
              ctx.stroke();
            }
          }
        }

        if (p.moss) {
          ctx.fillStyle = '#2d4b3b';
          for (let mx = startX; mx < endX - 24; mx += 72) {
            if (mx >= p.x && mx + 36 <= p.x + p.w) {
              ctx.fillRect(mx + 6, p.y, 26, 4);
              ctx.fillRect(mx + 14, p.y + 4, 10, 5);
            }
          }
        }
      } else {
        // Elevated gothic balcony / viaduct bridge / secret alcove
        if (p.railing) {
          ctx.strokeStyle = '#3c4554';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(p.x + 6, p.y - 24);
          ctx.lineTo(p.x + p.w - 6, p.y - 24);
          ctx.stroke();
          for (let rx = p.x + 12; rx < p.x + p.w - 8; rx += 22) {
            ctx.beginPath();
            ctx.moveTo(rx, p.y - 24);
            ctx.lineTo(rx, p.y);
            ctx.stroke();
          }
        }

        const lg = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
        lg.addColorStop(0, p.kind === 'alcove' ? '#6a6554' : '#4a5466');
        lg.addColorStop(1, '#1d222c');
        ctx.fillStyle = lg;
        ctx.fillRect(p.x, p.y, p.w, p.h);
        ctx.strokeStyle = '#0e1117';
        ctx.lineWidth = 2;
        ctx.strokeRect(p.x, p.y, p.w, p.h);

        // Ornamental bronze underside trim
        ctx.fillStyle = p.kind === 'alcove' ? '#c9a459' : '#6d7788';
        ctx.fillRect(p.x + 4, p.y + 2, p.w - 8, 3);
      }
    }
  }

  renderCandelabra(
    ctx: CanvasRenderingContext2D,
    items: Candelabra[],
    camX: number,
    viewW: number,
    time: number,
  ): void {
    for (const c of items) {
      if (c.broken) continue;
      if (c.x < camX - 60 || c.x > camX + viewW + 60) continue;

      ctx.save();
      ctx.translate(c.x, c.y);

      const h = c.kind === 'chalice' ? 40 : c.kind === 'wall' ? 44 : 58;
      // Brass stand
      ctx.fillStyle = c.kind === 'chalice' ? '#cfa455' : '#9c7c48';
      ctx.fillRect(-10, -6, 20, 6);
      ctx.fillRect(-3, -h + 10, 6, h - 14);
      if (c.kind !== 'chalice') {
        ctx.fillRect(-14, -h + 16, 28, 4);
      } else {
        ctx.beginPath();
        ctx.moveTo(-12, -h + 16);
        ctx.lineTo(12, -h + 16);
        ctx.lineTo(7, -h + 26);
        ctx.lineTo(-7, -h + 26);
        ctx.closePath();
        ctx.fill();
      }

      // Wax candles + pulsing flame
      const xs = c.kind === 'chalice' ? [0] : [-12, 0, 12];
      for (const ox of xs) {
        const cy = -h + 10 - (ox === 0 ? 6 : 2);
        ctx.fillStyle = '#e8dfc5';
        ctx.fillRect(ox - 2.5, cy, 5, 10);

        const glowColor =
          c.drop === 'power_core'
            ? 'rgba(255, 208, 70, 0.45)'
            : c.drop === 'health_vial'
              ? 'rgba(255, 80, 95, 0.42)'
              : 'rgba(255, 180, 70, 0.35)';
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = glowColor;
        ctx.beginPath();
        ctx.arc(ox, cy - 5, 13 + Math.sin(time * 12 + c.id) * 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = c.drop === 'health_vial' ? '#ff6472' : '#ffd166';
        ctx.beginPath();
        ctx.ellipse(ox, cy - 5, 3.5, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  renderBossGateAndMist(
    ctx: CanvasRenderingContext2D,
    camX: number,
    viewW: number,
    viewH: number,
    gateClosedProgress: number,
    time: number,
  ): void {
    // Ground chasm mist across Zone 2 chasms
    const mistAreas = [
      { x: 1750, w: 300 },
      { x: 2490, w: 330 },
    ];
    for (const m of mistAreas) {
      if (m.x + m.w < camX || m.x > camX + viewW) continue;
      const mg = ctx.createLinearGradient(0, GROUND_Y - 12, 0, viewH);
      mg.addColorStop(0, 'rgba(130, 152, 185, 0)');
      mg.addColorStop(0.45, 'rgba(115, 138, 170, 0.28)');
      mg.addColorStop(1, 'rgba(14, 22, 34, 0.92)');
      ctx.fillStyle = mg;
      ctx.fillRect(m.x, GROUND_Y - 12, m.w, viewH - GROUND_Y + 12);

      // Drifting fog crests
      ctx.fillStyle = 'rgba(195, 215, 240, 0.14)';
      for (let i = 0; i < 4; i++) {
        const fx = m.x + ((i * 85 + time * 26) % m.w);
        ctx.beginPath();
        ctx.ellipse(fx, GROUND_Y + 38 + (i % 2) * 14, 54, 16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Iron Portcullis Boss Gate at x = BOSS_GATE_X
    if (gateClosedProgress > 0.01 && BOSS_GATE_X > camX - 60 && BOSS_GATE_X < camX + viewW + 60) {
      const gateH = 380 * gateClosedProgress;
      const topY = GROUND_Y - 380;
      ctx.fillStyle = '#252a34';
      ctx.strokeStyle = '#0e1116';
      ctx.lineWidth = 2;
      for (let bx = BOSS_GATE_X - 16; bx <= BOSS_GATE_X + 16; bx += 16) {
        ctx.fillRect(bx - 4, topY, 8, gateH);
        ctx.strokeRect(bx - 4, topY, 8, gateH);
      }
      for (let ry = topY + 60; ry < topY + gateH; ry += 74) {
        ctx.fillRect(BOSS_GATE_X - 24, ry, 48, 8);
      }
      // Spikes at bottom
      ctx.fillStyle = '#6f7887';
      for (let bx = BOSS_GATE_X - 16; bx <= BOSS_GATE_X + 16; bx += 16) {
        ctx.beginPath();
        ctx.moveTo(bx - 4, topY + gateH);
        ctx.lineTo(bx + 4, topY + gateH);
        ctx.lineTo(bx, topY + gateH + 14);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
}
