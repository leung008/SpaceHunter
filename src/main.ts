import './style.css';
import { SpaceHunterGame } from './game/gameLoop';
import type { HudSnapshot } from './types/game';

const viewport = document.getElementById('game-viewport') as HTMLElement;
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const titleOverlay = document.getElementById('title-overlay') as HTMLElement;
const pauseOverlay = document.getElementById('pause-overlay') as HTMLElement;
const gameoverOverlay = document.getElementById('gameover-overlay') as HTMLElement;
const clearOverlay = document.getElementById('clear-overlay') as HTMLElement;
const gameoverStats = document.getElementById('gameover-stats') as HTMLElement;
const clearStats = document.getElementById('clear-stats') as HTMLElement;
const btnMuteTitle = document.getElementById('btn-mute-title') as HTMLButtonElement;
const btnControlsToggle = document.getElementById('btn-controls-toggle') as HTMLButtonElement;
const controlsPanel = document.getElementById('controls-panel') as HTMLElement;
const gamepadStatus = document.getElementById('gamepad-status') as HTMLElement;
const titleQuickControls = document.getElementById('title-quick-controls') as HTMLElement;
const pauseHint = document.getElementById('pause-hint') as HTMLElement;
const gameoverHint = document.getElementById('gameover-hint') as HTMLElement;
const clearHint = document.getElementById('clear-hint') as HTMLElement;

function formatTime(totalSeconds: number): string {
  const s = Math.floor(totalSeconds);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

function setControlsPanelOpen(open: boolean): void {
  controlsPanel.classList.toggle('hidden', !open);
  btnControlsToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
}

function syncUi(snap: HudSnapshot): void {
  titleOverlay.classList.toggle('hidden', snap.mode !== 'title');
  pauseOverlay.classList.toggle('hidden', snap.mode !== 'paused');
  gameoverOverlay.classList.toggle('hidden', snap.mode !== 'gameover');
  clearOverlay.classList.toggle('hidden', snap.mode !== 'stageclear');
  btnMuteTitle.textContent = snap.muted ? 'Audio: Off' : 'Audio: On';

  if (snap.mode !== 'title') {
    setControlsPanelOpen(false);
  }

  // Update dynamic Gamepad connection status and prompts
  if (snap.gamepadConnected) {
    gamepadStatus.textContent = 'Gamepad Connected · Press START or A';
    gamepadStatus.classList.add('pad-connected');
  } else {
    gamepadStatus.textContent = 'Keyboard · Mouse · Gamepad Supported';
    gamepadStatus.classList.remove('pad-connected');
  }

  if (snap.controlScheme === 'gamepad') {
    titleQuickControls.innerHTML =
      'L-Stick/D-Pad Move · <kbd>A</kbd> Jump/Fly · <kbd>LT</kbd>/<kbd>LB</kbd> Jet · <kbd>X</kbd>/<kbd>RT</kbd> Shoot · <kbd>B</kbd> Blade · <kbd>Y</kbd>/<kbd>RB</kbd> Super Beam';
  } else {
    titleQuickControls.innerHTML =
      '<kbd>A</kbd>/<kbd>D</kbd> Move · <kbd>Space</kbd> Jump / Fly · <kbd>J</kbd>/<kbd>Click</kbd> Shoot · <kbd>K</kbd>/<kbd>R-Click</kbd> Blade · <kbd>U</kbd>/<kbd>E</kbd>/<kbd>F</kbd> Super Beam';
  }

  pauseHint.classList.toggle('hidden', !snap.gamepadConnected);
  gameoverHint.classList.toggle('hidden', !snap.gamepadConnected);
  clearHint.classList.toggle('hidden', !snap.gamepadConnected);

  if (snap.mode === 'gameover') {
    gameoverStats.textContent = `Score ${snap.score.toLocaleString()} · Kills ${snap.kills} · ${snap.zoneName}`;
  } else if (snap.mode === 'stageclear') {
    clearStats.textContent = `Score ${snap.score.toLocaleString()} · Kills ${snap.kills} · ${formatTime(snap.elapsedSeconds)}`;
  }
}

const game = new SpaceHunterGame(canvas, syncUi);

// Overlay buttons
document.getElementById('btn-play')?.addEventListener('click', () => {
  setControlsPanelOpen(false);
  game.startGame();
});
document.getElementById('btn-mute-title')?.addEventListener('click', () => game.toggleMute());
btnControlsToggle.addEventListener('click', () => {
  const isOpen = !controlsPanel.classList.contains('hidden');
  setControlsPanelOpen(!isOpen);
});
document.getElementById('btn-controls-close')?.addEventListener('click', () => {
  setControlsPanelOpen(false);
});
controlsPanel.addEventListener('click', (e) => {
  if (e.target === controlsPanel) {
    setControlsPanelOpen(false);
  }
});
document.getElementById('btn-resume')?.addEventListener('click', () => game.togglePause());
document.getElementById('btn-restart-pause')?.addEventListener('click', () => game.startGame());
document.getElementById('btn-retry')?.addEventListener('click', () => game.startGame());
document.getElementById('btn-play-again')?.addEventListener('click', () => game.startGame());

// Touch control buttons
document.querySelectorAll<HTMLButtonElement>('#touch-controls button[data-action]').forEach((btn) => {
  const action = btn.dataset.action ?? '';
  const down = (e: PointerEvent): void => {
    e.preventDefault();
    game.input.setVirtualButton(action, true);
  };
  const up = (e: PointerEvent): void => {
    e.preventDefault();
    game.input.setVirtualButton(action, false);
  };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('pointerleave', up);
});

// Efficient background processing per Modern Web Guidance:
// Pause rendering & audio when viewport is skipped or tab is hidden.
let contentSkipped = false;
const syncPaused = (): void => {
  game.setExternallyPaused(contentSkipped || document.hidden);
};

if ('contentVisibility' in document.documentElement.style) {
  viewport.addEventListener('contentvisibilityautostatechange', (event) => {
    const cvEvent = event as Event & { skipped?: boolean };
    contentSkipped = Boolean(cvEvent.skipped);
    syncPaused();
  });
} else {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        contentSkipped = !entry.isIntersecting;
      }
      syncPaused();
    },
    { rootMargin: '200px' },
  );
  observer.observe(viewport);
}

document.addEventListener('visibilitychange', syncPaused);
game.startLoop();
