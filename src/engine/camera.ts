export class Camera {
  x = 0;
  y = 0;
  readonly viewW = 1280;
  readonly viewH = 720;
  stageWidth: number;

  private minX = 0;
  private maxX: number;
  private trauma = 0;
  private shakeOffsetX = 0;
  private shakeOffsetY = 0;
  private lookAheadX = 0;

  constructor(stageWidth: number) {
    this.stageWidth = stageWidth;
    this.maxX = Math.max(0, stageWidth - this.viewW);
  }

  reset(playerX: number): void {
    this.minX = 0;
    this.maxX = Math.max(0, this.stageWidth - this.viewW);
    this.trauma = 0;
    this.lookAheadX = 110;
    this.x = Math.max(0, Math.min(this.maxX, playerX - this.viewW * 0.34));
    this.y = 0;
  }

  lockArena(leftX: number, rightX: number): void {
    this.minX = leftX;
    this.maxX = Math.max(leftX, rightX - this.viewW);
  }

  addShake(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  setShakeFloor(amount: number): void {
    this.trauma = Math.max(this.trauma, Math.min(1, amount));
  }

  update(dt: number, targetX: number, targetY: number, facing: 1 | -1): void {
    const desiredLook = facing * 135;
    this.lookAheadX += (desiredLook - this.lookAheadX) * Math.min(1, dt * 3.8);

    const desiredX = targetX + this.lookAheadX - this.viewW * 0.44;
    const clampedX = Math.max(this.minX, Math.min(this.maxX, desiredX));
    this.x += (clampedX - this.x) * Math.min(1, dt * 6.5);

    // Subtle vertical tracking when flying high into secret alcoves / upper nave
    const desiredY = Math.max(-110, Math.min(20, (targetY - 490) * 0.25));
    this.y += (desiredY - this.y) * Math.min(1, dt * 4.5);

    // Damped trauma-squared camera shake
    if (this.trauma > 0) {
      const mag = this.trauma * this.trauma * 16;
      this.shakeOffsetX = (Math.random() * 2 - 1) * mag;
      this.shakeOffsetY = (Math.random() * 2 - 1) * mag;
      this.trauma = Math.max(0, this.trauma - dt * 1.95);
    } else {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }
  }

  get renderX(): number {
    return this.x + this.shakeOffsetX;
  }

  get renderY(): number {
    return this.y + this.shakeOffsetY;
  }
}
