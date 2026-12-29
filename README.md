# Apex Reaper — Scaling Turret & Ancient Sovereign Mod for Mindustry (`v2.3.0`)

A **Mindustry v7 & v8** JavaScript mod adding the **Apex Reaper** (a 4×4 New Horizon–styled early-game scaling turret) and the **Ancient Sovereign** (an endgame New Horizon–style Ancient boss dreadnought engineered to duel and beat **Nucleoid**).

## Ancient Sovereign — Endgame Ancient Boss Dreadnought (`v2.3.0`)

Constructible from the 4×4 **Ancient Ship Dock** (Units tab, always unlocked):

- **Sleek New Horizon Ancient Pixel Art**: Elongated asymmetric dreadnought hull (`768×1152`) locked to New Horizon's crisp 9-color Ancient palette, mounting a matching 7-part animated **Ancient-Forged Apex Reaper** super-turret + live **Pester-style Black-Hole Singularity Engine**.
- **Built to Beat Nucleoid**:
  - **480,000 HP** + `200` armor + **Adaptive Void Aegis** (`2,600`/hit & `24,000`/s burst cap) + **220,000 Pale-Gold Shield Arc** (`240°`, `r = 144`, `9,600/s` regen) + **Cross-Mod Harmful Status Immunity** (blocks New Horizon's `entangled`/EMP) + **Void Siphon Lifesteal** on Apex Reaper hits & Executes.
  - **True Void Corrosion Bypass**: Void Corrosion's Max-HP% True Damage DoT & Execute now bypass **status-effect immunities (`NHUnitTypes.immunise`) AND boss `rawDamage` DPS caps (`NucleoidEntity`)** while rendering orbiting void shards + crimson execute lock-on reticles directly on immune bosses!
- **9-Turret Boss Loadout**:
  - **1× Dorsal Ancient-Forged Apex Reaper** (launches battle-forged at **T2 Awakened**, `560–680` range, `+3` stacks/hit, Void True Pierce + Plasma Lance + Chain-Execute Void Nova).
  - **4× Heavy Ancient Twin-Jaw Pulse Cannons** + **2× Forward Auxiliary Rapid Lasers** (all armor-piercing & feeding Hit Stacks into the Apex Reaper core).
  - **2× Floating Wing-Blade Super Point-Defense** (`550` dmg, `2.5`-tick reload, `340` range — shreds Nucleoid's 45-missile salvos!).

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

