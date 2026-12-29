# Apex Reaper — Scaling Turret & Ancient Sovereign Mod for Mindustry (`v2.2.0`)

A **Mindustry v7 & v8** JavaScript mod adding the **Apex Reaper** (a 4×4 New Horizon–styled early-game scaling turret) and the **Ancient Sovereign** (a hand-crafted New Horizon–style Ancient capital dreadnought mounting the full 5-tier scaling Apex Reaper super-turret).

## Ancient Sovereign — Ancient Capital Ship (`v2.2.0`)

Constructible from the 4×4 **Ancient Ship Dock** (Units tab, always unlocked):

- **Hand-Crafted Ancient Pixel Art**: Built strictly in New Horizon's 9-color Ancient palette (`#989aa4`, `#6e7080`, `#4a4b53`, `#3c3d42`, `#2d2f39`, `#f2e878`, `#d89f6b`, `#ffa664`, `#dc804e`) with crisp 2.5D extruded armor slabs, exact 45° open-air wing trusses, tapered side outrigger blades, protruding antennae, and an octagonal aft singularity bay.
- **Hull & Defenses**: `42,000` HP, `28` armor, flying capital dreadnought with a **240° Pale-Gold Shield Arc** (`16,000` shield HP, `r = 128`) and a live **Pester-style Black-Hole Singularity Engine**.
- **7-Turret Loadout**:
  - **1× Ancient-Forged Dorsal Apex Reaper**: Animated multi-part super-turret with permanent **5-tier hit scaling** (`T1 Dormant` → `T5 Singularity`), Current-HP% hits, Max-HP% True Damage `Void Corrosion` DoT, **Void Arc**, **Central Plasma Lance**, **Execute Frenzy**, and **Chain-Execute Void Nova**.
  - **2× Heavy Ancient Twin-Jaw Pulse Cannons** (piercing pale-gold bolts), **2× Forward Auxiliary Ancient Lasers** (rapid orange-gold needles), and **2× Aft Ancient Point-Defense** turrets intercepting enemy projectiles.

## Balanced → OP 5-Tier Hit Scaling

Costs **`90 Copper, 65 Lead`** (always unlocked) and scales permanently with every landed hit (`+1` stack per hit, `+3` bonus stacks on Executes):

| Tier | Hits | Range | Unlocks & Power |
| :--- | :--- | :--- | :--- |
| **T1 · Dormant** | `0–49` | `250` | Humble early-game pace (`3.5%` Cur-HP, `1.0%/s × 4` True DoT, `8%` Exec, `52`-tick base reload). |
| **T2 · Awakened** | `50–149` | `275` | **Void Arc**: direct hits jump to `1` nearby enemy, spreading Void Corrosion. |
| **T3 · Overclocked** | `150–399` | `305` | **Central Plasma Lance** (piercing rail-beam every 5th shot, `1.5×` Cur-HP + `2` DoT stacks) & **Execute Frenzy** (`+45%` fire rate for 3s on Execute). |
| **T4 · Sovereign** | `400–999` | `335` | **Chain-Execute Void Nova** (`64`r shockwave on Execute that spreads DoT & chains up to 2×), Lance every 4th shot, `2×` Void Arc. |
| **T5 · SINGULARITY** | `1000+` | `370` | **Earned OP Apex**: Lance every 3rd shot, `92`r 3-deep Chain-Execute Nova, `3×` Void Arc, up to `38%` Cur-HP hit, `8.5%/s × 12` True DoT, `34%` Execute (`40%` w/ Phase), `3.4×` fire rate (`4.9×` in Frenzy). |

## Distinct Ammo Identities

- **Copper / Lead / Scrap**: Cheap Wave-1 stack farmers (`0.8×–0.85×`).
- **Coal / Pyratite**: Ignites targets (`Burning` + `1.05×` DoT).
- **Silicon / Metaglass**: Fast **homing seekers** for farming hits on air swarms.
- **Plastanium**: **Void Cluster Shrapnel** (splits into 3 DoT-spreading fragments).
- **Thorium / Tungsten**: **Piercing Rail Slugs** (`3` pierce, every pierce adds a Hit Stack).
- **Phase Fabric**: **Warp Execution Bolts** (`+6%` bonus Execute threshold — up to `40%` Max HP!).
- **Surge Alloy / Carbide**: **Void Storm Rounds** (impact lightning + `1.65×` True DoT multiplier).

## Installation (PC & Android)

1. Open **Mindustry** → **Mods** → **Import Mod** → **Import from GitHub**.
2. Enter:
   ```
   moterpro403-cmd/mindustry-scaling-turret
   ```
3. Restart Mindustry when prompted, then build **Apex Reaper** (Turret tab) or **Ancient Ship Dock** (Units tab).

