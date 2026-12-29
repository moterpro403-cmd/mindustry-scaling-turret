# Apex Reaper — Scaling Turret & Ancient Sovereign Mod for Mindustry (`v2.5.3`)

A **Mindustry v7 & v8** JavaScript mod adding the **Apex Reaper** (a 4×4 New Horizon–styled early-game scaling turret) and the **Ancient Sovereign** (an endgame New Horizon–style Ancient boss dreadnought engineered to duel and beat **Nucleoid**).

## Ancient Sovereign — Endgame Ancient Boss Dreadnought (`v2.5.3`)

Constructible from the 4×4 **Ancient Ship Dock** (Units tab, always unlocked):

- **Full-Detail New Horizon Pixel Art**: Elongated asymmetric dreadnought hull (`768×1152`), matching detailed 4×4 orbital dock (`128×128`), live **Pester-style Black-Hole Singularity Engine**, **Spine Power Conduit** stream, and **Warp-Wake** diamond particles.
- **New Horizon-Grade Attack VFX, Target-Scaled Hit Animations & 11 Studio Sci-Fi `.ogg` Sound Effects**:
  - **11 Real Public-Domain Capital Ship Sci-Fi Audio Clips** (`sounds/ancient-*.ogg`, curated from [Endless Sky](https://github.com/endless-sky/endless-sky) / Freesound CC0): Korath Detainer rail-void cannon, Sheragi Dragonflame mega-lance, Hyperspace jump charge-up & warp shockwave boom, Plasma Discharger, Firelight plasma hit, Swarm Missile launch, Warhead detonation, Ion cannon, Quarg anti-missile PD, and Nuclear shockwave execute.
  - **7 Signature Target-Scaled On-Hit & Finisher Animations** (automatically scale up to cover massive `200`-size bosses like Nucleoid!):
    - **Void Dimension-Slash** (razor-sharp dark-core spatial rift tearing across enemies on Apex Reaper hits)
    - **Void Siphon Energy Tether** (curved golden-violet energy stream + plasma orb visibly draining from struck enemies back into Sovereign's Void Core)
    - **Ancient Rune Gate Piercing Rupture** (counter-rotating rune hexagons + `crossSpin` spears erupting through Central Plasma Lance targets)
    - **Solar Shield-Shatter Dome & Corona Collapse** (fracturing hexagonal shield plates on shielded bosses / golden corona bursts on hulls)
    - **Chrono-Stasis Diamond Fracture** (clamping twin amber-violet diamonds on Chrono-Swarm missile hits)
    - **Ion Electric Cage & Forked Chain-Lightning Arcs** (cyan-gold diamond cage + jumping chain arcs to 2 nearby enemies)
    - **2-Stage Execute Guillotine Finisher** (4 colossal crimson-white guillotine blades slam inward into a black singularity → reality-shattering supernova detonation!)
  - **Void Singularity Shockwave Pulse**: Every 5 seconds in combat, the Aft Black-Hole Engine executes a 32-tick collapsing-ring charge-up before unleashing a massive `360`-radius golden-crimson shockwave (`4,000` AoE dmg + `1,800` shield shred + knockback + `2` Void Corrosion stacks + Execute check).
- **Built to Beat Nucleoid**:
  - **480,000 HP** + `200` armor + **Adaptive Void Aegis** (`2,600`/hit & `24,000`/s burst cap) + **220,000 Pale-Gold Shield Arc** (`240°`, `r = 144`, `9,600/s` regen) + **Cross-Mod Harmful Status Immunity** + **Void Siphon Lifesteal**.
  - **True Void Corrosion Bypass**: Void Corrosion Max-HP% True Damage DoT, orbiting shards, crimson execute reticle, and Execute bypass **status-effect immunities (`NHUnitTypes.immunise`) AND boss `rawDamage` DPS caps (`NucleoidEntity`)**.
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

