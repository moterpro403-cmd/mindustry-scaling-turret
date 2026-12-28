# Apex Reaper — Scaling Turret Mod for Mindustry

A **Mindustry v7 & v8** JavaScript mod adding the **Apex Reaper**, a 4×4 New Horizon–styled siege turret that scales infinitely as it fights and consumes materials.

## Features

- **Dual Permanent Scaling (Hits + Materials)**:
  - Every landed hit grants **+1 Hit Stack** (and every Execute grants **+3 bonus stacks**).
  - Every item fed into the turret adds permanent **Material Power** weighted by tier (Copper/Lead `+1` up to Phase Fabric `+14` with bonus Execute scaling and Surge Alloy `+16` with bonus DoT scaling; supports Serpulo & Erekir ammo).
  - **Infuse Excess Mode**: Click the turret to toggle the download icon — when enabled, it devours incoming conveyor/unloader items even when ammo is full to supercharge scaling.
  - All stacks persist across world saves and display on live HUD bars + an evolving orbital energy aura.
- **Current-Health % Direct Hits**: Deals flat base damage plus **`4.5% → 35%` of the target's current HP** (scaled further by ammo tier).
- **Max-Health % True Damage DoT (`Void Corrosion`)**: Applies up to **`5 → 10` stacks** dealing **`1.5% → 7.5%` Max HP/s per stack** as armor-ignoring true damage.
- **Low-Health Execute**: Instantly destroys enemies at or below **`10% → 32%` Max HP** (up to `38%` with Phase Fabric) on both direct hits and DoT ticks.

## Installation (PC & Android)

1. Open **Mindustry** → **Mods** → **Import Mod** → **Import from GitHub**.
2. Enter:
   ```
   moterpro403-cmd/mindustry-scaling-turret
   ```
3. Restart Mindustry when prompted, then build **Apex Reaper** from the **Turret** category (4×4).
