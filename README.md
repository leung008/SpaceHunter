# SpaceHunter — Stage 1: Moonlit Ramparts

A gothic Castlevania-style 2D action-platformer built for the web with Vite, TypeScript, and HTML5 Canvas using custom Normal Armor and Enhanced Armor sprite sheets.

**Play live on GitHub Pages:** https://leung008.github.io/SpaceHunter/

## Armor Forms & Core Mechanics

- **3 HP & Recovery Drops** — You have **3 discrete HP** (each enemy hit, projectile, or pitfall costs 1 HP). Defeated monsters randomly drop glowing crimson **HP recovery vials** (`+1 HP`, or `+150` score when already at full `3/3` HP).
- **Normal Armor** — Red armor with cyan thrusters, cyan blaster, energy blade melee (slices enemy projectiles), jumping with coyote time and jump buffering, and **short-term jetpack flight (`1.35s`)**.
- **Power-Up Drops & 8-Second Evolution** — Defeated mobs randomly drop golden **Solar Armor Cores**. Collecting **3 cores** transforms you into **Enhanced Armor** for **8 seconds**, after which you automatically revert back to Normal Armor (`0/3` cores).
- **Enhanced Armor (8s)** — Golden winged armor with heavy piercing plasma lance + twin wing bolts, wider golden melee crescent, flight afterimages, **`3.40s` jetpack flight (~2.5× longer)**, and immediate **Super Beam** readiness.
- **Hyperion Super Beam (`U` / `E` / `Q` / `F`)** — Fires a screen-spanning golden beam that obliterates all non-boss mobs in front of the character and deals sustained heavy damage to the Stage 1 boss (`Dread Archon`).

## Controls

### Keyboard / Mouse

| Action | Keys / Input |
| --- | --- |
| Move | `A` / `D` or `←` / `→` |
| Jump / Hold Airborne to Fly | `Space` / `W` / `↑` / `C` |
| Dedicated Jetpack Hold | `Shift` / `L` |
| Drop Through One-Way Ledges | `S` / `↓` + Jump |
| Shoot Blaster | `J` / `Z` / Left Click |
| Energy Blade Melee | `K` / `X` / Right Click |
| Hyperion Super Beam (Enhanced) | `U` / `E` / `Q` / `F` |
| Pause / Mute / Debug Overlay | `P` (or `Esc`) / `M` / `F2` |

### Gamepad (Standard Layout)

| Action | Button / Stick |
| --- | --- |
| Move | Left Stick / D-Pad |
| Jump / Hold Airborne to Fly | `A` / `Cross` |
| Dedicated Jetpack Hold | `LB` (`L1`) / `LT` (`L2`) |
| Drop Through One-Way Ledges | Down + `A` / `Cross` |
| Shoot Blaster | `X` / `Square` / `RT` (`R2`) |
| Energy Blade Melee | `B` / `Circle` |
| Hyperion Super Beam (Enhanced) | `Y` / `Triangle` / `RB` (`R1`) |
| Pause / Resume | `Start` / `Options` |
| Mute (in-game) / Restart (paused) | `Back` / `Select` |
| Confirm (menus) | `Start` or `A` / `Cross` |

## Local Development

```bash
npm install
npm run dev
```

To create a production build for static hosting (`dist/`):

```bash
npm run build
npm run preview
```

To re-extract character or monster atlases from `assets_raw/`:

```bash
npm run extract-sprites
npm run extract-monsters
```

## Monster Sprite Sheet Mapping

All 5 Stage 1 monsters (`ghoul_stalker`, `crimson_bat`, `bone_knight`, `gargoyle_lancer`, and 2-phase Boss `dread_archon`) are texture-mapped from `assets_raw/Monster_Sheet.jpeg` into `public/assets/sprites/monsters/stage1_monsters.png`. See [MONSTER_SHEET_GUIDE.md](MONSTER_SHEET_GUIDE.md) and press `F2` in-game to inspect hitboxes, foot anchors, and active `animState` labels.
