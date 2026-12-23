import { MONSTER_DEFS } from '../data/monsterDefs';
import playerAtlasRaw from '../data/playerAtlas.json';
import type { ArmorForm, EnemyTypeId, PlayerAtlasData } from '../types/game';

export const PLAYER_ATLAS = playerAtlasRaw as PlayerAtlasData;

export interface LoadedAssets {
  playerSheets: Record<ArmorForm, HTMLImageElement | null>;
  monsterSheets: Partial<Record<EnemyTypeId, HTMLImageElement>>;
  ready: boolean;
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => {
      console.warn(`[SpaceHunter] Could not load optional sprite sheet: ${url}`);
      resolve(null);
    };
    img.src = url;
  });
}

export async function loadAllAssets(): Promise<LoadedAssets> {
  const [normalImg, enhancedImg] = await Promise.all([
    loadImage(PLAYER_ATLAS.normal.image),
    loadImage(PLAYER_ATLAS.enhanced.image),
  ]);

  const monsterSheets: Partial<Record<EnemyTypeId, HTMLImageElement>> = {};
  const monsterEntries = Object.values(MONSTER_DEFS);
  await Promise.all(
    monsterEntries.map(async (def) => {
      if (def.spriteMapping?.sheetUrl) {
        const img = await loadImage(def.spriteMapping.sheetUrl);
        if (img) {
          monsterSheets[def.id] = img;
        }
      }
    }),
  );

  return {
    playerSheets: {
      normal: normalImg,
      enhanced: enhancedImg,
    },
    monsterSheets,
    ready: true,
  };
}

// Reusable offscreen canvas for crisp silhouette hit-flash / golden aura tinting
let tintCanvas: HTMLCanvasElement | null = null;
let tintCtx: CanvasRenderingContext2D | null = null;

function ensureTintCanvas(w: number, h: number): CanvasRenderingContext2D | null {
  if (!tintCanvas) {
    tintCanvas = document.createElement('canvas');
    tintCtx = tintCanvas.getContext('2d');
  }
  const iw = Math.max(1, Math.ceil(w));
  const ih = Math.max(1, Math.ceil(h));
  if (tintCanvas.width < iw) tintCanvas.width = iw;
  if (tintCanvas.height < ih) tintCanvas.height = ih;
  return tintCtx;
}

/**
 * Draw a sprite frame with optional solid-color silhouette tint (for crisp white hit-flash
 * or golden transformation shimmer) using offscreen `source-atop` compositing.
 */
export function drawTintedSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  tintColor: string,
  tintAlpha: number,
): void {
  if (tintAlpha <= 0.01) {
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
    return;
  }

  const tctx = ensureTintCanvas(sw, sh);
  if (!tctx || !tintCanvas) {
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
    return;
  }

  tctx.clearRect(0, 0, sw, sh);
  tctx.globalCompositeOperation = 'source-over';
  tctx.globalAlpha = 1;
  tctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  tctx.globalCompositeOperation = 'source-atop';
  tctx.fillStyle = tintColor;
  tctx.globalAlpha = Math.min(1, tintAlpha);
  tctx.fillRect(0, 0, sw, sh);
  tctx.globalCompositeOperation = 'source-over';
  tctx.globalAlpha = 1;

  ctx.drawImage(tintCanvas, 0, 0, sw, sh, dx, dy, dw, dh);
}
