# Apex Reaper — Scaling Turret Mod for Mindustry

A **Mindustry v7 & v8** JavaScript mod adding the **Apex Reaper**, a 4×4 New Horizon–styled siege turret available from the **early game** (`90 Copper, 65 Lead`, always unlocked) that scales endlessly into the late game.

## Features

- **Early-Game Ready**: Costs only **`90 Copper, 65 Lead`** and accepts early-game ammo (**Copper, Lead, Scrap, Coal, Silicon, Metaglass**) all the way up to endgame **Phase Fabric, Surge Alloy, and Carbide**.
- **Dual Permanent Scaling (Hits + Materials)**:
  - Every landed hit grants **+1 Hit Stack** (and every Execute grants **+3 bonus stacks**).
  - Every item fed into the turret adds permanent **Material Power** weighted by tier.
  - **Infuse Excess Mode**: Click the turret to toggle the download icon — when enabled, it devours incoming conveyor/unloader items even when ammo is full to supercharge scaling.
- **Current-Health % Direct Hits**: Deals flat base damage plus **`4.5% → 35%` of the target's current HP** (scaled further by ammo tier).
- **Max-Health % True Damage DoT (`Void Corrosion`) + Live Status VFX**:
  - Stacks up to **`5 → 10`×**, dealing **`1.5% → 7.5%` Max HP/s per stack** as armor-ignoring true damage.
  - **Live Status Effects**: Contracting violet-crimson fracture sigil on apply, rising void runes, periodic true-damage melt pulses, a rotating hex aura with orbiting **Void Crystal Shards** matching active stack count, and a pulsing **crimson Execute Lock-On Reticle** when an enemy enters the execute danger zone.
- **Low-Health Execute**: Instantly destroys enemies at or below **`10% → 32%` Max HP** (up to `38%` with Phase Fabric) on both direct hits and DoT ticks with a crimson guillotine X-slash shockwave.

## Installation (PC & Android)

1. Open **Mindustry** → **Mods** → **Import Mod** → **Import from GitHub**.
2. Enter:
   ```
   moterpro403-cmd/mindustry-scaling-turret
   ```
3. Restart Mindustry when prompted, then build **Apex Reaper** from the **Turret** tab (4×4).
