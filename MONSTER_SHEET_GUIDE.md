# Adding Your Monster Sprite Sheet (Texture Mapping Guide)

Stage 1 (`Moonlit Ramparts`) separates gameplay logic, hitboxes, and AI from monster visuals so you can drop in your upcoming monster sprite sheet without changing any combat or stage code.

## Stage 1 Monster IDs & Hitboxes

Defined in [`src/data/monsterDefs.ts`](src/data/monsterDefs.ts):

| Monster ID | Role | Hitbox (`w × h`, `offsetY`) | Default States Used |
| --- | --- | --- | --- |
| `ghoul_stalker` | Ground melee shambler | `40 × 74`, `offsetY: 0` | `move`, `attack`, `death` |
| `crimson_bat` | Flying swooper | `46 × 34`, `offsetY: -16` | `idle`, `move`, `death` |
| `bone_knight` | Armored spear thrower | `48 × 96`, `offsetY: 0` | `move`, `attack`, `death` |
| `gargoyle_lancer` | Perching/diving winged guard | `54 × 86`, `offsetY: -8` | `idle`, `move`, `attack`, `death` |
| `dread_archon` | Stage 1 Boss (2 phases) | `78 × 148`, `offsetY: 0` | `idle`, `move`, `attack`, `death` |

## How to Map a Monster Sprite Sheet

1. **Place the extracted transparent PNG atlas** inside:
   ```text
   public/assets/sprites/monsters/
   ```
   You can reuse the background-removal and packing helpers in `scripts/extract_sprites.py` if your monster sheet is a JPEG on a solid dark background.

2. **Add `spriteMapping` to the target monster** in `src/data/monsterDefs.ts`:
   ```ts
   ghoul_stalker: {
     // ...existing stats & hitbox...
     spriteMapping: {
       sheetUrl: './assets/sprites/monsters/ghoul_stalker.png',
       scale: 0.65,
       defaultFacingRight: true, // set false if your sheet faces left
       animations: {
         idle:   { fps: 6,  loop: true,  frames: [{ x: 0, y: 0, w: 96, h: 120, anchorX: 48, anchorY: 116 }] },
         move:   { fps: 10, loop: true,  frames: [{ x: 96, y: 0, w: 96, h: 120, anchorX: 48, anchorY: 116 }] },
         attack: { fps: 12, loop: false, frames: [{ x: 192, y: 0, w: 120, h: 120, anchorX: 48, anchorY: 116 }] },
         hurt:   { fps: 8,  loop: false, frames: [{ x: 312, y: 0, w: 96, h: 120, anchorX: 48, anchorY: 116 }] },
         death:  { fps: 10, loop: false, frames: [{ x: 408, y: 0, w: 110, h: 120, anchorX: 55, anchorY: 116 }] },
       },
     },
   },
   ```

3. **Verify alignment in-game**:
   - Press **`F2`** while playing to show every enemy's canonical hitbox outline, red foot-anchor crosshair (`x, y`), monster ID, and active `animState`.
   - Adjust `anchorX`, `anchorY`, and `scale` until the sprite sits squarely on the stone floor and matches the hitbox.
   - Missing optional animations gracefully fall back to `idle` or `move`.
