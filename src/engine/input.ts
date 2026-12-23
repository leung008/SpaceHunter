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
}

const PREVENT_DEFAULT_CODES = new Set([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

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

  private canvas: HTMLCanvasElement;
  private onUnlockAudio: () => void;

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.onUnlockAudio();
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
  };

  constructor(canvas: HTMLCanvasElement, onUnlockAudio: () => void) {
    this.canvas = canvas;
    this.onUnlockAudio = onUnlockAudio;
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }

  setVirtualButton(action: string, active: boolean): void {
    this.onUnlockAudio();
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
    const state: InputState = {
      left: k.has('KeyA') || k.has('ArrowLeft') || t.has('left'),
      right: k.has('KeyD') || k.has('ArrowRight') || t.has('right'),
      down: k.has('KeyS') || k.has('ArrowDown') || t.has('down'),
      jumpHeld:
        k.has('Space') ||
        k.has('KeyW') ||
        k.has('ArrowUp') ||
        k.has('KeyC') ||
        t.has('jump'),
      jumpPressed: this.jumpBufferTimer > 0,
      flyHeld:
        k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyL') || t.has('fly'),
      shootHeld: k.has('KeyJ') || k.has('KeyZ') || this.mouseLeft || t.has('shoot'),
      shootPressed: this.pendingShootTap || this.mouseLeftPressed,
      meleePressed: this.pendingMelee || this.mouseRightPressed,
      superPressed: this.pendingSuper,
      pausePressed: this.pendingPause,
      mutePressed: this.pendingMute,
      debugPressed: this.pendingDebug,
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

    return state;
  }
}
