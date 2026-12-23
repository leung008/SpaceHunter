interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  additive: boolean;
  kind: 'dot' | 'spark' | 'ring' | 'ash' | 'bolt';
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface Afterimage {
  img: HTMLImageElement;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  x: number;
  y: number;
  anchorX: number;
  anchorY: number;
  scale: number;
  facing: 1 | -1;
  alpha: number;
  life: number;
  maxLife: number;
  tint: string;
}

export class ParticleSystem {
  private particles: Particle[] = [];
  private texts: FloatingText[] = [];
  private afterimages: Afterimage[] = [];
  private maxParticles = 420;

  clear(): void {
    this.particles.length = 0;
    this.texts.length = 0;
    this.afterimages.length = 0;
  }

  spawn(p: Partial<Particle> & { x: number; y: number }): void {
    if (this.particles.length >= this.maxParticles) {
      this.particles.shift();
    }
    this.particles.push({
      x: p.x,
      y: p.y,
      vx: p.vx ?? 0,
      vy: p.vy ?? 0,
      size: p.size ?? 4,
      color: p.color ?? '#ffffff',
      alpha: p.alpha ?? 1,
      life: p.life ?? 0.35,
      maxLife: p.maxLife ?? p.life ?? 0.35,
      gravity: p.gravity ?? 0,
      additive: p.additive ?? true,
      kind: p.kind ?? 'dot',
    });
  }

  spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    speedMin: number,
    speedMax: number,
    size = 4,
    gravity = 160,
    life = 0.38,
    additive = true,
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      this.spawn({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: size * (0.6 + Math.random() * 0.8),
        color,
        life: life * (0.6 + Math.random() * 0.7),
        gravity,
        additive,
        kind: i % 2 === 0 ? 'spark' : 'dot',
      });
    }
  }

  spawnRing(x: number, y: number, color: string, size = 180, life = 0.45): void {
    this.spawn({
      x,
      y,
      size,
      color,
      life,
      maxLife: life,
      additive: true,
      kind: 'ring',
    });
  }

  spawnText(x: number, y: number, text: string, color: string, size = 18, life = 0.85): void {
    this.texts.push({
      x,
      y,
      vy: -56,
      text,
      color,
      size,
      life,
      maxLife: life,
    });
  }

  spawnAfterimage(a: Omit<Afterimage, 'alpha' | 'maxLife'>): void {
    this.afterimages.push({ ...a, alpha: 0.45, maxLife: a.life });
    if (this.afterimages.length > 14) {
      this.afterimages.shift();
    }
  }

  update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'ash') {
        p.vx += Math.sin(p.life * 14 + i) * 18 * dt;
      }
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.texts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= Math.pow(0.28, dt);
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const img = this.afterimages[i];
      img.life -= dt;
      if (img.life <= 0) {
        this.afterimages.splice(i, 1);
      }
    }
  }

  renderAfterimages(ctx: CanvasRenderingContext2D): void {
    for (const a of this.afterimages) {
      const t = Math.max(0, a.life / a.maxLife);
      ctx.save();
      ctx.globalAlpha = t * 0.34;
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(a.x, a.y);
      ctx.scale(a.facing, 1);
      ctx.drawImage(
        a.img,
        a.sx,
        a.sy,
        a.sw,
        a.sh,
        -a.anchorX * a.scale,
        -a.anchorY * a.scale,
        a.sw * a.scale,
        a.sh * a.scale,
      );
      ctx.restore();
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const t = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = t * p.alpha;
      if (p.additive) {
        ctx.globalCompositeOperation = 'lighter';
      }
      if (p.kind === 'ring') {
        const radius = p.size * (1 - t * 0.85);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.5, 10 * t);
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'spark') {
        const len = Math.max(4, Math.hypot(p.vx, p.vy) * 0.032);
        const ang = Math.atan2(p.vy, p.vx);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.5, p.size * 0.55 * t);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x - Math.cos(ang) * len, p.y - Math.sin(ang) * len);
        ctx.lineTo(p.x + Math.cos(ang) * len * 0.4, p.y + Math.sin(ang) * len * 0.4);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, p.size * (p.kind === 'ash' ? 0.8 + t * 0.4 : t)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const txt of this.texts) {
      const t = Math.max(0, txt.life / txt.maxLife);
      ctx.save();
      ctx.globalAlpha = Math.min(1, t * 1.4);
      ctx.font = `700 ${txt.size}px "Cinzel", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(8, 10, 16, 0.92)';
      ctx.strokeText(txt.text, txt.x, txt.y);
      ctx.fillStyle = txt.color;
      ctx.fillText(txt.text, txt.x, txt.y);
      ctx.restore();
    }
  }
}
