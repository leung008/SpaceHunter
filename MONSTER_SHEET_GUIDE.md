# Monster Sprite Sheet Mapping Guide

All 5 Stage 1 monsters are now texture-mapped from [`assets_raw/Monster_Sheet.jpeg`](assets_raw/Monster_Sheet.jpeg) into the packed transparent atlas [`public/assets/sprites/monsters/stage1_monsters.png`](public/assets/sprites/monsters/stage1_monsters.png) with metadata generated at [`src/data/monsterAtlas.json`](src/data/monsterAtlas.json).

## Mapped Stage 1 Monsters

Configured via [`src/data/monsterDefs.ts`](src/data/monsterDefs.ts):

| Monster ID | Role | Hitbox (`w × h`, `offsetY`) | Scale | Animations Mapped |
| --- | --- | --- | --- | --- |
| `ghoul_stalker` | Ground melee shambler | `40 × 74`, `offsetY: 0` | `0.72` | `idle`, `move`, `attack`, `death` |
| `crimson_bat` | Flying swooper | `46 × 34`, `offsetY: -16` | `0.56` | `idle`, `move`, `attack`, `death` |
| `bone_knight` | Armored spear thrower | `48 × 96`, `offsetY: 0` | `0.76` | `idle`, `move`, `attack`, `death` |
| `gargoyle_lancer` | Perching/diving winged guard | `54 × 86`, `offsetY: -8` | `0.74` | `idle`, `move`, `attack`, `death` |
| `dread_archon` | Stage 1 Boss (2 phases) | `78 × 148`, `offsetY: 0` | `0.95` | Phase 1 & `phase2Animations`: `idle`, `move`, `attack`, `death` |

## Updating or Re-Extracting the Sheet

1. Replace `assets_raw/Monster_Sheet.jpeg` (or update bounds/scales in [`scripts/extract_monsters.py`](scripts/extract_monsters.py)).
2. Run:
   ```bash
   npm run extract-monsters
   ```
   This uses 8-connected-component segmentation with satellite clustering (keeps detached slash arcs, shards, rubble, and smoke wisps together with their owning sprite while preventing neighbor bleed), removes enclosed background pockets, un-premultiplies soft glows, packs `public/assets/sprites/monsters/stage1_monsters.png`, and writes `src/data/monsterAtlas.json`.
3. Press **`F2`** in-game to verify canonical hitbox outlines, red foot/anchor crosshairs, and active `animState` labels.
