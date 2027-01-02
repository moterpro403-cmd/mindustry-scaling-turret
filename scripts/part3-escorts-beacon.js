// ============================================================================
// v2.26.0 PRE-SERPULO ESCORT & SUPPORT FLEET — ANCIENT WARDEN & RELIC MENDER
// ============================================================================
var COL_MENDER_MINT = Color.valueOf("84f491");

// Zero-allocation thruster offset tables for escort hyperjump breakout trails
var WARDEN_JUMP_NOZZLES = [
    [-4.3,  -26.2, 8.8, 940, 1], // Port primary stern plasma vernier
    [ 4.3,  -26.2, 8.8, 940, 1], // Starboard primary stern plasma vernier
    [-24.0, -16.8, 3.8, 560, 0], // Port outer wingtip shear wake
    [ 24.0, -16.8, 3.8, 560, 0]  // Starboard outer wingtip shear wake
];
var MENDER_JUMP_NOZZLES = [
    [  0.0, -18.0, 9.6, 820, 1], // Central recessed harmonic thruster
    [-12.0, -12.0, 4.2, 520, 0], // Port truss slipstream pod
    [ 12.0, -12.0, 4.2, 520, 0]  // Starboard truss slipstream pod
];

var escortWarpInFx = new Effect(42, 160, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var col = e.color != null ? e.color : COL_ANCIENT_GOLD;
    var grow = Interp.pow3Out.apply(fin);
    Draw.z(Layer.effect + 0.04);
    Draw.blend(Blending.additive);
    Tmp.c2.set(col);
    Tmp.c2.a = fout * 0.65;
    Fill.light(e.x, e.y, 18, (14 + 34 * grow), Tmp.c2, Color.clear);
    Draw.color(col, fout * 0.9);
    Lines.stroke(2.6 * fout);
    Lines.poly(e.x, e.y, 8, 8 + 30 * grow, 22.5 + fin * 45);
    Draw.color(Color.white, fout * 0.95);
    Lines.stroke(1.2 * fout);
    Lines.circle(e.x, e.y, 6 + 22 * grow);
    Drawf.tri(e.x, e.y, 6 * fout, 24 * fout, e.rotation);
    Drawf.tri(e.x, e.y, 6 * fout, 24 * fout, e.rotation + 180);
    Draw.blend();
    Draw.reset();
}));

// Phase 1 Renderer: Subspace Slip Corridor + 3D Aperture Lock + Relativistic Lorentz-Stretched Ghost Streak-In!
function drawEscortHyperjumpInbound(x, y, rot, fin, col, uType, seed, showAperture) {
    if (Vars.headless) return;
    var t = Time.time;
    var f = Mathf.clamp(fin, 0, 1);
    var fout = 1.0 - f;
    var baseCol = col != null ? col : COL_ANCIENT_GOLD;
    var secCol = (uType === relicMender) ? COL_ANCIENT_GOLD : COL_VOID_BRIGHT;
    var ux = Angles.trnsx(rot, 1);
    var uy = Angles.trnsy(rot, 1);
    var corrLen = 540.0;

    Draw.z(Layer.effect - 0.12);
    Draw.blend(Blending.additive);

    // 1) Incoming Subspace Corridor Vector Guide + 4 Cascading New Horizon Slip-Arrows
    var guideAlpha = Math.sin(Math.min(1, f * 1.15) * Math.PI * 0.5) * (0.45 + 0.55 * f);
    var tailX = x - ux * corrLen;
    var tailY = y - uy * corrLen;
    Draw.color(secCol, 0.24 * guideAlpha);
    Lines.stroke(5.5 * (0.4 + 0.6 * f));
    Lines.line(tailX, tailY, x, y);
    Draw.color(baseCol, 0.52 * guideAlpha);
    Lines.stroke(2.0 * (0.5 + 0.5 * f));
    Lines.line(tailX, tailY, x, y);

    for (var ai = 0; ai < 4; ai++) {
        var aProg = ((f * 2.4 + ai * 0.25) % 1.0);
        var aDist = corrLen * (1.0 - aProg);
        var ax = x - ux * aDist;
        var ay = y - uy * aDist;
        var aEnv = Math.sin(aProg * Math.PI);
        if (typeof drawNhArrow === "function") {
            drawNhArrow(ax, ay, rot, 0.68 + 0.42 * aEnv, (ai % 2 === 0) ? baseCol : secCol, 0.86 * aEnv * guideAlpha);
        }
    }

    // 2) 3D Tilted Subspace Exit Aperture at (x, y) (contracts & charges into a white-hot pinpoint)
    if (showAperture !== false) {
        var apR = (uType === relicMender ? 26.0 : 34.0) * (0.36 + 0.64 * Interp.pow2Out.apply(fout));
        gateBloom(x, y, apR * 2.6 + 24 * f, baseCol, 0.24 + 0.46 * f, Layer.effect - 0.14);
        Draw.z(Layer.effect - 0.08);
        Draw.blend(Blending.additive);
        if (typeof draw3DRing === "function") {
            draw3DRing(x, y, apR * 1.35, 20, 1.04, 0.25 * Math.sin(t * 0.04 + seed), t * 0.055 + seed, 240, 0, 2.2 * (0.55 + 0.45 * f), baseCol, COL_VOID_DARK, 0.88, 4, 0);
            draw3DRing(x, y, apR * 0.88, 18, 0.72, -0.35 * Math.cos(t * 0.05 + seed), -t * 0.075 + seed, 240, 0, 1.5 * (0.55 + 0.45 * f), secCol, COL_VOID_DARK, 0.76, 3, 0);
        }
        Draw.color(baseCol, 0.75 * f);
        Lines.stroke(1.4 * (0.5 + 0.5 * f));
        Lines.poly(x, y, 4, apR * 0.62, rot + 45 + t * 2.2);
        Draw.color(Color.white, 0.92 * Interp.pow2In.apply(f));
        Fill.circle(x, y, 2.5 + 9.5 * Interp.pow3In.apply(f));
    }

    // 3) Final 32%: Relativistic Lorentz-Stretched Ghost Silhouette screaming out of hyperspace!
    if (f >= 0.68) {
        var sFin = Mathf.clamp((f - 0.68) / 0.32, 0, 1);
        var rem = 1.0 - Interp.pow4Out.apply(sFin);
        var dist = 520.0 * rem;
        var gx = x - ux * dist;
        var gy = y - uy * dist;
        var backAng = rot + 180;

        // Blazing plasma slip-ribbon trailing behind the screaming ghost silhouette
        var wakeLen = 220.0 + 420.0 * rem;
        var wakeW = (uType === relicMender ? 9.5 : 13.0) * (0.55 + 0.65 * sFin);
        Draw.z(Layer.flyingUnitLow - 0.004);
        Draw.color(secCol, 0.42 * sFin);
        Drawf.tri(gx, gy, wakeW * 1.65, wakeLen * 1.15, backAng);
        Draw.color(baseCol, 0.85 * sFin);
        Drawf.tri(gx, gy, wakeW, wakeLen, backAng);
        Draw.color(Color.white, 0.95 * sFin);
        Drawf.tri(gx, gy, wakeW * 0.44, wakeLen * 0.72, backAng);

        // Relativistic Lorentz-stretched translucent ship icon braking smoothly to 1.0x at exit!
        if (uType != null && uType.fullIcon != null) {
            var reg = uType.fullIcon;
            if (reg.found && reg.found() && reg.width > 0 && reg.height > 0) {
                var squishX = 1.0 - 0.28 * rem;
                var stretchY = 1.0 + 2.25 * rem;
                Draw.z(Layer.flyingUnit + 0.07);
                Tmp.c1.set(baseCol).lerp(Color.white, 0.55 + 0.35 * rem);
                Tmp.c1.a = 0.28 + 0.68 * sFin;
                Draw.color(Tmp.c1);
                Draw.rect(reg, gx, gy, reg.width * Draw.scl * squishX, reg.height * Draw.scl * stretchY, rot - 90);
            }
        }
        Drawf.light(gx, gy, 115 * sFin, baseCol, 0.75 * sFin);
    }

    Draw.blend();
    Draw.reset();
}

// Phase 2 Realspace Breakout Effect: 3D Braking Shockwave + 940 wu Thruster Hyperjump Trails + Hull Flash!
var escortHyperjumpArrivalFx = new Effect(76, 2200, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var rot = e.rotation;
    var uType = e.data;
    var isMender = (uType === relicMender);
    var col = e.color != null ? e.color : (isMender ? COL_MENDER_MINT : COL_ANCIENT_GOLD);
    var secCol = isMender ? COL_ANCIENT_GOLD : COL_VOID_BRIGHT;
    var ux = Angles.trnsx(rot, 1);
    var uy = Angles.trnsy(rot, 1);
    var rx = Angles.trnsx(rot - 90, 1);
    var ry = Angles.trnsy(rot - 90, 1);
    var backAng = rot + 180;
    var grow = Interp.pow3Out.apply(fin);

    // 1) Crisp star-flare flash at realspace snap
    e.scaled(18, cons(function(f) {
        drawEndFlash(f.x, f.y, isMender ? 0.68 : 0.86, col, f.fin(), f.fout());
    }));

    gateBloom(e.x, e.y, (isMender ? 68 : 88) + (isMender ? 85 : 115) * grow, col, fout * fout * 0.78);

    // 2) Expanding 3D Dimensional Braking Ring + Octagonal Pre-Serpulo Shockwave
    Draw.z(Layer.effect + 0.05);
    Draw.blend(Blending.additive);
    var ringR = (isMender ? 18 : 24) + (isMender ? 76 : 104) * Interp.circleOut.apply(fin);
    if (typeof draw3DRing === "function") {
        draw3DRing(e.x, e.y, ringR * 1.15, 22, 1.06, 0.22 * fin, (rot * Math.PI / 180) + fin * 1.2, 280, 0, (isMender ? 3.2 : 4.2) * fout, col, COL_VOID_DARK, 0.92 * fout, 0, 0);
    }
    Draw.color(Color.white, col, Math.min(1, fin * 1.35));
    Draw.alpha(0.92 * fout);
    Lines.stroke((isMender ? 2.6 : 3.6) * fout);
    Lines.poly(e.x, e.y, 8, ringR * 0.78, rot + 22.5 + fin * 35);
    Draw.color(secCol, 0.68 * fout);
    Lines.stroke((isMender ? 1.5 : 2.1) * fout);
    Lines.square(e.x, e.y, ringR * 0.58, rot + 45 - fin * 40);

    // 3) Pixel-Aligned Relativistic Thruster Hyperjump Entry Trails (zero-allocation!)
    var nozzles = isMender ? MENDER_JUMP_NOZZLES : WARDEN_JUMP_NOZZLES;
    var trailLayer = Layer.flyingUnitLow - 0.002;
    fxRand.setSeed(e.id * 31 + 7);
    for (var ni = 0; ni < nozzles.length; ni++) {
        var nz = nozzles[ni];
        var nx = e.x + rx * nz[0] + ux * nz[1];
        var ny = e.y + ry * nz[0] + uy * nz[1];
        var nW = nz[2];
        var nLen = nz[3];
        var isMain = nz[4] === 1;
        var nCol = isMain ? col : secCol;

        // Tapered hyperspace plasma streak dissolving smoothly after breakout
        var tFin = Math.min(1, e.time / 54.0);
        if (tFin < 1.0) {
            var tf = Interp.pow2Out.apply(1.0 - tFin);
            var curLen = nLen * (0.35 + 0.65 * tf);
            Draw.z(trailLayer);
            Draw.color(nCol, Color.white, tf * 0.42);
            Draw.alpha((isMain ? 0.88 : 0.56) * tf);
            Drawf.tri(nx, ny, nW * tf, curLen, backAng);
            Fill.circle(nx, ny, nW * 0.55 * tf);
            Draw.color(Color.white, (isMain ? 0.94 : 0.65) * tf);
            Drawf.tri(nx, ny, nW * 0.40 * tf, curLen * 0.86, backAng);
        }

        // Scattered relativistic speed-lines along the wake (deterministic, zero-allocation!)
        Draw.z(trailLayer + 0.012);
        var lineCount = isMain ? 7 : 3;
        Lines.stroke((isMain ? 1.45 : 0.95) * fout);
        for (var si = 0; si < lineCount; si++) {
            var sDist = fxRand.random(24, nLen * 0.72);
            var sSpread = fxRand.range(isMain ? 14 : 9);
            var slx = nx - ux * sDist + rx * sSpread;
            var sly = ny - uy * sDist + ry * sSpread;
            Draw.color(Color.white, nCol, fin);
            Draw.alpha(0.75 * fout);
            Lines.lineAngle(slx, sly, backAng, 10 + 38 * fout);
        }
    }

    // 4) Additive Hull Flash Afterimage seamlessly handing off to the real escort unit!
    if (uType != null && uType.fullIcon != null) {
        var reg = uType.fullIcon;
        if (reg.found && reg.found() && reg.width > 0 && reg.height > 0) {
            var hOut = Interp.pow2Out.apply(fout);
            var hScl = 1.0 + 0.22 * hOut;
            Draw.z(Layer.flyingUnit + 0.08);
            Tmp.c1.set(col).lerp(Color.white, 0.55 * hOut);
            Tmp.c1.a = hOut * 0.88;
            Draw.color(Tmp.c1);
            Draw.rect(reg, e.x, e.y, reg.width * Draw.scl * hScl, reg.height * Draw.scl * hScl, rot - 90);
        }
    }

    Draw.blend();
    Drawf.light(e.x, e.y, (isMender ? 120 : 165) * fout, col, 0.85 * fout);
    Draw.reset();
}));

// --- 1. Ancient Warden (Pre-Serpulo Autonomous Escort Interceptor) ---
var wardenBolt = extend(BasicBulletType, {
    hitEntity: function(b, entity, health) {
        this.super$hitEntity(b, entity, health);
        if (entity != null && entity.apply != null) {
            entity.apply(voidCorrosion, 90);
        }
    }
});
wardenBolt.speed = 11.5;
wardenBolt.lifetime = 27;
wardenBolt.damage = 78;
wardenBolt.splashDamage = 24;
wardenBolt.splashDamageRadius = 18;
wardenBolt.pierce = true;
wardenBolt.pierceCap = 2;
wardenBolt.pierceBuilding = false;
wardenBolt.width = 5.5;
wardenBolt.height = 16;
wardenBolt.shrinkY = 0;
wardenBolt.frontColor = Color.white;
wardenBolt.backColor = COL_ANCIENT_GOLD;
wardenBolt.trailColor = COL_ANCIENT_GOLD;
wardenBolt.trailLength = 7;
wardenBolt.trailWidth = 1.6;
wardenBolt.hitColor = COL_ANCIENT_GOLD;
wardenBolt.hitEffect = Fx.hitLaserColor;
wardenBolt.despawnEffect = Fx.hitLaserColor;
wardenBolt.shootEffect = Fx.shootSmallColor;
wardenBolt.smokeEffect = Fx.none;

var wardenLanceWeapon = new Weapon();
wardenLanceWeapon.mirror = true;
wardenLanceWeapon.alternate = true;
wardenLanceWeapon.x = 2.0;
wardenLanceWeapon.y = 22.0;
wardenLanceWeapon.shootY = 4.5;
wardenLanceWeapon.reload = 11;
wardenLanceWeapon.recoil = 1.2;
wardenLanceWeapon.inaccuracy = 1.5;
wardenLanceWeapon.shootSound = ionShootSfx;
wardenLanceWeapon.shootSoundVolume = 0.28;
wardenLanceWeapon.bullet = wardenBolt;

var wardenPdWeapon = new PointDefenseWeapon("scaling-turret-ancient-warden-pd");
wardenPdWeapon.mirror = false;
wardenPdWeapon.x = 0;
wardenPdWeapon.y = -4.5;
wardenPdWeapon.reload = 10;
wardenPdWeapon.targetInterval = 5;
wardenPdWeapon.targetSwitchInterval = 6;
wardenPdWeapon.color = COL_ANCIENT_GOLD;
wardenPdWeapon.shootSound = prismShootSfx;
wardenPdWeapon.shootSoundVolume = 0.22;
var wardenPdBullet = new BulletType();
wardenPdBullet.shootEffect = Fx.sparkShoot;
wardenPdBullet.hitEffect = Fx.pointHit;
wardenPdBullet.maxRange = 175;
wardenPdBullet.damage = 42;
wardenPdWeapon.bullet = wardenPdBullet;

var ancientWarden = extend(UnitType, "ancient-warden", {
    draw: function(unit) {
        this.super$draw(unit);
        if (unit == null || unit.dead) return;
        var scale = unit.elevation;
        if (scale <= 0.01) return;
        var rot = unit.rotation - 90;
        var t = Time.time;
        var maxSpd = Math.max(0.1, this.speed);
        var spdRoot = Math.sqrt(Mathf.clamp(unit.vel.len2() / (maxSpd * maxSpd), 0, 1));
        var breath = 0.5 + 0.5 * Mathf.sin(t * 0.08 + (unit.id % 23) * 0.9);
        var backAng = unit.rotation + 180;

        // Twin stern plasma vernier jets (+/-4.3, -26.2)
        Draw.z(Layer.flyingUnitLow - 0.01);
        Draw.blend(Blending.additive);
        var jLen = (8.5 + 11.0 * spdRoot + 1.6 * breath) * scale;
        var jWid = (2.4 + 0.8 * spdRoot) * scale;
        for (var side = -1; side <= 1; side += 2) {
            var tx = unit.x + Angles.trnsx(rot, side * 4.3, -26.2);
            var ty = unit.y + Angles.trnsy(rot, side * 4.3, -26.2);
            Tmp.c2.set(COL_ANCIENT_GOLD);
            Tmp.c2.a = (0.42 + 0.24 * spdRoot) * scale;
            Fill.light(tx, ty, 10, (6.0 + 2.8 * spdRoot) * scale, Tmp.c2, Color.clear);
            Draw.color(COL_ANCIENT_GOLD, 0.88 * scale);
            Drawf.tri(tx, ty, jWid, jLen, backAng);
            Draw.color(Color.white, 0.94 * scale);
            Drawf.tri(tx, ty, jWid * 0.45, jLen * 0.62, backAng);

            // Breathing hull orange shoulder louver vents (+/-4.8, +2.75)
            var vx = unit.x + Angles.trnsx(rot, side * 4.8, 2.75);
            var vy = unit.y + Angles.trnsy(rot, side * 4.8, 2.75);
            Tmp.c2.set(COL_ANCIENT_ORANGE);
            Tmp.c2.a = (0.24 + 0.26 * breath) * scale;
            Fill.light(vx, vy, 10, (4.2 + 1.4 * breath) * scale, Tmp.c2, Color.clear);

            // Wingtip navigation strobe (+/-24.0, -16.8)
            var sc = ((t + (unit.id % 19) * 13) % 120) / 120.0;
            var sInt = sc < 0.08 ? Math.sin((sc / 0.08) * Math.PI) : 0;
            if (sInt > 0.05) {
                var nx = unit.x + Angles.trnsx(rot, side * 24.0, -16.8);
                var ny = unit.y + Angles.trnsy(rot, side * 24.0, -16.8);
                Draw.z(Layer.flyingUnit + 0.04);
                Draw.color(Color.white, 0.9 * sInt * scale);
                Fill.circle(nx, ny, 1.15 * sInt * scale);
                Tmp.c2.set(COL_ANCIENT_GOLD);
                Tmp.c2.a = 0.46 * sInt * scale;
                Fill.light(nx, ny, 10, 4.8 * sInt * scale, Tmp.c2, Color.clear);
                Draw.z(Layer.flyingUnitLow - 0.01);
            }
        }
        // Bow canyon conduit pulse gliding cleanly between the twin bow X-trusses
        var pOsc = 0.5 + 0.5 * Mathf.sin(t * 0.09);
        var bx = unit.x + Angles.trnsx(rot, 0, 11.5 + 6.0 * pOsc);
        var by = unit.y + Angles.trnsy(rot, 0, 11.5 + 6.0 * pOsc);
        Draw.z(Layer.flyingUnit + 0.03);
        Draw.color(COL_ANCIENT_GOLD, 0.55 * scale);
        Fill.poly(bx, by, 4, 1.3 * scale, unit.rotation + 45);
        Draw.blend();
        Draw.reset();
    }
});
ancientWarden.constructor = prov(function() { return UnitEntity.create(); });
ancientWarden.flying = true;
ancientWarden.lowAltitude = true;
ancientWarden.health = 7200;
ancientWarden.armor = 9;
ancientWarden.hitSize = 26;
ancientWarden.speed = 3.15;
ancientWarden.accel = 0.09;
ancientWarden.drag = 0.045;
ancientWarden.rotateSpeed = 4.6;
ancientWarden.range = 295;
ancientWarden.engineSize = 0;
ancientWarden.fogRadius = 38;
ancientWarden.circleTarget = true;
ancientWarden.outlineColor = Color.valueOf("2d2f39");
ancientWarden.outlineRadius = 2;
ancientWarden.alwaysUnlocked = true;
ancientWarden.envEnabled = Env.any;
ancientWarden.weapons.add(wardenLanceWeapon);
ancientWarden.weapons.add(wardenPdWeapon);
var wardenShield = new ShieldArcAbility();
wardenShield.radius = 32;
wardenShield.angle = 130;
wardenShield.regen = 2.8;
wardenShield.cooldown = 60 * 5;
wardenShield.max = 1800;
wardenShield.width = 4.5;
wardenShield.whenShooting = false;
wardenShield.color = COL_ANCIENT_GOLD;
ancientWarden.abilities.add(wardenShield);
modRefs.warden = ancientWarden;

// --- 2. Relic Mender (Pre-Serpulo Autonomous Repair & Shield Support Drone) ---
var menderBeam = new RepairBeamWeapon();
menderBeam.mirror = true;
menderBeam.x = 3.1;
menderBeam.y = 16.5;
menderBeam.shootY = 2.5;
menderBeam.beamWidth = 0.72;
menderBeam.repairSpeed = 2.6;
menderBeam.fractionRepairSpeed = 0.045;
menderBeam.targetBuildings = true;
menderBeam.targetUnits = true;
menderBeam.laserColor = COL_ANCIENT_GOLD;
menderBeam.laserTopColor = Color.white;
menderBeam.healColor = COL_MENDER_MINT;
var menderBeamBullet = new BulletType();
menderBeamBullet.maxRange = 195;
menderBeam.bullet = menderBeamBullet;

var relicMender = extend(UnitType, "relic-mender", {
    draw: function(unit) {
        this.super$draw(unit);
        if (unit == null || unit.dead) return;
        var scale = unit.elevation;
        if (scale <= 0.01) return;
        var rot = unit.rotation - 90;
        var t = Time.time;
        var breath = 0.5 + 0.5 * Mathf.sin(t * 0.075 + (unit.id % 19) * 1.1);
        var backAng = unit.rotation + 180;

        // Soft recessed stern thruster glow (0, -18.0)
        Draw.z(Layer.flyingUnitLow - 0.01);
        Draw.blend(Blending.additive);
        var tx = unit.x + Angles.trnsx(rot, 0, -18.0);
        var ty = unit.y + Angles.trnsy(rot, 0, -18.0);
        Tmp.c2.set(COL_MENDER_MINT);
        Tmp.c2.a = (0.38 + 0.22 * breath) * scale;
        Fill.light(tx, ty, 10, (5.5 + 2.0 * breath) * scale, Tmp.c2, Color.clear);
        Draw.color(COL_ANCIENT_GOLD, 0.78 * scale);
        Drawf.tri(tx, ty, 2.3 * scale, (6.8 + 2.5 * breath) * scale, backAng);

        // Rotating octagonal golden repair-field halo + glowing central mint core
        Draw.z(Layer.flyingUnit + 0.03);
        Tmp.c2.set(COL_MENDER_MINT);
        Tmp.c2.a = (0.30 + 0.28 * breath) * scale;
        Fill.light(unit.x, unit.y, 12, (8.8 + 2.6 * breath) * scale, Tmp.c2, Color.clear);
        Draw.color(COL_ANCIENT_GOLD, (0.34 + 0.20 * breath) * scale);
        Lines.stroke(1.0 * scale);
        Lines.poly(unit.x, unit.y, 8, (18.5 + 1.4 * breath) * scale, t * 0.75 + 22.5);
        Draw.blend();
        Draw.reset();
    }
});
relicMender.constructor = prov(function() { return UnitEntity.create(); });
try {
    relicMender.aiController = prov(function() { return new RepairAI(); });
} catch (aiErr) {}
relicMender.flying = true;
relicMender.lowAltitude = true;
relicMender.isEnemy = false;
relicMender.health = 3400;
relicMender.armor = 6;
relicMender.hitSize = 18;
relicMender.speed = 3.6;
relicMender.accel = 0.11;
relicMender.drag = 0.055;
relicMender.rotateSpeed = 6.0;
relicMender.range = 195;
relicMender.engineSize = 0;
relicMender.fogRadius = 30;
relicMender.outlineColor = Color.valueOf("2d2f39");
relicMender.outlineRadius = 2;
relicMender.alwaysUnlocked = true;
relicMender.envEnabled = Env.any;
relicMender.weapons.add(menderBeam);
relicMender.abilities.add(new RepairFieldAbility(280, 150, 145));
// Gentle periodic golden shield recharge pulse for nearby allies (including Sovereign & Wardens!)
var menderShieldPulse = extend(Ability, {
    update: function(unit) {
        if (unit == null || unit.dead || Vars.net.client()) return;
        var k = String(unit.id);
        var now = Time.time;
        if (menderShieldPulse._next[k] == null) menderShieldPulse._next[k] = now + 90;
        if (now < menderShieldPulse._next[k]) return;
        menderShieldPulse._next[k] = now + 180;
        var boosted = false;
        Units.nearby(unit.team, unit.x, unit.y, 140, cons(function(ally) {
            if (ally == null || ally.dead || ally === unit) return;
            var maxSh = isSovereignUnit(ally) ? 260000 : Math.max(900, ally.maxHealth * 0.35);
            if (ally.shield < maxSh) {
                ally.shield = Math.min(maxSh, ally.shield + (isSovereignUnit(ally) ? 1400 : 220));
                boosted = true;
            }
        }));
        if (boosted && !Vars.headless) {
            beaconHarmonicPingFx.at(unit.x, unit.y, 0, COL_MENDER_MINT);
        }
    }
});
menderShieldPulse._next = {};
menderShieldPulse.display = false;
relicMender.abilities.add(menderShieldPulse);
modRefs.mender = relicMender;

// --- 3. Ancient Sovereign Autonomous Escort Bay ---
// - Maintains up to 2 Ancient Wardens via relativistic hyperjump.
// - Relic Menders NO LONGER spawn passively: when the Sovereign drops to <= 40% HP,
//   an Emergency 5-Mender Repair Squadron hyperjumps in staggered formation, projects
//   high-output Nanite Restoration Tethers to heal the Sovereign back to 100% HP, and
//   cleanly hyperjumps back into hyperspace once repairs are complete!
var SOVEREIGN_EMERGENCY_HP_FRAC = 0.40;
var SOVEREIGN_EMERGENCY_MENDER_COOLDOWN = 60 * 65; // 65s cooldown between emergency repair waves
var EMERGENCY_MENDER_SLOTS = [
    [   0, -174,  0,    0, -110], // Center stern anchor (arrives first)
    [ -92, -146, 10,  -46,  -84], // Port stern flank
    [  92, -146, 10,   46,  -84], // Starboard stern flank
    [-142,  -72, 20,  -58,  -36], // Port mid flank
    [ 142,  -72, 20,   58,  -36]  // Starboard mid flank
];

var sovereignEscortTimers = {};
var pendingEscortJumps = [];
var emergencyMenderLinks = {};
var _escortJumpSeq = 1;
Events.on(ResetEvent, cons(function() {
    sovereignEscortTimers = {};
    pendingEscortJumps = [];
    emergencyMenderLinks = {};
    menderShieldPulse._next = {};
}));

// Crisp outward hyperjump departure effect when an emergency Relic Mender warps back into hyperspace!
var escortHyperjumpDepartFx = new Effect(56, 1600, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var rot = e.rotation;
    var col = e.color != null ? e.color : COL_MENDER_MINT;
    var ux = Angles.trnsx(rot, 1);
    var uy = Angles.trnsy(rot, 1);
    var ease = Interp.pow3In.apply(fin);
    var dist = 460.0 * ease;
    var gx = e.x + ux * dist;
    var gy = e.y + uy * dist;

    e.scaled(16, cons(function(f) {
        drawEndFlash(f.x, f.y, 0.58, col, f.fin(), f.fout());
    }));

    Draw.z(Layer.effect + 0.04);
    Draw.blend(Blending.additive);
    // 3D subspace departure aperture collapsing cleanly at launch point
    var ringR = (26.0 + 38.0 * Interp.pow2Out.apply(fin)) * fout;
    if (typeof draw3DRing === "function" && ringR > 2.0) {
        draw3DRing(e.x, e.y, ringR, 18, 1.05, 0.25 * fin, (rot * Math.PI / 180) - fin * 1.8, 240, 0, 2.4 * fout, col, COL_VOID_DARK, 0.85 * fout, 3, 0);
    }
    // Forward relativistic departure lance streak
    var streakLen = (140 + 520 * ease) * fout;
    Draw.color(COL_ANCIENT_GOLD, 0.48 * fout);
    Drawf.tri(e.x, e.y, 11.0 * fout, streakLen * 1.12, rot);
    Draw.color(col, 0.86 * fout);
    Drawf.tri(e.x, e.y, 7.2 * fout, streakLen, rot);
    Draw.color(Color.white, 0.94 * fout);
    Drawf.tri(e.x, e.y, 3.2 * fout, streakLen * 0.78, rot);

    // Lorentz-stretched ghost silhouette streaking away into hyperspace
    if (e.data != null && e.data.fullIcon != null && fin < 0.78) {
        var reg = e.data.fullIcon;
        if (reg.found && reg.found() && reg.width > 0 && reg.height > 0) {
            var gf = 1.0 - (fin / 0.78);
            var squishX = 1.0 - 0.34 * (1.0 - gf);
            var stretchY = 1.0 + 2.6 * (1.0 - gf);
            Draw.z(Layer.flyingUnit + 0.07);
            Tmp.c1.set(col).lerp(Color.white, 0.6);
            Tmp.c1.a = gf * 0.85;
            Draw.color(Tmp.c1);
            Draw.rect(reg, gx, gy, reg.width * Draw.scl * squishX, reg.height * Draw.scl * stretchY, rot - 90);
        }
    }
    Draw.blend();
    Drawf.light(e.x, e.y, 95 * fout, col, 0.75 * fout);
    Draw.reset();
}));

function countPendingEscortJumps(carrier, uType) {
    var cnt = 0;
    for (var i = 0; i < pendingEscortJumps.length; i++) {
        var jp = pendingEscortJumps[i];
        if (jp && jp.carrier === carrier && jp.unitType === uType) cnt++;
    }
    return cnt;
}

function countActiveEmergencyMenders(carrier) {
    var cnt = countPendingEscortJumps(carrier, relicMender);
    for (var mk in emergencyMenderLinks) {
        if (!Object.prototype.hasOwnProperty.call(emergencyMenderLinks, mk)) continue;
        var link = emergencyMenderLinks[mk];
        if (link && link.carrier === carrier && link.unit != null && !link.unit.dead && link.unit.isAdded()) {
            cnt++;
        }
    }
    return cnt;
}

function queueEscortHyperjump(carrier, uType, offX, offY, col, delayTicks, isEmergency, slotIdx) {
    if (carrier == null || carrier.dead || uType == null) return;
    var rot = carrier.rotation - 90;
    var tx = carrier.x + Angles.trnsx(rot, offX, offY);
    var ty = carrier.y + Angles.trnsy(rot, offX, offY);
    var jp = {
        carrier: carrier,
        team: carrier.team,
        unitType: uType,
        offX: offX,
        offY: offY,
        x: tx,
        y: ty,
        rot: carrier.rotation,
        color: col || COL_ANCIENT_GOLD,
        delay: delayTicks || 0,
        chargePlayed: false,
        time: 0,
        duration: 72, // 1.2s subspace slip-corridor + relativistic ghost streak-in!
        isEmergency: !!isEmergency,
        slotIdx: slotIdx != null ? slotIdx : 0,
        seed: (_escortJumpSeq++) * 37
    };
    pendingEscortJumps.push(jp);
    if (!Vars.headless && jp.delay <= 0) {
        jp.chargePlayed = true;
        var pitch = (uType === relicMender) ? 1.62 : 1.44;
        playBeaconSfx(sovereignLanceChargeSfx, tx, ty, pitch, 0.24, 640);
    }
}

function updateEmergencyMenders(dt) {
    for (var mk in emergencyMenderLinks) {
        if (!Object.prototype.hasOwnProperty.call(emergencyMenderLinks, mk)) continue;
        var link = emergencyMenderLinks[mk];
        if (!link || link.unit == null || link.unit.dead || !link.unit.isAdded()) {
            delete emergencyMenderLinks[mk];
            continue;
        }
        var m = link.unit;
        var c = link.carrier;
        link.age += dt;

        // If Sovereign died/vanished or max operational window elapsed, hyperjump back out cleanly
        var carrierAlive = (c != null && !c.dead && c.isAdded());
        if (!carrierAlive || link.age >= link.maxLife) {
            delete emergencyMenderLinks[mk];
            if (!Vars.headless) {
                escortHyperjumpDepartFx.at(m.x, m.y, m.rotation, COL_MENDER_MINT, relicMender);
                playBeaconSfx(sovereignLanceFireSfx, m.x, m.y, 1.72, 0.20, 620);
            }
            if (!Vars.net.client()) {
                try { m.remove(); } catch (remErr) {}
            }
            continue;
        }

        // Keep tight protective repair formation around the moving Sovereign
        var slot = EMERGENCY_MENDER_SLOTS[link.slotIdx % EMERGENCY_MENDER_SLOTS.length];
        var cRot = c.rotation - 90;
        var orbitWobble = Math.sin(Time.time * 0.045 + link.slotIdx * 1.3) * 10.0;
        var goalX = c.x + Angles.trnsx(cRot, slot[0] + orbitWobble, slot[1]);
        var goalY = c.y + Angles.trnsy(cRot, slot[0] + orbitWobble, slot[1]);
        var dx = goalX - m.x;
        var dy = goalY - m.y;
        var dstGoal = Math.sqrt(dx * dx + dy * dy);
        if (dstGoal > 12.0 && m.vel != null) {
            var pull = Math.min(4.8, dstGoal * 0.065);
            var ang = Angles.angle(m.x, m.y, goalX, goalY);
            m.vel.x = Mathf.lerp(m.vel.x, Angles.trnsx(ang, pull), 0.14);
            m.vel.y = Mathf.lerp(m.vel.y, Angles.trnsy(ang, pull), 0.14);
        }
        // Face the Sovereign while channeling emergency nanite restoration
        var faceAng = Angles.angle(m.x, m.y, c.x, c.y);
        m.rotation = Angles.moveToward(m.rotation, faceAng, 6.0 * dt);

        // High-output Emergency Full-Heal Nanite Tether (~3.4% maxHP/s per Mender -> ~17%/s with all 5!)
        var distToCarrier = Mathf.dst(m.x, m.y, c.x, c.y);
        link.healing = false;
        if (distToCarrier <= 340.0) {
            var needsHp = c.health < c.maxHealth * 0.999;
            if (needsHp) {
                link.healing = true;
                link.fullHold = 0;
                if (!Vars.net.client()) {
                    var healAmt = (c.maxHealth * 0.034) * (dt / 60.0);
                    c.heal(healAmt);
                    if (c.health > c.maxHealth) c.health = c.maxHealth;
                    // Also reinforce Adaptive Shield slightly while patching hull
                    var maxSh = Math.max(260000, c.maxHealth * 0.42);
                    if (c.shield < maxSh) {
                        c.shield = Math.min(maxSh, c.shield + 3500.0 * (dt / 60.0));
                    }
                }
            } else {
                // Sovereign is fully healed! Hold briefly for shield polish, then warp out staggered
                link.healing = (link.fullHold < 90);
                link.fullHold += dt;
                var departAt = 125 + link.slotIdx * 9;
                if (link.fullHold >= departAt) {
                    delete emergencyMenderLinks[mk];
                    if (!Vars.headless) {
                        escortHyperjumpDepartFx.at(m.x, m.y, c.rotation, COL_MENDER_MINT, relicMender);
                        playBeaconSfx(sovereignLanceFireSfx, m.x, m.y, 1.72, 0.22, 660);
                        playBeaconSfx(beaconPoweredArcSfx, m.x, m.y, 1.32, 0.18, 560);
                    }
                    if (!Vars.net.client()) {
                        try { m.remove(); } catch (remErr2) {}
                    }
                }
            }
        }
    }
}

function drawEmergencyMenders() {
    if (Vars.headless) return;
    var t = Time.time;
    var hasAny = false;
    for (var mk in emergencyMenderLinks) {
        if (!Object.prototype.hasOwnProperty.call(emergencyMenderLinks, mk)) continue;
        var link = emergencyMenderLinks[mk];
        if (!link || !link.healing || link.unit == null || link.unit.dead || link.carrier == null || link.carrier.dead) continue;
        if (!hasAny) {
            Draw.z(Layer.flyingUnit + 0.065);
            Draw.blend(Blending.additive);
            hasAny = true;
        }
        var m = link.unit;
        var c = link.carrier;
        var slot = EMERGENCY_MENDER_SLOTS[link.slotIdx % EMERGENCY_MENDER_SLOTS.length];
        var cRot = c.rotation - 90;
        var tx = c.x + Angles.trnsx(cRot, slot[3], slot[4]);
        var ty = c.y + Angles.trnsy(cRot, slot[3], slot[4]);
        var bAng = Angles.angle(m.x, m.y, tx, ty);
        var pulse = 0.65 + 0.35 * Mathf.sin(t * 0.14 + link.slotIdx * 1.1);

        // Dual-layer mint-gold emergency nanite tether beam
        Draw.color(COL_MENDER_MINT, 0.42 * pulse);
        Lines.stroke(4.2 * pulse);
        Lines.line(m.x, m.y, tx, ty);
        Draw.color(COL_ANCIENT_GOLD, 0.65 * pulse);
        Lines.stroke(2.0 * pulse);
        Lines.line(m.x, m.y, tx, ty);
        Draw.color(Color.white, 0.92 * pulse);
        Lines.stroke(0.95);
        Lines.line(m.x, m.y, tx, ty);

        // Traveling nanite restoration bead sliding from Mender -> Sovereign hull
        var prog = ((t * 0.045 + link.slotIdx * 0.2) % 1.0);
        var px = Mathf.lerp(m.x, tx, prog);
        var py = Mathf.lerp(m.y, ty, prog);
        Draw.color(Color.white, 0.95);
        Fill.poly(px, py, 4, 2.4 + 0.8 * pulse, bAng + 45);

        // Hexagonal mint repair flare on the Sovereign hull
        Tmp.c2.set(COL_MENDER_MINT);
        Tmp.c2.a = 0.48 * pulse;
        Fill.light(tx, ty, 12, 13.0 + 4.0 * pulse, Tmp.c2, Color.clear);
        Draw.color(COL_MENDER_MINT, 0.78 * pulse);
        Lines.stroke(1.3);
        Lines.poly(tx, ty, 6, 6.5 + 3.0 * pulse, t * 1.4 + link.slotIdx * 30);
    }
    if (hasAny) {
        Draw.blend();
        Draw.reset();
    }
}

Events.run(Trigger.update, function() {
    if (!Vars.state.isPlaying()) return;
    var dt = Time.delta;
    updateEmergencyMenders(dt);
    if (pendingEscortJumps.length === 0) return;

    for (var i = pendingEscortJumps.length - 1; i >= 0; i--) {
        var jp = pendingEscortJumps[i];
        if (!jp || jp.team == null || jp.unitType == null) {
            pendingEscortJumps.splice(i, 1);
            continue;
        }
        // Track the moving Sovereign smoothly so escorts drop right into wingman formation!
        if (jp.carrier != null && !jp.carrier.dead && jp.carrier.isAdded()) {
            var cRot = jp.carrier.rotation - 90;
            jp.x = jp.carrier.x + Angles.trnsx(cRot, jp.offX, jp.offY);
            jp.y = jp.carrier.y + Angles.trnsy(cRot, jp.offX, jp.offY);
            jp.rot = jp.carrier.rotation;
        }
        if (jp.delay > 0) {
            jp.delay -= dt;
            if (jp.delay <= 0 && !jp.chargePlayed && !Vars.headless) {
                jp.chargePlayed = true;
                var pitchD = (jp.unitType === relicMender) ? 1.62 : 1.44;
                playBeaconSfx(sovereignLanceChargeSfx, jp.x, jp.y, pitchD, 0.22, 640);
            }
            continue;
        }
        jp.time += dt;
        if (jp.time >= jp.duration) {
            pendingEscortJumps.splice(i, 1);
            if (!Vars.net.client() && Units.canCreate(jp.team, jp.unitType)) {
                var spawned = jp.unitType.create(jp.team);
                spawned.set(jp.x, jp.y);
                spawned.rotation = jp.rot;
                // Realistic forward inertial breakout glide out of hyperspace!
                if (spawned.vel != null) {
                    spawned.vel.trns(jp.rot, 4.4);
                }
                spawned.add();
                if (jp.isEmergency && jp.unitType === relicMender && jp.carrier != null) {
                    emergencyMenderLinks[String(spawned.id)] = {
                        unit: spawned,
                        carrier: jp.carrier,
                        slotIdx: jp.slotIdx || 0,
                        fullHold: 0,
                        age: 0,
                        maxLife: 60 * 35,
                        healing: true
                    };
                }
                Events.fire(new UnitCreateEvent(spawned, null));
                if (!Vars.headless) {
                    escortHyperjumpArrivalFx.at(jp.x, jp.y, jp.rot, jp.color, jp.unitType);
                    var isM = (jp.unitType === relicMender);
                    playBeaconSfx(sovereignLanceFireSfx, jp.x, jp.y, isM ? 1.65 : 1.48, 0.25, 680);
                    playBeaconSfx(beaconPoweredArcSfx, jp.x, jp.y, isM ? 1.28 : 1.14, 0.24, 580);
                    if (Core.camera != null && Core.camera.position != null &&
                        Mathf.dst(Core.camera.position.x, Core.camera.position.y, jp.x, jp.y) < 520) {
                        Effect.shake(isM ? 3.0 : 4.2, 12, jp.x, jp.y);
                    }
                }
            }
        }
    }
});

Events.run(Trigger.draw, function() {
    if (Vars.headless || !Vars.state.isPlaying()) return;
    drawEmergencyMenders();
    if (pendingEscortJumps.length === 0) return;
    for (var i = 0; i < pendingEscortJumps.length; i++) {
        var jp = pendingEscortJumps[i];
        if (!jp || jp.delay > 0) continue;
        var fin = Mathf.clamp(jp.time / jp.duration, 0, 1);
        drawEscortHyperjumpInbound(jp.x, jp.y, jp.rot, fin, jp.color, jp.unitType, jp.seed, true);
    }
});

var sovereignEscortBayAbility = extend(Ability, {
    update: function(unit) {
        if (unit == null || unit.dead || Vars.net.client() || !Vars.state.isPlaying()) return;
        if (isRogueSovereign(unit)) return;
        var k = String(unit.id);
        var rec = sovereignEscortTimers[k];
        if (!rec) {
            rec = { wardenTimer: 60 * 14, emergencyMenderCd: 0 };
            sovereignEscortTimers[k] = rec;
        }
        var dt = Time.delta;
        rec.wardenTimer -= dt;
        if (rec.emergencyMenderCd > 0) rec.emergencyMenderCd -= dt;

        // Autonomous Ancient Warden Escort Deployment (up to 2)
        if (rec.wardenTimer <= 0) {
            rec.wardenTimer = 60 * 36;
            if (Units.canCreate(unit.team, ancientWarden)) {
                var nearW = countPendingEscortJumps(unit, ancientWarden);
                Units.nearby(unit.team, unit.x, unit.y, 480, cons(function(u) {
                    if (u != null && !u.dead && u.type === ancientWarden) nearW++;
                }));
                if (nearW < 2) {
                    var side = nearW % 2 === 0 ? -1 : 1;
                    queueEscortHyperjump(unit, ancientWarden, side * 112, -52, COL_ANCIENT_GOLD, 0, false, nearW);
                }
            }
        }

        // Emergency Low-HP 5-Mender Hyperjump Squadron (ONLY triggers when Sovereign drops <= 40% HP!)
        if (rec.emergencyMenderCd <= 0 && unit.maxHealth > 0 && unit.health > 0 &&
            unit.health <= unit.maxHealth * SOVEREIGN_EMERGENCY_HP_FRAC) {
            var activeM = countActiveEmergencyMenders(unit);
            if (activeM < 5 && Units.canCreate(unit.team, relicMender)) {
                rec.emergencyMenderCd = SOVEREIGN_EMERGENCY_MENDER_COOLDOWN;
                var toSpawn = 5 - activeM;
                for (var si = 0; si < toSpawn && si < EMERGENCY_MENDER_SLOTS.length; si++) {
                    var sl = EMERGENCY_MENDER_SLOTS[si];
                    queueEscortHyperjump(unit, relicMender, sl[0], sl[1], COL_MENDER_MINT, sl[2], true, si);
                }
                if (!Vars.headless) {
                    beaconHarmonicPingFx.at(unit.x, unit.y, 0, COL_MENDER_MINT);
                    playBeaconSfx(sovereignSalvageChimeSfx, unit.x, unit.y, 1.15, 0.45, 780);
                    if (Vars.player != null && Vars.player.team() === unit.team && Vars.ui != null) {
                        Vars.ui.showInfoToast("[#84f491]Ancient Sovereign hull critical — 5 Relic Menders jumping in!", 3.5);
                    }
                }
            }
        }
    }
});
sovereignEscortBayAbility.display = false;
ancientSovereign.abilities.add(sovereignEscortBayAbility);

// --- Legacy Ancient Ship Dock (kept hidden for save compatibility; replaced by Ancient Jump Gate!) ---
var ancientDock = new UnitFactory("ancient-dock");
ancientDock.size = 4;
ancientDock.health = 2400;
ancientDock.category = Category.units;
ancientDock.buildVisibility = BuildVisibility.hidden;
ancientDock.alwaysUnlocked = true;
ancientDock.envEnabled = Env.any;
ancientDock.consumePower(5.5);
ancientDock.requirements = ItemStack.with(
    Items.copper, 260,
    Items.lead, 220,
    Items.silicon, 180,
    Items.titanium, 140,
    Items.thorium, 100
);
ancientDock.plans.add(new UnitFactory.UnitPlan(
    ancientSovereign,
    60 * 35,
    ItemStack.with(
        Items.silicon, 320,
        Items.titanium, 280,
        Items.thorium, 220,
        Items.surgeAlloy, 120,
        Items.phaseFabric, 80
    )
));

if (ancientDock.shownPlanets != null) {
    Vars.content.planets().each(cons(function(p) {
        ancientDock.shownPlanets.add(p);
    }));
}


// ============================================================================
// ANCIENT HYPER JUMP GATE — 8x8 New Horizon Hyper Jump Gate Equivalent
// - 8x8 colossal chassis (80,000 HP, 20 Armor, 60 conditional power/tick)
// - 1000-second base charge time per Ancient Sovereign; batch speed scales via sqrt(count)
// - Full Hyper Jump Gate Build Queue (batch x1..x8, per-entry Loop, Up/Down reorder,
//   remove entry, Clear Queue, Cancel & Proportional Refund, cyan Releasing thermal vent)
// - Authentic split-pane Hyper Console (Core Resources + Live Build Queue + Batch Summoner)
// - Click-to-link Drop Zone (40-tile range), Rally Command, staggered multi-beacon warp drops!
// ============================================================================

var SOVEREIGN_SUMMON_TIME = 480 * 60;  // 480 seconds (8 min) per flagship (28,800 ticks)
var GATE_COOLDOWN_TIME = 45 * 60;      // 45-second thermal venting cooldown after every drop
var GATE_MAX_RANGE = 224;              // 28-tile drop-zone link range
var GATE_SPAWN_RANGE = 96;             // 12-tile drop dispersion radius for pair drops
var GATE_SPAWNER_DELAY = 360;          // 6.0-second hyperspace arrival beacon countdown (synced to extended cutscene & music)
var GATE_BATCH_STAGGER = 28;           // Stagger between ships in a x2 drop
var GATE_MAX_BATCH = 2;                // Max ships per single queued batch
var MAX_ACTIVE_SOVEREIGNS_PER_TEAM = 2; // Hard fleet cap per team (live + inbound beacons)

var SOVEREIGN_SUMMON_COST_VANILLA = [
    { item: Items.silicon,     amount: 8500 },
    { item: Items.titanium,    amount: 7000 },
    { item: Items.thorium,     amount: 6500 },
    { item: Items.plastanium,  amount: 4500 },
    { item: Items.phaseFabric, amount: 3600 },
    { item: Items.surgeAlloy,  amount: 4800 }
];
var SOVEREIGN_SUMMON_COST = SOVEREIGN_SUMMON_COST_VANILLA;

var WARDEN_SUMMON_COST_VANILLA = [
    { item: Items.silicon,     amount: 320 },
    { item: Items.titanium,    amount: 260 },
    { item: Items.thorium,     amount: 180 },
    { item: Items.plastanium,  amount: 120 },
    { item: Items.surgeAlloy,  amount: 90 }
];
var MENDER_SUMMON_COST_VANILLA = [
    { item: Items.silicon,     amount: 180 },
    { item: Items.titanium,    amount: 140 },
    { item: Items.plastanium,  amount: 90 },
    { item: Items.phaseFabric, amount: 70 }
];

var BEACON_ROSTER_KEYS = ["sovereign", "warden", "mender"];
var BEACON_ROSTER = {
    sovereign: {
        key: "sovereign",
        shortName: "Sovereign",
        role: "Flagship",
        unit: ancientSovereign,
        time: SOVEREIGN_SUMMON_TIME,
        cooldown: GATE_COOLDOWN_TIME,
        maxBatch: GATE_MAX_BATCH,
        fleetCap: MAX_ACTIVE_SOVEREIGNS_PER_TEAM,
        dropDelay: GATE_SPAWNER_DELAY,
        cinematic: true,
        color: COL_ANCIENT_GOLD,
        cost: SOVEREIGN_SUMMON_COST_VANILLA
    },
    warden: {
        key: "warden",
        shortName: "Warden",
        role: "Escort Interceptor",
        unit: ancientWarden,
        time: 35 * 60,
        cooldown: 8 * 60,
        maxBatch: 4,
        fleetCap: 12,
        dropDelay: 90,
        cinematic: false,
        color: COL_ANCIENT_GOLD,
        cost: WARDEN_SUMMON_COST_VANILLA
    },
    mender: {
        key: "mender",
        shortName: "Mender",
        role: "Repair & Shield Drone",
        unit: relicMender,
        time: 18 * 60,
        cooldown: 5 * 60,
        maxBatch: 6,
        fleetCap: 16,
        dropDelay: 60,
        cinematic: false,
        color: COL_MENDER_MINT,
        cost: MENDER_SUMMON_COST_VANILLA
    }
};

function getBeaconPlan(unitKey) {
    if (unitKey != null && BEACON_ROSTER[unitKey] != null) return BEACON_ROSTER[unitKey];
    return BEACON_ROSTER.sovereign;
}

function getBeaconCost(unitKey) {
    var plan = getBeaconPlan(unitKey);
    if (plan.key === "sovereign") return SOVEREIGN_SUMMON_COST;
    return plan.cost;
}

function getGateState(build) {
    if (build == null) return null;
    var k = String(build.id);
    var st = jumpGateStates[k];
    if (!st) {
        st = {
            charging: false,
            activeUnitKey: "sovereign",
            buildProgress: 0,
            totalProgress: 0,
            warmup: 0,
            cooling: false,
            releasing: false,
            cooldown: 0,
            cooldownTotal: GATE_COOLDOWN_TIME,
            batchCount: 1,
            buildingLoop: false,
            queue: [], // Array of { unitKey: string, count: int, loop: bool }
            linkX: -1,
            linkY: -1,
            commandPos: null,
            smokeTimer: 0,
            sparkTimer: 0,
            queueTimer: 0
        };
        jumpGateStates[k] = st;
    }
    if (!st.activeUnitKey) st.activeUnitKey = "sovereign";
    if (!st.cooldownTotal || st.cooldownTotal < 60) st.cooldownTotal = GATE_COOLDOWN_TIME;
    return st;
}

// Balanced linear charge time per unit (batching is convenience, not a speed exploit)
function getGateBatchTime(count, unitKey) {
    var plan = getBeaconPlan(unitKey);
    var n = Math.max(1, count || 1);
    return plan.time * n;
}

function formatSecondsMMSS(sec) {
    var s = Math.max(0, Math.ceil(sec));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m > 0 ? (m + "m " + (r < 10 ? "0" : "") + r + "s") : (r + "s"));
}

// Procedural New Horizon-style split-chevron directional arrow
function drawNhArrow(x, y, ang, scl, col, alpha) {
    if (scl <= 0.04 || alpha <= 0.02) return;
    var back = ang + 180;
    var tipX = x + Angles.trnsx(ang, 10.5 * scl);
    var tipY = y + Angles.trnsy(ang, 10.5 * scl);
    Draw.color(col, alpha);
    Drawf.tri(tipX, tipY, 5.2 * scl, 13.5 * scl, back + 34);
    Drawf.tri(tipX, tipY, 5.2 * scl, 13.5 * scl, back - 34);
    Draw.color(Color.white, alpha * 0.85);
    Drawf.tri(tipX, tipY, 2.4 * scl, 7.5 * scl, back + 34);
    Drawf.tri(tipX, tipY, 2.4 * scl, 7.5 * scl, back - 34);
}

// Procedural New Horizon-style inward lock-on bracket pointer
function drawNhPointer(x, y, ang, scl, col, alpha) {
    if (scl <= 0.04 || alpha <= 0.02) return;
    Draw.color(col, alpha);
    Drawf.tri(x, y, 7.2 * scl, 11.0 * scl, ang);
    Drawf.tri(x, y, 4.4 * scl, 4.5 * scl, ang + 180);
    Draw.color(Color.white, alpha * 0.8);
    Drawf.tri(x, y, 3.2 * scl, 6.2 * scl, ang);
}

// Smooth circular progress arc (NH DrawFunc.circlePercent equivalent)
function drawCirclePercent(x, y, rad, pct, startAng, col, strokeW) {
    var clamped = Mathf.clamp(pct, 0, 1);
    if (clamped <= 0.002 || rad <= 1) return;
    var segs = Math.max(8, Math.floor(64 * clamped));
    Draw.color(col);
    Lines.stroke(strokeW);
    Lines.beginLine();
    for (var i = 0; i <= segs; i++) {
        var a = startAng + (i / segs) * 360 * clamped;
        Lines.linePoint(x + Angles.trnsx(a, rad), y + Angles.trnsy(a, rad));
    }
    Lines.endLine();
}

// 1) Hyper Jump Gate Release Burst (port of NH FxPresets.spawn — 3 staggered chevron waves + shock rings!)
// v2.24.13: soft additive glow on the bloom layer (also visible with bloom off)
var BLOOM_STRENGTH = 1.0; // raise or lower to taste
function gateBloom(x, y, radius, color, alpha, z) {
    var a = Mathf.clamp(alpha * BLOOM_STRENGTH);
    if (a <= 0 || radius <= 0) return;
    Draw.z(z != null ? z : Layer.effect);
    Draw.blend(Blending.additive);
    Draw.color();
    // Color.a is a field in Rhino: assign it, never call it
    var inner = Tmp.c3, edge = Tmp.c4;
    edge.set(color).a = 0;
    inner.set(color).a = a;
    Fill.light(x, y, 36, radius, inner, edge);
    inner.set(Color.white).a = a * 0.8;
    Fill.light(x, y, 24, radius * 0.4, inner, edge);
    Draw.blend();
}

var gateReleaseFx = new Effect(102, 720, cons(function(e) {
    var col = e.color != null ? e.color : COL_ANCIENT_GOLD;
    var rad = Math.max(64, e.rotation || 120);
    var fin = e.fin();
    var fout = e.fout();

    Draw.z(Layer.effect + 0.04);
    Draw.color(col, Color.white, fout * 0.45);
    Lines.stroke(6.5 * fout);
    Lines.circle(e.x, e.y, 24 + Interp.pow3Out.apply(fin) * rad * 2.0);
    Lines.stroke(3.2 * fout);
    Lines.square(e.x, e.y, 18 + Interp.pow2Out.apply(fin) * rad * 1.5, 45 + fin * 45);

    for (var w = 1; w <= 3; w++) {
        (function(wave) {
            e.scaled(30 * wave, cons(function(k) {
                var kfin = k.finpow();
                var kfout = k.fout();
                var dist = (rad * 0.48 + rad * 1.45 * kfin);
                for (var i = 0; i < 4; i++) {
                    var ang = i * 90 + (wave === 2 ? 45 : 0);
                    var px = e.x + Angles.trnsx(ang, dist);
                    var py = e.y + Angles.trnsy(ang, dist);
                    drawNhPointer(px, py, ang, 1.65 * kfout, wave % 2 === 1 ? col : COL_VOID_BRIGHT, kfout);
                }
            }));
        })(w);
    }

    Drawf.light(e.x, e.y, rad * 2.6 * fout, col, 0.9);
    Draw.reset();
}));

// 2) Gate Charging Inward Data/Energy Transport Spark (port of NH FxPresets.dataTransport)
var gateDataSparkFx = new Effect(44, 280, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var col = e.color != null ? e.color : COL_ANCIENT_GOLD;
    fxRand.setSeed(e.id);
    var ang = fxRand.random(360);
    var dist = (38 + fxRand.random(68)) * Interp.pow2In.apply(fout);
    var sx = e.x + Angles.trnsx(ang, dist);
    var sy = e.y + Angles.trnsy(ang, dist);
    Draw.z(Layer.effect + 0.02);
    Draw.color(col, Color.white, fin * 0.55);
    Lines.stroke(1.6 * e.fslope());
    Lines.lineAngle(sx, sy, ang + 180, 9 + 12 * e.fslope());
    Fill.poly(sx, sy, 4, 2.6 * e.fslope(), ang + 45);
    Draw.reset();
}));

// 2b) Ancient Beacon — Derelict (Dormant) & Powered (Active) Ambient VFX + Awakening Burst
var derelictDustMoteFx = new Effect(72, 140, cons(function(e) {
    var fin = e.fin();
    var slope = e.fslope();
    fxRand.setSeed(e.id);
    Draw.z(Layer.effect - 0.03);
    for (var i = 0; i < 3; i++) {
        var driftAng = 25 + fxRand.range(45);
        var dist = fxRand.random(8, 22) * Interp.pow2Out.apply(fin);
        var ox = fxRand.range(8);
        var oy = fxRand.range(8);
        var mx = e.x + ox + Angles.trnsx(driftAng, dist);
        var my = e.y + oy + Angles.trnsy(driftAng, dist) + fin * 8;
        var r = fxRand.random(1.3, 2.7) * (0.45 + 0.55 * slope);
        Draw.color(Color.valueOf("989aa4"), Color.valueOf("4a4b53"), fin);
        Draw.alpha(slope * 0.68);
        Fill.poly(mx, my, 4, r, fin * 90 + i * 37);
        if (i === 0 && e.id % 4 === 0) {
            Draw.blend(Blending.additive);
            Draw.color(COL_ANCIENT_ORANGE, slope * 0.55);
            Fill.circle(mx, my, r * 0.65);
            Draw.blend();
        }
    }
    Draw.reset();
}));

var derelictDeadSparkFx = new Effect(24, 110, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    fxRand.setSeed(e.id);
    Draw.z(Layer.effect + 0.02);
    Draw.blend(Blending.additive);
    for (var b = 0; b < 2; b++) {
        var px = e.x, py = e.y;
        var baseAng = e.rotation + fxRand.range(52);
        for (var s = 0; s < 4; s++) {
            var step = fxRand.random(3.4, 6.8) * (0.45 + 0.55 * fout);
            var a = baseAng + fxRand.range(58);
            var nx = px + Angles.trnsx(a, step);
            var ny = py + Angles.trnsy(a, step);
            Draw.color(COL_ANCIENT_ORANGE, fout * 0.85);
            Lines.stroke(1.7 * fout);
            Lines.line(px, py, nx, ny);
            Draw.color(Color.white, fout * 0.92);
            Lines.stroke(0.7 * fout);
            Lines.line(px, py, nx, ny);
            px = nx;
            py = ny;
        }
    }
    Tmp.c2.set(COL_ANCIENT_ORANGE);
    Tmp.c2.a = fout * 0.45;
    Fill.light(e.x, e.y, 12, 9.5 * fout, Tmp.c2, Color.clear);
    Draw.color(Color.white, fout * 0.9);
    Fill.circle(e.x, e.y, 2.0 * fout);
    Draw.blend();
    Draw.color(Color.valueOf("2d2f39"), fout * 0.55);
    Fill.circle(e.x + fxRand.range(2), e.y + fin * 7, 2.2 + fin * 4.8);
    Draw.reset();
}));

var beaconPoweredMoteFx = new Effect(50, 160, cons(function(e) {
    var fin = e.fin();
    var slope = e.fslope();
    var col = e.color != null ? e.color : COL_ANCIENT_GOLD;
    fxRand.setSeed(e.id);
    var swirl = e.rotation + fin * fxRand.range(42);
    var lift = fin * fxRand.random(13, 24);
    var mx = e.x + Angles.trnsx(swirl, lift * 0.42);
    var my = e.y + Angles.trnsy(swirl, lift * 0.42) + lift * 0.62;
    Draw.z(Layer.effect + 0.03);
    Draw.blend(Blending.additive);
    Tmp.c2.set(col);
    Tmp.c2.a = slope * 0.42;
    Fill.light(mx, my, 10, 6.5 * slope, Tmp.c2, Color.clear);
    Draw.color(col, slope * 0.95);
    Fill.poly(mx, my, 4, 1.8 + slope * 2.2, swirl + 45);
    Lines.stroke(1.1 * slope);
    Lines.lineAngle(mx, my, 270, 3.5 + 4.0 * slope);
    Draw.color(Color.white, slope * 0.96);
    Fill.circle(mx, my, 1.05 * slope);
    Draw.blend();
    Draw.reset();
}));

var beaconPylonSparkFx = new Effect(26, 130, cons(function(e) {
    var fout = e.fout();
    var col = e.color != null ? e.color : COL_ANCIENT_GOLD;
    fxRand.setSeed(e.id);
    Draw.z(Layer.effect + 0.04);
    Draw.blend(Blending.additive);
    for (var b = 0; b < 3; b++) {
        var px = e.x, py = e.y;
        var baseAng = e.rotation + fxRand.range(78);
        for (var s = 0; s < 4; s++) {
            var step = fxRand.random(3.8, 7.2);
            var a = baseAng + fxRand.range(48);
            var nx = px + Angles.trnsx(a, step);
            var ny = py + Angles.trnsy(a, step);
            Draw.color(col, fout * 0.92);
            Lines.stroke(2.0 * fout);
            Lines.line(px, py, nx, ny);
            Draw.color(Color.white, fout * 0.96);
            Lines.stroke(0.8 * fout);
            Lines.line(px, py, nx, ny);
            px = nx;
            py = ny;
        }
    }
    Tmp.c2.set(col);
    Tmp.c2.a = fout * 0.55;
    Fill.light(e.x, e.y, 12, 10 * fout, Tmp.c2, Color.clear);
    Draw.color(Color.white, fout * 0.9);
    Fill.circle(e.x, e.y, 2.4 * fout);
    Draw.blend();
    Draw.reset();
}));

var beaconHarmonicPingFx = new Effect(66, 260, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var col = e.color != null ? e.color : COL_ANCIENT_GOLD;
    var r = 10 + Interp.pow2Out.apply(fin) * 52;
    Draw.z(Layer.effect + 0.02);
    Draw.blend(Blending.additive);
    Draw.color(col, fout * fout * 0.72);
    Lines.stroke(2.3 * fout);
    Lines.poly(e.x, e.y, 8, r, 22.5 + fin * 16);
    Draw.color(Color.white, fout * fout * 0.52);
    Lines.stroke(0.95 * fout);
    Lines.circle(e.x, e.y, r * 0.92);
    Draw.blend();
    Draw.reset();
}));

var beaconAwakenFx = new Effect(88, 520, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var grow = Interp.pow3Out.apply(fin);
    gateBloom(e.x, e.y, 34 + 92 * grow, COL_ANCIENT_GOLD, fout * 0.82);
    Draw.z(Layer.effect + 0.04);
    Draw.blend(Blending.additive);
    Draw.color(COL_ANCIENT_GOLD, fout * 0.92);
    Lines.stroke(5.2 * fout);
    Lines.circle(e.x, e.y, 12 + grow * 128);
    Lines.stroke(2.8 * fout);
    Lines.poly(e.x, e.y, 8, 16 + grow * 88, 22.5 + fin * 65);
    Lines.poly(e.x, e.y, 8, 12 + grow * 64, 22.5 - fin * 85);
    for (var i = 0; i < 4; i++) {
        var ang = 45 + i * 90;
        var d = 16 + grow * 76;
        var px = e.x + Angles.trnsx(ang, d);
        var py = e.y + Angles.trnsy(ang, d);
        Draw.color(COL_ANCIENT_GOLD, fout * 0.9);
        Drawf.tri(px, py, 6.5 * fout, 24 * fout, ang);
        Draw.color(Color.white, fout);
        Drawf.tri(px, py, 2.5 * fout, 14 * fout, ang);
    }
    fxRand.setSeed(e.id);
    for (var s = 0; s < 14; s++) {
        var sa = s * (360 / 14) + fxRand.range(10);
        var sd = (18 + fxRand.random(24, 96)) * grow;
        var sx = e.x + Angles.trnsx(sa, sd);
        var sy = e.y + Angles.trnsy(sa, sd);
        Draw.color(s % 2 === 0 ? COL_ANCIENT_GOLD : Color.white, fout * 0.88);
        Lines.stroke(1.8 * fout);
        Lines.lineAngle(sx, sy, sa, 5 + 12 * fout);
    }
    Draw.blend();
    Drawf.light(e.x, e.y, 160 * fout, COL_ANCIENT_GOLD, 0.9);
    Draw.reset();
}));

function drawBeaconPylonArc(x1, y1, x2, y2, seed, col, alpha, width) {
    if (alpha <= 0.01) return;
    fxRand.setSeed(seed);
    var segs = 5;
    var dx = x2 - x1;
    var dy = y2 - y1;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len < 1) return;
    var nx = -dy / len;
    var ny = dx / len;
    var px = x1, py = y1;
    Draw.blend(Blending.additive);
    for (var i = 1; i <= segs; i++) {
        var u = i / segs;
        var jitter = (i === segs) ? 0 : fxRand.range(3.6);
        var cx = x1 + dx * u + nx * jitter;
        var cy = y1 + dy * u + ny * jitter;
        Draw.color(col, alpha * 0.85);
        Lines.stroke(width);
        Lines.line(px, py, cx, cy);
        Draw.color(Color.white, alpha * 0.95);
        Lines.stroke(width * 0.38);
        Lines.line(px, py, cx, cy);
        px = cx;
        py = cy;
    }
    Draw.blend();
}

// 2c) Extra Particle Effects for Derelict & Powered Ancient Beacons
var derelictSmokePlumeFx = new Effect(92, 150, cons(function(e) {
    var fin = e.fin();
    var slope = e.fslope();
    fxRand.setSeed(e.id);
    var windX = (6 + fxRand.random(12)) * fin;
    var riseY = (14 + fxRand.random(16)) * Interp.pow2Out.apply(fin);
    var rad = (3.4 + fxRand.random(3.2)) * (0.55 + 0.95 * fin);
    var px = e.x + windX + Math.sin(fin * 5.0 + fxRand.random(6.28)) * 2.4;
    var py = e.y + riseY;
    Draw.z(Layer.effect - 0.02);
    Draw.color(Color.valueOf("2d2f39"), Color.valueOf("5c5e69"), fin);
    Draw.alpha(slope * 0.62);
    Fill.circle(px, py, rad);
    Draw.color(Color.valueOf("1b1c22"), Color.valueOf("3c3d42"), fin);
    Draw.alpha(slope * 0.48);
    Fill.circle(px - 1.2, py - 1.2, rad * 0.62);
    Draw.reset();
}));

var derelictEmberShowerFx = new Effect(40, 140, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    fxRand.setSeed(e.id);
    Draw.z(Layer.effect + 0.02);
    Draw.blend(Blending.additive);
    for (var i = 0; i < 8; i++) {
        var ang = e.rotation + fxRand.range(72);
        var dist = fxRand.random(8, 24) * Interp.pow2Out.apply(fin);
        var sx = e.x + Angles.trnsx(ang, dist);
        var sy = e.y + Angles.trnsy(ang, dist) - fin * fin * 9.5;
        Draw.color(i % 2 === 0 ? COL_ANCIENT_ORANGE : COL_ANCIENT_GOLD, fout * 0.9);
        Fill.circle(sx, sy, 1.55 * fout);
        Lines.stroke(1.1 * fout);
        Lines.lineAngle(sx, sy, ang + 180, 3.6 * fout);
        Draw.color(Color.white, fout * 0.85);
        Fill.circle(sx, sy, 0.75 * fout);
    }
    Draw.blend();
    Draw.reset();
}));

var beaconOrbitalParticleFx = new Effect(50, 180, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var slope = e.fslope();
    var col = e.color != null ? e.color : COL_ANCIENT_GOLD;
    fxRand.setSeed(e.id);
    var startAng = e.rotation + fxRand.range(20);
    var startR = fxRand.random(23, 33);
    var curR = Math.max(2.5, startR * Interp.pow2In.apply(fout));
    var curAng = startAng + fin * (fxRand.chance(0.5) ? 105 : -105);
    var px = e.x + Angles.trnsx(curAng, curR);
    var py = e.y + Angles.trnsy(curAng, curR);
    Draw.z(Layer.effect + 0.04);
    Draw.blend(Blending.additive);
    Tmp.c2.set(col);
    Tmp.c2.a = slope * 0.45;
    Fill.light(px, py, 10, 6.2 * slope, Tmp.c2, Color.clear);
    Draw.color(col, slope * 0.95);
    Fill.poly(px, py, 4, 1.8 + slope * 2.2, curAng + 45);
    Lines.stroke(1.3 * slope);
    Lines.lineAngle(px, py, curAng + 180, 5.8 * slope);
    Draw.color(Color.white, slope * 0.98);
    Fill.circle(px, py, 1.05 * slope);
    Draw.blend();
    Draw.reset();
}));

var beaconPlasmaWispFx = new Effect(52, 160, cons(function(e) {
    var fin = e.fin();
    var slope = e.fslope();
    var col = e.color != null ? e.color : COL_ANCIENT_GOLD;
    fxRand.setSeed(e.id);
    var sway = Math.sin(fin * 6.283 + fxRand.random(6.283)) * 4.2;
    var rise = (15 + fxRand.random(16)) * Interp.pow2Out.apply(fin);
    var px = e.x + sway;
    var py = e.y + rise;
    Draw.z(Layer.effect + 0.03);
    Draw.blend(Blending.additive);
    Tmp.c2.set(col);
    Tmp.c2.a = slope * 0.48;
    Fill.light(px, py, 10, 7.5 * slope, Tmp.c2, Color.clear);
    Draw.color(col, slope * 0.85);
    Fill.circle(px, py, 2.7 * slope);
    Draw.color(Color.white, slope * 0.95);
    Fill.circle(px, py, 1.2 * slope);
    Draw.blend();
    Draw.reset();
}));

// 2d) Deep Foreboding Sovereign Arrival Music (music/sovereign-arrival.ogg)
var sovereignArrivalMusic = null;
var sovereignArrivalMusicLastPlay = -99999;

function loadSovereignArrivalMusic() {
    if (Vars.headless || sovereignArrivalMusic != null) return;
    try {
        if (Vars.tree != null && typeof Vars.tree.loadMusic === "function") {
            sovereignArrivalMusic = Vars.tree.loadMusic("sovereign-arrival");
        }
    } catch (e) {
        Log.err("Failed to load sovereign-arrival music: " + e);
    }
}
Events.on(ClientLoadEvent, cons(function() { loadSovereignArrivalMusic(); }));

function playSovereignArrivalMusic() {
    if (Vars.headless) return;
    if (sovereignArrivalMusic == null) loadSovereignArrivalMusic();
    if (sovereignArrivalMusic == null) return;
    var now = Time.millis();
    if (now - sovereignArrivalMusicLastPlay < 24000) return;
    sovereignArrivalMusicLastPlay = now;
    try {
        if (Vars.control != null && Vars.control.sound != null) {
            if (typeof Vars.control.sound.playMusic === "function") {
                Vars.control.sound.playMusic(sovereignArrivalMusic, true);
                return;
            }
            if (typeof Vars.control.sound.playOnce === "function") {
                Vars.control.sound.playOnce(sovereignArrivalMusic);
                return;
            }
        }
        var vol = Core.settings != null ? (Core.settings.getInt("musicvol", 100) / 100.0) : 1.0;
        if (vol > 0.01) {
            sovereignArrivalMusic.setLooping(false);
            sovereignArrivalMusic.setVolume(vol);
            sovereignArrivalMusic.play();
        }
    } catch (e) {
        Log.err("playSovereignArrivalMusic error: " + e);
    }
}

Events.on(UnitCreateEvent, cons(function(ev) {
    if (ev != null && isSovereignUnit(ev.unit) && !isRogueSovereign(ev.unit)) {
        playSovereignArrivalMusic();
        if (typeof startSovereignArrivalCutscene === "function") {
            startSovereignArrivalCutscene(ev.unit.x, ev.unit.y, ev.unit, 2.4);
        }
    }
}));
Events.on(UnitSpawnEvent, cons(function(ev) {
    if (ev != null && isSovereignUnit(ev.unit) && !isRogueSovereign(ev.unit)) {
        playSovereignArrivalMusic();
        if (typeof startSovereignArrivalCutscene === "function") {
            startSovereignArrivalCutscene(ev.unit.x, ev.unit.y, ev.unit, 2.4);
        }
    }
}));

// 3) Ancient Sovereign Relativistic Hyper-Jump Entry Effect (5-Nozzle 2,300 wu Entry Trails + Hull Flash!)
var sovereignJumpInFx = new Effect(128, 5000, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var rot = e.rotation;
    var ux = Angles.trnsx(rot, 1);
    var uy = Angles.trnsy(rot, 1);
    var rx = Angles.trnsx(rot - 90, 1);
    var ry = Angles.trnsy(rot - 90, 1);
    var trailLen = 2300;
    fxRand.setSeed(e.id);

    e.scaled(24, cons(function(f) {
        drawEndFlash(f.x, f.y, 1.95, COL_ANCIENT_GOLD, f.fin(), f.fout());
    }));

    gateBloom(e.x, e.y, 180 + 260 * Interp.pow3Out.apply(fin), COL_ANCIENT_GOLD, fout * fout * 0.9);
    gateBloom(e.x - ux * 220, e.y - uy * 220, 150, COL_VOID_BRIGHT, fout * 0.7);

    Draw.z(Layer.effect);
    Draw.color(Color.white, COL_ANCIENT_GOLD, Math.min(1, fin * 1.25));
    Lines.stroke(9.5 * fout);
    Lines.circle(e.x, e.y, 34 + Interp.circleOut.apply(fin) * 320);
    Draw.color(COL_VOID_BRIGHT, COL_ANCIENT_GOLD, fin);
    Lines.stroke(4.5 * fout);
    Lines.square(e.x, e.y, 28 + Interp.pow3Out.apply(fin) * 240, rot + 45);

    var trailLayer = Layer.flyingUnitLow - 0.002;
    var nozzles = [
        { ox: 0,     oy: -220, w: 36, col: COL_ANCIENT_GOLD, coreBlack: true },
        { ox: -31.5, oy: -230, w: 24, col: COL_ANCIENT_GOLD, coreBlack: false },
        { ox: 31.5,  oy: -230, w: 24, col: COL_ANCIENT_GOLD, coreBlack: false },
        { ox: -53.5, oy: -214, w: 14, col: COL_VOID_BRIGHT,  coreBlack: false },
        { ox: 53.5,  oy: -214, w: 14, col: COL_VOID_BRIGHT,  coreBlack: false }
    ];
    for (var ni = 0; ni < nozzles.length; ni++) {
        (function(nz, idx) {
            var nx = e.x + rx * nz.ox + ux * nz.oy;
            var ny = e.y + ry * nz.ox + uy * nz.oy;

            e.scaled(86, cons(function(t) {
                var tf = Interp.slowFast.apply(t.fout());
                Draw.z(trailLayer);
                Draw.color(nz.col, Color.white, t.fout() * 0.45);
                Drawf.tri(nx, ny, nz.w * tf, trailLen + fxRand.range(110), rot + 180);
                Fill.circle(nx, ny, nz.w * 0.65 * tf);
                Draw.color(Color.white, t.fout() * 0.92);
                Drawf.tri(nx, ny, nz.w * 0.42 * tf, trailLen * 0.94, rot + 180);
                if (nz.coreBlack) {
                    Draw.z(trailLayer + 0.01);
                    Draw.color(Color.black);
                    Drawf.tri(nx, ny, nz.w * 0.24 * tf, trailLen * 0.65, rot + 180);
                }
            }));

            Draw.z(trailLayer + 0.015);
            Draw.color(Color.white, nz.col, fin);
            Lines.stroke(fout * 2.2);
            Angles.randLenVectors(e.id + 17 + idx * 13, 22, trailLen * 0.65, rot + 180, 0.9, new Floatc2({
                get: function(sx, sy) {
                    Lines.lineAngle(nx + sx, ny + sy, rot + 180, fout * 65 + 8);
                }
            }));
        })(nozzles[ni], ni);
    }

    if (e.data != null && e.data.fullIcon != null) {
        var reg = e.data.fullIcon;
        if (reg.found && reg.found() && reg.width > 0 && reg.height > 0) {
            var scl = 1.0 + 0.28 * Interp.pow2Out.apply(fout);
            var alpha = Interp.pow2Out.apply(fout) * 0.92;
            Draw.z(Layer.flyingUnit + 0.08);
            Draw.blend(Blending.additive);
            Tmp.c1.set(COL_ANCIENT_GOLD).lerp(Color.white, fout * 0.5);
            Tmp.c1.a = alpha;
            Draw.color(Tmp.c1);
            Draw.rect(reg, e.x, e.y, reg.width * Draw.scl * scl, reg.height * Draw.scl * scl, rot - 90);
            Draw.blend();
        }
    }

    Drawf.light(e.x, e.y, 380 * fout, COL_ANCIENT_GOLD, 0.92);
    Draw.reset();
}));

// Spawn a Hyperspace Arrival Beacon (supports Ancient Sovereign, Ancient Warden & Relic Mender drops!)
function spawnGateBeacon(gateBuild, team, tx, ty, angle, commandPos, delayTicks, unitKey) {
    var plan = getBeaconPlan(unitKey);
    var isBig = plan.cinematic;
    var beacon = {
        gate: gateBuild,
        team: team,
        unitKey: plan.key,
        unitType: plan.unit,
        color: plan.color || COL_ANCIENT_GOLD,
        cinematic: isBig,
        x: tx,
        y: ty,
        rotation: angle,
        time: 0,
        lifetime: delayTicks || plan.dropDelay || GATE_SPAWNER_DELAY,
        surviveTime: 0,
        surviveLifetime: 3000,
        drawSize: Math.max(46, plan.unit.hitSize || 64),
        trailProgress: Mathf.random(360),
        seed: Math.floor(Mathf.random(99999)),
        commandPos: commandPos != null ? commandPos.cpy() : null,
        trails: Vars.headless ? null : (isBig ? [new Trail(30), new Trail(50), new Trail(70)] : [new Trail(18), new Trail(26)])
    };
    activeGateSpawners.push(beacon);
    if (!Vars.headless) {
        if (isBig) {
            gateReleaseFx.at(tx, ty, 130, COL_ANCIENT_GOLD);
            playSovereignArrivalMusic();
            if (typeof startSovereignArrivalCutscene === "function") {
                startSovereignArrivalCutscene(tx, ty, null, (beacon.lifetime || GATE_SPAWNER_DELAY) / 60.0);
            }
        } else {
            escortWarpInFx.at(tx, ty, angle, beacon.color);
            var isM = (plan.unit === relicMender);
            playBeaconSfx(sovereignLanceChargeSfx, tx, ty, isM ? 1.60 : 1.42, 0.24, 620);
            playBeaconSfx(beaconPoweredArcSfx, tx, ty, 1.05, 0.28, 560);
        }
    }
    return beacon;
}

function updateGateSpawners(dt) {
    for (var i = activeGateSpawners.length - 1; i >= 0; i--) {
        var sp = activeGateSpawners[i];
        if (!sp || sp.team == null) {
            activeGateSpawners.splice(i, 1);
            continue;
        }
        var uType = sp.unitType || ancientSovereign;
        var canCreate = Units.canCreate(sp.team, uType) || sp.team === Vars.state.rules.waveTeam;
        if (canCreate) {
            sp.time += dt;
            sp.surviveTime = 0;

            if (!Vars.headless && sp.trails != null) {
                var fin = Mathf.clamp(sp.time / sp.lifetime, 0, 1);
                var fout = 1.0 - fin;
                sp.trailProgress += dt * (0.48 + Interp.pow3In.apply(fin) * 2.2);
                var wScale = (foutMargin(fin, 0.25) * 2 + 1) / 3;
                for (var ti = 0; ti < sp.trails.length; ti++) {
                    var tr = sp.trails[ti];
                    var orbitAng = sp.trailProgress * (ti + 1) * 1.55 + ti * 120 + (sp.seed % 360);
                    var orbitR = ((fin + 1) * 0.5 * sp.drawSize * 0.52 * (1 + 0.38 * ti) +
                        Mathf.sinDeg(sp.trailProgress * (1 + 0.5 * ti)) * sp.drawSize * 0.22) *
                        (Interp.pow3.apply(fout) * 7 + 1) / 8;
                    var wobble = Interp.swing.apply(fin) * Interp.swingOut.apply(fout) * sp.drawSize * 0.16 * fout;
                    var px = sp.x + Angles.trnsx(orbitAng, orbitR, wobble);
                    var py = sp.y + Angles.trnsy(orbitAng, orbitR, wobble);
                    tr.update(px, py, wScale);
                }
            }
        } else {
            sp.surviveTime += dt;
        }

        if (sp.surviveTime > sp.surviveLifetime) {
            activeGateSpawners.splice(i, 1);
            continue;
        }

        if (sp.time >= sp.lifetime) {
            var spawned = uType.create(sp.team);
            spawned.set(sp.x, sp.y);
            spawned.rotation = sp.rotation;
            if (!Vars.net.client()) {
                if (!sp.cinematic && spawned.vel != null) {
                    spawned.vel.trns(sp.rotation, 4.4);
                }
                spawned.add();
            }
            if (sp.cinematic) {
                spawned.apply(StatusEffects.slow, 120);
            }
            if (sp.commandPos != null && spawned.isCommandable && spawned.isCommandable()) {
                try {
                    var cmdAi = new CommandAI();
                    cmdAi.commandPosition(sp.commandPos);
                    spawned.controller(cmdAi);
                } catch (cmdErr) {
                    // Safe fallback
                }
            }
            if (sp.cinematic && typeof sovereignCutscene !== "undefined" && sovereignCutscene.active && sovereignCutscene.unit == null) {
                sovereignCutscene.unit = spawned;
                sovereignCutscene.x = spawned.x;
                sovereignCutscene.y = spawned.y;
            }
            Events.fire(new UnitCreateEvent(spawned, isEntityAlive(sp.gate) ? sp.gate : null));

            if (!Vars.headless) {
                if (sp.cinematic) {
                    Effect.shake(26, 48, sp.x, sp.y);
                    sovereignJumpInFx.at(sp.x, sp.y, sp.rotation, COL_ANCIENT_GOLD, ancientSovereign);
                    playLayeredSfx(sp.x, sp.y, voidPulseSfx, 0.85, 1.35, lanceSfx, 0.9, 1.1);
                } else {
                    var isMenderDrop = (uType === relicMender);
                    Effect.shake(isMenderDrop ? 3.4 : 4.8, 14, sp.x, sp.y);
                    escortHyperjumpArrivalFx.at(sp.x, sp.y, sp.rotation, sp.color || COL_ANCIENT_GOLD, uType);
                    playBeaconSfx(sovereignLanceFireSfx, sp.x, sp.y, isMenderDrop ? 1.65 : 1.48, 0.28, 680);
                    playBeaconSfx(beaconPoweredArcSfx, sp.x, sp.y, isMenderDrop ? 1.26 : 1.14, 0.30, 560);
                }
                if (sp.trails != null) {
                    var trW = sp.cinematic ? 4.0 : 2.2;
                    for (var tf = 0; tf < sp.trails.length; tf++) {
                        Fx.trailFade.at(sp.x, sp.y, trW, tf === 1 ? COL_VOID_BRIGHT : (sp.color || COL_ANCIENT_GOLD), sp.trails[tf].copy());
                    }
                }
            }
            activeGateSpawners.splice(i, 1);
        }
    }
}

function drawGateSpawners() {
    if (Vars.headless || activeGateSpawners.length === 0) return;
    var t = Time.time;
    for (var i = 0; i < activeGateSpawners.length; i++) {
        var sp = activeGateSpawners[i];
        if (!sp || sp.team == null) continue;
        var fin = Mathf.clamp(sp.time / sp.lifetime, 0, 1);
        var fout = 1.0 - fin;
        var uType = sp.unitType || ancientSovereign;
        var isBig = !!sp.cinematic;
        var spCol = sp.color || COL_ANCIENT_GOLD;
        var canCreate = Units.canCreate(sp.team, uType) || sp.team === Vars.state.rules.waveTeam;
        var baseCol = canCreate ? spCol : Tmp.c1.set(spCol).lerp(Pal.ammo, Mathf.absin(t, 8, 0.45) + 0.15);
        var scl = isBig ? 1.0 : 0.42;

        if (!isBig && canCreate) {
            // Relativistic slipspace corridor, 4 New Horizon slip-arrows, 3D aperture & ghost streak-in!
            drawEscortHyperjumpInbound(sp.x, sp.y, sp.rotation, fin, spCol, uType, sp.seed || (i * 19), false);
        }

        Drawf.light(sp.x, sp.y, (340 * fout + 120) * scl, baseCol, 0.75);
        gateBloom(sp.x, sp.y, (110 + 150 * fin + Mathf.absin(t, 4, 14)) * scl, baseCol, 0.25 + 0.5 * fin);
        Draw.z(Layer.effect - 0.5);

        if (isBig) {
            for (var r = -4; r <= 4; r++) {
                if (r === 0) continue;
                var rx = sp.x + Angles.trnsx(sp.rotation, r * 26);
                var ry = sp.y + Angles.trnsy(sp.rotation, r * 26);
                var rf = (100 - (((t - 12.5 * r) % 100) + 100) % 100) / 100;
                drawNhArrow(rx, ry, sp.rotation, 1.45 * rf, r % 2 === 0 ? COL_VOID_BRIGHT : baseCol, 0.85 * rf);
            }
        }

        var ringR = (sp.drawSize * (isBig ? 0.55 : 0.75)) * (0.28 + 0.72 * Interp.pow2Out.apply(fout));
        Draw.color(baseCol, 0.88);
        Lines.stroke((isBig ? 3.2 : 1.8) * (0.5 + 0.5 * fin));
        Lines.circle(sp.x, sp.y, ringR);
        Draw.color(isBig ? COL_VOID_BRIGHT : baseCol, 0.75);
        Lines.stroke(isBig ? 2.2 : 1.3);
        Lines.square(sp.x, sp.y, ringR * 0.78, t * 1.4 + sp.rotation);
        Lines.square(sp.x, sp.y, ringR * 0.56, -t * 2.0 + sp.rotation + 45);

        var coreR = (8 + Interp.pow3In.apply(fin) * 44) * scl;
        Draw.color(spCol, 0.85);
        Fill.circle(sp.x, sp.y, coreR * 1.25);
        Draw.color(Color.white, 0.92);
        Fill.circle(sp.x, sp.y, coreR * 0.95);
        Draw.color(Color.black);
        Fill.circle(sp.x, sp.y, coreR * 0.78);

        if (canCreate) {
            if (sp.trails != null) {
                var trW = isBig ? 4.0 : 2.2;
                for (var ti = 0; ti < sp.trails.length; ti++) {
                    var tCol = (isBig && ti === 1) ? COL_VOID_BRIGHT : spCol;
                    sp.trails[ti].drawCap(tCol, trW);
                    sp.trails[ti].draw(tCol, trW);
                }
            }
            if (isBig) {
                var secLeft = String(Math.max(1, Math.ceil((sp.lifetime - sp.time) / 60)));
                var font = (typeof Fonts !== "undefined" && Fonts.tech != null) ? Fonts.tech : Fonts.outline;
                if (font != null) {
                    Draw.z(Layer.effect + 0.2);
                    font.getData().setScale(0.35);
                    font.setColor(Color.white);
                    font.draw(secLeft, sp.x, sp.y + 4, 0, Align.center, false);
                    font.getData().setScale(1.0);
                }
            }
        } else {
            Draw.z(Layer.effect + 0.1);
            Draw.color(Pal.ammo);
            Draw.rect(Icon.warning.getRegion(), sp.x, sp.y, 24 * scl, 24 * scl);
        }
        Draw.reset();
    }
}

// --- Hyper Jump Gate Resource & Queue Helpers ---
function getGateItemSource(build) {
    if (build == null) return null;
    if (build.team != null && build.team.data() != null && build.team.data().hasCore() && build.team.core() != null) {
        return build.team.core().items;
    }
    return build.items;
}

function getGateCostMultiplier(team) {
    if (Vars.state != null && Vars.state.rules != null && typeof Vars.state.rules.unitCost === "function") {
        return Math.max(0.01, Vars.state.rules.unitCost(team));
    }
    return 1.0;
}

function getGateBuildSpeed(team) {
    if (Vars.state != null && Vars.state.rules != null && typeof Vars.state.rules.unitBuildSpeed === "function") {
        return Math.max(0.05, Vars.state.rules.unitBuildSpeed(team));
    }
    return 1.0;
}

function getGateAvailableItem(build, item) {
    if (build == null || item == null) return 0;
    var coreItems = getGateItemSource(build);
    return (coreItems != null ? coreItems.get(item) : 0) +
        ((build.items != null && build.items !== coreItems) ? build.items.get(item) : 0);
}

function gateHasResources(build, count, unitKey) {
    if (build == null) return false;
    if (Vars.state != null && Vars.state.rules != null && Vars.state.rules.infiniteResources) return true;
    var cost = getBeaconCost(unitKey);
    var n = Math.max(1, count || 1);
    var mult = getGateCostMultiplier(build.team) * n;
    for (var i = 0; i < cost.length; i++) {
        var req = cost[i];
        var need = Math.ceil(req.amount * mult);
        if (getGateAvailableItem(build, req.item) < need) return false;
    }
    return true;
}

function gateConsumeResources(build, count, unitKey) {
    if (build == null) return;
    if (Vars.state != null && Vars.state.rules != null && Vars.state.rules.infiniteResources) return;
    var cost = getBeaconCost(unitKey);
    var n = Math.max(1, count || 1);
    var coreItems = getGateItemSource(build);
    var mult = getGateCostMultiplier(build.team) * n;
    for (var i = 0; i < cost.length; i++) {
        var req = cost[i];
        var need = Math.ceil(req.amount * mult);
        if (build.items != null && build.items !== coreItems) {
            var fromGate = Math.min(need, build.items.get(req.item));
            if (fromGate > 0) {
                build.items.remove(req.item, fromGate);
                need -= fromGate;
            }
        }
        if (need > 0 && coreItems != null) {
            coreItems.remove(req.item, Math.min(need, coreItems.get(req.item)));
        }
    }
}

function gateRefundResources(build, count, remainFrac, unitKey) {
    if (build == null || remainFrac <= 0.01) return;
    if (Vars.state != null && Vars.state.rules != null && Vars.state.rules.infiniteResources) return;
    var cost = getBeaconCost(unitKey);
    var n = Math.max(1, count || 1);
    var target = (build.team != null && build.team.data() != null && build.team.data().hasCore() && build.team.core() != null)
        ? build.team.core()
        : build;
    var mult = getGateCostMultiplier(build.team) * n * remainFrac;
    for (var i = 0; i < cost.length; i++) {
        var req = cost[i];
        var back = Math.floor(req.amount * mult);
        if (back > 0 && target.items != null) {
            var cap = target.getMaximumAccepted(req.item);
            var addAmt = Math.min(back, Math.max(0, cap - target.items.get(req.item)));
            if (addAmt > 0) target.items.add(req.item, addAmt);
            if (target !== build && back > addAmt) build.items.add(req.item, back - addAmt);
        }
    }
}

// Bank core resources into the gate while a batch waits, so small cores can still afford it
function gatePullFromCore(build) {
    if (Vars.net.client() || Vars.state.rules.infiniteResources) return;
    var st = getGateState(build);
    if (st.charging || st.cooling || st.queue.length === 0) return;
    var head = st.queue[0];
    var plan = getBeaconPlan(head.unitKey);
    if (!Units.canCreate(build.team, plan.unit) || gateHasResources(build, head.count, plan.key)) return;
    var coreItems = getGateItemSource(build);
    if (coreItems == null || coreItems === build.items) return;
    var cost = getBeaconCost(plan.key);
    var mult = getGateCostMultiplier(build.team) * Math.max(1, head.count);
    for (var i = 0; i < cost.length; i++) {
        var item = cost[i].item;
        var want = Math.ceil(cost[i].amount * mult) - build.items.get(item);
        var take = Math.min(want, coreItems.get(item), build.getMaximumAccepted(item) - build.items.get(item));
        if (take > 0) {
            coreItems.remove(item, take);
            build.items.add(item, take);
        }
    }
}

// "Need 2000 Silicon" for the first item the next batch is short of
function gateMissingText(build, count, unitKey) {
    var cost = getBeaconCost(unitKey);
    var mult = getGateCostMultiplier(build.team) * count;
    for (var i = 0; i < cost.length; i++) {
        var req = cost[i];
        var missing = Math.ceil(req.amount * mult) - getGateAvailableItem(build, req.item);
        if (missing > 0) return "Need " + missing + " " + req.item.localizedName;
    }
    return "Need Items!";
}

function gateIsConsuming(build) {
    if (build == null) return false;
    var st = getGateState(build);
    if (!st) return false;
    return (st.charging && gateCanRecall(build.team, 1, st.activeUnitKey)) || st.cooling || st.queue.length > 0;
}

function countTeamBeaconUnits(team, unitKey) {
    if (team == null) return 0;
    var plan = getBeaconPlan(unitKey);
    var cnt = 0;
    var un = Groups.unit.size();
    for (var i = 0; i < un; i++) {
        var u = Groups.unit.index(i);
        if (u != null && !u.dead && u.team === team && u.type === plan.unit) cnt++;
    }
    for (var j = 0; j < activeGateSpawners.length; j++) {
        var sp = activeGateSpawners[j];
        if (sp != null && sp.team === team && (sp.unitType || ancientSovereign) === plan.unit) cnt++;
    }
    return cnt;
}

function countTeamSovereigns(team) {
    return countTeamBeaconUnits(team, "sovereign");
}

function gateCanRecall(team, addCount, unitKey) {
    if (team == null) return false;
    var plan = getBeaconPlan(unitKey);
    if (!Units.canCreate(team, plan.unit)) return false;
    var need = Math.max(1, addCount || 1);
    return (countTeamBeaconUnits(team, plan.key) + need) <= plan.fleetCap;
}

function gateHasPower(build) {
    if (build == null) return false;
    if (build.power == null) return true;
    if (build.power.status >= 0.50) return true;
    if (build.power.graph != null && build.power.graph.getSatisfaction() >= 0.50 &&
        (build.power.graph.getLastPowerProduced() >= 15 || build.power.graph.getBatteryStored() >= 600)) {
        return true;
    }
    return false;
}

function gateStatusText(build) {
    if (build == null || !build.isValid()) return "[scarlet]Offline";
    if (build.team === Team.derelict) return "[lightgray]Dormant Derelict";
    var st = getGateState(build);
    if (!st) return "Standby";
    if (st.cooling) {
        var cTot = Math.max(60, st.cooldownTotal || GATE_COOLDOWN_TIME);
        return (st.releasing ? "[#a9d8ff]Releasing: " : "[#a9d8ff]Venting: ") + Math.ceil((cTot - st.cooldown) / 60) + "s";
    }
    if (st.charging) {
        var ap = getBeaconPlan(st.activeUnitKey);
        if (!gateHasPower(build)) return "[scarlet]No Power (120/t)!";
        if (!gateCanRecall(build.team, 1, ap.key)) return "[scarlet]" + ap.shortName + " Cap (" + countTeamBeaconUnits(build.team, ap.key) + "/" + ap.fleetCap + ")";
        var tot = getGateBatchTime(st.batchCount, ap.key);
        var remSec = (tot - st.buildProgress) / (60 * getGateBuildSpeed(build.team));
        return "[#f2e878]" + ap.shortName + " x" + st.batchCount + ": " + formatSecondsMMSS(remSec);
    }
    if (st.queue.length > 0) {
        var head = st.queue[0];
        var qp = getBeaconPlan(head.unitKey);
        var nextN = Math.max(1, head.count || 1);
        if (!gateHasPower(build)) return "[scarlet]Queued " + qp.shortName + " x" + nextN + " — Need 120/t!";
        if (!gateCanRecall(build.team, nextN, qp.key)) return "[scarlet]" + qp.shortName + " Cap (" + countTeamBeaconUnits(build.team, qp.key) + "/" + qp.fleetCap + ")";
        if (!gateHasResources(build, nextN, qp.key)) return "[scarlet]Queued " + qp.shortName + " x" + nextN + " — " + gateMissingText(build, nextN, qp.key);
        return "[#f2e878]Starting " + qp.shortName + " x" + nextN + "...";
    }
    if (!gateHasPower(build)) return "[scarlet]No Power (120/t)";
    return "[stat]Standby — Ready";
}

var gateConsoleOpen = false;
Events.on(ResetEvent, cons(function() { gateConsoleOpen = false; }));

function showGateToast(msg) {
    if (!Vars.headless && Vars.ui != null) {
        try {
            if (typeof Vars.ui.showInfoToast === "function") {
                Vars.ui.showInfoToast(msg, 2.5);
            } else if (typeof Vars.ui.showInfoFade === "function") {
                Vars.ui.showInfoFade(msg);
            }
        } catch (err) {
            // Safe ignore
        }
    }
}

function gateTryStartNext(build) {
    if (build == null || !build.isValid() || build.team === Team.derelict) return false;
    var st = getGateState(build);
    if (!st || st.charging || st.cooling || st.queue.length === 0) return false;
    if (!gateHasPower(build)) return false;

    var head = st.queue[0];
    if (!head) {
        st.queue.shift();
        return false;
    }
    var plan = getBeaconPlan(head.unitKey);
    var n = Math.max(1, Math.min(plan.maxBatch, head.count || 1));
    if (!gateHasResources(build, n, plan.key) || !gateCanRecall(build.team, n, plan.key)) {
        return false;
    }

    st.queue.shift();
    gateConsumeResources(build, n, plan.key);
    st.charging = true;
    st.activeUnitKey = plan.key;
    st.releasing = false;
    st.buildProgress = 1;
    st.batchCount = n;
    st.buildingLoop = !!head.loop;
    if (!Vars.headless) {
        playLayeredSfx(build.x, build.y, lanceChargeSfx, plan.cinematic ? 0.70 : 0.92, plan.cinematic ? 0.9 : 0.65, null, 1, 0);
    }
    return true;
}

// Ancient Beacon Fleet Recall Console — Supports Sovereign, Warden & Relic Mender (Mobile Portrait + Desktop Landscape!)
function openAncientGateConsole(build) {
    if (Vars.headless || build == null || !build.isValid() || gateConsoleOpen) return;
    if (build.team === Team.derelict) {
        showGateToast("Dormant Derelict Beacon — Route >=1,800/s power nearby to awaken it.");
        return;
    }
    try {
    gateConsoleOpen = true;
    var dialog = new BaseDialog("Ancient Beacon");
    dialog.hidden(run(function() { gateConsoleOpen = false; }));
    dialog.addCloseButton();

    var selUnitKey = "sovereign";
    var selCount = 1;
    var selLoop = false;
    var portrait = Core.graphics != null && (Core.graphics.getWidth() < 760 || Core.graphics.getWidth() < Core.graphics.getHeight());
    var colW = portrait ? Math.min(350, Math.max(290, Core.graphics.getWidth() - 40)) : 340;

    var resGrid = new Table();
    resGrid.top().left();
    var unitHdr = new Table();
    unitHdr.left();

    var rebuildResourcesGrid = function() {
        resGrid.clearChildren();
        var cost = getBeaconCost(selUnitKey);
        for (var i = 0; i < cost.length; i++) {
            (function(req, idx) {
                resGrid.table(cons(function(cell) {
                    cell.left();
                    cell.image(req.item.uiIcon).size(22).padRight(5);
                    cell.label(prov(function() {
                        if (!build.isValid()) return "";
                        var have = getGateAvailableItem(build, req.item);
                        var need = Math.ceil(req.amount * getGateCostMultiplier(build.team) * selCount);
                        var col = (Vars.state.rules.infiniteResources || have >= need) ? "[stat]" : "[scarlet]";
                        return col + have + "[lightgray]/" + need;
                    })).left();
                })).width(Math.floor((colW - 24) / 2)).pad(3).left();
                if (idx % 2 === 1) resGrid.row();
            })(cost[i], i);
        }
    };

    var rebuildUnitHeader = function() {
        unitHdr.clearChildren();
        var plan = getBeaconPlan(selUnitKey);
        unitHdr.image(plan.unit.fullIcon).size(58).scaling(Scaling.fit).padRight(10);
        unitHdr.table(cons(function(info) {
            info.left();
            info.add("[#f2e878]" + plan.unit.localizedName).left().row();
            info.add("[lightgray]" + plan.role).left().padTop(1).row();
            info.label(prov(function() {
                var pNow = getBeaconPlan(selUnitKey);
                var bSec = Math.round(getGateBatchTime(selCount, pNow.key) / (60 * getGateBuildSpeed(build.team)));
                return "[lightgray]Time: [accent]" + bSec + "s (" + formatSecondsMMSS(bSec) + ")";
            })).left().padTop(2).row();
            info.label(prov(function() {
                var pNow = getBeaconPlan(selUnitKey);
                return "[lightgray]Fleet Cap: [accent]" + countTeamBeaconUnits(build.team, pNow.key) + "/" + pNow.fleetCap + "  [lightgray]| 120/t";
            })).left().padTop(2).row();
        })).left();
    };

    var selectUnit = function(key) {
        selUnitKey = key;
        var p = getBeaconPlan(selUnitKey);
        selCount = Math.max(1, Math.min(p.maxBatch, selCount));
        rebuildUnitHeader();
        rebuildResourcesGrid();
    };

    var buildQueueSection = function(parent) {
        return parent.table(Tex.pane, cons(function(qBox) {
            qBox.top().left().margin(8);
            qBox.add("[#f2e878]Summon Queue").left().padBottom(4).row();
            qBox.label(prov(function() {
                return gateStatusText(build);
            })).left().padBottom(6).row();

            var qList = new Table();
            qList.top().left();
            var lastSig = "";

            var rebuildQueueUI = function() {
                qList.clearChildren();
                if (!build.isValid()) return;
                var st = getGateState(build);

                if (st.charging) {
                    var activeBar = new Bar(
                        prov(function() {
                            if (!build.isValid()) return "";
                            var s2 = getGateState(build);
                            var ap = getBeaconPlan(s2.activeUnitKey);
                            if (!gateHasPower(build)) return "[scarlet]NO POWER";
                            if (!Units.canCreate(build.team, ap.unit)) return "[scarlet]UNIT CAP";
                            var tot = getGateBatchTime(s2.batchCount, ap.key);
                            var rem = Math.max(0, (tot - s2.buildProgress) / (60 * getGateBuildSpeed(build.team)));
                            return ap.shortName + " x" + s2.batchCount + (s2.buildingLoop ? " (Loop)" : "") + " - " + formatSecondsMMSS(rem);
                        }),
                        prov(function() {
                            if (!build.isValid()) return Pal.redderDust;
                            var s2 = getGateState(build);
                            var ap = getBeaconPlan(s2.activeUnitKey);
                            return (gateHasPower(build) && Units.canCreate(build.team, ap.unit)) ? ap.color : Pal.redderDust;
                        }),
                        floatp(function() {
                            if (!build.isValid()) return 0;
                            var s2 = getGateState(build);
                            return Mathf.clamp(s2.buildProgress / Math.max(1, getGateBatchTime(s2.batchCount, s2.activeUnitKey)), 0, 1);
                        })
                    );
                    qList.add(activeBar).growX().height(34).padBottom(4).row();
                } else if (st.cooling) {
                    var coolBar = new Bar(
                        prov(function() {
                            if (!build.isValid()) return "";
                            var s2 = getGateState(build);
                            var cTot = Math.max(60, s2.cooldownTotal || GATE_COOLDOWN_TIME);
                            return (s2.releasing ? "RELEASING... " : "VENTING... ") + Math.ceil((cTot - s2.cooldown) / 60) + "s";
                        }),
                        prov(function() { return Pal.lancerLaser; }),
                        floatp(function() {
                            if (!build.isValid()) return 0;
                            var s2 = getGateState(build);
                            var cTot = Math.max(60, s2.cooldownTotal || GATE_COOLDOWN_TIME);
                            return Mathf.clamp(s2.cooldown / cTot, 0, 1);
                        })
                    );
                    qList.add(coolBar).growX().height(34).padBottom(4).row();
                }

                for (var qi = 0; qi < st.queue.length; qi++) {
                    (function(idx, entry) {
                        var ep = getBeaconPlan(entry.unitKey);
                        qList.table(Tex.button, cons(function(row) {
                            row.left().margin(4);
                            row.image(ep.unit.uiIcon).size(24).scaling(Scaling.fit).padRight(6);
                            row.add("[lightgray]" + ep.shortName + " x" + entry.count + (entry.loop ? " [accent](Loop)" : "")).growX().left();
                            if (idx > 0) {
                                row.button(Icon.upOpen, Styles.cleari, run(function() {
                                    if (build.isValid()) build.configure("moveq:" + idx + ":" + (idx - 1));
                                })).size(30);
                            }
                            row.button(Icon.cancel, Styles.cleari, run(function() {
                                if (build.isValid()) build.configure("remq:" + idx);
                            })).size(30);
                        })).growX().height(36).padBottom(3).row();
                    })(qi, st.queue[qi]);
                }

                if (!st.charging && !st.cooling && st.queue.length === 0) {
                    qList.add("[lightgray]Queue empty — choose a unit and tap Queue Summon").wrap().width(colW - 30).pad(10);
                }
            };

            rebuildQueueUI();

            qBox.pane(qList).growX().height(portrait ? 135 : 190).update(cons(function(sp) {
                if (!build.isValid()) return;
                var st = getGateState(build);
                var sig = (st.charging ? "1" : "0") + "|" + (st.activeUnitKey || "sovereign") + "|" +
                    (st.cooling ? "1" : "0") + "|" + (st.releasing ? "1" : "0") +
                    "|" + st.batchCount + "|" + (st.buildingLoop ? "1" : "0") + "|" + st.queue.length;
                for (var i = 0; i < st.queue.length; i++) {
                    sig += "," + (st.queue[i].unitKey || "sovereign") + ":" + st.queue[i].count + ":" + (st.queue[i].loop ? 1 : 0);
                }
                if (sig !== lastSig) {
                    lastSig = sig;
                    rebuildQueueUI();
                }
            })).row();

            qBox.button("Clear Waiting Queue", Icon.cancel, run(function() {
                if (build.isValid()) build.configure("clearq");
            })).growX().height(40).padTop(6);
        })).width(colW);
    };

    var buildResourcesSection = function(parent) {
        return parent.table(Tex.pane, cons(function(resBox) {
            resBox.top().left().margin(8);
            resBox.add("[#f2e878]Core & Beacon Stock").left().padBottom(6).row();
            rebuildResourcesGrid();
            resBox.add(resGrid).growX().left();
        })).width(colW);
    };

    var buildControlsSection = function(parent) {
        return parent.table(Tex.pane, cons(function(right) {
            right.top().left().margin(8);

            // 3-Unit Fleet Roster Picker (Sovereign | Warden | Mender)
            right.add("[#f2e878]Select Fleet Unit").left().padBottom(4).row();
            var tabW = Math.floor((colW - 28) / 3);
            right.table(cons(function(tabs) {
                for (var ti = 0; ti < BEACON_ROSTER_KEYS.length; ti++) {
                    (function(rk) {
                        var rp = BEACON_ROSTER[rk];
                        var btn = tabs.button(cons(function(b) {
                            b.image(rp.unit.uiIcon).size(26).scaling(Scaling.fit).padBottom(2).row();
                            b.add(rp.shortName).fontScale(0.78);
                        }), run(function() {
                            selectUnit(rk);
                        })).width(tabW).height(54).pad(2).get();
                        btn.setStyle(Styles.togglet);
                        btn.update(run(function() {
                            btn.setChecked(selUnitKey === rk);
                        }));
                    })(BEACON_ROSTER_KEYS[ti]);
                }
            })).growX().padBottom(8).row();

            rebuildUnitHeader();
            right.add(unitHdr).growX().padBottom(8).row();

            // Dynamic Batch Quantity Controls (x1 .. maxBatch for selected unit)
            right.table(cons(function(batchRow) {
                batchRow.left();
                batchRow.add("[lightgray]Batch: ").padRight(4);
                batchRow.button("-", run(function() {
                    selCount = Math.max(1, selCount - 1);
                })).size(36).padRight(3);
                var cntLbl = batchRow.label(prov(function() {
                    return "[#f2e878]x" + selCount;
                })).width(38).get();
                cntLbl.setAlignment(Align.center);
                batchRow.button("+", run(function() {
                    var p = getBeaconPlan(selUnitKey);
                    selCount = Math.min(p.maxBatch, selCount + 1);
                })).size(36).padLeft(3).padRight(8);
                batchRow.button("x1", run(function() { selCount = 1; })).size(38, 36).padRight(3);
                batchRow.button("Max", run(function() {
                    selCount = getBeaconPlan(selUnitKey).maxBatch;
                })).size(48, 36);
            })).growX().padBottom(8).row();

            // Action Buttons (2x2 grid)
            var btnW = Math.floor((colW - 28) / 2);
            right.table(cons(function(btns) {
                btns.defaults().height(46).pad(3);

                btns.button("Queue Summon", Icon.play, run(function() {
                    if (!build.isValid()) return;
                    var st = getGateState(build);
                    var plan = getBeaconPlan(selUnitKey);
                    var wasCharging = st && st.charging;
                    build.configure("enqueue:" + plan.key + ":" + selCount + ":" + (selLoop ? "1" : "0"));
                    if (!wasCharging && st && st.charging) {
                        showGateToast("Beacon Lock Engaged: " + plan.shortName + " x" + selCount);
                    } else if (!gateHasPower(build)) {
                        showGateToast("Queued " + plan.shortName + " x" + selCount + " — Connect 120 power/t!");
                    } else if (!gateCanRecall(build.team, selCount, plan.key)) {
                        showGateToast("Queued " + plan.shortName + " x" + selCount + " — Fleet cap (" + plan.fleetCap + ") reached!");
                    } else if (!gateHasResources(build, selCount, plan.key)) {
                        showGateToast("Queued " + plan.shortName + " x" + selCount + " — " + gateMissingText(build, selCount, plan.key));
                    } else {
                        showGateToast("Queued " + plan.shortName + " x" + selCount);
                    }
                })).width(btnW);

                btns.button("Loop Batch", Icon.refresh, Styles.togglet, run(function() {
                    selLoop = !selLoop;
                })).width(btnW).checked(boolf(function(b) {
                    return selLoop;
                }));

                btns.row();

                btns.button("Cancel Active", Icon.cancel, run(function() {
                    if (build.isValid()) build.configure("cancel");
                })).width(btnW).disabled(boolf(function(b) {
                    return !build.isValid() || !getGateState(build).charging;
                }));

                btns.button("Reset Drop", Icon.units, run(function() {
                    if (build.isValid()) {
                        build.configure("reset");
                        showGateToast("Drop Zone reset to Ancient Beacon");
                    }
                })).width(btnW);
            })).growX().row();

            right.add("[lightgray]How to aim Drop Zone: Close this menu while the beacon is selected, then tap any tile within 28 tiles.").padTop(8).wrap().width(colW - 18);
        })).width(colW);
    };

    var body = new Table();
    body.top().margin(6);
    if (portrait) {
        buildControlsSection(body).padBottom(6).row();
        buildResourcesSection(body).padBottom(6).row();
        buildQueueSection(body);
    } else {
        body.table(cons(function(left) {
            left.top();
            buildResourcesSection(left).padBottom(8).row();
            buildQueueSection(left);
        })).top().padRight(10);
        buildControlsSection(body);
    }

    dialog.cont.pane(body).grow();
    dialog.show();
    } catch (uiErr) {
        gateConsoleOpen = false;
        showGateToast("Beacon Console Error: " + String(uiErr));
    }
}

// --- Ancient Hyper Jump Gate 8x8 Block Definition ---
var ancientJumpGate = extend(Block, "ancient-jump-gate", {
    setBars: function() {
        this.super$setBars();
        this.addBar("warp-progress", func(function(entity) {
            return new Bar(
                prov(function() {
                    return gateStatusText(entity);
                }),
                prov(function() {
                    var st = getGateState(entity);
                    if (!gateHasPower(entity)) return Pal.redderDust;
                    var aPlan = getBeaconPlan(st ? st.activeUnitKey : "sovereign");
                    if (st && st.charging && !Units.canCreate(entity.team, aPlan.unit)) return Pal.redderDust;
                    if (st && st.queue.length > 0 && !st.charging) {
                        var q0 = st.queue[0];
                        if (!gateHasResources(entity, q0.count, q0.unitKey)) return Pal.redderDust;
                    }
                    return (st && st.charging && aPlan.color != null) ? aPlan.color : COL_ANCIENT_GOLD;
                }),
                floatp(function() {
                    var st = getGateState(entity);
                    return (st && st.charging) ? Mathf.clamp(st.buildProgress / Math.max(1, getGateBatchTime(st.batchCount, st.activeUnitKey)), 0, 1) : 0;
                })
            );
        }));
        this.addBar("warp-cooldown", func(function(entity) {
            return new Bar(
                prov(function() {
                    var st = getGateState(entity);
                    if (!st || !st.cooling) return "Hyper Core: Ready";
                    var cdTot = Math.max(60, st.cooldownTotal || GATE_COOLDOWN_TIME);
                    return (st.releasing ? "Releasing: " : "Venting: ") + Math.ceil(Math.max(0, cdTot - st.cooldown) / 60) + "s";
                }),
                prov(function() {
                    return Pal.lancerLaser;
                }),
                floatp(function() {
                    var st = getGateState(entity);
                    var cdTot = Math.max(60, (st && st.cooldownTotal) ? st.cooldownTotal : GATE_COOLDOWN_TIME);
                    return (st && st.cooling) ? Mathf.clamp(st.cooldown / cdTot, 0, 1) : 0;
                })
            );
        }));
    },

    setStats: function() {
        this.super$setStats();
        this.stats.add(Stat.range, GATE_MAX_RANGE / Vars.tilesize, StatUnit.blocks);
        this.stats.add(Stat.productionTime, SOVEREIGN_SUMMON_TIME / 60, StatUnit.seconds);
        try {
            if (SOVEREIGN_SUMMON_COST != null && SOVEREIGN_SUMMON_COST.length > 0) {
                var validList = [];
                for (var i = 0; i < SOVEREIGN_SUMMON_COST.length; i++) {
                    if (SOVEREIGN_SUMMON_COST[i] != null && SOVEREIGN_SUMMON_COST[i].item != null) {
                        validList.push(SOVEREIGN_SUMMON_COST[i]);
                    }
                }
                if (validList.length > 0) {
                    var stacks = java.lang.reflect.Array.newInstance(ItemStack, validList.length);
                    for (var j = 0; j < validList.length; j++) {
                        stacks[j] = new ItemStack(validList[j].item, validList[j].amount);
                    }
                    this.stats.add(Stat.input, StatValues.items(stacks));
                }
            }
        } catch (stErr) {
            // Safe fallback
        }
    },

    drawPlace: function(x, y, rotation, valid) {
        this.super$drawPlace(x, y, rotation, valid);
        Drawf.dashCircle(x * Vars.tilesize + this.offset, y * Vars.tilesize + this.offset, GATE_MAX_RANGE, Pal.placing);
    }
});

function beaconUnitKeyToByte(unitKey) {
    if (unitKey === "warden") return 1;
    if (unitKey === "mender") return 2;
    return 0;
}

function beaconByteToUnitKey(b) {
    if (b === 1) return "warden";
    if (b === 2) return "mender";
    return "sovereign";
}

ancientJumpGate.buildType = function() {
    return extend(Building, {
        acceptItem: function(source, item) {
            for (var ri = 0; ri < BEACON_ROSTER_KEYS.length; ri++) {
                var list = getBeaconCost(BEACON_ROSTER_KEYS[ri]);
                if (list == null) continue;
                for (var i = 0; i < list.length; i++) {
                    if (list[i].item === item) {
                        return this.items.get(item) < this.getMaximumAccepted(item);
                    }
                }
            }
            return false;
        },

        onCommand: function(target) {
            var st = getGateState(this);
            if (!st) return;
            this.hitbox(Tmp.r1);
            if (target == null || Tmp.r1.contains(target)) {
                st.commandPos = null;
            } else {
                st.commandPos = target.cpy();
            }
        },

        getCommandPosition: function() {
            var st = getGateState(this);
            return st ? st.commandPos : null;
        },

        onConfigureTapped: function(x, y) {
            if ((typeof warpArmed !== "undefined" && warpArmed) ||
                (typeof warpLastTapTime !== "undefined" && (Time.time - warpLastTapTime) <= 2)) return true;
            if (Mathf.dst(this.x, this.y, x, y) <= GATE_MAX_RANGE) {
                var tx = World.toTile(x);
                var ty = World.toTile(y);
                this.configure(new Point2(tx, ty));
                showGateToast("Drop Zone set (" + tx + ", " + ty + ")");
                return false;
            }
            return true;
        },

        onConfigureBuildTapped: function(other) {
            if ((typeof warpArmed !== "undefined" && warpArmed) ||
                (typeof warpLastTapTime !== "undefined" && (Time.time - warpLastTapTime) <= 2)) return true;
            if (other === this) {
                openAncientGateConsole(this);
                return false;
            }
            if (other != null && Mathf.dst(this.x, this.y, other.x, other.y) <= GATE_MAX_RANGE) {
                this.configure(new Point2(other.tileX(), other.tileY()));
                showGateToast("Drop Zone set (" + other.tileX() + ", " + other.tileY() + ")");
                return false;
            }
            return true;
        },

        buildConfiguration: function(table) {
            var self = this;
            table.button(Icon.units, Styles.cleari, run(function() {
                openAncientGateConsole(self);
            })).size(48).tooltip("Open Ancient Beacon Fleet Console");

            table.button(Icon.play, Styles.cleari, run(function() {
                var st = getGateState(self);
                var wasCharging = st && st.charging;
                self.configure("enqueue:sovereign:1:0");
                if (!wasCharging && st && st.charging) {
                    showGateToast("Beacon Lock Engaged: Sovereign x1");
                } else if (!gateHasPower(self)) {
                    showGateToast("Queued Sovereign x1 — Connect 120 power/t to start!");
                } else if (!gateCanRecall(self.team, 1, "sovereign")) {
                    showGateToast("Queued Sovereign x1 — Fleet cap (" + MAX_ACTIVE_SOVEREIGNS_PER_TEAM + ") reached!");
                } else if (!gateHasResources(self, 1, "sovereign")) {
                    showGateToast("Queued Sovereign x1 — " + gateMissingText(self, 1, "sovereign"));
                } else {
                    showGateToast("Queued Sovereign x1");
                }
            })).size(48).tooltip("Quick-Queue x1 Ancient Sovereign");

            table.button(Icon.cancel, Styles.cleari, run(function() {
                self.configure("cancel");
                showGateToast("Recall canceled — remaining resources refunded");
            })).size(48).tooltip("Cancel Active Recall (Refund)").disabled(boolf(function(b) {
                var st = getGateState(self);
                return !st || !st.charging;
            }));
        },

        updateTile: function() {
            var st = getGateState(this);
            if (!st) return;
            var dt = this.delta();

            // Dormant Derelict Ancient Beacon stays cold until awakened via power proximity
            if (this.team === Team.derelict) {
                st.warmup = 0;
                st.charging = false;
                return;
            }

            var powOk = gateHasPower(this);
            var activeEff = this.power != null ? Math.max(this.efficiency, this.power.status) : this.efficiency;

            // Smooth Ancient Beacon warmup physics (warms up immediately whenever powered so powered sprite & animations shine!)
            if (powOk) {
                st.warmup = Mathf.equal(st.warmup, 1, 0.002) ? 1 : Mathf.lerpDelta(st.warmup, 1, 0.02);
            } else {
                st.warmup = Mathf.equal(st.warmup, 0, 0.002) ? 0 : Mathf.lerpDelta(st.warmup, 0, 0.03);
            }

            st.totalProgress += (activeEff + st.warmup * (st.charging ? 1.85 : 0.72)) * dt;

            // Active Warp Charge Sequence (supports Sovereign flagship, Ancient Warden & Relic Mender)
            var activePlan = getBeaconPlan(st.activeUnitKey);
            if (!st.cooling && st.charging && powOk && gateCanRecall(this.team, 1, activePlan.key)) {
                var totTime = getGateBatchTime(st.batchCount, activePlan.key);
                st.buildProgress += Math.max(0.1, activeEff) * getGateBuildSpeed(this.team) * dt * Math.max(0.25, st.warmup);

                if (!Vars.headless && st.warmup > 0.4) {
                    st.sparkTimer += dt;
                    if (st.sparkTimer >= 14) {
                        st.sparkTimer = 0;
                        gateDataSparkFx.at(this.x, this.y, 0, Mathf.chance(0.55) ? activePlan.color : COL_VOID_BRIGHT);
                    }
                }

                if (st.buildProgress >= totTime) {
                    var drop = getGateDropPos(this);
                    var baseX = drop.x;
                    var baseY = drop.y;
                    var heading = Mathf.dst(this.x, this.y, baseX, baseY) > 6
                        ? Angles.angle(this.x, this.y, baseX, baseY)
                        : 90;
                    var count = Math.max(1, st.batchCount);

                    if (!Vars.headless) {
                        if (activePlan.cinematic) {
                            gateReleaseFx.at(this.x, this.y, 128, COL_ANCIENT_GOLD);
                            Effect.shake(12, 30, this.x, this.y);
                            playLayeredSfx(this.x, this.y, voidPulseSfx, 1.02, 1.05, null, 1, 0);
                        } else {
                            gateReleaseFx.at(this.x, this.y, 76, activePlan.color);
                            Effect.shake(5, 16, this.x, this.y);
                            playBeaconSfx(beaconPoweredPingSfx, this.x, this.y, 1.08, 0.48, 560);
                        }
                    }

                    // Launch staggered Hyperspace Arrival Beacons spread around drop zone
                    var stagger = activePlan.cinematic ? GATE_BATCH_STAGGER : 14;
                    for (var bi = 0; bi < count; bi++) {
                        var px = baseX;
                        var py = baseY;
                        if (count > 1) {
                            var spreadAng = heading + (bi * (360 / count)) + Mathf.range(18);
                            var spreadDst = Math.min(GATE_SPAWN_RANGE * 0.85, (activePlan.cinematic ? 36 : 22) + bi * (activePlan.cinematic ? 14 : 9));
                            px = Mathf.clamp(baseX + Angles.trnsx(spreadAng, spreadDst), 0, Vars.world.unitWidth());
                            py = Mathf.clamp(baseY + Angles.trnsy(spreadAng, spreadDst), 0, Vars.world.unitHeight());
                        }
                        spawnGateBeacon(this, this.team, px, py, heading, st.commandPos, activePlan.dropDelay + bi * stagger, activePlan.key);
                    }

                    var wasLoop = st.buildingLoop;
                    var loopCount = count;
                    var loopUnitKey = activePlan.key;

                    st.charging = false;
                    st.buildProgress = 0;
                    st.buildingLoop = false;
                    st.cooling = true;
                    st.releasing = true;
                    st.cooldown = 0;
                    st.cooldownTotal = activePlan.cooldown;

                    // NH JumpGate loop behavior: re-insert looped batch at front of queue!
                    if (wasLoop) {
                        st.queue.unshift({ unitKey: loopUnitKey, count: loopCount, loop: true });
                    }
                }
            }

            // Thermal Venting / Releasing Cooldown Phase (NH JumpGate 4-vent smoke jets!)
            if (st.cooling) {
                if (!Vars.headless) {
                    if (Mathf.chanceDelta(0.24)) {
                        Fx.reactorsmoke.at(this.x + Mathf.range(32), this.y + Mathf.range(32));
                    }
                    st.smokeTimer += dt;
                    if (st.smokeTimer >= 4) {
                        st.smokeTimer = 0;
                        for (var si = 0; si < 4; si++) {
                            var sa = si * 90;
                            Fx.shootSmallSmoke.at(this.x + Angles.trnsx(sa, 30), this.y + Angles.trnsy(sa, 30), sa);
                        }
                    }
                }
                var cdTot = Math.max(60, st.cooldownTotal || GATE_COOLDOWN_TIME);
                st.cooldown += Math.max(0.35, st.warmup) * dt;
                if (st.cooldown >= cdTot) {
                    st.cooling = false;
                    st.releasing = false;
                    st.cooldown = 0;
                    gateTryStartNext(this);
                }
            }

            // Periodic queue check (every 20 ticks, just like NH JumpGate.updateTile timer(1, 20)!)
            st.queueTimer += dt;
            if (st.queueTimer >= 20) {
                st.queueTimer = 0;
                gatePullFromCore(this);
                gateTryStartNext(this);
            }
        },

        draw: function() {
            this.super$draw();
            var st = getGateState(this);
            if (!st) return;

            var activePlan = getBeaconPlan(st.activeUnitKey);
            var warm = st.warmup;
            var totTime = Math.max(1, getGateBatchTime(st.batchCount, activePlan.key));
            var prog = st.charging ? Mathf.clamp(st.buildProgress / totTime, 0, 1) : 0;
            var rot = st.totalProgress;
            var t = Time.time;

            var isDerelictState = (this.team === Team.derelict || warm <= 0.02);
            var paused = Vars.state.isPaused();

            // Derelict / Dormant ambient effects (works on both Team.derelict ruins and unpowered Beacons)
            if (isDerelictState) {
                st.wasPowered = false;
                var idOff = (this.id % 197);
                if (!paused && !Vars.headless && Vars.control != null && Vars.control.sound != null && beaconDerelictLoopSfx !== Sounds.none) {
                    try { Vars.control.sound.loop(beaconDerelictLoopSfx, this, 0.42); } catch (sndErr) {}
                }
                // 1) Ghostly dim residual pit heartbeat (brief dying flicker inside empty octagonal pit)
                var hbWave = Math.sin((t + idOff) * 0.026);
                if (hbWave > 0.72) {
                    var hb = (hbWave - 0.72) / 0.28;
                    var stutter = 0.65 + 0.35 * Math.sin(t * 0.85);
                    if (!paused && !Vars.headless && (st.nextDerelictPulseSfx == null || t >= st.nextDerelictPulseSfx)) {
                        st.nextDerelictPulseSfx = t + 230;
                        playBeaconSfx(beaconDerelictPulseSfx, this.x, this.y, Mathf.random(0.82, 0.96), 0.34, 460);
                    }
                    Draw.z(Layer.blockOver + 0.02);
                    Draw.blend(Blending.additive);
                    Tmp.c2.set(COL_ANCIENT_ORANGE);
                    Tmp.c2.a = 0.24 * hb * stutter;
                    Fill.light(this.x, this.y, 18, 15 * (0.85 + 0.25 * hb), Tmp.c2, Color.clear);
                    Draw.color(COL_ANCIENT_ORANGE, 0.36 * hb * stutter);
                    Lines.stroke(1.1 * hb);
                    Lines.poly(this.x, this.y, 8, 6.0 + 4.8 * hb, 22.5 + t * 0.15);
                    // Faint residual ember glow in shattered upper-left & top-right pylons
                    Tmp.c2.a = 0.18 * hb * stutter;
                    Fill.light(this.x - 21, this.y + 21, 14, 10, Tmp.c2, Color.clear);
                    Fill.light(this.x + 21, this.y + 21, 14, 8, Tmp.c2, Color.clear);
                    Draw.blend();
                    Draw.color();
                }

                // 1b) Wild Derelict Beacon faint archival radar ping (slow expanding sonar pulse every 6s)
                if (this.team === Team.derelict) {
                    var pingCycle = ((t + idOff * 3) % 360) / 360.0;
                    if (pingCycle < 0.36) {
                        var pf = pingCycle / 0.36;
                        var pfOut = 1.0 - pf;
                        Draw.z(Layer.effect + 0.02);
                        Draw.blend(Blending.additive);
                        Draw.color(COL_ANCIENT_GOLD, 0.36 * pfOut * pfOut);
                        Lines.stroke(1.6 * pfOut);
                        Lines.circle(this.x, this.y, 26 + 96 * Interp.pow2Out.apply(pf));
                        Draw.color(COL_ANCIENT_ORANGE, 0.24 * pfOut * pfOut);
                        Lines.stroke(1.0 * pfOut);
                        Lines.poly(this.x, this.y, 8, 22 + 64 * Interp.pow2Out.apply(pf), 22.5);
                        Draw.blend();
                        Draw.color();
                    }
                }

                // 2) Intermittent sputtering short-circuit micro-arc inside the shattered top pylons
                var glitchWindow = ((t + idOff * 7) % 130);
                if (glitchWindow < 14 && (Math.floor(t / 2) % 3 !== 0)) {
                    var gSeed = Math.floor(t / 2) * 43 + this.id * 19;
                    var gAlpha = 0.52 * (1.0 - glitchWindow / 14.0);
                    Draw.z(Layer.blockOver + 0.08);
                    if (((Math.floor((t + idOff * 7) / 130)) % 3) !== 2) {
                        drawBeaconPylonArc(this.x - 24, this.y + 23, this.x - 16, this.y + 17, gSeed, COL_ANCIENT_ORANGE, gAlpha, 1.35);
                    } else {
                        drawBeaconPylonArc(this.x + 16, this.y + 17, this.x + 24, this.y + 23, gSeed + 17, COL_ANCIENT_ORANGE, gAlpha * 0.9, 1.2);
                    }
                    Draw.color();
                }

                // 3) Steady weathered ash/dust flakes, curling dark soot smoke plumes & dying short-circuit sparks
                if (!paused && !Vars.headless) {
                    if (st.nextDerelictDust == null || t >= st.nextDerelictDust) {
                        st.nextDerelictDust = t + Mathf.random(10, 20);
                        derelictDustMoteFx.at(this.x + Mathf.range(24), this.y + Mathf.range(24));
                    }
                    if (st.nextDerelictSmoke == null || t >= st.nextDerelictSmoke) {
                        st.nextDerelictSmoke = t + Mathf.random(13, 24);
                        var roll = Mathf.random();
                        var smx = this.x, smy = this.y;
                        if (roll < 0.48) {
                            smx = this.x - 21 + Mathf.range(4);
                            smy = this.y + 21 + Mathf.range(4);
                        } else if (roll < 0.78) {
                            smx = this.x + 21 + Mathf.range(4);
                            smy = this.y + 21 + Mathf.range(4);
                        } else {
                            smx = this.x + Mathf.range(6);
                            smy = this.y + Mathf.range(6);
                        }
                        derelictSmokePlumeFx.at(smx, smy);
                    }
                    if (st.nextDerelictSpark == null || t >= st.nextDerelictSpark) {
                        st.nextDerelictSpark = t + Mathf.random(38, 78);
                        var leftPylon = Mathf.chance(0.62);
                        var spx = this.x + (leftPylon ? -21 : 21) + Mathf.range(3);
                        var spy = this.y + 21 + Mathf.range(3);
                        var spAng = leftPylon ? 135 : 45;
                        derelictDeadSparkFx.at(spx, spy, spAng);
                        if (Mathf.chance(0.75)) derelictEmberShowerFx.at(spx, spy, spAng);
                        playBeaconSfx(beaconDerelictSparkSfx, spx, spy, Mathf.random(0.85, 1.15), 0.36, 460);
                    }
                }
                Draw.reset();
                return;
            }

            var chargeCol = (st.charging && activePlan.color != null) ? activePlan.color : COL_ANCIENT_GOLD;
            var mainCol = st.cooling ? Pal.lancerLaser
                : (st.charging && !Units.canCreate(this.team, activePlan.unit)
                    ? Tmp.c1.set(chargeCol).lerp(Pal.ammo, Mathf.absin(t, 8, 0.45) + 0.15)
                    : chargeCol);

            var sizeWu = this.block.size * Vars.tilesize; // 64 wu (8x8!)
            var halfWu = sizeWu * 0.5;                    // 32 wu
            var sizeScl = this.block.size / 5.0;          // 1.6x exact NH Hyper scale!
            var circleR = sizeWu / 1.15;                  // ~55.7 wu

            // Powered state: crisp Powered sprite + breathing heat glow + live pylon lightning + 4-corner conduit pulses + living pit vortex
            if (warm > 0.02) {
                if (!paused && !Vars.headless) {
                    if (Vars.control != null && Vars.control.sound != null && beaconPoweredLoopSfx !== Sounds.none) {
                        try { Vars.control.sound.loop(beaconPoweredLoopSfx, this, (st.charging ? 0.58 : 0.40) * warm); } catch (sndErr2) {}
                    }
                    if (!st.wasPowered && warm > 0.35) {
                        st.wasPowered = true;
                        playBeaconSfx(beaconAwakenSfx, this.x, this.y, 1.0, 0.52, 580);
                    }
                }
                var poweredReg = Core.atlas.find("scaling-turret-ancient-jump-gate-powered");
                if (poweredReg != null && poweredReg.found()) {
                    Draw.color(Color.white, Mathf.clamp(warm * 1.15, 0, 1));
                    Draw.rect(poweredReg, this.x, this.y);
                    Draw.color();
                }
                var heatReg = Core.atlas.find("scaling-turret-ancient-jump-gate-heat");
                if (heatReg != null && heatReg.found()) {
                    Draw.blend(Blending.additive);
                    var hCol = st.cooling ? Pal.lancerLaser : chargeCol;
                    var pulse = 0.80 + 0.20 * Mathf.sin(t * (st.charging ? 0.18 : 0.09));
                    Draw.color(hCol, warm * pulse * (st.charging ? (0.50 + 0.50 * prog) : 0.42));
                    Draw.rect(heatReg, this.x, this.y);
                    Draw.blend();
                    Draw.color();
                }

                var arcCol = st.cooling ? Pal.lancerLaser : chargeCol;
                var arcSeed = Math.floor(t / 4) * 31 + this.id * 17;
                var arcAlpha = warm * (0.62 + 0.34 * (st.charging ? (0.4 + 0.6 * prog) : Mathf.absin(t, 5, 0.5)));

                // 1) Live crackling lightning arcs bridging the shattered top-left & fractured top-right pylons
                Draw.z(Layer.blockOver + 0.1);
                drawBeaconPylonArc(this.x - 25, this.y + 24, this.x - 15, this.y + 16, arcSeed, arcCol, arcAlpha, 1.85 * warm);
                drawBeaconPylonArc(this.x + 15, this.y + 16, this.x + 25, this.y + 24, arcSeed + 97, arcCol, arcAlpha * 0.90, 1.55 * warm);

                // 2) Pulsing Energy Conduit Beads streaming from all 4 corner pylons into the central pit!
                Draw.blend(Blending.additive);
                for (var di = 0; di < 4; di++) {
                    var dAng = 45 + di * 90;
                    var flowProg = ((t * (st.charging ? 0.042 : 0.020) + di * 0.25) % 1.0);
                    var flowDst = Mathf.lerp(26.5, 11.5, flowProg);
                    var fx = this.x + Angles.trnsx(dAng, flowDst);
                    var fy = this.y + Angles.trnsy(dAng, flowDst);
                    var fSlope = Math.sin(flowProg * Math.PI);
                    Tmp.c2.set(arcCol);
                    Tmp.c2.a = 0.52 * fSlope * warm;
                    Fill.light(fx, fy, 10, 7.5 * warm, Tmp.c2, Color.clear);
                    Draw.color(Color.white, 0.90 * fSlope * warm);
                    Fill.poly(fx, fy, 4, (1.4 + 1.1 * fSlope) * warm, dAng + 45);
                }

                // 3) Warm perimeter power-cell glow shimmer (4 cardinal cells)
                Tmp.c2.set(arcCol);
                Tmp.c2.a = warm * (0.24 + 0.20 * Mathf.absin(t, 7, 1));
                for (var ci = 0; ci < 4; ci++) {
                    var ca = ci * 90;
                    Fill.light(this.x + Angles.trnsx(ca, 26.5), this.y + Angles.trnsy(ca, 26.5), 14, 12.5 * warm, Tmp.c2, Color.clear);
                }
                Draw.blend();
                Draw.color();

                // 4) Powered ambient particle emitters (louver motes, inward orbital streaks, cardinal plasma wisps, pylon sparks, subspace pings)
                if (!paused && !Vars.headless && warm > 0.25) {
                    if (st.nextPowMote == null || t >= st.nextPowMote) {
                        st.nextPowMote = t + (st.charging ? Mathf.random(5, 10) : Mathf.random(8, 16));
                        var diag = 45 + Math.floor(Mathf.random(0, 4)) * 90;
                        var mDist = Mathf.chance(0.60) ? 14 : 22;
                        var mx = this.x + Angles.trnsx(diag, mDist) + Mathf.range(3);
                        var my = this.y + Angles.trnsy(diag, mDist) + Mathf.range(3);
                        beaconPoweredMoteFx.at(mx, my, diag + 180, arcCol);
                    }
                    if (st.nextPowOrbit == null || t >= st.nextPowOrbit) {
                        st.nextPowOrbit = t + (st.charging ? Mathf.random(6, 12) : Mathf.random(11, 20));
                        var oAng = 45 + Math.floor(Mathf.random(0, 4)) * 90;
                        beaconOrbitalParticleFx.at(this.x, this.y, oAng, Mathf.chance(0.32) ? COL_VOID_BRIGHT : arcCol);
                    }
                    if (st.nextPowWisp == null || t >= st.nextPowWisp) {
                        st.nextPowWisp = t + (st.charging ? Mathf.random(9, 17) : Mathf.random(14, 26));
                        var card = Math.floor(Mathf.random(0, 4)) * 90;
                        beaconPlasmaWispFx.at(this.x + Angles.trnsx(card, 26) + Mathf.range(3), this.y + Angles.trnsy(card, 26) + Mathf.range(3), 0, arcCol);
                    }
                    if (st.nextPowSpark == null || t >= st.nextPowSpark) {
                        st.nextPowSpark = t + (st.charging ? Mathf.random(16, 30) : Mathf.random(28, 54));
                        var isLeft = Mathf.chance(0.55);
                        var psx = this.x + (isLeft ? -21 : 21);
                        var psy = this.y + 21;
                        beaconPylonSparkFx.at(psx, psy, isLeft ? 135 : 45, arcCol);
                        playBeaconSfx(beaconPoweredArcSfx, psx, psy, Mathf.random(0.90, 1.15), st.charging ? 0.34 : 0.24, 480);
                    }
                    if (st.nextPingFx == null || t >= st.nextPingFx) {
                        st.nextPingFx = t + (st.charging ? 58 : 88);
                        beaconHarmonicPingFx.at(this.x, this.y, 0, arcCol);
                        if (st.nextPingSfx == null || t >= st.nextPingSfx) {
                            st.nextPingSfx = t + (st.charging ? 200 : 280);
                            playBeaconSfx(beaconPoweredPingSfx, this.x, this.y, st.charging ? 1.05 : 0.96, st.charging ? 0.40 : 0.32, 540);
                        }
                    }
                }
            }

            Draw.z(Layer.bullet);

            // 1) Central Subspace Pit Vortex (always visibly swirling when Powered, expanding into a black hole when Charging!)
            var pitRad = (7.2 + prog * 13.5 + Mathf.absin(t, 3.8, 1.5)) * warm;
            Draw.blend(Blending.additive);
            Tmp.c2.set(st.charging ? chargeCol : COL_VOID_BRIGHT);
            Tmp.c2.a = (0.34 + 0.48 * prog) * warm;
            Fill.light(this.x, this.y, Lines.circleVertices(pitRad * 2.3), pitRad * 2.3, Tmp.c2, Color.clear);
            // Swirling subspace energy rim & counter-rotating octagonal containment runes inside the pit
            Draw.color(mainCol, (0.68 + 0.25 * prog) * warm);
            Lines.stroke((1.35 + 0.8 * prog) * warm);
            Lines.poly(this.x, this.y, 8, (10.5 + prog * 4.5) * warm, rot * 0.9 + 22.5);
            Draw.color(COL_VOID_BRIGHT, (0.62 + 0.28 * prog) * warm);
            Lines.stroke(1.15 * warm);
            Lines.poly(this.x, this.y, 4, (7.6 + prog * 3.8) * warm, -rot * 1.45);
            // 3 swirling vortex arms inside the pit
            for (var va = 0; va < 3; va++) {
                var vAng = rot * 1.85 + va * 120;
                var vx = this.x + Angles.trnsx(vAng, (4.8 + prog * 4.0) * warm);
                var vy = this.y + Angles.trnsy(vAng, (4.8 + prog * 4.0) * warm);
                Draw.color(va === 0 ? Color.white : mainCol, 0.82 * warm);
                Drawf.tri(vx, vy, 1.8 * warm, (5.5 + prog * 3.5) * warm, vAng + 105);
            }
            Draw.blend();

            if (st.charging) {
                Draw.color(chargeCol, 0.92 * warm);
                Fill.circle(this.x, this.y, pitRad);
                Draw.color(Color.white, 0.95 * warm);
                Fill.circle(this.x, this.y, pitRad * 0.74);
                Draw.color(Color.black);
                Fill.circle(this.x, this.y, pitRad * 0.56);
            } else {
                // Crisp dark void eye inside idle-powered pit
                Draw.color(Color.valueOf("140a24"), 0.88 * warm);
                Fill.circle(this.x, this.y, 4.4 * warm);
                Draw.color(COL_ANCIENT_GOLD, 0.65 * warm);
                Lines.stroke(0.95 * warm);
                Lines.circle(this.x, this.y, (4.8 + Mathf.absin(t, 4.5, 0.9)) * warm);
            }

            // 2) Geometric Energy Framing: sleek & non-obscuring while Idle-Powered, full NH Hyper Warp Squares when Charging!
            if (st.charging) {
                // Full New Horizon Hyper Jump Gate counter-rotating warp squares + orbiting arrows + cardinal lock-on pointers!
                Draw.color(mainCol, 0.88 * warm);
                Lines.stroke(1.9 * sizeScl * warm);
                Lines.square(this.x, this.y, sizeWu / 2.5, -rot * 0.72);
                Lines.square(this.x, this.y, halfWu, rot * 0.72);

                var sin = Mathf.absin(rot, 16, 8.0 * sizeScl);
                var signSize = (0.74 + Mathf.absin(rot + 8, 8, 0.16)) * sizeScl * warm;
                for (var i = 0; i < 4; i++) {
                    var baseA = i * 90;
                    var orbitA = baseA + rot * 0.72;
                    var ax = this.x + Angles.trnsx(orbitA, -(halfWu + 8.0 * sizeScl));
                    var ay = this.y + Angles.trnsy(orbitA, -(halfWu + 8.0 * sizeScl));
                    drawNhArrow(ax, ay, orbitA + 90, 0.82 * sizeScl * warm, mainCol, 0.88 * warm);

                    var pDist = circleR + 10.0 * sizeScl + sin;
                    var px = this.x + Angles.trnsx(baseA, -pDist);
                    var py = this.y + Angles.trnsy(baseA, -pDist);
                    drawNhPointer(px, py, baseA, signSize * 0.78, COL_VOID_BRIGHT, 0.90 * warm);
                }

                // Diagonal Inward Chevron Streams + Live Circular Progress Arc!
                for (var l = 0; l < 4; l++) {
                    var diagAng = 45 + 90 * l;
                    for (var c = 0; c < 4; c++) {
                        var dist = (4 - c) * 16.0 * sizeScl;
                        var f = (100 - (((rot * 1.4 - 25 * c) % 100) + 100) % 100) / 100;
                        var cx = this.x + Angles.trnsx(diagAng, -dist);
                        var cy = this.y + Angles.trnsy(diagAng, -dist);
                        drawNhArrow(cx, cy, diagAng, 0.84 * sizeScl * f * warm, c % 2 === 0 ? chargeCol : COL_VOID_BRIGHT, 0.86 * f * warm);
                    }
                }
                drawCirclePercent(this.x, this.y, circleR, prog, 90, mainCol, 3.2 * warm);
            } else {
                // Sleek Idle-Powered / Venting Perimeter Resonance Halo (keeps the detailed Powered sprite crisp & unobstructed!)
                Draw.blend(Blending.additive);
                var idleRingR = halfWu + 5.0 + Mathf.absin(t, 12, 1.8);
                Draw.color(mainCol, 0.44 * warm);
                Lines.stroke(1.25 * warm);
                Lines.poly(this.x, this.y, 8, idleRingR, rot * 0.35 + 22.5);
                Draw.color(st.cooling ? Pal.lancerLaser : COL_VOID_BRIGHT, 0.32 * warm);
                Lines.stroke(0.95 * warm);
                Lines.poly(this.x, this.y, 8, idleRingR + 4.5, -rot * 0.25);

                // 4 compact orbiting standby resonance chevrons cleanly outside the 8x8 footprint
                for (var k = 0; k < 4; k++) {
                    var orbA = k * 90 + rot * 0.45;
                    var ox = this.x + Angles.trnsx(orbA, -(idleRingR + 4.5));
                    var oy = this.y + Angles.trnsy(orbA, -(idleRingR + 4.5));
                    drawNhArrow(ox, oy, orbA + 90, 0.46 * sizeScl * warm, mainCol, 0.62 * warm);
                }
                Draw.blend();

                if (st.cooling) {
                    var cdTot = Math.max(60, st.cooldownTotal || GATE_COOLDOWN_TIME);
                    var coolProg = 1.0 - Mathf.clamp(st.cooldown / cdTot, 0, 1);
                    drawCirclePercent(this.x, this.y, circleR, coolProg, 90, Pal.lancerLaser, 2.8 * warm);
                }
            }

            Drawf.light(this.x, this.y, sizeWu * (st.charging ? 3.8 : 2.6) * warm, mainCol, st.charging ? 0.88 : 0.62);
            Draw.reset();
        },

        drawSelect: function() {
            this.super$drawSelect();
            Drawf.dashCircle(this.x, this.y, GATE_MAX_RANGE, COL_ANCIENT_GOLD);
            var drop = getGateDropPos(this);
            if (Mathf.dst(this.x, this.y, drop.x, drop.y) > 4) {
                Drawf.dashLine(COL_ANCIENT_GOLD, this.x, this.y, drop.x, drop.y);
                Drawf.dashCircle(drop.x, drop.y, GATE_SPAWN_RANGE, COL_VOID_BRIGHT);
                Draw.color(COL_ANCIENT_GOLD, 0.85);
                Lines.stroke(2.2);
                Lines.circle(drop.x, drop.y, 28 + Mathf.absin(Time.time, 6, 4));
                Lines.square(drop.x, drop.y, 20, Time.time * 1.2);
                Draw.reset();
            }
        },

        drawConfigure: function() {
            Drawf.circles(this.x, this.y, this.block.size * Vars.tilesize * 0.65, COL_ANCIENT_GOLD);
            Drawf.dashCircle(this.x, this.y, GATE_MAX_RANGE, COL_ANCIENT_GOLD);
            var drop = getGateDropPos(this);
            Drawf.dashLine(COL_VOID_BRIGHT, this.x, this.y, drop.x, drop.y);
            Drawf.dashCircle(drop.x, drop.y, GATE_SPAWN_RANGE, COL_VOID_BRIGHT);
            Draw.z(Layer.effect);
            Draw.color(COL_ANCIENT_GOLD, 0.92);
            Lines.stroke(2.4);
            Lines.circle(drop.x, drop.y, 34 + Mathf.absin(Time.time, 5, 5));
            Lines.square(drop.x, drop.y, 24, -Time.time * 1.5);
            for (var i = 0; i < 4; i++) {
                var a = i * 90 + 45;
                drawNhPointer(drop.x + Angles.trnsx(a, -44), drop.y + Angles.trnsy(a, -44), a, 1.0, COL_VOID_BRIGHT, 0.9);
            }
            Draw.reset();
        },

        onRemoved: function() {
            this.super$onRemoved();
            delete jumpGateStates[String(this.id)];
        },

        version: function() {
            return 3;
        },

        write: function(write) {
            this.super$write(write);
            var st = getGateState(this);
            write.bool(st.charging);
            write.b(beaconUnitKeyToByte(st.activeUnitKey));
            write.f(st.buildProgress);
            write.f(st.warmup);
            write.bool(st.cooling);
            write.bool(st.releasing);
            write.f(st.cooldown);
            write.f(Math.max(60, st.cooldownTotal || GATE_COOLDOWN_TIME));
            write.i(st.batchCount);
            write.bool(st.buildingLoop);
            write.i(st.queue.length);
            for (var i = 0; i < st.queue.length; i++) {
                write.b(beaconUnitKeyToByte(st.queue[i].unitKey));
                write.i(st.queue[i].count);
                write.bool(st.queue[i].loop);
            }
            write.f(st.linkX);
            write.f(st.linkY);
            write.bool(st.commandPos != null);
            if (st.commandPos != null) {
                write.f(st.commandPos.x);
                write.f(st.commandPos.y);
            }
        },

        read: function(read, revision) {
            this.super$read(read, revision);
            var st = getGateState(this);
            if (revision >= 3) {
                st.charging = read.bool();
                st.activeUnitKey = beaconByteToUnitKey(read.b());
                st.buildProgress = read.f();
                st.warmup = read.f();
                st.cooling = read.bool();
                st.releasing = read.bool();
                st.cooldown = read.f();
                st.cooldownTotal = Math.max(60, read.f());
                st.batchCount = Math.max(1, read.i());
                st.buildingLoop = read.bool();
                st.queue.length = 0;
                var qLen3 = read.i();
                for (var i3 = 0; i3 < qLen3; i3++) {
                    var uKey = beaconByteToUnitKey(read.b());
                    st.queue.push({ unitKey: uKey, count: Math.max(1, read.i()), loop: read.bool() });
                }
                st.linkX = read.f();
                st.linkY = read.f();
                if (read.bool()) {
                    st.commandPos = new Vec2(read.f(), read.f());
                } else {
                    st.commandPos = null;
                }
            } else if (revision >= 2) {
                st.charging = read.bool();
                st.activeUnitKey = "sovereign";
                st.buildProgress = read.f();
                st.warmup = read.f();
                st.cooling = read.bool();
                st.releasing = read.bool();
                st.cooldown = read.f();
                st.cooldownTotal = GATE_COOLDOWN_TIME;
                st.batchCount = Math.max(1, read.i());
                st.buildingLoop = read.bool();
                st.queue.length = 0;
                var qLen = read.i();
                for (var i = 0; i < qLen; i++) {
                    st.queue.push({ unitKey: "sovereign", count: Math.max(1, read.i()), loop: read.bool() });
                }
                st.linkX = read.f();
                st.linkY = read.f();
                if (read.bool()) {
                    st.commandPos = new Vec2(read.f(), read.f());
                } else {
                    st.commandPos = null;
                }
            } else if (revision === 1) {
                st.charging = read.bool();
                st.activeUnitKey = "sovereign";
                st.buildProgress = read.f();
                st.warmup = read.f();
                st.cooling = read.bool();
                st.releasing = false;
                st.cooldown = read.f();
                st.cooldownTotal = GATE_COOLDOWN_TIME;
                st.batchCount = 1;
                st.buildingLoop = read.bool();
                st.queue.length = 0;
                st.linkX = read.f();
                st.linkY = read.f();
                if (read.bool()) {
                    st.commandPos = new Vec2(read.f(), read.f());
                } else {
                    st.commandPos = null;
                }
            }
            st.wasPowered = (st.warmup > 0.35);
        }
    });
};

function getGateDropPos(build) {
    var st = getGateState(build);
    if (st && st.linkX >= 0 && st.linkY >= 0) {
        return Tmp.v6.set(st.linkX, st.linkY);
    }
    return Tmp.v6.set(build.x, build.y);
}

// Block setup runs after buildType is attached, so a failure here cannot leave a blank building
try {
ancientJumpGate.size = 8;
ancientJumpGate.health = 18000;
ancientJumpGate.armor = 10;
ancientJumpGate.solid = true;
ancientJumpGate.update = true;
ancientJumpGate.sync = true;
ancientJumpGate.breakable = true;
ancientJumpGate.configurable = true;
ancientJumpGate.commandable = true;
ancientJumpGate.clearOnDoubleTap = false;
ancientJumpGate.canOverdrive = false;
ancientJumpGate.hasPower = true;
ancientJumpGate.hasItems = true;
ancientJumpGate.acceptsItems = true;
ancientJumpGate.separateItemCapacity = true;
ancientJumpGate.itemCapacity = 20000; // covers max cost (8500 silicon) x max batch (2) with headroom
ancientJumpGate.clipSize = 540;
ancientJumpGate.category = Category.units;
ancientJumpGate.buildVisibility = BuildVisibility.shown;
ancientJumpGate.alwaysUnlocked = true;
ancientJumpGate.envEnabled = Env.any;
ancientJumpGate.consumePowerCond(120, boolf(function(b) {
    return gateIsConsuming(b);
}));
var BEACON_BUILD_COST_VANILLA = ItemStack.with(
    Items.silicon, 4500,
    Items.titanium, 4000,
    Items.thorium, 3500,
    Items.plastanium, 2500,
    Items.phaseFabric, 2000,
    Items.surgeAlloy, 2800
);
ancientJumpGate.requirements = BEACON_BUILD_COST_VANILLA;

// Multiplayer-safe String & Point2 config handlers (never unboxed by Rhino!)
ancientJumpGate.config(java.lang.String, new Cons2({ get: function(tile, action) {
    if (tile == null || action == null) return;
    var cmd = String(action);
    var st = getGateState(tile);
    if (!st) return;

    if (cmd === "summon") {
        // Legacy/quick single summon shortcut
        st.queue.push({ unitKey: "sovereign", count: 1, loop: false });
        gateTryStartNext(tile);
    } else if (cmd.indexOf("enqueue:") === 0) {
        var parts = cmd.split(":");
        var uKey = "sovereign";
        var rawCnt = 1;
        var lp = false;
        if (parts.length >= 4 && BEACON_ROSTER[parts[1]] != null) {
            uKey = parts[1];
            rawCnt = parseInt(parts[2], 10) || 1;
            lp = parts[3] === "1";
        } else {
            rawCnt = parseInt(parts[1], 10) || 1;
            lp = parts[2] === "1";
        }
        var ePlan = getBeaconPlan(uKey);
        var cnt = Math.max(1, Math.min(ePlan.maxBatch, rawCnt));
        if (st.queue.length < 16) {
            st.queue.push({ unitKey: ePlan.key, count: cnt, loop: lp });
        }
        gateTryStartNext(tile);
    } else if (cmd === "cancel") {
        if (st.charging) {
            var cPlan = getBeaconPlan(st.activeUnitKey);
            var tot = Math.max(1, getGateBatchTime(st.batchCount, cPlan.key));
            var remainFrac = Mathf.clamp((tot - st.buildProgress) / tot, 0, 1);
            gateRefundResources(tile, st.batchCount, remainFrac, cPlan.key);
            st.charging = false;
            st.releasing = false;
            st.buildProgress = 0;
            st.buildingLoop = false;
            st.cooling = true;
            st.cooldown = 0;
            st.cooldownTotal = Math.min(GATE_COOLDOWN_TIME, cPlan.cooldown);
        }
    } else if (cmd === "clearq") {
        st.queue.length = 0;
    } else if (cmd.indexOf("remq:") === 0) {
        var rIdx = parseInt(cmd.split(":")[1], 10);
        if (!isNaN(rIdx) && rIdx >= 0 && rIdx < st.queue.length) {
            st.queue.splice(rIdx, 1);
        }
    } else if (cmd.indexOf("moveq:") === 0) {
        var mp = cmd.split(":");
        var fromI = parseInt(mp[1], 10);
        var toI = parseInt(mp[2], 10);
        if (!isNaN(fromI) && !isNaN(toI) && fromI >= 0 && fromI < st.queue.length && toI >= 0 && toI < st.queue.length) {
            var item = st.queue.splice(fromI, 1)[0];
            st.queue.splice(toI, 0, item);
        }
    } else if (cmd === "reset") {
        st.linkX = -1;
        st.linkY = -1;
    }
}}));

ancientJumpGate.config(Point2, new Cons2({ get: function(tile, pt) {
    if (tile == null || pt == null) return;
    var st = getGateState(tile);
    if (!st) return;
    var wx = pt.x * Vars.tilesize;
    var wy = pt.y * Vars.tilesize;
    var dist = Mathf.dst(tile.x, tile.y, wx, wy);
    if (dist > GATE_MAX_RANGE && dist > 0.01) {
        var ang = Angles.angle(tile.x, tile.y, wx, wy);
        wx = tile.x + Angles.trnsx(ang, GATE_MAX_RANGE);
        wy = tile.y + Angles.trnsy(ang, GATE_MAX_RANGE);
    }
    wx = Mathf.clamp(wx, 0, Vars.world.unitWidth());
    wy = Mathf.clamp(wy, 0, Vars.world.unitHeight());
    st.linkX = wx;
    st.linkY = wy;
}}));

if (ancientJumpGate.shownPlanets != null) {
    Vars.content.planets().each(cons(function(p) {
        ancientJumpGate.shownPlanets.add(p);
    }));
}
} catch (e) {
    var gateSetupError = "Gate setup failed: " + e + " (line " + e.lineNumber + ")";
    Log.err(gateSetupError);
    Events.on(ClientLoadEvent, cons(function() { Vars.ui.showInfo(gateSetupError); }));
}

