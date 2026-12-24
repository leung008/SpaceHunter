import type { Pickup, PickupKind, Platform } from '../types/game';

export class PickupManager {
  items: Pickup[] = [];
  private nextId = 1;

  clear(): void {
    this.items.length = 0;
  }

  spawn(kind: PickupKind, x: number, y: number, vx = 0, vy = -170): void {
    this.items.push({
      id: this.nextId++,
      kind,
      x,
      y,
      vx,
      vy,
      life: kind === 'boss_orb' ? 9999 : 22,
      bobPhase: Math.random() * Math.PI * 2,
      grounded: false,
    });
  }

  update(dt: number, platforms: Platform[], playerX: number, playerY: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      item.bobPhase += dt * 4.2;
      if (item.kind !== 'boss_orb') {
        item.life -= dt;
        if (item.life <= 0) {
          this.items.splice(i, 1);
          continue;
        }
      }

      // Gentle magnetism toward player when close
      const dx = playerX - item.x;
      const dy = playerY - 42 - item.y;
      const dist = Math.hypot(dx, dy);
      if (item.kind !== 'boss_orb' && dist < 110 && dist > 1) {
        const pull = (1 - dist / 110) * 440;
        item.vx += (dx / dist) * pull * dt * 4;
        item.vy += (dy / dist) * pull * dt * 4;
        item.grounded = false;
      }

      if (!item.grounded) {
        item.vy = Math.min(480, item.vy + 780 * dt);
        const prevY = item.y;
        item.x += item.vx * dt;
        item.y += item.vy * dt;
        item.vx *= Math.pow(0.2, dt);

        for (const p of platforms) {
          if (item.x < p.x || item.x > p.x + p.w) continue;
          if (item.vy >= 0 && prevY <= p.y + 8 && item.y >= p.y - 12) {
            item.y = p.y - 12;
            if (Math.abs(item.vy) > 130) {
              item.vy = -item.vy * 0.38;
              item.vx *= 0.6;
            } else {
              item.vy = 0;
              item.vx = 0;
              item.grounded = true;
            }
            break;
          }
        }
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    for (const item of this.items) {
      const bob = Math.sin(item.bobPhase) * 4.5;
      const alpha = item.life < 3 ? (Math.sin(time * 22) > 0 ? 1 : 0.35) : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(item.x, item.y + bob);

      if (item.kind === 'power_core') {
        // Golden faceted Solar Armor Core crystal!
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
        g.addColorStop(0, 'rgba(255, 240, 155, 0.72)');
        g.addColorStop(0.5, 'rgba(255, 190, 50, 0.34)');
        g.addColorStop(1, 'rgba(255, 140, 10, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Orbiting spark
        const ox = Math.cos(time * 5 + item.id) * 18;
        const oy = Math.sin(time * 5 + item.id) * 9;
        ctx.fillStyle = '#fff5c2';
        ctx.beginPath();
        ctx.arc(ox, oy, 2.5, 0, Math.PI * 2);
        ctx.fill();

        // Crystal diamond body
        const cg = ctx.createLinearGradient(-10, -14, 10, 14);
        cg.addColorStop(0, '#fff9d6');
        cg.addColorStop(0.4, '#ffd24c');
        cg.addColorStop(1, '#d47412');
        ctx.fillStyle = cg;
        ctx.strokeStyle = '#3b2104';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.lineTo(12, 0);
        ctx.lineTo(0, 16);
        ctx.lineTo(-12, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner highlight facet
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.lineTo(5, -2);
        ctx.lineTo(0, 2);
        ctx.lineTo(-5, -2);
        ctx.closePath();
        ctx.fill();
      } else if (item.kind === 'health_vial') {
        // HP Recovery Tool: glowing crimson potion with crisp white cross
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const hg = ctx.createRadialGradient(0, 2, 3, 0, 2, 24);
        hg.addColorStop(0, 'rgba(255, 110, 125, 0.72)');
        hg.addColorStop(0.55, 'rgba(235, 45, 65, 0.34)');
        hg.addColorStop(1, 'rgba(200, 20, 40, 0)');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(0, 2, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Bottle neck & cork
        ctx.fillStyle = '#d9cfb8';
        ctx.strokeStyle = '#2b090e';
        ctx.lineWidth = 1.6;
        ctx.fillRect(-4, -12, 8, 7);
        ctx.strokeRect(-4, -12, 8, 7);
        ctx.fillStyle = '#a47148';
        ctx.fillRect(-3.5, -15, 7, 3.5);

        // Glass flask body
        const bg = ctx.createRadialGradient(-3, 0, 2, 0, 4, 12);
        bg.addColorStop(0, '#ff8592');
        bg.addColorStop(0.55, '#e63946');
        bg.addColorStop(1, '#8d1422');
        ctx.fillStyle = bg;
        ctx.strokeStyle = '#2b090e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 3, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Crisp white medical recovery cross
        ctx.fillStyle = '#fff9f5';
        ctx.fillRect(-2, -2, 4, 10);
        ctx.fillRect(-5, 1, 10, 4);
      } else if (item.kind === 'score_gem') {
        // Small azure Castlevania jewel
        ctx.fillStyle = '#4ad2ff';
        ctx.strokeStyle = '#0e283b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.lineTo(6, 0);
        ctx.lineTo(0, 8);
        ctx.lineTo(-6, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (item.kind === 'boss_orb') {
        // Stage Clear iconic floating Magic Crystal Orb!
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const og = ctx.createRadialGradient(0, 0, 6, 0, 0, 48);
        og.addColorStop(0, 'rgba(255, 255, 240, 0.9)');
        og.addColorStop(0.45, 'rgba(255, 198, 70, 0.45)');
        og.addColorStop(1, 'rgba(255, 120, 40, 0)');
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.arc(0, 0, 48, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = '#fff5cc';
        ctx.strokeStyle = '#cf891f';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }
  }
}
