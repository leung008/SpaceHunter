import type { ControlScheme } from '../types/game';

export interface InputState {
  left: boolean;
  right: boolean;
  down: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean;
  flyHeld: boolean;
  shootHeld: boolean;
  shootPressed: boolean;
  meleePressed: boolean;
  superPressed: boolean;
  pausePressed: boolean;
  mutePressed: boolean;
  debugPressed: boolean;
  confirmPressed: boolean;
  restartPressed: boolean;
}

const PREVENT_DEFAULT_CODES = new Set([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

const STICK_DEADZONE = 0.24;
const DOWN_AXIS_THRESHOLD = 0.55;
const TRIGGER_THRESHOLD = 0.25;

function isGpButtonPressed(gp: Gamepad, idx: number): boolean {
  const b = gp.buttons[idx];
  return Boolean(b && (b.pressed || b.value > TRIGGER_THRESHOLD));
}

export class InputManager {
  private keys = new Set<string>();
  private touchState = new Set<string>();
  private mouseLeft = false;
  private mouseRightPressed = false;
  private mouseLeftPressed = false;

  private jumpBufferTimer = 0;
  private pendingMelee = false;
  private pendingSuper = false;
  private pendingPause = false;
  private pendingMute = false;
  private pendingDebug = false;
  private pendingShootTap = false;
  private pendingConfirm = false;

  // Web Gamepad API state
  private activeGamepadIndex: number | null = null;
  private gamepadConnected = false;
  private gamepadName = '';
  private controlScheme: ControlScheme = 'keyboard';
  private prevGpButtons: boolean[] = [];

  private canvas: HTMLCanvasElement;
  private onUnlockAudio: () => void;

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.onUnlockAudio();
    this.controlScheme = 'keyboard';
    if (PREVENT_DEFAULT_CODES.has(e.code)) {
      e.preventDefault();
    }
    const wasDown = this.keys.has(e.code);
    this.keys.add(e.code);
    if (!wasDown) {
      if (
        e.code === 'Space' ||
        e.code === 'KeyW' ||
        e.code === 'ArrowUp' ||
        e.code === 'KeyC'
      ) {
        this.jumpBufferTimer = 0.13;
      }
      if (e.code === 'Enter') {
        this.pendingConfirm = true;
      }
      if (e.code === 'KeyJ' || e.code === 'KeyZ') {
        this.pendingShootTap = true;
      }
      if (e.code === 'KeyK' || e.code === 'KeyX') {
        this.pendingMelee = true;
      }
      if (e.code === 'KeyU' || e.code === 'KeyE' || e.code === 'KeyQ' || e.code === 'KeyF') {
        this.pendingSuper = true;
      }
      if (e.code === 'KeyP' || e.code === 'Escape') {
        this.pendingPause = true;
      }
      if (e.code === 'KeyM') {
        this.pendingMute = true;
      }
      if (e.code === 'F2') {
        e.preventDefault();
        this.pendingDebug = true;
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleMouseDown = (e: MouseEvent): void => {
    this.onUnlockAudio();
    this.controlScheme = 'keyboard';
    if (e.button === 0) {
      this.mouseLeft = true;
      this.mouseLeftPressed = true;
    } else if (e.button === 2) {
      this.mouseRightPressed = true;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseLeft = false;
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.touchState.clear();
    this.mouseLeft = false;
    this.prevGpButtons = [];
  };

  private handleGamepadConnected = (e: GamepadEvent): void => {
    this.activeGamepadIndex = e.gamepad.index;
    this.gamepadConnected = true;
    this.gamepadName = e.gamepad.id;
    this.prevGpButtons = [];
  };

  private handleGamepadDisconnected = (e: GamepadEvent): void => {
    if (this.activeGamepadIndex === e.gamepad.index) {
      this.activeGamepadIndex = null;
      this.gamepadConnected = false;
      this.gamepadName = '';
      this.prevGpButtons = [];
      if (this.controlScheme === 'gamepad') {
        this.controlScheme = 'keyboard';
      }
    }
  };

  constructor(canvas: HTMLCanvasElement, onUnlockAudio: () => void) {
    this.canvas = canvas;
    this.onUnlockAudio = onUnlockAudio;
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('gamepadconnected', this.handleGamepadConnected);
    window.addEventListener('gamepaddisconnected', this.handleGamepadDisconnected);
    canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('gamepadconnected', this.handleGamepadConnected);
    window.removeEventListener('gamepaddisconnected', this.handleGamepadDisconnected);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }

  getControlScheme(): ControlScheme {
    return this.controlScheme;
  }

  isGamepadConnected(): boolean {
    return this.gamepadConnected;
  }

  getGamepadName(): string {
    return this.gamepadName;
  }

  private getActiveGamepad(): Gamepad | null {
    if (typeof navigator.getGamepads !== 'function') return null;
    const list = navigator.getGamepads();
    if (!list) return null;

    if (this.activeGamepadIndex !== null) {
      const gp = list[this.activeGamepadIndex];
      if (gp && gp.connected) {
        return gp;
      }
    }

    // Fallback discovery if browser didn't fire gamepadconnected before first poll
    for (const gp of list) {
      if (gp && gp.connected) {
        this.activeGamepadIndex = gp.index;
        this.gamepadConnected = true;
        this.gamepadName = gp.id;
        return gp;
      }
    }

    if (this.gamepadConnected) {
      this.activeGamepadIndex = null;
      this.gamepadConnected = false;
      this.gamepadName = '';
      this.prevGpButtons = [];
    }
    return null;
  }

  rumble(durationMs: number, strong: number, weak: number): void {
    if (this.controlScheme !== 'gamepad') return;
    const gp = this.getActiveGamepad();
    if (!gp) return;
    try {
      const actuator = gp.vibrationActuator as
        | { playEffect?: (type: string, params: Record<string, number>) => Promise<unknown> }
        | undefined;
      actuator?.playEffect?.('dual-rumble', {
        startDelay: 0,
        duration: durationMs,
        strongMagnitude: Math.max(0, Math.min(1, strong)),
        weakMagnitude: Math.max(0, Math.min(1, weak)),
      });
    } catch {
      // Ignore unsupported vibration API errors gracefully
    }
  }

  setVirtualButton(action: string, active: boolean): void {
    this.onUnlockAudio();
    this.controlScheme = 'keyboard';
    const had = this.touchState.has(action);
    if (active) {
      this.touchState.add(action);
      if (!had) {
        if (action === 'jump') this.jumpBufferTimer = 0.13;
        if (action === 'shoot') this.pendingShootTap = true;
        if (action === 'melee') this.pendingMelee = true;
        if (action === 'super') this.pendingSuper = true;
      }
    } else {
      this.touchState.delete(action);
    }
  }

  tick(dt: number): void {
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }
  }

  consumeJumpBuffer(): void {
    this.jumpBufferTimer = 0;
  }

  sample(): InputState {
    const k = this.keys;
    const t = this.touchState;

    // Poll standard Web Gamepad mapping
    let gpLeft = false;
    let gpRight = false;
    let gpDown = false;
    let gpJumpHeld = false;
    let gpFlyHeld = false;
    let gpShootHeld = false;
    let gpShootPressed = false;
    let gpMeleePressed = false;
    let gpSuperPressed = false;
    let gpPausePressed = false;
    let gpConfirmPressed = false;
    let gpRestartPressed = false;

    const gp = this.getActiveGamepad();
    if (gp) {
      const btnCount = gp.buttons.length;
      const curButtons: boolean[] = new Array(btnCount);
      let anyBtn = false;
      for (let i = 0; i < btnCount; i++) {
        const down = isGpButtonPressed(gp, i);
        curButtons[i] = down;
        if (down) anyBtn = true;
      }
      const justPressed = (idx: number): boolean =>
        Boolean(curButtons[idx] && !this.prevGpButtons[idx]);

      const axisX = gp.axes[0] ?? 0;
      const axisY = gp.axes[1] ?? 0;

      gpLeft = axisX < -STICK_DEADZONE || Boolean(curButtons[14]);
      gpRight = axisX > STICK_DEADZONE || Boolean(curButtons[15]);
      gpDown = axisY > DOWN_AXIS_THRESHOLD || Boolean(curButtons[13]);

      gpJumpHeld = Boolean(curButtons[0]); // A / Cross
      if (justPressed(0)) {
        this.jumpBufferTimer = 0.13;
        gpConfirmPressed = true;
      }

      gpFlyHeld = Boolean(curButtons[4]) || Boolean(curButtons[6]); // LB/L1 or LT/L2
      gpShootHeld = Boolean(curButtons[2]) || Boolean(curButtons[7]); // X/Square or RT/R2
      gpShootPressed = justPressed(2) || justPressed(7);
      gpMeleePressed = justPressed(1); // B / Circle
      gpSuperPressed = justPressed(3) || justPressed(5); // Y/Triangle or RB/R1
      gpPausePressed = justPressed(9); // Start / Options
      if (justPressed(9)) {
        gpConfirmPressed = true;
      }
      gpRestartPressed = justPressed(8); // Back / Select

      if (anyBtn || Math.abs(axisX) > STICK_DEADZONE || Math.abs(axisY) > STICK_DEADZONE) {
        this.controlScheme = 'gamepad';
        if (anyBtn) {
          this.onUnlockAudio();
        }
      }

      this.prevGpButtons = curButtons;
    }

    const state: InputState = {
      left: k.has('KeyA') || k.has('ArrowLeft') || t.has('left') || gpLeft,
      right: k.has('KeyD') || k.has('ArrowRight') || t.has('right') || gpRight,
      down: k.has('KeyS') || k.has('ArrowDown') || t.has('down') || gpDown,
      jumpHeld:
        k.has('Space') ||
        k.has('KeyW') ||
        k.has('ArrowUp') ||
        k.has('KeyC') ||
        t.has('jump') ||
        gpJumpHeld,
      jumpPressed: this.jumpBufferTimer > 0,
      flyHeld:
        k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyL') || t.has('fly') || gpFlyHeld,
      shootHeld: k.has('KeyJ') || k.has('KeyZ') || this.mouseLeft || t.has('shoot') || gpShootHeld,
      shootPressed: this.pendingShootTap || this.mouseLeftPressed || gpShootPressed,
      meleePressed: this.pendingMelee || this.mouseRightPressed || gpMeleePressed,
      superPressed: this.pendingSuper || gpSuperPressed,
      pausePressed: this.pendingPause || gpPausePressed,
      mutePressed: this.pendingMute,
      debugPressed: this.pendingDebug,
      confirmPressed: this.pendingConfirm || gpConfirmPressed,
      restartPressed: gpRestartPressed,
    };

    // Clear edge-triggered flags
    this.pendingShootTap = false;
    this.mouseLeftPressed = false;
    this.pendingMelee = false;
    this.mouseRightPressed = false;
    this.pendingSuper = false;
    this.pendingPause = false;
    this.pendingMute = false;
    this.pendingDebug = false;
    this.pendingConfirm = false;

    return state;
  }
}
