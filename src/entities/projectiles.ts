import type { Projectile } from '../types/game';
import type { SuperBeamState } from './player';

export class ProjectileManager {
  list: Projectile[] = [];
  private nextId = 1;

  clear(): void {
    this.list.length = 0;
  }

  spawn(p: Omit<Projectile, 'id' | 'hitIds' | 'rotation' | 'maxLife'>): void {
    this.list.push({
      ...p,
      id: this.nextId++,
      maxLife: p.life,
      hitIds: new Set<number>(),
      rotation: Math.atan2(p.vy, p.vx),
    });
  }

  update(dt: number, minX: number, maxX: number): void {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const pr = this.list[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (pr.kind === 'bone_spear') {
        pr.rotation += dt * 11;
      }
      if (pr.life <= 0 || pr.x < minX - 180 || pr.x > maxX + 180 || pr.y > 760 || pr.y < -120) {
        this.list.splice(i, 1);
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, time: number): void {
    for (const pr of this.list) {
      ctx.save();
      ctx.translate(pr.x, pr.y);

      if (pr.kind === 'normal_bolt') {
        ctx.rotate(pr.rotation);
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(-18, 0, 12, 0);
        g.addColorStop(0, 'rgba(40, 210, 255, 0)');
        g.addColorStop(0.55, 'rgba(68, 228, 255, 0.92)');
        g.addColorStop(1, '#ffffff');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(-2, 0, 18, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e6fbff';
        ctx.beginPath();
        ctx.ellipse(4, 0, 7, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'enhanced_lance') {
        ctx.rotate(pr.rotation);
        ctx.globalCompositeOperation = 'lighter';
        // Outer golden heavy plasma trail
        const g = ctx.createLinearGradient(-46, 0, 24, 0);
        g.addColorStop(0, 'rgba(255, 130, 20, 0)');
        g.addColorStop(0.5, 'rgba(255, 200, 50, 0.95)');
        g.addColorStop(1, '#fff8cf');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(-8, 0, 36, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        // Hot white-gold lance core
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(6, 0, 15, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'enhanced_wing') {
        ctx.rotate(pr.rotation);
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255, 214, 72, 0.9)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(4, 0, 7, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'bone_spear') {
        ctx.rotate(pr.rotation);
        ctx.strokeStyle = '#ece3cc';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-20, 0);
        ctx.lineTo(18, 0);
        ctx.stroke();
        ctx.fillStyle = '#ff9955';
        ctx.beginPath();
        ctx.moveTo(14, -5);
        ctx.lineTo(26, 0);
        ctx.lineTo(14, 5);
        ctx.closePath();
        ctx.fill();
      } else if (pr.kind === 'dark_skull') {
        const pulse = 1 + Math.sin(time * 20 + pr.id) * 0.14;
        ctx.globalCompositeOperation = 'lighter';
        const sg = ctx.createRadialGradient(0, 0, 3, 0, 0, 22 * pulse);
        sg.addColorStop(0, '#ffe1bd');
        sg.addColorStop(0.45, 'rgba(255, 70, 58, 0.85)');
        sg.addColorStop(1, 'rgba(180, 20, 30, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(0, 0, 22 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#f0e6d2';
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff2a2a';
        ctx.fillRect(-4, -2, 3, 3);
        ctx.fillRect(2, -2, 3, 3);
      } else if (pr.kind === 'shockwave') {
        ctx.globalCompositeOperation = 'lighter';
        const sw = ctx.createLinearGradient(0, -34, 0, 8);
        sw.addColorStop(0, 'rgba(255, 85, 65, 0)');
        sw.addColorStop(0.5, 'rgba(255, 110, 60, 0.88)');
        sw.addColorStop(1, '#ffd9a0');
        ctx.fillStyle = sw;
        ctx.beginPath();
        ctx.moveTo(-24, 12);
        ctx.quadraticCurveTo(0, -44, 24, 12);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }
  }

  /** Renders the Enhanced Armor's Hyperion Super Beam across the entire screen! */
  renderSuperBeam(
    ctx: CanvasRenderingContext2D,
    beam: SuperBeamState,
    time: number,
  ): void {
    if (beam.phase === 'none') return;

    const { originX, originY, facing, length, height } = beam;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    if (beam.phase === 'charge') {
      const p = 1 - beam.timer / 0.22;
      const r = 18 + p * 44;
      const g = ctx.createRadialGradient(originX, originY, 4, originX, originY, r * 1.4);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.45, 'rgba(255, 224, 96, 0.92)');
      g.addColorStop(1, 'rgba(255, 130, 20, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(originX, originY, r * 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Active screen-spanning beam!
    const endX = originX + facing * length;
    const minX = Math.min(originX, endX);
    const flicker = 0.88 + Math.sin(time * 68) * 0.12;
    const endFade = Math.min(1, beam.timer / 0.16);
    const halfH = (height * 0.5) * flicker * endFade;

    // Outer fiery golden aura
    const outerGrad = ctx.createLinearGradient(0, originY - halfH * 1.5, 0, originY + halfH * 1.5);
    outerGrad.addColorStop(0, 'rgba(255, 110, 20, 0)');
    outerGrad.addColorStop(0.25, 'rgba(255, 175, 45, 0.55)');
    outerGrad.addColorStop(0.5, 'rgba(255, 232, 110, 0.92)');
    outerGrad.addColorStop(0.75, 'rgba(255, 175, 45, 0.55)');
    outerGrad.addColorStop(1, 'rgba(255, 110, 20, 0)');
    ctx.fillStyle = outerGrad;
    ctx.fillRect(minX, originY - halfH * 1.5, length, halfH * 3);

    // Mid brilliant golden plasma column
    ctx.fillStyle = 'rgba(255, 238, 138, 0.95)';
    ctx.fillRect(minX, originY - halfH * 0.68, length, halfH * 1.36);

    // Blinding white-hot center lance
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(minX, originY - halfH * 0.34, length, halfH * 0.68);

    // Source cannon muzzle flare
    const flareR = 76 * flicker * endFade;
    const fg = ctx.createRadialGradient(originX, originY, 10, originX, originY, flareR);
    fg.addColorStop(0, '#ffffff');
    fg.addColorStop(0.35, 'rgba(255, 230, 120, 0.95)');
    fg.addColorStop(1, 'rgba(255, 120, 20, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(originX, originY, flareR, 0, Math.PI * 2);
    ctx.fill();

    // Crackling lightning arcs spiraling along the beam
    ctx.strokeStyle = '#fff9d6';
    ctx.lineWidth = 3.2;
    for (let strand = 0; strand < 2; strand++) {
      ctx.beginPath();
      const segs = 22;
      for (let i = 0; i <= segs; i++) {
        const px = originX + facing * (length * (i / segs));
        const wave =
          Math.sin(i * 1.45 - time * 42 + strand * 3.1) * halfH * 0.85 +
          (Math.random() - 0.5) * 14;
        if (i === 0) ctx.moveTo(px, originY);
        else ctx.lineTo(px, originY + wave);
      }
      ctx.stroke();
    }

    ctx.restore();
  }
}
