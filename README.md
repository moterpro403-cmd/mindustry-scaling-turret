# Apex Reaper — Scaling Turret & Ancient Sovereign Mod for Mindustry (`v2.6.0`)

A **Mindustry v7 & v8** JavaScript mod adding the **Apex Reaper** (a 4×4 New Horizon–styled early-game scaling turret) and the **Ancient Sovereign** (an endgame New Horizon–style Ancient boss dreadnought balanced for a **High-Diff 1v1 vs Nucleoid**, with **Apex Stat-Steal Assimilation**).

## Ancient Sovereign — Endgame Ancient Boss Dreadnought (`v2.6.0`)

Constructible from the 4×4 **Ancient Ship Dock** (Units tab, always unlocked):

- **Full-Detail New Horizon Pixel Art**: Elongated asymmetric dreadnought hull (`768×1152`), matching detailed 4×4 orbital dock (`128×128`), live **Pester-style Black-Hole Singularity Engine**, **Spine Power Conduit** stream, and **Warp-Wake** diamond particles.
- **High-Diff Nucleoid Balance**:
  - **320,000 Base HP** + `135` Base Armor + **120,000 Pale-Gold Shield Arc** (`240°`, `r = 144`, `4,500/s` regen) + **Adaptive Void Aegis** (`4,500`/hit & `42,000`/s burst cap) + **Cross-Mod Harmful Status Immunity**.
  - **Boss Singularity Attenuation**: Void Corrosion & Void True Pierce bypass status immunity and armor, with fair boss DPS attenuation (`28,000` base true DPS, scaling up with stolen Damage!) and a `16%` base mega-boss Execute cap (`> 200k` HP) so a fresh 0-kill Sovereign fights a dramatic **High-Diff** duel through Nucleoid's twin-Pester phase before clutching victory!
- **Apex Stat-Steal Assimilation (Permanent Kill Growth)**:
  - **T1 – T3 Defeated Foes (`< 4,000` HP)** → **Flat Stat Steal** per kill:
    - **T1 (`< 450` HP)**: `+350` HP, `+0.35` Armor, `+200` Shield, `+0.4%` DMG, `+0.25%` RoF, `+0.1%` Speed
    - **T2 (`450–1,499` HP)**: `+850` HP, `+0.75` Armor, `+500` Shield, `+0.8%` DMG, `+0.45%` RoF, `+0.15%` Speed
    - **T3 (`1,500–3,999` HP)**: `+1,800` HP, `+1.5` Armor, `+1,000` Shield, `+1.5%` DMG, `+0.75%` RoF, `+0.25%` Speed
  - **T4 – Nucleoid-Class Defeated Foes (`>= 4,000` HP)** → **Percentage Stat Steal** per kill (plus golden-crimson Soul Assimilation Crown VFX & live HUD bars!):
    - **T4 (`4k–14.9k` HP)**: `12%` HP, `10%` Armor, `12%` Shield, `+3.5%` DMG, `+1.8%` RoF, `+0.5%` Speed
    - **T5 (`15k–49.9k` HP)**: `15%` HP, `12%` Armor, `15%` Shield, `+6%` DMG, `+3%` RoF, `+0.9%` Speed
    - **T6+ / Pester Boss (`50k–499k` HP)**: `18%` HP, `15%` Armor, `18%` Shield, `+12%` DMG, `+6%` RoF, `+1.8%` Speed
    - **Nucleoid-Class Flagship (`>= 500k` HP)**: `18%` HP (`+180k` from Nucleoid!), `18%` Armor (`+39.6`!), `18%` Shield, `+18%` DMG, `+9%` RoF, `+3%` Speed!
- **New Horizon-Grade Attack VFX, 7 Target-Scaled Hit Animations & 11 Studio Sci-Fi `.ogg` Sound Effects**:
  - **11 Real Public-Domain Capital Ship Sci-Fi Audio Clips** (`sounds/ancient-*.ogg`, curated from [Endless Sky](https://github.com/endless-sky/endless-sky) / Freesound CC0).
  - **7 Signature Target-Scaled On-Hit & Finisher Animations** (Void Dimension-Slash, Void Siphon Energy Tether, Ancient Rune Gate Piercing Rupture, Solar Shield-Shatter Dome, Chrono-Stasis Diamond Fracture, Ion Electric Cage & Chain-Lightning Arcs, and 2-Stage Execute Guillotine Finisher).
  - **Void Singularity Shockwave Pulse**: Every 5 seconds in combat, 32-tick engine charge-up → `360`-radius shockwave (`4,000` AoE dmg + `1,800` shield shred + knockback + `2` Void Corrosion stacks + Execute check).
- **5 Completely Unique Animated Weapon Systems (9 Mounted Turrets)**:
  1. **1× Dorsal Ancient-Forged Apex Reaper** (8 animated parts): Battle-forged T2 launch, 5-tier hit scaling, `560–680` range, custom Singularity Spear shells, Void True Pierce, Central Plasma Lance (`crossSpin` muzzle blast) & Chain-Execute Void Nova.
  2. **2× Mid-Hull Solar-Obliterator Lance Cannons** (4 animated parts — opening mandibles + recoiling inner lance + spinning plasma star): 18-tick converging geometric charge-up → custom golden Energy Spears with `2.2×` bonus shield shred, `crossSpin` golden detonation & 3-chain Solar Lightning.
  3. **2× Aft Chrono-Swarm VLS Missile Pods** (2 animated parts — flaring louver heat-wings): Staggered 4-missile billowing-smoke VLS salvos of curving homing darts that detonate in Chrono-Diamond shockwaves and apply **Void Corrosion**.
  4. **2× Forward Prow Ion-Disruptor Rail Projectors** (3 animated parts — alternating recoiling barrels + rotating cyan-gold core ring): Instant piercing electric `triLine` rail beams (`510` range) that apply `Shocked` and disrupt shields.
  5. **2× Outer Wing-Blade Aegis Prism Point-Defense Arrays** (animated rotating prism halo): Ultra-fast `2.5`-tick crystalline golden interceptors (`360` range, `550` dmg — obliterates Nucleoid's missile swarms!).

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

## Audio Credits

All 11 sound effects in `sounds/` are Public Domain (CC0) sci-fi space-combat audio clips sourced from [Endless Sky](https://github.com/endless-sky/endless-sky) (derived from Freesound.org public domain recordings, including contributions by TheHadnot, Nbs Dark, Saugia, and Lia Gerty), trimmed and mastered for Mindustry.

## Installation (PC & Android)

1. Open **Mindustry** → **Mods** → **Import Mod** → **Import from GitHub**.
2. Enter:
   ```
   moterpro403-cmd/mindustry-scaling-turret
   ```
3. Restart Mindustry when prompted, then build **Apex Reaper** (Turret tab) or **Ancient Ship Dock** (Units tab).

