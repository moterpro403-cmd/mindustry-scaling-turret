// ============================================================================
// ANCIENT SOVEREIGN — New Horizon-Grade Endgame Boss Dreadnought (v2.5.0)
// 5 Completely Unique, Detailed, Animated Weapon Systems (9 Mounted Turrets)
// + 11 Custom Bundled Ancient Sci-Fi .ogg Sound Effects
// + Charge-Up Anticipation, Custom Geometric Projectiles & Singularity Shockwave Pulse!
// ============================================================================

function playLayeredSfx(x, y, sfxA, pitchA, volA, sfxB, pitchB, volB) {
    if (Vars.headless) return;
    if (sfxA != null && sfxA !== Sounds.none) {
        sfxA.at(x, y, pitchA + Mathf.range(0.06), volA);
    }
    if (sfxB != null && sfxB !== Sounds.none) {
        sfxB.at(x, y, pitchB + Mathf.range(0.06), volB);
    }
}

// --- New Horizon-Grade Multi-Layer Ship Attack VFX Suite ---

// 1. Solar-Obliterator Lance: Minimal crisp charge/shoot + FlameOut empathyPrimeHit on impact!
var solarChargeFx = new Effect(18, 90, cons(function(e) {
    var fin = e.fin();
    var collapse = e.fout(Interp.pow2Out);
    Draw.color(COL_ANCIENT_GOLD, Color.white, fin * 0.6);
    Lines.stroke(0.8 + fin * 1.6);
    Lines.circle(e.x, e.y, 3 + collapse * 22);
    Fill.circle(e.x, e.y, 1.5 + fin * 4.0);
    Draw.reset();
}));
solarChargeFx.followParent = true;

var solarShootFx = new Effect(16, 100, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(Color.white, COL_ANCIENT_GOLD, fin);
    Drawf.tri(e.x, e.y, 6.0 * fout, 34 * fout, e.rotation);
    Drawf.tri(e.x, e.y, 4.0 * fout, 12 * fout, e.rotation + 180);
    Draw.color(COL_ANCIENT_ORANGE, fout);
    Lines.stroke(fout * 2.0);
    Lines.circle(e.x, e.y, 3 + Interp.pow2Out.apply(fin) * 18);
    Draw.reset();
}));

var solarTrailFx = new Effect(14, 60, cons(function(e) {
    var fout = e.fout();
    Draw.color(Color.white, COL_ANCIENT_GOLD, e.fin());
    Drawf.tri(e.x, e.y, 3.0 * fout, 12.0 * fout, e.rotation + 180);
    Draw.reset();
}));

// Direct port of FlameOut FlameFX.empathyPrimeHit modified to Sovereign Warm Amber & Pale Gold!
var solarHitFx = new Effect(24, 900, cons(function(e) {
    fxRand.setSeed(e.id + 3511);
    var fin = Interp.pow10Out.apply(e.fin());
    var fout = Interp.pow2Out.apply(e.fout());
    var rot = e.rotation;

    // 1) Directional forward impact cone of sharp amber-gold spears
    Draw.z(Layer.effect + 0.06);
    Draw.color(COL_ANCIENT_ORANGE, COL_ANCIENT_GOLD, e.fin() * 0.5);
    for (var i = 0; i < 8; i++) {
        var angle = Math.pow(fxRand.nextFloat(), 1.5) * 100 * (fxRand.nextFloat() > 0.5 ? -1 : 1);
        var dst = Math.pow(1.0 - Math.abs(angle / 100.0) * 0.8, 2.0);
        var ox = e.x + Angles.trnsx(rot + angle, 5 + fxRand.range(5));
        var oy = e.y + Angles.trnsy(rot + angle, 5 + fxRand.range(5));
        var len = fxRand.random(60, 130);
        var wid = fxRand.random(14, 22);
        Drawf.tri(ox, oy, wid * fout, 2.0 * len * dst * fin, rot + angle);
        Drawf.tri(ox, oy, wid * fout, 0.25 * len * dst * fin, rot + angle + 180);
    }

    // 2) 7 radial impact spikes
    var randrot = fxRand.random(360);
    for (var j = 0; j < 7; j++) {
        var ang = (360.0 / 7.0) * j + fxRand.range((180.0 / 7.0) / 1.5) + randrot;
        Drawf.tri(e.x, e.y, fxRand.random(10, 15) * fout, fxRand.random(45, 95) * fin, rot + ang);
    }

    // 3) 12 high-velocity razor lines shooting outward
    Draw.color(COL_ANCIENT_GOLD, Color.white, fout * 0.5);
    Lines.stroke(2.4 * fout);
    for (var k = 0; k < 12; k++) {
        var la = Math.pow(fxRand.nextFloat(), 1.5) * 90 * (fxRand.nextFloat() > 0.5 ? -1 : 1);
        var ldst = Math.pow(1.0 - Math.abs(la / 90.0) * 0.8, 2.0);
        var lx = e.x + Angles.trnsx(rot + la, 28 + fxRand.range(5));
        var ly = e.y + Angles.trnsy(rot + la, 28 + fxRand.range(5));
        Lines.lineAngle(lx, ly, rot + la, fxRand.random(180, 320) * ldst * fin);
    }

    // 4) Razor white transverse impact gleam
    Draw.z(Layer.effect + 0.09);
    Draw.color(Color.white);
    Drawf.tri(e.x, e.y, 9.0 * fout, 65 + 100 * fin, rot + 90);
    Drawf.tri(e.x, e.y, 9.0 * fout, 65 + 100 * fin, rot - 90);
    Drawf.light(e.x, e.y, 200 * fout, COL_ANCIENT_GOLD, 0.9);
    Draw.reset();
}));

// 2. Chrono-Swarm VLS Missiles: Tiny crisp launch + FlameOut aoeExplosion2 on impact!
var swarmLaunchFx = new Effect(18, 90, cons(function(e) {
    var fout = e.fout();
    Draw.color(Color.valueOf("6e7080"), fout * 0.45);
    Angles.randLenVectors(e.id, 5, 4 + e.fin() * 18, e.rotation + 180, 26, new Floatc2({
        get: function(x, y) {
            Fill.circle(e.x + x, e.y + y, 1.4 + fout * 3.2);
        }
    }));
    Draw.color(Color.white, COL_ANCIENT_ORANGE, e.fin());
    Drawf.tri(e.x, e.y, 4.0 * fout, 16 * fout, e.rotation);
    Draw.reset();
}));

var swarmTrailFx = new Effect(16, 60, cons(function(e) {
    var fout = e.fout();
    Draw.color(Color.valueOf("6e7080"), fout * 0.30);
    Fill.circle(e.x, e.y, 1.2 + fout * 2.6);
    Draw.color(Color.white, COL_ANCIENT_ORANGE, e.fin());
    Fill.poly(e.x, e.y, 4, 2.2 * fout, e.rotation + 45);
    Draw.reset();
}));

// Direct port of FlameOut FlameFX.aoeExplosion2 tuned to Warm Amber & Pale Gold!
var swarmDetonateFx = new Effect(72, 480, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    fxRand.setSeed(e.id * 31);

    // 1) Multi-stage dark billowing smoke puffs (FlameOut pow10Out / pow5Out timing)
    Draw.z(Layer.effect - 0.01);
    Draw.color(Color.valueOf("505462"));
    Draw.alpha(0.82);
    for (var i = 0; i < 3; i++) {
        var lenScl = fxRand.random(0.4, 1.0);
        var t = Mathf.clamp(e.time / (e.lifetime * lenScl));
        var l = Interp.pow10Out.apply(t) * 85;
        for (var j = 0; j < 4; j++) {
            var dist = fxRand.random(0.4, 1.0) * l;
            var ang = fxRand.random(360);
            var sf = Interp.pow5Out.apply(1.0 - t) * fxRand.random(0.5, 1.0);
            Fill.circle(e.x + Angles.trnsx(ang, dist), e.y + Angles.trnsy(ang, dist), sf * 38);
        }
    }

    // 2) Crisp amber-gold radial sparks
    Draw.z(Layer.effect + 0.04);
    Draw.color(COL_ANCIENT_GOLD, COL_ANCIENT_ORANGE, fin);
    Lines.stroke(2.8 * fout);
    for (var s = 0; s < 10; s++) {
        var sl = fxRand.random(20, 125) * Interp.pow2Out.apply(fin) + 0.1;
        var sa = fxRand.random(360);
        var sx = e.x + Angles.trnsx(sa, sl);
        var sy = e.y + Angles.trnsy(sa, sl);
        Lines.lineAngle(sx, sy, sa, 2 + fout * 14);
        Drawf.light(sx, sy, 14 * fout, COL_ANCIENT_ORANGE, 0.7);
    }

    // 3) Punchy 4-tick white-hot impact flash
    if (e.time < 4) {
        Draw.z(Layer.effect + 0.08);
        Draw.color(Color.white);
        Fill.circle(e.x, e.y, 26);
        Drawf.light(e.x, e.y, 75, Color.white, 0.9);
    }
    Draw.reset();
}));

// 3. Ion-Disruptor Rail Projector: Minimal crisp rail shoot + New Horizon lightningHitLarge on impact!
var ionRailPointFx = new Effect(16, 110, cons(function(e) {
    var fout = e.fout();
    var fpow = Interp.pow2Out.apply(fout);
    Draw.color(COL_ION_CYAN, COL_ANCIENT_GOLD, e.fin() * 0.45);
    Lines.stroke(fout * 3.8);
    Lines.lineAngle(e.x, e.y, e.rotation, 12 * fpow);
    Lines.lineAngle(e.x, e.y, e.rotation + 180, 12 * fpow);
    Draw.color(Color.white, fout);
    Lines.stroke(fout * 1.5);
    Lines.lineAngle(e.x, e.y, e.rotation, 11 * fpow);
    Lines.lineAngle(e.x, e.y, e.rotation + 180, 11 * fpow);
    Draw.reset();
}));

var ionShootFx = new Effect(14, 90, cons(function(e) {
    var fout = e.fout();
    Draw.color(Color.white, COL_ION_CYAN, e.fin());
    Drawf.tri(e.x, e.y, 4.5 * fout, 26 * fout, e.rotation);
    Lines.stroke(fout * 1.6);
    Lines.circle(e.x, e.y, 3 + e.fin() * 14);
    Draw.reset();
}));

// Direct port of New Horizon FxBuilder.lightningHitLarge in Ice Cyan & Pale Gold!
var ionHitFx = new Effect(28, 280, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.z(Layer.effect + 0.05);
    Draw.color(COL_ION_CYAN, Color.white, fout * 0.5);
    Lines.stroke(fout * 3.4);
    Lines.circle(e.x, e.y, 4 + Interp.pow3Out.apply(fin) * 44);
    Lines.stroke(fout * 2.2);
    Lines.square(e.x, e.y, 6 + Interp.pow2Out.apply(fin) * 34, 45);
    Angles.randLenVectors(e.id, 10, 6 + Interp.pow2Out.apply(fin) * 56, new Floatc2({
        get: function(x, y) {
            Draw.color(Color.white, COL_ION_CYAN, fin);
            Lines.stroke(fout * 2.0);
            Lines.lineAngle(e.x + x, e.y + y, Mathf.angle(x, y), 4 + fout * 12);
        }
    }));
    Drawf.light(e.x, e.y, 90 * fout, COL_ION_CYAN, 0.78);
    Draw.reset();
}));

// 4. Aegis Prism Point-Defense: Clean minimal crystalline spark!
var prismShootFx = new Effect(12, 70, cons(function(e) {
    var fout = e.fout();
    Draw.color(Color.white, COL_ANCIENT_GOLD, e.fin());
    Drawf.tri(e.x, e.y, 3.2 * fout, 16 * fout, e.rotation);
    Draw.reset();
}));

var prismHitFx = new Effect(16, 90, cons(function(e) {
    var fout = e.fout();
    Draw.color(Color.white, COL_ANCIENT_GOLD, e.fin());
    Lines.stroke(fout * 2.2);
    Lines.square(e.x, e.y, 3 + Interp.pow2Out.apply(e.fin()) * 16, 45);
    Draw.reset();
}));

// 5. Ship Primary Apex Reaper Trail & Direct Port of New Horizon FxBuilder.instHit on Impact!
var shipReaperTrailFx = new Effect(16, 70, cons(function(e) {
    var fout = e.fout();
    Draw.color(COL_VOID_BRIGHT, COL_ANCIENT_GOLD, e.fin());
    Drawf.tri(e.x, e.y, 3.6 * fout, 14 * fout, e.rotation + 180);
    Draw.color(Color.black);
    Fill.circle(e.x, e.y, 1.8 * fout);
    Draw.reset();
}));

// Direct port of New Horizon FxBuilder.instHit(color, 6, 82) in Sovereign Amethyst-Violet, Pale Gold & Black!
var shipReaperHitFx = new Effect(26, 320, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var size = 82;
    fxRand.setSeed(e.id);

    Draw.z(Layer.effect + 0.06);
    for (var layer = 0; layer < 2; layer++) {
        Draw.color(layer === 0 ? COL_VOID_BRIGHT : COL_ANCIENT_GOLD, Color.white, layer === 1 ? 0.3 : 0);
        var m = layer === 0 ? 1.0 : 0.5;
        for (var j = 0; j < 6; j++) {
            var rot = e.rotation + fxRand.range(size);
            var w = 15.0 * fout * m;
            var l = (size + fxRand.range(size * 0.6)) * m;
            Drawf.tri(e.x, e.y, w, l, rot);
            Drawf.tri(e.x, e.y, w, size * 0.3 * m, rot + 180);
        }
    }

    // Crisp pitch-black center flash
    Draw.z(Layer.effect + 0.09);
    Draw.color(Color.black);
    Fill.circle(e.x, e.y, 10.5 * fout);

    // Fast shock circle (NH e.scaled(12))
    e.scaled(14, cons(function(c) {
        Draw.color(COL_ANCIENT_GOLD, Color.white, 0.3);
        Lines.stroke(c.fout() * 2.6 + 0.3);
        Lines.circle(e.x, e.y, c.fin() * size * 1.15);
    }));

    // Crisp diamond sparks fanning forward
    e.scaled(22, cons(function(c) {
        Draw.color(COL_VOID_BRIGHT, COL_ANCIENT_GOLD, c.fin());
        Angles.randLenVectors(e.id, 18, 10 + fin * size * 1.3, e.rotation, 60, new Floatc2({
            get: function(x, y) {
                Fill.square(e.x + x, e.y + y, c.fout() * 3.8, 45);
            }
        }));
    }));
    Drawf.light(e.x, e.y, fout * size * 1.5, COL_VOID_BRIGHT, 0.8);
    Draw.reset();
}));

// 6. Ancient Sovereign Signature Ability: Clean Reactor Charge + Direct Port of New Horizon collapserBulletExplode!
var voidPulseChargeFx = new Effect(30, 320, cons(function(e) {
    var fin = e.fin();
    var collapse = e.fout(Interp.pow3In);
    Draw.z(Layer.effect + 0.06);
    Draw.color(COL_ANCIENT_GOLD, COL_VOID_BRIGHT, fin * 0.5);
    Lines.stroke(1.4 + fin * 2.4);
    Lines.circle(e.x, e.y, 16 + collapse * 95);
    Draw.color(COL_ANCIENT_GOLD, 0.9);
    Fill.circle(e.x, e.y, 8 + fin * 20);
    Draw.color(Color.black);
    Fill.circle(e.x, e.y, 6 + fin * 17);
    Draw.reset();
}));

// Direct port of New Horizon FxPresets.collapserBulletExplode matched 1:1 to Sovereign's stern black-hole sprite!
var voidSingularityShockwaveFx = new Effect(180, 2400, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var rad = Math.max(135, e.rotation * 0.45);
    fxRand.setSeed(e.id);

    // 1) Expanding Pale Champagne-Gold shockwave ring + 24 inward-pointing rim triangles (exact NH collapserBulletExplode!)
    Draw.z(Layer.effect + 0.02);
    Draw.color(Color.white, COL_ANCIENT_GOLD, Math.min(1, fin + 0.55));
    var circleRad = Interp.circleOut.apply(fin) * rad * 3.4;
    Lines.stroke(12.0 * fout);
    Lines.circle(e.x, e.y, circleRad);

    for (var k = 0; k < 24; k++) {
        var rAng = fxRand.random(360);
        var px = e.x + Angles.trnsx(rAng, circleRad);
        var py = e.y + Angles.trnsy(rAng, circleRad);
        Draw.color(k % 3 === 0 ? COL_VOID_BRIGHT : COL_ANCIENT_GOLD, Color.white, fout * 0.25);
        Drawf.tri(px, py, fxRand.random(circleRad / 16, circleRad / 12) * fout, fxRand.random(circleRad / 4, circleRad / 1.6) * (1 + fin) * 0.5, rAng - 180);
    }

    // 2) Exact NH collapserBulletExplode additive Fill.light rim shell!
    Draw.blend(Blending.additive);
    Draw.z(Layer.effect + 0.08);
    Tmp.c1.set(COL_ANCIENT_GOLD);
    Tmp.c1.a = Mathf.clamp(Interp.pow10Out.apply(fout) * 0.9, 0, 1);
    Fill.light(e.x, e.y, Math.max(24, Math.min(72, Lines.circleVertices(circleRad))), circleRad, Color.clear, Tmp.c1);
    Draw.blend();

    // 3) Exact NH collapserBulletExplode e.scaled(120) inner dark-cored black-hole eruption!
    e.scaled(120, cons(function(i) {
        var ifin = i.fin();
        var ifout = i.fout();
        var icirc = Interp.circleOut.apply(ifout);
        var ifoutPow = Interp.pow2Out.apply(ifout);

        Draw.z(Layer.effect + 0.04);
        Draw.color(Color.white, COL_ANCIENT_GOLD, Math.min(1, ifin + 0.35));
        Fill.circle(i.x, i.y, rad * ifout * 0.72);
        Lines.stroke(16.0 * ifout);
        Lines.circle(i.x, i.y, Interp.circleOut.apply(ifin) * rad * 1.25);

        Angles.randLenVectors(i.id, 30, rad / 3, rad * Interp.pow2Out.apply(ifin), new Floatc2({
            get: function(x, y) {
                Lines.stroke(2.5 * ifout);
                Lines.lineAngle(i.x + x, i.y + y, Mathf.angle(x, y), i.fslope() * 26 + 10);
            }
        }));

        var spikeCount = Math.max(18, Math.min(32, Math.floor(rad / 4.5)));
        Angles.randLenVectors(i.id + 3, spikeCount, rad / 6, rad * (1 + icirc) / 1.5, new Floatc2({
            get: function(x, y) {
                var a = Mathf.angle(x, y);
                var w = ifoutPow * fxRand.random(rad / 6.5, rad / 3.5);
                var l = fxRand.random(rad * 0.55, rad * 3.8) * icirc;

                Draw.color(COL_VOID_BRIGHT, COL_ANCIENT_GOLD, ifout * 0.65);
                Drawf.tri(i.x + x, i.y + y, w, rad / 3 * icirc, a - 180);
                Drawf.tri(i.x + x, i.y + y, w, l, a);

                Draw.color(Color.black);
                var w2 = w * ifout;
                Drawf.tri(i.x + x, i.y + y, w2 * 0.5, rad / 3 * icirc * 0.9 * ifout, a - 180);
                Drawf.tri(i.x + x, i.y + y, w2 * 0.5, l / 1.5 * ifout, a);
            }
        }));

        // Pitch-black collapsing singularity heart matching the ship's stern core!
        Draw.z(Layer.effect + 0.10);
        Draw.color(Color.black);
        Fill.circle(i.x, i.y, rad * ifout * 0.55);
    }));

    Drawf.light(e.x, e.y, rad * Interp.circleOut.apply(fout) * 3.8, COL_ANCIENT_GOLD, 0.85);
    Draw.reset();
}));

// 7. Warp-Engine Subtle Wake Diamond Particle
var warpWakeFx = new Effect(24, 60, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(Color.white, e.color, fin);
    Fill.poly(e.x, e.y, 4, fout * 2.8, e.rotation + fin * 70);
    Lines.stroke(fout * 1.0);
    Lines.circle(e.x, e.y, 1.2 + fin * 5.5);
    Draw.reset();
}));

// ============================================================================
// UNIQUE WEAPON BULLETS (Custom NH Geometric Rendering + Distinct Roles!)
// ============================================================================

// Weapon 2 Bullet: Heavy Solar-Obliterator Lance Bolt (Deliberate Heavy Siege Cannon + Twin Golden Pylons!)
var solarLanceBullet = extend(BasicBulletType, {
    draw: function(b) {
        this.drawTrail(b);
        var rot = b.rotation();
        var t = Time.time;

        Draw.z(Layer.bullet + 0.05);
        drawAdditiveGlow(b.x, b.y, 20, COL_ANCIENT_GOLD, 0.45);

        // Swept golden-orange outer spearhead + spinning diamond halo
        Draw.color(COL_ANCIENT_ORANGE);
        Drawf.tri(b.x, b.y, 9.5, 34.0, rot);
        Drawf.tri(b.x, b.y, 9.5, 16.0, rot + 180);

        Draw.color(COL_ANCIENT_GOLD);
        Drawf.tri(b.x, b.y, 6.8, 28.0, rot);
        Drawf.tri(b.x, b.y, 6.8, 12.0, rot + 180);
        Lines.stroke(1.4);
        Lines.poly(b.x, b.y, 4, 8.5, t * 7.5);

        // Blazing white core lance
        Draw.color(Color.white);
        Drawf.tri(b.x, b.y, 3.6, 20.0, rot);
        Drawf.tri(b.x, b.y, 3.6, 8.0, rot + 180);
        Drawf.light(b.x, b.y, 40, COL_ANCIENT_GOLD, 0.7);
        Draw.reset();
    },

    hitEntity: function(b, entity, health) {
        if (entity instanceof Unit && b != null && isSovereignUnit(b.owner)) {
            markSovereignVictim(entity, b.owner);
        }
        this.super$hitEntity(b, entity, health);
        if (entity instanceof Unit && b != null) checkSovereignKillSteal(entity, b.owner);
        var hadShield = false;
        if (entity instanceof Unit && !entity.dead) {
            if (entity.shield > 0) {
                hadShield = true;
                var shDmg = Math.min(entity.shield, 1900);
                entity.shield -= shDmg;
                entity.shieldAlpha = 1.0;
            }
            if (!Vars.headless) {
                var solRad = Math.max(26, Math.min(130, (entity.hitSize || 24) * 0.72));
                var showGate = canPlayPylonGate();
                solarShieldBreakFx.at(entity.x, entity.y, b != null ? b.rotation() : 0, COL_ANCIENT_GOLD, { rad: solRad, shielded: hadShield, gate: showGate });
            }
        }
        if (b != null && isSovereignUnit(b.owner)) {
            addHitStacks(b.owner, 2);
            siphonSovereign(b.owner, 650, 900, entity != null ? entity.x : b.x, entity != null ? entity.y : b.y, 0.55);
        }
    },

    hitTile: function(b, build, x, y, initialHealth, direct) {
        this.super$hitTile(b, build, x, y, initialHealth, direct);
        if (!direct || b == null || build == null || build.team === b.team) return;
        if (!build.dead && build.isValid()) {
            dealVoidTrueDamageToBuilding(build, isCoreBuild(build) ? 260 : 480, b.owner);
            if (!Vars.headless) {
                var solRad = Math.max(24, Math.min(110, getBuildSize(build) * 0.8));
                solarShieldBreakFx.at(build.x, build.y, b.rotation(), COL_ANCIENT_GOLD, { rad: solRad, shielded: false, gate: canPlayPylonGate() });
            }
        }
        if (isSovereignUnit(b.owner)) {
            addHitStacks(b.owner, 2);
            siphonSovereign(b.owner, 550, 750, build.x, build.y, 0.5);
        }
    }
});
solarLanceBullet.speed = 15.5;
solarLanceBullet.damage = 840;
solarLanceBullet.lifetime = 50; // 725 wu range for colossal capital-ship engagement
solarLanceBullet.width = 16;
solarLanceBullet.height = 34;
solarLanceBullet.frontColor = Color.white;
solarLanceBullet.backColor = COL_ANCIENT_GOLD;
solarLanceBullet.trailColor = COL_ANCIENT_ORANGE;
solarLanceBullet.trailLength = 16;
solarLanceBullet.trailWidth = 3.2;
solarLanceBullet.trailEffect = solarTrailFx;
solarLanceBullet.trailInterval = 2.0;
solarLanceBullet.hitColor = COL_ANCIENT_GOLD;
solarLanceBullet.chargeEffect = solarChargeFx;
solarLanceBullet.shootEffect = solarShootFx;
solarLanceBullet.hitEffect = solarHitFx;
solarLanceBullet.despawnEffect = solarHitFx;
solarLanceBullet.hitSound = solarHitSfx;
solarLanceBullet.hitSoundVolume = 0.7;
solarLanceBullet.hitShake = 4.5;
solarLanceBullet.despawnShake = 2.5;
solarLanceBullet.pierce = true;
solarLanceBullet.pierceArmor = true;
solarLanceBullet.pierceBuilding = true;
solarLanceBullet.pierceCap = 4;
solarLanceBullet.pierceDamageFactor = 0.15;
solarLanceBullet.lightning = 3;
solarLanceBullet.lightningLength = 10;
solarLanceBullet.lightningDamage = 150;
solarLanceBullet.lightningColor = COL_ANCIENT_GOLD;

// Weapon 3 Bullet: Chrono-Swarm Homing Seeker Missile (Custom Ancient Dart + Smoke Ribbon + Void Corrosion!)
var chronoSwarmMissile = extend(BasicBulletType, {
    draw: function(b) {
        this.drawTrail(b);
        var rot = b.rotation();
        var t = Time.time;

        Draw.z(Layer.bullet + 0.04);
        // Thruster glow
        Draw.color(COL_ANCIENT_GOLD, 0.85);
        Drawf.tri(b.x + Angles.trnsx(rot + 180, 6), b.y + Angles.trnsy(rot + 180, 6), 3.4, 9.5 + Mathf.absin(t, 2.0, 3.0), rot + 180);

        // Sleek Ancient seeker dart body + mini seeker ring
        Draw.color(COL_ANCIENT_ORANGE);
        Drawf.tri(b.x, b.y, 6.2, 16.0, rot);
        Drawf.tri(b.x, b.y, 5.2, 7.0, rot + 180);
        Draw.color(Color.white);
        Drawf.tri(b.x, b.y, 2.6, 10.5, rot);
        Draw.color(COL_VOID_BRIGHT, 0.85);
        Lines.stroke(1.0);
        Lines.poly(b.x, b.y, 4, 5.2, -t * 6.0);
        Drawf.light(b.x, b.y, 26, COL_ANCIENT_ORANGE, 0.55);
        Draw.reset();
    },

    hitEntity: function(b, entity, health) {
        if (entity instanceof Unit && b != null && isSovereignUnit(b.owner)) {
            markSovereignVictim(entity, b.owner);
        }
        this.super$hitEntity(b, entity, health);
        if (entity instanceof Unit && b != null) checkSovereignKillSteal(entity, b.owner);
        if (b != null && isSovereignUnit(b.owner)) {
            addHitStacks(b.owner, 1);
            siphonSovereign(b.owner, 180, 260, entity != null ? entity.x : b.x, entity != null ? entity.y : b.y, 0.25);
            if (entity instanceof Unit && !entity.dead) {
                if (!Vars.headless && canPlayVfx("chrono", 4)) {
                    var cRad = Math.max(20, Math.min(105, (entity.hitSize || 20) * 0.65));
                    chronoLockHitFx.at(entity.x, entity.y, 0, COL_ANCIENT_ORANGE, { rad: cRad });
                }
                var st = getTurretState(b.owner);
                var snap = computeScalingStats(st, b.owner);
                var dot = applyVoidStacks(entity, snap, 0.9, 0.01, 240, 1);
                if (dot) tryExecuteUnit(entity, dot.execPct, b.owner, 0);
            }
        }
    },

    hitTile: function(b, build, x, y, initialHealth, direct) {
        this.super$hitTile(b, build, x, y, initialHealth, direct);
        if (!direct || b == null || build == null || build.team === b.team) return;
        if (isSovereignUnit(b.owner)) {
            addHitStacks(b.owner, 1);
            siphonSovereign(b.owner, 160, 220, build.x, build.y, 0.25);
            if (!build.dead && build.isValid()) {
                if (!Vars.headless && canPlayVfx("chrono", 4)) {
                    var cRad = Math.max(18, Math.min(90, getBuildSize(build) * 0.72));
                    chronoLockHitFx.at(build.x, build.y, 0, COL_ANCIENT_ORANGE, { rad: cRad });
                }
                var snap = computeScalingStats(getTurretState(b.owner), b.owner);
                var bdot = applyVoidToBuilding(build, snap, 0.9, 0.01, 240, 1);
                if (bdot) tryExecuteBuilding(build, bdot.execPct, b.owner, 0);
            }
        }
    }
});
chronoSwarmMissile.speed = 9.4;
chronoSwarmMissile.damage = 260;
chronoSwarmMissile.splashDamage = 140;
chronoSwarmMissile.splashDamageRadius = 44;
chronoSwarmMissile.lifetime = 80; // ~752 wu curving seeker range!
chronoSwarmMissile.width = 11;
chronoSwarmMissile.height = 20;
chronoSwarmMissile.homingPower = 0.14;
chronoSwarmMissile.homingRange = 580;
chronoSwarmMissile.homingDelay = 6;
chronoSwarmMissile.weaveScale = 5;
chronoSwarmMissile.weaveMag = 2.4;
chronoSwarmMissile.pierceArmor = true;
chronoSwarmMissile.frontColor = Color.white;
chronoSwarmMissile.backColor = COL_ANCIENT_ORANGE;
chronoSwarmMissile.trailColor = COL_ANCIENT_GOLD;
chronoSwarmMissile.trailLength = 14;
chronoSwarmMissile.trailWidth = 2.4;
chronoSwarmMissile.trailEffect = swarmTrailFx;
chronoSwarmMissile.trailInterval = 2.5;
chronoSwarmMissile.hitColor = COL_ANCIENT_ORANGE;
chronoSwarmMissile.shootEffect = swarmLaunchFx;
chronoSwarmMissile.hitEffect = swarmDetonateFx;
chronoSwarmMissile.despawnEffect = swarmDetonateFx;
chronoSwarmMissile.hitSound = swarmHitSfx;
chronoSwarmMissile.hitSoundVolume = 0.55;
chronoSwarmMissile.hitShake = 2.4;

// Weapon 4 Bullet: Instant Piercing Ion-Disruptor Rail Beam (Electric Cage + Forked Chain-Lightning Arcs to Units & Buildings!)
function triggerIonChainFrom(b, ox, oy, skipId, originIsBuild) {
    if (b == null || b.team == null) return;
    var chained = [];
    Units.nearbyEnemies(b.team, ox, oy, 145, cons(function(other) {
        if (other != null && !other.dead && (originIsBuild || other.id !== skipId) && chained.length < 2) {
            chained.push({ ent: other, isBuild: false });
        }
    }));
    if (chained.length < 2 && Vars.indexer != null) {
        Vars.indexer.eachBlock(null, ox, oy, 145, boolf(function(bl) {
            return bl != null && bl.team !== b.team && !bl.dead && bl.isValid() && (!originIsBuild || bl.id !== skipId);
        }), cons(function(bl) {
            if (chained.length < 2) {
                chained.push({ ent: bl, isBuild: true });
            }
        }));
    }
    var showIonArc = chained.length > 0 && !Vars.headless && canPlayVfx("ionArc", 3);
    for (var ci = 0; ci < chained.length; ci++) {
        var entry = chained[ci];
        var target = entry.ent;
        if (target == null || target.dead) continue;
        if (showIonArc) {
            ionChainArcFx.at(ox, oy, 0, COL_ION_CYAN, { x: target.x, y: target.y });
        }
        if (!entry.isBuild) {
            if (isSovereignUnit(b.owner)) markSovereignVictim(target, b.owner);
            if (target.shield > 0) {
                target.shield = Math.max(0, target.shield - 240);
                target.shieldAlpha = 1.0;
            }
            target.damage(120);
            checkSovereignKillSteal(target, b.owner);
            target.apply(StatusEffects.shocked, 45);
        } else if (target.isValid()) {
            dealVoidTrueDamageToBuilding(target, 140, b.owner);
        }
    }
}

var ionDisruptorBeam = extend(RailBulletType, {
    hitEntity: function(b, entity, health) {
        if (entity instanceof Unit && b != null && isSovereignUnit(b.owner)) {
            markSovereignVictim(entity, b.owner);
        }
        this.super$hitEntity(b, entity, health);
        if (entity instanceof Unit && b != null) checkSovereignKillSteal(entity, b.owner);
        if (entity instanceof Unit && !entity.dead) {
            entity.apply(StatusEffects.shocked, 60);
            if (entity.shield > 0) {
                var sh = Math.min(entity.shield, 480);
                entity.shield -= sh;
                entity.shieldAlpha = 1.0;
            }
            if (!Vars.headless && canPlayVfx("ionCage", 4)) {
                var iRad = Math.max(22, Math.min(110, (entity.hitSize || 22) * 0.68));
                ionCageHitFx.at(entity.x, entity.y, 0, COL_ION_CYAN, { rad: iRad });
            }
            triggerIonChainFrom(b, entity.x, entity.y, entity.id, false);
        }
        if (b != null && isSovereignUnit(b.owner)) {
            addHitStacks(b.owner, 1);
            siphonSovereign(b.owner, 160, 240, entity != null ? entity.x : b.x, entity != null ? entity.y : b.y, 0.25);
        }
    },

    hitTile: function(b, build, x, y, initialHealth, direct) {
        this.super$hitTile(b, build, x, y, initialHealth, direct);
        if (!direct || b == null || build == null || build.team === b.team) return;
        if (!build.dead && build.isValid()) {
            if (!Vars.headless && canPlayVfx("ionCage", 4)) {
                var iRad = Math.max(18, Math.min(90, getBuildSize(build) * 0.72));
                ionCageHitFx.at(build.x, build.y, 0, COL_ION_CYAN, { rad: iRad });
            }
            triggerIonChainFrom(b, build.x, build.y, build.id, true);
        }
        if (isSovereignUnit(b.owner)) {
            addHitStacks(b.owner, 1);
            siphonSovereign(b.owner, 140, 200, build.x, build.y, 0.25);
        }
    }
});
ionDisruptorBeam.length = 640;
ionDisruptorBeam.damage = 240;
ionDisruptorBeam.pierceCap = 5;
ionDisruptorBeam.pierceDamageFactor = 0.1;
ionDisruptorBeam.pointEffectSpace = 15;
ionDisruptorBeam.pointEffect = ionRailPointFx;
ionDisruptorBeam.pierceEffect = ionHitFx;
ionDisruptorBeam.endEffect = ionHitFx;
ionDisruptorBeam.shootEffect = ionShootFx;
ionDisruptorBeam.trailColor = COL_ION_CYAN;

// Weapon 1 Bullet: Main Dorsal Apex Reaper Bullet (Custom Miniature Void Singularity Spear!)
var shipReaperBullet = makeScalingBullet({
    speed: 14.0,
    flatDamage: 280,
    lifetime: 46,
    width: 15,
    height: 28,
    ammoMultiplier: 1,
    reloadMultiplier: 1.0,
    pierceCap: 3,
    lightning: 3,
    curHpMult: 1.25,
    dotMult: 1.50,
    execBonus: 0.04,
    dotDuration: 340,
    frontColor: Color.valueOf("fef08a"),
    backColor: COL_VOID_MID
});
shipReaperBullet.pierceArmor = true;
shipReaperBullet.lightningDamage = 180;
shipReaperBullet.trailLength = 16;
shipReaperBullet.trailWidth = 3.4;
shipReaperBullet.trailColor = COL_VOID_BRIGHT;
shipReaperBullet.trailEffect = shipReaperTrailFx;
shipReaperBullet.trailInterval = 2.0;
shipReaperBullet.hitEffect = shipReaperHitFx;
shipReaperBullet.despawnEffect = shipReaperHitFx;
shipReaperBullet.hitSound = solarHitSfx;
shipReaperBullet.hitSoundPitch = 0.82;
shipReaperBullet.hitSoundVolume = 0.55;
shipReaperBullet.hitShake = 4.0;
// Custom NH-style Singularity Spear renderer for the capital ship's main cannon shells!
var shipReaperBulletVisual = extend(BasicBulletType, {
    draw: function(b) {
        this.drawTrail(b);
        var rot = b.rotation();
        var t = Time.time;

        Draw.z(Layer.bullet + 0.06);
        drawAdditiveGlow(b.x, b.y, 24, COL_VOID_BRIGHT, 0.52);

        // Swept violet-gold outer energy spear + transverse wings
        Draw.color(COL_VOID_MID);
        Drawf.tri(b.x, b.y, 11.0, 38.0, rot);
        Drawf.tri(b.x, b.y, 11.0, 18.0, rot + 180);
        Drawf.tri(b.x, b.y, 4.5, 16.0, rot + 115);
        Drawf.tri(b.x, b.y, 4.5, 16.0, rot - 115);

        Draw.color(COL_APEX_GOLD);
        Drawf.tri(b.x, b.y, 6.2, 26.0, rot);
        Lines.stroke(1.5);
        Lines.poly(b.x, b.y, 6, 9.5, -t * 6.5);

        // Miniature pitch-black singularity orb with white rim at the core!
        Draw.color(Color.white);
        Fill.circle(b.x, b.y, 5.2);
        Draw.color(Color.black);
        Fill.circle(b.x, b.y, 3.6);
        Drawf.light(b.x, b.y, 48, COL_VOID_BRIGHT, 0.75);
        Draw.reset();
    },
    hitEntity: function(b, entity, health) {
        shipReaperBullet.hitEntity(b, entity, health);
    },
    hitTile: function(b, build, x, y, initialHealth, direct) {
        shipReaperBullet.hitTile(b, build, x, y, initialHealth, direct);
    }
});
shipReaperBulletVisual.speed = shipReaperBullet.speed;
shipReaperBulletVisual.damage = shipReaperBullet.damage;
shipReaperBulletVisual.lifetime = shipReaperBullet.lifetime;
shipReaperBulletVisual.width = shipReaperBullet.width;
shipReaperBulletVisual.height = shipReaperBullet.height;
shipReaperBulletVisual.pierce = true;
shipReaperBulletVisual.pierceArmor = true;
shipReaperBulletVisual.pierceCap = 3;
shipReaperBulletVisual.pierceDamageFactor = 0.2;
shipReaperBulletVisual.lightning = 3;
shipReaperBulletVisual.lightningLength = 8;
shipReaperBulletVisual.lightningDamage = 180;
shipReaperBulletVisual.lightningColor = COL_VOID_BRIGHT;
shipReaperBulletVisual.frontColor = shipReaperBullet.frontColor;
shipReaperBulletVisual.backColor = shipReaperBullet.backColor;
shipReaperBulletVisual.trailColor = COL_VOID_BRIGHT;
shipReaperBulletVisual.trailLength = 16;
shipReaperBulletVisual.trailWidth = 3.4;
shipReaperBulletVisual.trailEffect = shipReaperTrailFx;
shipReaperBulletVisual.trailInterval = 2.0;
shipReaperBulletVisual.hitColor = COL_VOID_BRIGHT;
shipReaperBulletVisual.shootEffect = reaperShootEffect;
shipReaperBulletVisual.hitEffect = shipReaperHitFx;
shipReaperBulletVisual.despawnEffect = shipReaperHitFx;
shipReaperBulletVisual.hitSound = solarHitSfx;
shipReaperBulletVisual.hitSoundPitch = 0.82;
shipReaperBulletVisual.hitSoundVolume = 0.55;
shipReaperBulletVisual.hitShake = 4.0;
shipReaperBulletVisual.knockback = 0.65;

// ============================================================================
// 5 UNIQUE ANIMATED WEAPON DEFINITIONS (All 9 Mounts!)
// ============================================================================

// --- 1. Dorsal Ancient-Forged Apex Reaper Super-Turret (0, -40.25, 0.84x zero-overlap citadel scale) ---
function addReaperWeaponParts(weapon) {
    var wL = new RegionPart("-wing-l");
    wL.under = true;
    wL.outline = true;
    wL.progress = DrawPart.PartProgress.warmup;
    wL.moveX = -5.6;
    wL.moveY = 1.2;
    wL.moveRot = 10;
    wL.heatColor = Color.valueOf("c084fc");
    weapon.parts.add(wL);

    var wR = new RegionPart("-wing-r");
    wR.under = true;
    wR.outline = true;
    wR.progress = DrawPart.PartProgress.warmup;
    wR.moveX = 5.6;
    wR.moveY = 1.2;
    wR.moveRot = -10;
    wR.heatColor = Color.valueOf("c084fc");
    weapon.parts.add(wR);

    var bR = new RegionPart("-barrel-r");
    bR.under = true;
    bR.outline = true;
    bR.recoilIndex = 0;
    bR.progress = DrawPart.PartProgress.warmup;
    bR.moveX = 0.74;
    bR.moveY = 3.5;
    bR.heatColor = Color.valueOf("ff3b8d");
    bR.moves.add(new DrawPart.PartMove(DrawPart.PartProgress.recoil, 0, -8.1, 0));
    weapon.parts.add(bR);

    var bL = new RegionPart("-barrel-l");
    bL.under = true;
    bL.outline = true;
    bL.recoilIndex = 1;
    bL.progress = DrawPart.PartProgress.warmup;
    bL.moveX = -0.74;
    bL.moveY = 3.5;
    bL.heatColor = Color.valueOf("ff3b8d");
    bL.moves.add(new DrawPart.PartMove(DrawPart.PartProgress.recoil, 0, -8.1, 0));
    weapon.parts.add(bL);

    var lP = new RegionPart("-lance");
    lP.under = true;
    lP.outline = true;
    lP.progress = DrawPart.PartProgress.warmup;
    lP.moveY = 5.6;
    lP.heatColor = COL_VOID_BRIGHT;
    weapon.parts.add(lP);

    var lSpark = new ShapePart();
    lSpark.y = 64.7;
    lSpark.sides = 4;
    lSpark.hollow = false;
    lSpark.radius = 0;
    lSpark.radiusTo = 5.3;
    lSpark.rotateSpeed = 4.5;
    lSpark.progress = DrawPart.PartProgress.warmup;
    lSpark.color = COL_VOID_BRIGHT;
    lSpark.colorTo = Color.white;
    lSpark.layer = Layer.effect;
    weapon.parts.add(lSpark);

    var cRing = new ShapePart();
    cRing.y = 0.0;
    cRing.hollow = true;
    cRing.circle = false;
    cRing.sides = 6;
    cRing.radius = 4.7;
    cRing.radiusTo = 13.5;
    cRing.stroke = 0;
    cRing.strokeTo = 2.4;
    cRing.rotateSpeed = -2.6;
    cRing.progress = DrawPart.PartProgress.warmup;
    cRing.color = Color.valueOf("f43f5e");
    cRing.colorTo = COL_VOID_BRIGHT;
    cRing.layer = Layer.effect;
    weapon.parts.add(cRing);

    var cBlades = new HaloPart();
    cBlades.y = 0.0;
    cBlades.shapes = 4;
    cBlades.tri = true;
    cBlades.radius = 3.8;
    cBlades.radiusTo = 6.2;
    cBlades.triLength = 0;
    cBlades.triLengthTo = 12.3;
    cBlades.haloRadius = 8.2;
    cBlades.haloRadiusTo = 16.5;
    cBlades.haloRotateSpeed = 2.1;
    cBlades.progress = DrawPart.PartProgress.warmup;
    cBlades.color = Color.valueOf("c084fc");
    cBlades.colorTo = Color.valueOf("ff3b6b");
    cBlades.layer = Layer.effect;
    weapon.parts.add(cBlades);
}

var dorsalReaperWeapon = extend(Weapon, "scaling-turret-ancient-reaper", {
    update: function(unit, mount) {
        var st = getTurretState(unit);
        if (st) {
            if (st.frenzyTimer > 0) {
                st.frenzyTimer = Math.max(0, st.frenzyTimer - Time.delta);
            }
            var s = computeScalingStats(st, unit);
            if (mount.reload > 0 && s.reloadMult > 1.0) {
                mount.reload = Math.max(0, mount.reload - Time.delta * (s.reloadMult - 1.0));
            }
        }
        this.super$update(unit, mount);
    },

    handleBullet: function(unit, mount, bullet) {
        this.super$handleBullet(unit, mount, bullet);
        var st = getTurretState(unit);
        var s = computeScalingStats(st, unit);
        var bossRange = s.range + 420;
        if (bullet != null) {
            bullet.data = s;
            if (bullet.type.speed > 0.1) {
                bullet.lifetime = (bossRange + 30) / bullet.type.speed;
            }
        }

        // Tier 3+: Fire the Central Plasma Lance right out of the ship's dorsal Apex Reaper!
        if (st && s.lanceInterval > 0) {
            st.shotCounter += 1;
            if (st.shotCounter >= s.lanceInterval) {
                st.shotCounter = 0;
                var wRot = unit.rotation - 90 + mount.rotation;
                var mx = unit.x + Angles.trnsx(unit.rotation - 90, this.x, this.y);
                var my = unit.y + Angles.trnsy(unit.rotation - 90, this.x, this.y);
                var lx = mx + Angles.trnsx(wRot, 0, 64.7);
                var ly = my + Angles.trnsy(wRot, 0, 64.7);
                var aimAngle = unit.rotation + mount.rotation;
                plasmaLanceBullet.length = bossRange + 60;
                plasmaLanceBullet.create(unit, unit.team, lx, ly, aimAngle, -1, 1, 1, s);
                if (!Vars.headless) {
                    lanceShootFx.at(lx, ly, aimAngle, s.glowColor);
                    Effect.shake(8.5, 24, lx, ly);
                    playLayeredSfx(lx, ly, lanceSfx, 1.0, 1.0, null, 1, 0);
                }
            }
        }
    }
});

dorsalReaperWeapon.mirror = false;
dorsalReaperWeapon.rotate = true;
dorsalReaperWeapon.rotateSpeed = 0.72; // Massive central citadel main battery — slow, heavy battleship traverse
dorsalReaperWeapon.top = true;
dorsalReaperWeapon.x = 0;
dorsalReaperWeapon.y = -40.25;
dorsalReaperWeapon.shootY = 91.1;
dorsalReaperWeapon.reload = 16;
dorsalReaperWeapon.recoil = 3.5;
dorsalReaperWeapon.recoils = 2;
dorsalReaperWeapon.recoilTime = 20;
dorsalReaperWeapon.cooldownTime = 30;
dorsalReaperWeapon.shootWarmupSpeed = 0.08;
dorsalReaperWeapon.minWarmup = 0.5;
dorsalReaperWeapon.shootCone = 24;
dorsalReaperWeapon.shake = 3.6;
dorsalReaperWeapon.shadow = 42;
dorsalReaperWeapon.heatColor = Color.valueOf("ff3b8d");
dorsalReaperWeapon.shootSound = shootSfx;
dorsalReaperWeapon.shoot = new ShootAlternate(26.5);
dorsalReaperWeapon.bullet = shipReaperBulletVisual;
addReaperWeaponParts(dorsalReaperWeapon);

// --- 2. Outer Wing-Bridge Twin Solar-Obliterator Lance Cannons (+/-98.0, -62.0, 0.76x) ---
var solarObliteratorWeapon = new Weapon("scaling-turret-ancient-solar-cannon");
solarObliteratorWeapon.mirror = true;
solarObliteratorWeapon.alternate = true;
solarObliteratorWeapon.rotate = true;
solarObliteratorWeapon.baseRotation = -18;   // Angled slightly outward; sweeps forward, broadside, and aft flank
solarObliteratorWeapon.rotationLimit = 210;  // Never swings inward across the central Reaper citadel
solarObliteratorWeapon.rotateSpeed = 1.15;   // Heavy armored wing-bridge siege cannons — deliberate casemate slew
solarObliteratorWeapon.top = true;
solarObliteratorWeapon.x = 98.0;
solarObliteratorWeapon.y = -62.0;
solarObliteratorWeapon.shootY = 39.9;
solarObliteratorWeapon.reload = 96;
solarObliteratorWeapon.recoil = 4.7;
solarObliteratorWeapon.cooldownTime = 48;
solarObliteratorWeapon.shootWarmupSpeed = 0.08;
solarObliteratorWeapon.minWarmup = 0.45;
solarObliteratorWeapon.shootCone = 18;
solarObliteratorWeapon.shake = 5.5;
solarObliteratorWeapon.shadow = 16;
solarObliteratorWeapon.heatColor = COL_ANCIENT_ORANGE;
solarObliteratorWeapon.parentizeEffects = true;
solarObliteratorWeapon.chargeSound = lanceChargeSfx;
solarObliteratorWeapon.shootSound = solarShootSfx;
var solarShootPattern = new ShootPattern();
solarShootPattern.shots = 1;
solarShootPattern.firstShotDelay = 22;
solarObliteratorWeapon.shoot = solarShootPattern;
solarObliteratorWeapon.bullet = solarLanceBullet;

var solarClawL = new RegionPart("-claw-l");
solarClawL.under = true;
solarClawL.outline = true;
solarClawL.progress = DrawPart.PartProgress.warmup;
solarClawL.moveX = -2.9;
solarClawL.moveY = 1.3;
solarClawL.moveRot = 7;
solarClawL.heatColor = COL_ANCIENT_GOLD;
solarObliteratorWeapon.parts.add(solarClawL);

var solarClawR = new RegionPart("-claw-r");
solarClawR.under = true;
solarClawR.outline = true;
solarClawR.progress = DrawPart.PartProgress.warmup;
solarClawR.moveX = 2.9;
solarClawR.moveY = 1.3;
solarClawR.moveRot = -7;
solarClawR.heatColor = COL_ANCIENT_GOLD;
solarObliteratorWeapon.parts.add(solarClawR);

var solarBarrel = new RegionPart("-barrel");
solarBarrel.under = true;
solarBarrel.outline = true;
solarBarrel.progress = DrawPart.PartProgress.recoil;
solarBarrel.moveY = -6.1;
solarBarrel.heatColor = COL_ANCIENT_ORANGE;
solarObliteratorWeapon.parts.add(solarBarrel);

var solarChargeStar = new ShapePart();
solarChargeStar.y = 29.3;
solarChargeStar.sides = 4;
solarChargeStar.hollow = false;
solarChargeStar.radius = 0;
solarChargeStar.radiusTo = 4.3;
solarChargeStar.rotateSpeed = 5.0;
solarChargeStar.progress = DrawPart.PartProgress.warmup;
solarChargeStar.color = COL_ANCIENT_GOLD;
solarChargeStar.colorTo = Color.white;
solarChargeStar.layer = Layer.effect;
solarObliteratorWeapon.parts.add(solarChargeStar);

// --- 3. Aft Bastions: Twin Chrono-Swarm VLS Missile Pods (+/-64.75, -150.5) ---
var chronoSwarmWeapon = new Weapon("scaling-turret-ancient-swarm-pod");
chronoSwarmWeapon.mirror = true;
chronoSwarmWeapon.alternate = false;
chronoSwarmWeapon.rotate = true;
chronoSwarmWeapon.rotateSpeed = 0.95; // Armored rear bastion VLS missile pods — slow heavy flank alignment
chronoSwarmWeapon.top = true;
chronoSwarmWeapon.x = 64.75;
chronoSwarmWeapon.y = -150.5;
chronoSwarmWeapon.shootY = 10.5;
chronoSwarmWeapon.reload = 76;
chronoSwarmWeapon.recoil = 2.6;
chronoSwarmWeapon.inaccuracy = 28;
chronoSwarmWeapon.shootCone = 65;
chronoSwarmWeapon.cooldownTime = 45;
chronoSwarmWeapon.shadow = 28;
chronoSwarmWeapon.heatColor = COL_ANCIENT_ORANGE;
chronoSwarmWeapon.shootSound = swarmShootSfx;
var swarmPattern = new ShootPattern();
swarmPattern.shots = 4;
swarmPattern.shotDelay = 4.5;
chronoSwarmWeapon.shoot = swarmPattern;
chronoSwarmWeapon.bullet = chronoSwarmMissile;

var swarmWingL = new RegionPart("-wing-l");
swarmWingL.under = true;
swarmWingL.outline = true;
swarmWingL.progress = DrawPart.PartProgress.recoil;
swarmWingL.moveX = -4.2;
swarmWingL.moveRot = 6;
swarmWingL.heatColor = COL_ANCIENT_ORANGE;
chronoSwarmWeapon.parts.add(swarmWingL);

var swarmWingR = new RegionPart("-wing-r");
swarmWingR.under = true;
swarmWingR.outline = true;
swarmWingR.progress = DrawPart.PartProgress.recoil;
swarmWingR.moveX = 4.2;
swarmWingR.moveRot = -6;
swarmWingR.heatColor = COL_ANCIENT_ORANGE;
chronoSwarmWeapon.parts.add(swarmWingR);

// --- 4. Port Bow Blade Barbettes: Twin Resized Ion-Disruptor Rail Projectors (-42.5, +92.0 & -31.5, +152.0) ---
function makePortIonProjector(xPos, yPos, rotSpeed) {
    var w = new Weapon("scaling-turret-ancient-ion-projector");
    w.mirror = false;
    w.rotate = true;
    w.rotateSpeed = rotSpeed;
    w.top = true;
    w.x = xPos;
    w.y = yPos;
    w.shootY = 18.4;
    w.reload = 20;
    w.recoil = 1.9;
    w.recoils = 2;
    w.recoilTime = 16;
    w.shootCone = 20;
    w.shadow = 6; // Tight shadow so turret sits bolted inside its recessed hull barbette
    w.heatColor = COL_ION_CYAN;
    w.shootSound = ionShootSfx;
    w.shoot = new ShootAlternate(5.8);
    w.bullet = ionDisruptorBeam;

    var br = new RegionPart("-barrel-r");
    br.under = true;
    br.outline = true;
    br.recoilIndex = 0;
    br.progress = DrawPart.PartProgress.recoil;
    br.moveY = -3.6;
    br.heatColor = COL_ION_CYAN;
    w.parts.add(br);

    var bl = new RegionPart("-barrel-l");
    bl.under = true;
    bl.outline = true;
    bl.recoilIndex = 1;
    bl.progress = DrawPart.PartProgress.recoil;
    bl.moveY = -3.6;
    bl.heatColor = COL_ION_CYAN;
    w.parts.add(bl);

    var ring = new ShapePart();
    ring.y = 0.0;
    ring.hollow = true;
    ring.sides = 4;
    ring.radius = 2.6;
    ring.radiusTo = 5.9;
    ring.stroke = 0;
    ring.strokeTo = 1.3;
    ring.rotateSpeed = 3.8;
    ring.progress = DrawPart.PartProgress.warmup;
    ring.color = COL_ION_CYAN;
    ring.colorTo = COL_ANCIENT_GOLD;
    ring.layer = Layer.effect;
    w.parts.add(ring);

    return w;
}
var ionProjectorAft = makePortIonProjector(-42.5, 92.0, 2.65);   // Lower port bow barbette — hugs inner blade spine
var ionProjectorFore = makePortIonProjector(-31.5, 152.0, 2.85); // Upper port bow barbette — nimble forward tracking

// --- 5. Forward Outer Wing-Blades: Twin Aegis Prism Point-Defense Arrays (+/-99.0, +12.0, 0.75x) ---
var aegisPrismPD = new PointDefenseWeapon("scaling-turret-ancient-aegis-pd");
aegisPrismPD.mirror = true;
aegisPrismPD.rotate = true;
aegisPrismPD.rotateSpeed = 7.5; // Light forward outer wing-blade PD pods — rapid missile & shell intercept
aegisPrismPD.x = 99.0;
aegisPrismPD.y = 12.0;
aegisPrismPD.reload = 2.5;
aegisPrismPD.targetInterval = 3;
aegisPrismPD.targetSwitchInterval = 3;
aegisPrismPD.shadow = 8;
aegisPrismPD.cooldownTime = 18;
aegisPrismPD.heatColor = COL_ANCIENT_GOLD;
aegisPrismPD.color = COL_ANCIENT_GOLD;
aegisPrismPD.shootSound = prismShootSfx;
aegisPrismPD.shootSoundVolume = 0.55;

var prismHalo = new HaloPart();
prismHalo.y = 0;
prismHalo.shapes = 4;
prismHalo.tri = true;
prismHalo.radius = 1.85;
prismHalo.radiusTo = 2.9;
prismHalo.triLength = 0;
prismHalo.triLengthTo = 5.5;
prismHalo.haloRadius = 5.25;
prismHalo.haloRadiusTo = 9.45;
prismHalo.haloRotateSpeed = 3.2;
prismHalo.progress = DrawPart.PartProgress.warmup;
prismHalo.color = COL_ANCIENT_GOLD;
prismHalo.colorTo = Color.white;
prismHalo.layer = Layer.effect;
aegisPrismPD.parts.add(prismHalo);

var pdBullet = new BulletType();
pdBullet.shootEffect = prismShootFx;
pdBullet.hitEffect = prismHitFx;
pdBullet.maxRange = 640;
pdBullet.damage = 1000000;
aegisPrismPD.bullet = pdBullet;

// --- 6. Built-In Starboard Prow Spinal Cannon (x = +38.8, y = +142.0, muzzle at +172.0 inside the twin bow prongs!) ---
var prowSpinalChargeFx = new Effect(26, 90, cons(function(e) {
    var fin = e.fin();
    var collapse = e.fout(Interp.pow2Out);
    Draw.z(Layer.effect + 0.05);
    Draw.color(COL_ANCIENT_GOLD, Color.white, fin * 0.6);
    Lines.stroke(0.9 + fin * 1.8);
    Lines.circle(e.x, e.y, 4 + collapse * 24);
    Draw.color(Color.white, fin);
    Fill.circle(e.x, e.y, 2.0 + fin * 4.5);
    Draw.color(Color.black);
    Fill.circle(e.x, e.y, 1.0 + fin * 2.4);
    Draw.reset();
}));
prowSpinalChargeFx.followParent = true;

var prowSpinalShootFx = new Effect(16, 110, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(Color.white, COL_ANCIENT_GOLD, fin);
    Drawf.tri(e.x, e.y, 6.5 * fout, 38 * fout, e.rotation);
    Drawf.tri(e.x, e.y, 4.0 * fout, 14 * fout, e.rotation + 180);
    Lines.stroke(fout * 2.0);
    Lines.circle(e.x, e.y, 4 + Interp.pow2Out.apply(fin) * 20);
    Draw.reset();
}));

// Hit-only Spinal Cannon Impact: NH sharpBlast + square45 + FlameOut destroySparks in Pale Gold, White & Black!
var prowSpinalHitFx = new Effect(44, 620, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var range = 95;
    fxRand.setSeed(e.id + 771);

    Draw.z(Layer.effect + 0.05);
    Draw.color(Color.white, COL_ANCIENT_GOLD, fin);
    Lines.stroke(fout * 5.0);
    Lines.square(e.x, e.y, 12 + Interp.pow3Out.apply(fin) * 76, 45);

    // FlameOut destroySparks directional forward spray
    var fin2 = Mathf.clamp(e.time / 12.0);
    Lines.stroke(2.6 * fout);
    for (var s = 0; s < 14; s++) {
        var re = Math.pow(fxRand.nextFloat(), 1.5);
        var ang = re * 80 * (fxRand.nextFloat() > 0.5 ? 1 : -1);
        var dst = (45 + 160 * Math.pow(fxRand.nextFloat(), 1 + re * 0.5)) * Interp.pow3Out.apply(fin);
        var vx = Angles.trnsx(e.rotation + ang, dst);
        var vy = Angles.trnsy(e.rotation + ang, dst);
        Draw.color(Color.white, COL_ANCIENT_GOLD, Interp.pow2In.apply(fin));
        Lines.lineAngle(e.x + vx, e.y + vy, e.rotation + ang, 22 * fout);
    }

    // NH sharpBlast dark-cored radial spears
    var fInv = 1.0 + Interp.pow2OutInverse.apply(fout);
    Angles.randLenVectors(e.id, 10, range / 8, range * fInv * 0.5, new Floatc2({
        get: function(x, y) {
            var a = Mathf.angle(x, y);
            var w = Interp.pow2Out.apply(fout) * fxRand.random(range / 11, range / 6) * fout;
            var l = fxRand.random(range * 0.55, range * 1.15) * fout;
            Draw.color(COL_ANCIENT_GOLD, COL_VOID_BRIGHT, fin * 0.45);
            Drawf.tri(e.x + x, e.y + y, w, (range / 3.0) * Interp.pow2In.apply(fout), a - 180);
            Drawf.tri(e.x + x, e.y + y, w, l, a);
            Draw.color(Color.black);
            var w2 = w * fout;
            Drawf.tri(e.x + x, e.y + y, w2 * 0.5, (range / 3.0) * Interp.pow2In.apply(fout) * 0.85 * fout, a - 180);
            Drawf.tri(e.x + x, e.y + y, w2 * 0.5, l / 1.5 * fout, a);
        }
    }));

    // Snappy white-gold 4-point impact gleam
    if (fin2 < 1.0) {
        Draw.z(Layer.effect + 0.09);
        Draw.color(Color.white, COL_ANCIENT_GOLD, fin2 * 0.4);
        for (var i = 0; i < 4; i++) {
            Drawf.tri(e.x, e.y, 14 * (1.0 - fin2), 75 + 95 * fin2, e.rotation + i * 90);
        }
    }
    Drawf.light(e.x, e.y, 180 * fout, COL_ANCIENT_GOLD, 0.9);
    Draw.reset();
}));

var prowSpinalBullet = extend(BasicBulletType, {
    draw: function(b) {
        this.drawTrail(b);
        var rot = b.rotation();
        Draw.z(Layer.bullet + 0.06);
        Draw.color(COL_ANCIENT_GOLD);
        Drawf.tri(b.x, b.y, 11.5, 46.0, rot);
        Drawf.tri(b.x, b.y, 11.5, 18.0, rot + 180);
        Draw.color(Color.white);
        Drawf.tri(b.x, b.y, 6.2, 34.0, rot);
        Drawf.tri(b.x, b.y, 6.2, 12.0, rot + 180);
        Draw.color(Color.black);
        Drawf.tri(b.x, b.y, 3.0, 22.0, rot);
        Drawf.tri(b.x, b.y, 3.0, 8.0, rot + 180);
        Drawf.light(b.x, b.y, 52, COL_ANCIENT_GOLD, 0.8);
        Draw.reset();
    },

    hitEntity: function(b, entity, health) {
        if (entity instanceof Unit && b != null && isSovereignUnit(b.owner)) {
            markSovereignVictim(entity, b.owner);
        }
        this.super$hitEntity(b, entity, health);
        if (entity instanceof Unit && b != null) checkSovereignKillSteal(entity, b.owner);
        if (b != null && isSovereignUnit(b.owner)) {
            addHitStacks(b.owner, 2);
            siphonSovereign(b.owner, 900, 1200, entity != null ? entity.x : b.x, entity != null ? entity.y : b.y, 0.7);
            if (entity instanceof Unit && !entity.dead) {
                var snap = computeScalingStats(getTurretState(b.owner), b.owner);
                var dot = applyVoidStacks(entity, snap, 1.35, 0.025, 280, 2);
                if (dot) tryExecuteUnit(entity, dot.execPct, b.owner, 0);
            }
        }
    },

    hitTile: function(b, build, x, y, initialHealth, direct) {
        this.super$hitTile(b, build, x, y, initialHealth, direct);
        if (!direct || b == null || build == null || build.team === b.team) return;
        if (isSovereignUnit(b.owner)) {
            addHitStacks(b.owner, 2);
            siphonSovereign(b.owner, 800, 1050, build.x, build.y, 0.65);
            if (!build.dead && build.isValid()) {
                var snap = computeScalingStats(getTurretState(b.owner), b.owner);
                var bdot = applyVoidToBuilding(build, snap, 1.35, 0.025, 280, 2);
                if (bdot) tryExecuteBuilding(build, bdot.execPct, b.owner, 0);
            }
        }
    }
});
prowSpinalBullet.speed = 28.0;
prowSpinalBullet.lifetime = 48; // 1,344 wu true long-range spinal railgun
prowSpinalBullet.damage = 1650;
prowSpinalBullet.width = 16;
prowSpinalBullet.height = 54;
prowSpinalBullet.frontColor = Color.white;
prowSpinalBullet.backColor = COL_ANCIENT_GOLD;
prowSpinalBullet.trailColor = COL_ANCIENT_GOLD;
prowSpinalBullet.trailLength = 26;
prowSpinalBullet.trailWidth = 3.4;
prowSpinalBullet.hitColor = COL_ANCIENT_GOLD;
prowSpinalBullet.chargeEffect = prowSpinalChargeFx;
prowSpinalBullet.shootEffect = prowSpinalShootFx;
prowSpinalBullet.hitEffect = prowSpinalHitFx;
prowSpinalBullet.despawnEffect = prowSpinalHitFx;
prowSpinalBullet.hitSound = solarHitSfx;
prowSpinalBullet.hitSoundVolume = 0.85;
prowSpinalBullet.hitShake = 8.5;
prowSpinalBullet.pierce = true;
prowSpinalBullet.pierceArmor = true;
prowSpinalBullet.pierceBuilding = true;
prowSpinalBullet.pierceCap = 6;
prowSpinalBullet.pierceDamageFactor = 0.12;
prowSpinalBullet.lightning = 2;
prowSpinalBullet.lightningLength = 14;
prowSpinalBullet.lightningDamage = 280;
prowSpinalBullet.lightningColor = COL_ANCIENT_GOLD;

var prowSpinalCannon = new Weapon("");
prowSpinalCannon.mirror = false;
prowSpinalCannon.rotate = false; // Fixed spinal bow cannon — never turns, only fires straight ahead!
prowSpinalCannon.baseRotation = 0;
prowSpinalCannon.predictTarget = true;
prowSpinalCannon.top = true;
prowSpinalCannon.x = 38.8;
prowSpinalCannon.y = 142.0;
prowSpinalCannon.shootY = 30.0; // Muzzle exits right at the bow prong tip (+172 wu)
prowSpinalCannon.reload = 135;
prowSpinalCannon.cooldownTime = 70;
prowSpinalCannon.shootWarmupSpeed = 0.06;
prowSpinalCannon.minWarmup = 0.55;
prowSpinalCannon.shootCone = 15; // Strictly bow-only arc, reliable for slow flagship forward runs!
prowSpinalCannon.shake = 7.0;
prowSpinalCannon.parentizeEffects = true;
prowSpinalCannon.chargeSound = lanceChargeSfx;
prowSpinalCannon.shootSound = lanceSfx;
var prowSpinalPattern = new ShootPattern();
prowSpinalPattern.shots = 1;
prowSpinalPattern.firstShotDelay = 28;
prowSpinalCannon.shoot = prowSpinalPattern;
prowSpinalCannon.bullet = prowSpinalBullet;

// Recessed glowing rail-channel charge emitter seated inside the starboard bow prong
var prowChargeCore = new ShapePart();
prowChargeCore.y = 14.0;
prowChargeCore.sides = 4;
prowChargeCore.hollow = false;
prowChargeCore.radius = 0;
prowChargeCore.radiusTo = 6.2;
prowChargeCore.rotateSpeed = 4.2;
prowChargeCore.progress = DrawPart.PartProgress.warmup;
prowChargeCore.color = COL_ANCIENT_GOLD;
prowChargeCore.colorTo = Color.white;
prowChargeCore.layer = Layer.effect;
prowSpinalCannon.parts.add(prowChargeCore);

var prowChargeHalo = new HaloPart();
prowChargeHalo.y = 14.0;
prowChargeHalo.shapes = 2;
prowChargeHalo.tri = true;
prowChargeHalo.radius = 2.0;
prowChargeHalo.radiusTo = 4.0;
prowChargeHalo.triLength = 0;
prowChargeHalo.triLengthTo = 16.0;
prowChargeHalo.haloRadius = 3.0;
prowChargeHalo.haloRadiusTo = 7.0;
prowChargeHalo.haloRotation = 90;
prowChargeHalo.progress = DrawPart.PartProgress.warmup;
prowChargeHalo.color = COL_VOID_BRIGHT;
prowChargeHalo.colorTo = COL_ANCIENT_GOLD;
prowChargeHalo.layer = Layer.effect;
prowSpinalCannon.parts.add(prowChargeHalo);

// --- 7. Built-In Twin Stern Interceptor-Debuffer Bays (x = +/-42.0, y = -196.0 inside the circled stern nacelles!) ---
var disruptStatusFx = new Effect(18, 70, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(COL_VOID_BRIGHT, COL_ANCIENT_GOLD, fin);
    Lines.stroke(fout * 1.6);
    Lines.square(e.x, e.y, 4 + fin * 12, 45 + fin * 40);
    Draw.reset();
}));

var sovereignDisruptStatus = new StatusEffect("void-disruption");
sovereignDisruptStatus.color = COL_VOID_BRIGHT;
sovereignDisruptStatus.speedMultiplier = 0.58;   // -42% movement speed
sovereignDisruptStatus.reloadMultiplier = 0.65;  // -35% enemy fire rate
sovereignDisruptStatus.dragMultiplier = 1.35;
sovereignDisruptStatus.healthMultiplier = 0.88;  // weakens hull integrity
sovereignDisruptStatus.effect = disruptStatusFx;
sovereignDisruptStatus.effectChance = 0.08;
sovereignDisruptStatus.show = true;
sovereignDisruptStatus.alwaysUnlocked = true;

var sternDisruptShootFx = new Effect(12, 70, cons(function(e) {
    var fout = e.fout();
    Draw.color(COL_VOID_BRIGHT, Color.white, fout);
    Drawf.tri(e.x, e.y, 3.6 * fout, 16 * fout, e.rotation);
    Draw.reset();
}));

var sternInterceptArcFx = new Effect(14, 240, cons(function(e) {
    if (e.data == null) return;
    var fout = e.fout();
    drawForkedArc(e.x, e.y, e.data.x, e.data.y, COL_VOID_BRIGHT, 2.0 * fout, e.id, fout);
    Draw.color(Color.white, fout);
    Fill.circle(e.data.x, e.data.y, 4.5 * fout);
    Draw.reset();
}));

// Hit-only Stern Debuffer-Interceptor Impact: NH lineSquareOut + FlameOut empathyLightningHit in Amethyst & Pale Gold!
var sternDisruptHitFx = new Effect(26, 260, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    fxRand.setSeed(e.id);

    Draw.z(Layer.effect + 0.05);
    Draw.color(COL_VOID_BRIGHT, COL_ANCIENT_GOLD, fin);
    Lines.stroke(fout * 3.4);
    Lines.square(e.x, e.y, 8 + Interp.pow3Out.apply(fin) * 56, 45);
    Lines.stroke(fout * 1.8);
    Lines.circle(e.x, e.y, 6 + Interp.pow2Out.apply(fin) * 64);

    // FlameOut empathyLightningHit crisp radial spark burst
    Draw.color(Color.white, COL_VOID_BRIGHT, fin);
    Lines.stroke(0.8 + fout * 2.0);
    for (var i = 0; i < 8; i++) {
        var rot = fxRand.random(360);
        var len = fxRand.random(62) * fin;
        Lines.lineAngle(e.x + Angles.trnsx(rot, len), e.y + Angles.trnsy(rot, len), rot, 7.0 * fout + 1.5);
    }
    Drawf.light(e.x, e.y, 110 * fout, COL_VOID_BRIGHT, 0.8);
    Draw.reset();
}));

function triggerSternDisruptPulse(b) {
    if (b == null || b.team == null) return;
    var bx = b.x;
    var by = b.y;
    var team = b.team;

    // 1) Debuff & shield-drain all enemy units inside 68 wu
    Units.nearbyEnemies(team, bx, by, 68, cons(function(u) {
        if (u == null || u.dead) return;
        u.apply(sovereignDisruptStatus, 270);
        if (u.shield > 0) {
            var drain = Math.min(u.shield, 800);
            u.shield -= drain;
            u.shieldAlpha = 1.0;
        }
        if (isSovereignUnit(b.owner)) {
            markSovereignVictim(u, b.owner);
        }
    }));

    // 2) Disrupt & deal armor-piercing EMP pulse damage to enemy buildings inside 68 wu!
    if (Vars.indexer != null) {
        var bHits = [];
        Vars.indexer.eachBlock(null, bx, by, 68, boolf(function(bl) {
            return bl != null && bl.team !== team && !bl.dead && bl.isValid();
        }), cons(function(bl) {
            if (bHits.length < 10) bHits.push(bl);
        }));
        for (var bi = 0; bi < bHits.length; bi++) {
            var bld = bHits[bi];
            if (bld.dead || !bld.isValid()) continue;
            dealVoidTrueDamageToBuilding(bld, 220, b.owner);
            // Overload ForceProjector shields if struck!
            if (typeof bld.buildup === "number" && bld.block != null && typeof bld.block.shieldHealth === "number") {
                bld.buildup = Math.min(bld.block.shieldHealth, bld.buildup + 450);
            }
        }
    }

    // 3) Safely intercept up to 3 incoming absorbable enemy projectiles within 64 wu
    var toIntercept = [];
    Groups.bullet.intersect(bx - 64, by - 64, 128, 128, cons(function(eb) {
        if (toIntercept.length >= 3) return;
        if (eb == null || !eb.isAdded() || eb.type == null || !eb.type.hittable || !eb.type.absorbable || eb.team === team) return;
        if (Mathf.dst(bx, by, eb.x, eb.y) > 64) return;
        toIntercept.push(eb);
    }));
    for (var ii = 0; ii < toIntercept.length; ii++) {
        var eb = toIntercept[ii];
        if (!eb.isAdded() || eb.type == null) continue;
        if (!Vars.headless) {
            sternInterceptArcFx.at(bx, by, 0, COL_VOID_BRIGHT, { x: eb.x, y: eb.y });
        }
        if (eb.damage <= 450) {
            eb.absorb();
        } else {
            eb.damage -= 450;
        }
    }
}

var sternDisruptorBolt = extend(BasicBulletType, {
    draw: function(b) {
        this.drawTrail(b);
        var rot = b.rotation();
        var t = Time.time;
        Draw.z(Layer.bullet + 0.05);
        Draw.color(COL_VOID_BRIGHT);
        Fill.poly(b.x, b.y, 4, 7.5, rot + 45);
        Lines.stroke(1.4);
        Lines.poly(b.x, b.y, 4, 10.5, -t * 7.0);
        Draw.color(Color.white);
        Fill.circle(b.x, b.y, 3.6);
        Draw.color(Color.black);
        Fill.circle(b.x, b.y, 2.0);
        Drawf.light(b.x, b.y, 34, COL_VOID_BRIGHT, 0.7);
        Draw.reset();
    },

    hitEntity: function(b, entity, health) {
        if (entity instanceof Unit && b != null && isSovereignUnit(b.owner)) {
            markSovereignVictim(entity, b.owner);
        }
        this.super$hitEntity(b, entity, health);
        if (entity instanceof Unit && b != null) checkSovereignKillSteal(entity, b.owner);
        if (b != null) b.data = true;
        triggerSternDisruptPulse(b);
    },

    hitTile: function(b, build, x, y, initialHealth, direct) {
        this.super$hitTile(b, build, x, y, initialHealth, direct);
        if (direct) {
            if (b != null) b.data = true;
            triggerSternDisruptPulse(b);
        }
    },

    despawned: function(b) {
        this.super$despawned(b);
        if (b != null && !b.absorbed && !b.data) {
            b.data = true;
            triggerSternDisruptPulse(b);
        }
    }
});
sternDisruptorBolt.speed = 11.5;
sternDisruptorBolt.lifetime = 48;
sternDisruptorBolt.damage = 180;
sternDisruptorBolt.splashDamage = 120;
sternDisruptorBolt.splashDamageRadius = 56;
sternDisruptorBolt.homingPower = 0.14;
sternDisruptorBolt.homingRange = 360;
sternDisruptorBolt.width = 10;
sternDisruptorBolt.height = 14;
sternDisruptorBolt.frontColor = Color.white;
sternDisruptorBolt.backColor = COL_VOID_BRIGHT;
sternDisruptorBolt.trailColor = COL_VOID_BRIGHT;
sternDisruptorBolt.trailLength = 12;
sternDisruptorBolt.trailWidth = 2.0;
sternDisruptorBolt.status = sovereignDisruptStatus;
sternDisruptorBolt.statusDuration = 270;
sternDisruptorBolt.hitColor = COL_VOID_BRIGHT;
sternDisruptorBolt.shootEffect = sternDisruptShootFx;
sternDisruptorBolt.hitEffect = sternDisruptHitFx;
sternDisruptorBolt.despawnEffect = sternDisruptHitFx;
sternDisruptorBolt.hitSound = ionHitSfx;
sternDisruptorBolt.hitSoundVolume = 0.5;
sternDisruptorBolt.hitShake = 2.2;

var sternDisruptorWeapon = new Weapon("scaling-turret-ancient-stern-disruptor");
sternDisruptorWeapon.mirror = true;
sternDisruptorWeapon.alternate = true;
sternDisruptorWeapon.rotate = true;
sternDisruptorWeapon.baseRotation = 180; // Faces aft by default, guarding the rear stern flanks
sternDisruptorWeapon.rotationLimit = 220; // Sweeps rear & broadside arcs cleanly
sternDisruptorWeapon.rotateSpeed = 4.2; // Snappy rear-flank interceptor/debuffer tracking
sternDisruptorWeapon.top = true;
sternDisruptorWeapon.x = 37.5;
sternDisruptorWeapon.y = -197.0;
sternDisruptorWeapon.shootY = 14.0; // Exits right between the twin tapered emitter rails
sternDisruptorWeapon.reload = 42;
sternDisruptorWeapon.recoil = 2.0;
sternDisruptorWeapon.recoilTime = 20;
sternDisruptorWeapon.cooldownTime = 44;
sternDisruptorWeapon.shootCone = 36;
sternDisruptorWeapon.shadow = 14;
sternDisruptorWeapon.heatColor = COL_ANCIENT_GOLD;
sternDisruptorWeapon.shootSound = ionShootSfx;
sternDisruptorWeapon.shootSoundVolume = 0.55;
sternDisruptorWeapon.bullet = sternDisruptorBolt;

// Glowing focusing diamond over the turret's central gold disruptor core
var sternAperture = new ShapePart();
sternAperture.y = -3.75;
sternAperture.sides = 4;
sternAperture.hollow = true;
sternAperture.radius = 2.0;
sternAperture.radiusTo = 5.0;
sternAperture.stroke = 0;
sternAperture.strokeTo = 1.4;
sternAperture.rotateSpeed = -3.4;
sternAperture.progress = DrawPart.PartProgress.warmup;
sternAperture.color = COL_ANCIENT_GOLD;
sternAperture.colorTo = COL_VOID_BRIGHT;
sternAperture.layer = Layer.effect;
sternDisruptorWeapon.parts.add(sternAperture);

var sternProngHalo = new HaloPart();
sternProngHalo.y = 8.0;
sternProngHalo.shapes = 2;
sternProngHalo.tri = true;
sternProngHalo.radius = 1.1;
sternProngHalo.radiusTo = 2.2;
sternProngHalo.triLength = 0;
sternProngHalo.triLengthTo = 6.0;
sternProngHalo.haloRadius = 2.2;
sternProngHalo.haloRadiusTo = 4.2;
sternProngHalo.haloRotation = 90;
sternProngHalo.progress = DrawPart.PartProgress.warmup;
sternProngHalo.color = COL_ANCIENT_GOLD;
sternProngHalo.colorTo = Color.white;
sternProngHalo.layer = Layer.effect;
sternDisruptorWeapon.parts.add(sternProngHalo);

// --- Ancient Sovereign Idle Ambient Particle Effects ---
var sovereignVentWispFx = new Effect(44, 140, cons(function(e) {
    var fin = e.fin();
    var slope = e.fslope();
    var col = e.color != null ? e.color : COL_ANCIENT_ORANGE;
    fxRand.setSeed(e.id);
    var driftAng = e.rotation + fxRand.range(24);
    var dist = fxRand.random(7, 16) * Interp.pow2Out.apply(fin);
    var px = e.x + Angles.trnsx(driftAng, dist);
    var py = e.y + Angles.trnsy(driftAng, dist);
    Draw.z(Layer.flyingUnit + 0.04);
    Draw.blend(Blending.additive);
    Draw.color(col, slope * 0.62);
    Fill.circle(px, py, (1.2 + fxRand.random(1.3)) * slope);
    Draw.color(Color.white, slope * 0.72);
    Fill.circle(px, py, 0.65 * slope);
    Draw.blend();
    Draw.reset();
}));

var sovereignAccretionMoteFx = new Effect(42, 160, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var slope = e.fslope();
    var col = e.color != null ? e.color : COL_ANCIENT_GOLD;
    fxRand.setSeed(e.id);
    var startAng = e.rotation + fxRand.range(25);
    var startR = fxRand.random(22, 34);
    var curR = startR * Interp.pow2In.apply(fout);
    var curAng = startAng + fin * (fxRand.chance(0.5) ? 115 : -115);
    var px = e.x + Angles.trnsx(curAng, curR);
    var py = e.y + Angles.trnsy(curAng, curR);
    Draw.z(Layer.flyingUnit + 0.055);
    Draw.blend(Blending.additive);
    Draw.color(col, slope * 0.85);
    Fill.poly(px, py, 4, 1.1 + slope * 1.5, curAng + 45);
    Lines.stroke(0.95 * slope);
    Lines.lineAngle(px, py, curAng + 180, 3.8 * slope);
    Draw.color(Color.white, slope * 0.9);
    Fill.circle(px, py, 0.7 * slope);
    Draw.blend();
    Draw.reset();
}));

// Zero-allocation hull detail anchor tables for Ancient Sovereign (v2.29.0)
var SOV_BAY_EMITTERS = [
    [-23.5, -129.0, 0.00],
    [ 23.5, -129.0, 0.25],
    [-23.5, -175.0, 0.50],
    [ 23.5, -175.0, 0.75]
];
var SOV_DETAIL_VENTS = [
    [ 39.5,   58.2,  8.5, 0.0, 1], // Starboard Command Bridge viewport glow
    [ 28.5,  104.5, 11.0, 0.8, 0], // Starboard Rail-Breech capacitor bank
    [-68.0,  -43.0, 10.0, 1.6, 0], // Port Mid-Hull cooling cheek
    [ 68.0,  -43.0, 10.0, 1.6, 0], // Starboard Mid-Hull cooling cheek
    [-49.0, -130.0, 10.5, 2.4, 0], // Port Upper Stern flank louver
    [ 49.0, -130.0, 10.5, 2.4, 0], // Starboard Upper Stern flank louver
    [  0.0, -206.0, 12.5, 3.1, 0]  // Central Aft Transom reactor exhaust
];
var SOV_SHIELD_NODES = [
    [-34.0,  185.0, 0.0],
    [ 28.5,  104.5, 1.1],
    [-68.0,  -43.0, 2.2],
    [ 68.0,  -43.0, 3.3],
    [-49.0, -130.0, 4.4],
    [ 49.0, -130.0, 5.5]
];
var SOV_WAKE_TIPS = [
    [-21.2,  234.5, 1.00], // Razor Port Bow Lance tip
    [-136.5, -60.2, 0.82], // Port Outer Wingtip antenna
    [ 137.0, -60.0, 0.82]  // Starboard Outer Wingtip antenna
];

// --- Ancient Sovereign Endgame Boss Dreadnought UnitType ---
function drawSovereignHullLife(unit, rot, t, scale, hoverBreath, gravX, gravY, s) {
            // 1b. Idle Hull Life — Cascading Breathing Louver Vents, Bow Truss Conduits, Starboard Rail Core & Wingtip Strobes!
            var aftVentPulse = 0.48 + 0.52 * (0.5 + 0.5 * Mathf.sin(t * 0.068));
            var fwdVentPulse = 0.48 + 0.52 * (0.5 + 0.5 * Mathf.sin(t * 0.068 - 1.15));
            var wingNodePulse = 0.45 + 0.55 * (0.5 + 0.5 * Mathf.sin(t * 0.068 - 2.1));

            Draw.z(Layer.flyingUnit + 0.035);
            Draw.blend(Blending.additive);

            // Aft diagonal louver vents (+/-38.0, -86.0) & Forward main louver vents (+/-41.5, +16.0)
            for (var vSide = -1; vSide <= 1; vSide += 2) {
                var avx = unit.x + Angles.trnsx(rot, vSide * 38.0, -86.0);
                var avy = unit.y + Angles.trnsy(rot, vSide * 38.0, -86.0);
                Tmp.c2.set(COL_ANCIENT_GOLD);
                Tmp.c2.a = (0.24 + 0.28 * aftVentPulse) * scale;
                Fill.light(avx, avy, 14, (13.5 + 3.5 * aftVentPulse) * scale, Tmp.c2, Color.clear);
                Draw.color(Color.white, (0.25 + 0.35 * aftVentPulse) * scale);
                Lines.stroke(1.4 * scale);
                Lines.lineAngleCenter(avx, avy, unit.rotation + vSide * 42, 11.0 * scale);

                var fvx = unit.x + Angles.trnsx(rot, vSide * 41.5, 16.0);
                var fvy = unit.y + Angles.trnsy(rot, vSide * 41.5, 16.0);
                Tmp.c2.set(COL_ANCIENT_ORANGE);
                Tmp.c2.a = (0.26 + 0.30 * fwdVentPulse) * scale;
                Fill.light(fvx, fvy, 14, (15.0 + 4.0 * fwdVentPulse) * scale, Tmp.c2, Color.clear);
                Draw.color(COL_ANCIENT_GOLD, (0.34 + 0.36 * fwdVentPulse) * scale);
                Lines.stroke(1.6 * scale);
                Lines.lineAngleCenter(fvx, fvy, unit.rotation, 16.0 * scale);

                // Outrigger mid-wing glowing power slits (+/-99.0, -16.2)
                var wnx = unit.x + Angles.trnsx(rot, vSide * 99.1, -16.2);
                var wny = unit.y + Angles.trnsy(rot, vSide * 99.1, -16.2);
                Tmp.c2.set(COL_ANCIENT_GOLD);
                Tmp.c2.a = (0.28 + 0.34 * wingNodePulse) * scale;
                Fill.light(wnx, wny, 12, (8.5 + 2.5 * wingNodePulse) * scale, Tmp.c2, Color.clear);
                Draw.color(Color.white, (0.40 + 0.45 * wingNodePulse) * scale);
                Fill.circle(wnx, wny, (1.2 + 0.7 * wingNodePulse) * scale);
            }

            // Port Bow Lance conduit vent (-36.2, +121.0)
            var pbx = unit.x + Angles.trnsx(rot, -36.2, 121.0);
            var pby = unit.y + Angles.trnsy(rot, -36.2, 121.0);
            Tmp.c2.set(COL_ANCIENT_ORANGE);
            Tmp.c2.a = (0.28 + 0.32 * wingNodePulse) * scale;
            Fill.light(pbx, pby, 12, (10.0 + 3.0 * wingNodePulse) * scale, Tmp.c2, Color.clear);

            // Exposed Diagonal Bow Truss Conduit Pulses connecting Port Lance <-> Starboard Hull
            Draw.z(Layer.flyingUnit + 0.05);
            var trussPairs = [
                [-12.0, 114.0, 14.0, 99.0, 0.0],
                [-12.0, 72.0, 14.0, 87.0, 0.5]
            ];
            for (var ti = 0; ti < trussPairs.length; ti++) {
                var tp = trussPairs[ti];
                var x1 = unit.x + Angles.trnsx(rot, tp[0], tp[1]);
                var y1 = unit.y + Angles.trnsy(rot, tp[0], tp[1]);
                var x2 = unit.x + Angles.trnsx(rot, tp[2], tp[3]);
                var y2 = unit.y + Angles.trnsy(rot, tp[2], tp[3]);
                var trProg = ((t * 0.018 + tp[4]) % 1.0);
                var trPing = trProg < 0.5 ? (trProg * 2.0) : (2.0 - trProg * 2.0);
                var tpx = Mathf.lerp(x1, x2, trPing);
                var tpy = Mathf.lerp(y1, y2, trPing);
                Draw.color(COL_ANCIENT_GOLD, 0.24 * scale);
                Lines.stroke(1.4 * scale);
                Lines.line(x1, y1, x2, y2);
                Tmp.c2.set(COL_ANCIENT_GOLD);
                Tmp.c2.a = 0.52 * scale;
                Fill.light(tpx, tpy, 10, 7.5 * scale, Tmp.c2, Color.clear);
                Draw.color(Color.white, 0.85 * scale);
                Fill.poly(tpx, tpy, 4, 2.0 * scale, unit.rotation + 45);
            }

            // Starboard Forked Twin-Rail Prow Cannon Idle Containment Core (x = +38.5, y = 132..168)
            var railOsc = 0.5 + 0.5 * Mathf.sin(t * 0.044);
            var railY = 133.0 + 33.0 * railOsc;
            var rcx = unit.x + Angles.trnsx(rot, 38.5, railY);
            var rcy = unit.y + Angles.trnsy(rot, 38.5, railY);
            var rBaseX = unit.x + Angles.trnsx(rot, 38.5, 132.0);
            var rBaseY = unit.y + Angles.trnsy(rot, 38.5, 132.0);
            var rTipX = unit.x + Angles.trnsx(rot, 38.5, 168.0);
            var rTipY = unit.y + Angles.trnsy(rot, 38.5, 168.0);
            Draw.color(COL_ANCIENT_GOLD, (0.28 + 0.22 * railOsc) * scale);
            Lines.stroke(2.0 * scale);
            Lines.line(rBaseX, rBaseY, rTipX, rTipY);
            Tmp.c2.set(COL_ANCIENT_GOLD);
            Tmp.c2.a = (0.48 + 0.28 * railOsc) * scale;
            Fill.light(rcx, rcy, 12, (9.5 + 3.5 * railOsc) * scale, Tmp.c2, Color.clear);
            Draw.color(Color.white, 0.90 * scale);
            Fill.poly(rcx, rcy, 4, (2.2 + 0.9 * railOsc) * scale, unit.rotation + 45);
            // Periodic tiny containment spark bridging the forked starboard barrel tips
            if (Math.sin(t * 0.17 + unit.id) > 0.72) {
                var rpLx = unit.x + Angles.trnsx(rot, 33.5, 164.0);
                var rpLy = unit.y + Angles.trnsy(rot, 33.5, 164.0);
                var rpRx = unit.x + Angles.trnsx(rot, 43.5, 164.0);
                var rpRy = unit.y + Angles.trnsy(rot, 43.5, 164.0);
                var midJitter = Mathf.sin(t * 1.9) * 2.2;
                var rmX = (rpLx + rpRx) * 0.5 + Angles.trnsx(rot, 0, midJitter);
                var rmY = (rpLy + rpRy) * 0.5 + Angles.trnsy(rot, 0, midJitter);
                Draw.color(COL_ANCIENT_GOLD, 0.85 * scale);
                Lines.stroke(1.5 * scale);
                Lines.line(rpLx, rpLy, rmX, rmY);
                Lines.line(rmX, rmY, rpRx, rpRy);
                Draw.color(Color.white, 0.92 * scale);
                Lines.stroke(0.65 * scale);
                Lines.line(rpLx, rpLy, rmX, rmY);
                Lines.line(rmX, rmY, rpRx, rpRy);
            }

            // Wingtip Antenna Double-Pulse Navigation Strobes & Silhouette Marker Lights
            Draw.z(Layer.flyingUnit + 0.07);
            var strobeCycle = ((t + (unit.id % 29) * 11) % 150) / 150.0;
            var strobeInt = 0;
            if (strobeCycle < 0.07) {
                strobeInt = Math.sin((strobeCycle / 0.07) * Math.PI);
            } else if (strobeCycle >= 0.11 && strobeCycle < 0.18) {
                strobeInt = Math.sin(((strobeCycle - 0.11) / 0.07) * Math.PI) * 0.88;
            }
            var navPoints = [
                [-136.5, -60.2, 1.0],
                [137.0, -60.0, 1.0],
                [-94.8, 45.5, 0.65],
                [92.8, 45.5, 0.65],
                [-21.2, 234.5, 0.75]
            ];
            for (var npi = 0; npi < navPoints.length; npi++) {
                var np = navPoints[npi];
                var npx = unit.x + Angles.trnsx(rot, np[0], np[1]);
                var npy = unit.y + Angles.trnsy(rot, np[0], np[1]);
                var isPrimary = npi < 2;
                var nInt = isPrimary ? strobeInt : (0.35 + 0.65 * Math.max(0, Math.sin(t * 0.055 + npi * 1.4)));
                var nWt = np[2];
                // Subtle always-on pilot dot
                Draw.color(COL_ANCIENT_GOLD, (0.32 + 0.58 * nInt) * nWt * scale);
                Fill.circle(npx, npy, (1.1 + 1.5 * nInt) * nWt * scale);
                if (nInt > 0.05) {
                    Tmp.c2.set(COL_ANCIENT_GOLD);
                    Tmp.c2.a = 0.52 * nInt * nWt * scale;
                    Fill.light(npx, npy, 12, (6.0 + 11.0 * nInt) * nWt * scale, Tmp.c2, Color.clear);
                    Draw.color(Color.white, 0.92 * nInt * nWt * scale);
                    Fill.circle(npx, npy, (0.9 + 1.1 * nInt) * nWt * scale);
                    if (isPrimary) {
                        Draw.color(COL_ANCIENT_GOLD, 0.60 * nInt * scale);
                        Lines.stroke(1.1 * nInt * scale);
                        Lines.circle(npx, npy, (2.5 + 8.5 * (1.0 - nInt * 0.45)) * scale);
                    }
                }
            }

            // Dormant / Idle Central Citadel Segmented Grav-Halo around (0, -40.25) — always alive even at 0 hits!
            var idleHaloCol = s.frenzy ? COL_CRIMSON : COL_ANCIENT_GOLD;
            var idleHaloR = (55.5 + 2.2 * hoverBreath) * scale;
            Draw.z(Layer.flyingUnit + 0.045);
            for (var hi = 0; hi < 4; hi++) {
                var hBase = t * 0.34 + hi * 90;
                var segSteps = 6;
                var arcSpan = 42;
                Draw.color(idleHaloCol, (0.28 + 0.16 * hoverBreath) * scale);
                Lines.stroke(1.5 * scale);
                var prevX = gravX + Angles.trnsx(hBase, idleHaloR);
                var prevY = gravY + Angles.trnsy(hBase, idleHaloR);
                for (var hs = 1; hs <= segSteps; hs++) {
                    var ha = hBase + (arcSpan * hs / segSteps);
                    var curX = gravX + Angles.trnsx(ha, idleHaloR);
                    var curY = gravY + Angles.trnsy(ha, idleHaloR);
                    Lines.line(prevX, prevY, curX, curY);
                    prevX = curX;
                    prevY = curY;
                }
                // Orbiting micro-chevron marker opposite rotation
                var tickAng = -t * 0.52 + hi * 90 + 45;
                var tkx = gravX + Angles.trnsx(tickAng, idleHaloR + 4.5 * scale);
                var tky = gravY + Angles.trnsy(tickAng, idleHaloR + 4.5 * scale);
                Draw.color(Color.white, (0.38 + 0.25 * hoverBreath) * scale);
                Drawf.tri(tkx, tky, 2.2 * scale, 5.2 * scale, tickAng + 180);
            }
            Draw.blend();

}

function drawSovereignShipboardDetails(unit, st, s, rot, t, scale, hoverBreath, spdRoot, ex, ey, rad, isRogue, paused) {
            // 1c. v2.29.0 Live Shipboard Details — Singularity Bay Containment Tethers, Port Lance Conduit,
            //     Command Bridge 3D Holographic Astrolabe, Dynamic Turning RCS Thrusters, Slipstream Ribbons & Shield Nodes!
            var combatHeat = (unit.isShooting ? 0.55 : 0.0) + Mathf.clamp((s.tier - 1) * 0.16, 0, 0.55) + ((isRogue || s.frenzy) ? 0.45 : 0.0);
            var detHotCol = (isRogue || s.frenzy) ? COL_CRIMSON : COL_ANCIENT_GOLD;
            var detSubCol = (isRogue || s.frenzy) ? COL_LOCKON : COL_VOID_BRIGHT;

            // (A) 4 Aft Singularity Bay Magnetic Containment Emitters & Field-Lock Tethers -> 3D Black Hole
            Draw.z(Layer.flyingUnit + 0.052);
            Draw.blend(Blending.additive);
            for (var bi = 0; bi < SOV_BAY_EMITTERS.length; bi++) {
                var be = SOV_BAY_EMITTERS[bi];
                var bex = unit.x + Angles.trnsx(rot, be[0], be[1]);
                var bey = unit.y + Angles.trnsy(rot, be[0], be[1]);
                var toHoleAng = Angles.angle(bex, bey, ex, ey);
                var toHoleDst = Mathf.dst(bex, bey, ex, ey);
                var lockDst = Math.max(4.0, toHoleDst - rad * 1.04);
                var endX = bex + Angles.trnsx(toHoleAng, lockDst);
                var endY = bey + Angles.trnsy(toHoleAng, lockDst);
                var bPulse = 0.55 + 0.45 * Mathf.sin(t * 0.085 + be[2] * 6.283);

                // Emitter lens flare
                Tmp.c2.set(detHotCol);
                Tmp.c2.a = (0.34 + 0.24 * bPulse) * scale;
                Fill.light(bex, bey, 10, (7.5 + 2.5 * bPulse) * scale, Tmp.c2, Color.clear);
                Draw.color(Color.white, (0.62 + 0.30 * bPulse) * scale);
                Fill.circle(bex, bey, (1.1 + 0.45 * bPulse) * scale);

                // Magnetic lock tether beam (outer glow + crisp white core)
                Draw.color(detHotCol, (0.28 + 0.24 * bPulse + combatHeat * 0.14) * scale);
                Lines.stroke((2.1 + 0.7 * bPulse) * scale);
                Lines.line(bex, bey, endX, endY);
                Draw.color(Color.white, (0.45 + 0.32 * bPulse) * scale);
                Lines.stroke(0.75 * scale);
                Lines.line(bex, bey, endX, endY);

                // Traveling containment pulse riding inward toward the 3D event horizon
                var tProg = ((t * (0.028 + combatHeat * 0.014) + be[2]) % 1.0);
                var pxT = Mathf.lerp(bex, endX, tProg);
                var pyT = Mathf.lerp(bey, endY, tProg);
                var tEnv = Math.sin(tProg * Math.PI);
                Draw.color(Color.white, detHotCol, 0.35);
                Draw.alpha(tEnv * 0.85 * scale);
                Fill.poly(pxT, pyT, 4, (1.8 + 0.7 * tEnv) * scale, toHoleAng + 45);
            }

            // (B) Combat-Reactive Detail Vent & Bridge Viewport Overdrive + Port Bow Lance Energy Vein
            Draw.z(Layer.flyingUnit + 0.048);
            for (var dvi = 0; dvi < SOV_DETAIL_VENTS.length; dvi++) {
                var dv = SOV_DETAIL_VENTS[dvi];
                var dvx = unit.x + Angles.trnsx(rot, dv[0], dv[1]);
                var dvy = unit.y + Angles.trnsy(rot, dv[0], dv[1]);
                var dvWave = 0.5 + 0.5 * Mathf.sin(t * (0.062 + combatHeat * 0.035) - dv[3]);
                var dvAlpha = Mathf.clamp((0.22 + 0.24 * dvWave + combatHeat * 0.20) * scale, 0, 0.85);
                Tmp.c2.set(dv[4] === 1 ? detHotCol : ((isRogue || s.frenzy) ? COL_CRIMSON : COL_ANCIENT_ORANGE));
                Tmp.c2.a = dvAlpha;
                Fill.light(dvx, dvy, 12, (dv[2] + (2.5 + combatHeat * 3.0) * dvWave) * scale, Tmp.c2, Color.clear);
                if (combatHeat > 0.25) {
                    Draw.color(Color.white, Mathf.clamp(combatHeat * 0.42 * dvWave * scale, 0, 0.65));
                    Fill.circle(dvx, dvy, (1.1 + 0.9 * dvWave) * scale);
                }
            }

            // Port Bow Lance Blade Energy Vein (-34.0, 185.0) -> (-26.5, 215.0)
            var lv1x = unit.x + Angles.trnsx(rot, -34.0, 185.0);
            var lv1y = unit.y + Angles.trnsy(rot, -34.0, 185.0);
            var lv2x = unit.x + Angles.trnsx(rot, -26.5, 215.0);
            var lv2y = unit.y + Angles.trnsy(rot, -26.5, 215.0);
            var lvProg = ((t * (0.024 + combatHeat * 0.022)) % 1.0);
            var lvEnv = Math.sin(lvProg * Math.PI);
            var lvx = Mathf.lerp(lv1x, lv2x, lvProg);
            var lvy = Mathf.lerp(lv1y, lv2y, lvProg);
            Draw.color(detHotCol, (0.28 + 0.24 * hoverBreath + combatHeat * 0.22) * scale);
            Lines.stroke((1.5 + combatHeat * 0.6) * scale);
            Lines.line(lv1x, lv1y, lv2x, lv2y);
            Tmp.c2.set(detHotCol);
            Tmp.c2.a = (0.55 * lvEnv) * scale;
            Fill.light(lvx, lvy, 10, (6.8 + 2.5 * combatHeat) * scale, Tmp.c2, Color.clear);
            Draw.color(Color.white, 0.92 * lvEnv * scale);
            Fill.poly(lvx, lvy, 4, (1.8 + 0.7 * combatHeat) * scale, unit.rotation + 45);

            // (C) Starboard Command Bridge 3D-Tilted Holographic Pre-Serpulo Astrolabe / Tactical Sweep
            Draw.z(Layer.flyingUnit + 0.072);
            var brX = unit.x + Angles.trnsx(rot, 39.5, 62.0);
            var brY = unit.y + Angles.trnsy(rot, 39.5, 62.0);
            if (typeof draw3DRing === "function") {
                draw3DRing(brX, brY, (9.4 + 0.6 * hoverBreath) * scale, 18, 1.08, 0.16 * Math.sin(t * 0.021), t * 0.026, 220, 4.0 * scale, 1.15 * scale, detHotCol, detSubCol, (0.48 + 0.16 * hoverBreath) * scale, 3, 0);
            }
            // Sweeping radar scan hand + micro holographic target ping
            var scanAng = unit.rotation + t * 1.45;
            Draw.color(detHotCol, 0.48 * scale);
            Lines.stroke(0.95 * scale);
            Lines.lineAngle(brX, brY, scanAng, 8.2 * scale);
            Draw.color(Color.white, 0.72 * scale);
            Fill.circle(brX, brY, 1.0 * scale);
            var blipPhase = ((t * 0.016) % 1.0);
            if (blipPhase < 0.55) {
                var bFade = Math.sin((blipPhase / 0.55) * Math.PI);
                var bAng = unit.rotation + 55 + Math.floor(t / 62) * 73;
                var bpx = brX + Angles.trnsx(bAng, 5.4 * scale);
                var bpy = brY + Angles.trnsy(bAng, 5.4 * scale);
                Draw.color(Color.white, bFade * 0.85 * scale);
                Fill.poly(bpx, bpy, 4, 1.35 * scale, bAng + 45);
            }

            // (D) Dynamic Turning RCS Attitude-Control Thrusters (real aerospace torque couple!)
            var angVel = 0;
            if (st != null) {
                if (st.lastSovRot != null && !paused) {
                    var dRot = Mathf.mod((unit.rotation - st.lastSovRot) + 180, 360) - 180;
                    if (isFinite(dRot)) {
                        st.sovAngVel = Mathf.lerp(st.sovAngVel || 0, dRot, 0.28);
                    }
                }
                st.lastSovRot = unit.rotation;
                angVel = st.sovAngVel || 0;
            }
            var turnMag = Mathf.clamp(Math.abs(angVel) / 0.34, 0, 1);
            if (turnMag > 0.08) {
                var turnLeft = angVel > 0;
                // Turning LEFT (CCW): Starboard bow fires right (-90) + Port stern winglet fires left (+90)
                // Turning RIGHT (CW): Port bow lance fires left (+90) + Starboard stern winglet fires right (-90)
                var bowLx = turnLeft ? 54.0 : -40.5;
                var bowLy = turnLeft ? 102.0 : 192.0;
                var bowDir = unit.rotation + (turnLeft ? -90 : 90);
                var stnLx = turnLeft ? -88.0 : 88.0;
                var stnLy = -162.0;
                var stnDir = unit.rotation + (turnLeft ? 90 : -90);
                var rcsLen = (11.0 + 16.0 * turnMag + Mathf.absin(t, 1.4, 3.0)) * scale;
                var rcsWid = (2.8 + 1.8 * turnMag) * scale;
                var rcsAl = (0.38 + 0.56 * turnMag) * scale;
                Draw.z(Layer.flyingUnit + 0.042);
                for (var ri = 0; ri < 2; ri++) {
                    var rx0 = unit.x + Angles.trnsx(rot, ri === 0 ? bowLx : stnLx, ri === 0 ? bowLy : stnLy);
                    var ry0 = unit.y + Angles.trnsy(rot, ri === 0 ? bowLx : stnLx, ri === 0 ? bowLy : stnLy);
                    var rDir = ri === 0 ? bowDir : stnDir;
                    Tmp.c2.set(detHotCol);
                    Tmp.c2.a = 0.42 * rcsAl;
                    Fill.light(rx0, ry0, 10, (9.0 + 5.0 * turnMag) * scale, Tmp.c2, Color.clear);
                    Draw.color(detSubCol, 0.42 * rcsAl);
                    Drawf.tri(rx0, ry0, rcsWid * 1.25, rcsLen * 1.12, rDir);
                    Draw.color(detHotCol, 0.84 * rcsAl);
                    Drawf.tri(rx0, ry0, rcsWid * 0.85, rcsLen, rDir);
                    Draw.color(Color.white, 0.94 * rcsAl);
                    Drawf.tri(rx0, ry0, rcsWid * 0.40, rcsLen * 0.62, rDir);
                }
            }

            // (E) High-Speed Gravitic Bow & Wingtip Slipstream Ribbons + Adaptive Shield Perimeter Emitter Nodes
            if (spdRoot > 0.12) {
                var wakeFactor = Mathf.clamp((spdRoot - 0.12) / 0.88, 0, 1);
                var velAng = unit.vel.angle() + 180;
                Draw.z(Layer.flyingUnit + 0.032);
                for (var wi = 0; wi < SOV_WAKE_TIPS.length; wi++) {
                    var wt = SOV_WAKE_TIPS[wi];
                    var wx0 = unit.x + Angles.trnsx(rot, wt[0], wt[1]);
                    var wy0 = unit.y + Angles.trnsy(rot, wt[0], wt[1]);
                    var wLen = (18.0 + 34.0 * wakeFactor + Mathf.absin(t + wi * 1.9, 2.5, 4.5)) * wt[2] * scale;
                    var wWid = (1.6 + 1.6 * wakeFactor) * wt[2] * scale;
                    Draw.color(detSubCol, 0.24 * wakeFactor * scale);
                    Drawf.tri(wx0, wy0, wWid * 1.6, wLen * 1.15, velAng);
                    Draw.color(detHotCol, 0.36 * wakeFactor * scale);
                    Drawf.tri(wx0, wy0, wWid, wLen, velAng);
                    Draw.color(Color.white, 0.48 * wakeFactor * scale);
                    Drawf.tri(wx0, wy0, wWid * 0.42, wLen * 0.52, velAng);
                }
            }

            if (unit.shield > 50) {
                var shAlpha = Mathf.clamp(unit.shield / 14000.0, 0.22, 1.0) * scale;
                Draw.z(Layer.flyingUnit + 0.068);
                for (var si = 0; si < SOV_SHIELD_NODES.length; si++) {
                    var sn = SOV_SHIELD_NODES[si];
                    var snx = unit.x + Angles.trnsx(rot, sn[0], sn[1]);
                    var sny = unit.y + Angles.trnsy(rot, sn[0], sn[1]);
                    var snP = 0.45 + 0.55 * Mathf.sin(t * 0.075 + sn[2]);
                    Draw.color(detHotCol, 0.36 * snP * shAlpha);
                    Lines.stroke(0.95 * scale);
                    Lines.poly(snx, sny, 6, (4.0 + 1.6 * snP) * scale, unit.rotation + t * 0.45 * (si % 2 === 0 ? 1 : -1));
                    Draw.color(Color.white, 0.55 * snP * shAlpha);
                    Fill.poly(snx, sny, 4, (1.1 + 0.45 * snP) * scale, unit.rotation + 45);
                }
            }
            Draw.blend();

}

var ancientSovereign = extend(UnitType, "ancient-sovereign", {
    draw: function(unit) {
        this.super$draw(unit);

        if (unit == null || unit.dead) return;
        var isRogue = isRogueSovereign(unit);
        var st = getTurretState(unit);
        var s = computeScalingStats(st, unit);
        var rot = unit.rotation - 90;
        var t = Time.time;
        var scale = unit.elevation;
        var activeCol = (isRogue || s.frenzy) ? COL_CRIMSON : s.glowColor;
        var paused = Vars.state.isPaused();

        // 0. 3-Bank Recessed Ancient Singularity Thrusters (Nucleoid-grade additive Fill.light manifolds + sculpted plumes + Trails!)
        if (scale > 0.01) {
            var maxSpd = Math.max(0.05, this.speed);
            var spdFrac = Mathf.clamp(unit.vel.len2() / (maxSpd * maxSpd), 0, 1);
            var spdRoot = Math.sqrt(spdFrac);
            var idleFactor = 1.0 - spdRoot * 0.75;
            var hoverBreath = 0.5 + 0.5 * Mathf.sin(t * 0.048 + (unit.id % 37) * 0.7);
            var throttle = (0.62 + 0.38 * spdRoot + (hoverBreath - 0.5) * 0.075 * idleFactor) * scale * ((isRogue || s.frenzy) ? 1.14 : 1.0);
            var alphaBoost = (0.68 + 0.32 * spdRoot + (hoverBreath - 0.5) * 0.08 * idleFactor) * scale;
            var backAng = unit.rotation + 180;
            var engLayer = Layer.flyingUnitLow - 0.015;

            // Subtle Low-Frequency Gravitational Engine Hum when the camera hovers near/over the Sovereign (real CC0 audio!)
            if (!paused && !Vars.headless && scale > 0.05 && sovereignGravHumSfx !== Sounds.none &&
                Core.camera != null && Core.camera.position != null &&
                Vars.control != null && Vars.control.sound != null) {
                var camDst = Mathf.dst(Core.camera.position.x, Core.camera.position.y, unit.x, unit.y);
                if (camDst < 660) {
                    var prox = Interp.pow2Out.apply(Mathf.clamp(1.0 - camDst / 660.0, 0, 1));
                    var actBoost = 1.0 + 0.34 * spdRoot + (unit.isShooting ? 0.24 : 0.0) + (isRogue ? 0.14 : 0.0);
                    var humVol = Math.min(0.62, 0.42 * prox * actBoost * scale);
                    if (humVol > 0.015) {
                        try { Vars.control.sound.loop(sovereignGravHumSfx, unit, humVol); } catch (humErr) {}
                    }
                }
            }

            // Helper: Nucleoid AncientEngine-style smooth additive radial plasma bloom
            var drawBloom = function(bx, by, rad, col, alpha, phase) {
                if (rad < 0.5 || alpha <= 0.01) return;
                var pulseR = rad * (0.94 + Mathf.absin(t + phase, 0.85, 0.24));
                var pulseA = Mathf.clamp(alpha * (0.88 + Mathf.absin(t * 1.25 - phase, 0.85, 0.14)), 0, 1);
                var verts = Lines.circleVertices(pulseR);
                Draw.blend(Blending.additive);
                Tmp.c2.set(col);
                Tmp.c2.a = pulseA;
                Fill.light(bx, by, verts, pulseR, Tmp.c2, Color.clear);
                Tmp.c1.set(col).lerp(Color.white, 0.55 + Mathf.absin(t * 1.1 + phase, 0.95, 0.25));
                Tmp.c1.a = pulseA * 0.52;
                Fill.light(bx, by, verts, pulseR * 0.58, Tmp.c1, Color.clear);
                Draw.blend();
            };

            // Subtle Antigrav Hover Downwash Field underneath the central octagonal citadel (idle breathing grav-field!)
            var gravX = unit.x + Angles.trnsx(rot, 0, -40.25);
            var gravY = unit.y + Angles.trnsy(rot, 0, -40.25);
            Draw.z(engLayer - 0.008);
            Draw.blend(Blending.additive);
            Tmp.c2.set((isRogue || s.frenzy) ? COL_CRIMSON : COL_ANCIENT_GOLD);
            Tmp.c2.a = (isRogue ? (0.20 + 0.14 * hoverBreath) : (0.10 + 0.09 * hoverBreath)) * scale * (isRogue ? 1.0 : idleFactor);
            Fill.light(gravX, gravY, 24, (isRogue ? (105 + 18 * hoverBreath) : (74 + 14 * hoverBreath)) * scale, Tmp.c2, Color.clear);
            var gravRipple = ((t * 0.0085 + (unit.id % 17) * 0.11) % 1.0);
            var gravOut = 1.0 - gravRipple;
            Draw.color(isRogue ? COL_CRIMSON : COL_ANCIENT_GOLD, isRogue ? COL_LOCKON : COL_VOID_BRIGHT, gravRipple);
            Draw.alpha(gravOut * gravOut * (isRogue ? 0.44 : 0.26) * scale * (isRogue ? 1.0 : idleFactor));
            Lines.stroke((isRogue ? 2.2 : 1.4) * gravOut * scale);
            Lines.poly(gravX, gravY, 8, (32 + 64 * Interp.pow2Out.apply(gravRipple)) * scale, unit.rotation + 22.5 + t * 0.12);
            Draw.blend();

            // Rogue Corrupted Sovereign visual overlay: crimson glitch arcs & tilted 3D crimson containment ring
            if (isRogue) {
                Draw.z(Layer.flyingUnit + 0.06);
                Draw.blend(Blending.additive);
                if (typeof draw3DRing === "function") {
                    draw3DRing(gravX, gravY, 138 * scale, 26, 1.04, 0.24 * Math.sin(t * 0.025), t * 0.022, 460, 12 * scale, 2.8 * scale, COL_CRIMSON, COL_VOID_DARK, 0.78 * scale, 4, 0);
                }
                var cSeed = Math.floor(t / 3) * 29 + unit.id * 11;
                if (typeof drawBeaconPylonArc === "function") {
                    var bowLX = unit.x + Angles.trnsx(rot, -34, 118);
                    var bowLY = unit.y + Angles.trnsy(rot, -34, 118);
                    var bowRX = unit.x + Angles.trnsx(rot,  30, 108);
                    var bowRY = unit.y + Angles.trnsy(rot,  30, 108);
                    drawBeaconPylonArc(bowLX, bowLY, bowRX, bowRY, cSeed, COL_CRIMSON, 0.72 * scale, 2.1 * scale);
                    var wLX = unit.x + Angles.trnsx(rot, -96, -34);
                    var wLY = unit.y + Angles.trnsy(rot, -96, -34);
                    var wRX = unit.x + Angles.trnsx(rot,  96, -34);
                    var wRY = unit.y + Angles.trnsy(rot,  96, -34);
                    if ((Math.floor(t / 6) % 2) === 0) {
                        drawBeaconPylonArc(wLX, wLY, gravX, gravY, cSeed + 41, COL_LOCKON, 0.56 * scale, 1.7 * scale);
                    } else {
                        drawBeaconPylonArc(wRX, wRY, gravX, gravY, cSeed + 83, COL_LOCKON, 0.56 * scale, 1.7 * scale);
                    }
                }
                Draw.blend();
            }

            // Draw smooth moving thruster slipstream Trail ribbons underneath the hull
            var trSet = sovereignTrails[String(unit.id)];
            if (trSet) {
                Draw.z(engLayer - 0.002);
                var trAlpha = Mathf.clamp(spdFrac * 1.6, 0, 1);
                if (trAlpha > 0.02) {
                    Tmp.c1.set(COL_ANCIENT_GOLD);
                    Tmp.c1.a = 0.42 * trAlpha;
                    Tmp.c2.set(COL_VOID_BRIGHT);
                    Tmp.c2.a = 0.34 * trAlpha;
                    trSet.prongL.draw(Tmp.c1, 6.2 * scale);
                    trSet.prongR.draw(Tmp.c1, 6.2 * scale);
                    trSet.center.draw(Tmp.c1, 8.5 * scale);
                    trSet.nacelleL.draw(Tmp.c2, 3.8 * scale);
                    trSet.nacelleR.draw(Tmp.c2, 3.8 * scale);
                }
            }

            Draw.z(engLayer);

            // Bank A: Central Recessed Plasma Exhaust Manifold (-18 to +18 at y = -219.5) — Nucleoid continuous glow bar!
            for (var mi = -18; mi <= 18; mi += 4.5) {
                var mx = unit.x + Angles.trnsx(rot, mi, -219.5);
                var my = unit.y + Angles.trnsy(rot, mi, -219.5);
                drawBloom(mx, my, 6.2 * throttle, COL_ANCIENT_GOLD, 0.76 * alphaBoost, mi * 0.13);
            }
            for (var mh = -12; mh <= 12; mh += 12) {
                var hx = unit.x + Angles.trnsx(rot, mh, -221.5);
                var hy = unit.y + Angles.trnsy(rot, mh, -221.5);
                drawBloom(hx, hy, 22.0 * throttle, COL_ANCIENT_GOLD, 0.36 * alphaBoost, mh * 0.21);
            }
            // Central sculpted plasma jet + thin dark singularity slipstream core
            var cx = unit.x + Angles.trnsx(rot, 0, -219.0);
            var cy = unit.y + Angles.trnsy(rot, 0, -219.0);
            var cLen = (26 + 26 * spdRoot + Mathf.absin(t, 2.2, 4.2)) * throttle;
            var cWid = (9.8 + 2.8 * spdRoot) * throttle;
            Draw.blend(Blending.additive);
            Draw.color(COL_VOID_BRIGHT, 0.30 * alphaBoost);
            Drawf.tri(cx, cy, cWid * 1.15, cLen * 1.15, backAng);
            Draw.color(COL_ANCIENT_GOLD, 0.80 * alphaBoost);
            Drawf.tri(cx, cy, cWid * 0.82, cLen, backAng);
            Draw.color(Color.white, 0.94 * alphaBoost);
            Drawf.tri(cx, cy, cWid * 0.42, cLen * 0.66, backAng);
            Draw.blend();
            Draw.color(Color.black, 0.86 * alphaBoost);
            Drawf.tri(cx, cy, cWid * 0.16, cLen * 0.44, backAng);
            Drawf.light(cx, cy, 48 * throttle, COL_ANCIENT_GOLD, 0.62 * alphaBoost);

            // Bank B: Twin Primary Stern Prong Drives (+/-31.5, -229.0) — seated cleanly inside the beveled stern tips!
            for (var side = -1; side <= 1; side += 2) {
                var tx = unit.x + Angles.trnsx(rot, side * 31.5, -229.0);
                var ty = unit.y + Angles.trnsy(rot, side * 31.5, -229.0);
                var ph = side * 1.7;

                // Soft wide additive Ancient bloom halo + hot nozzle bloom core (Nucleoid AncientEngine aesthetic)
                drawBloom(tx, ty, 23.0 * throttle, COL_ANCIENT_GOLD, 0.42 * alphaBoost, ph);
                drawBloom(tx, ty, 8.2 * throttle, Color.white, 0.78 * alphaBoost, ph + 0.9);

                // Layered tapered plasma jet (tucked neatly within the 12 wu nozzle width — zero corner overhang!)
                var jLen = (28 + 32 * spdRoot + Mathf.absin(t + ph, 2.0, 4.5)) * throttle;
                var jWid = (6.6 + 2.2 * spdRoot) * throttle;
                Draw.blend(Blending.additive);
                Draw.color(COL_VOID_BRIGHT, 0.36 * alphaBoost);
                Drawf.tri(tx, ty, jWid * 1.28, jLen * 1.18, backAng);
                Draw.color(COL_ANCIENT_GOLD, 0.88 * alphaBoost);
                Drawf.tri(tx, ty, jWid * 0.90, jLen, backAng);
                Draw.color(Color.white, 0.96 * alphaBoost);
                Drawf.tri(tx, ty, jWid * 0.46, jLen * 0.64, backAng);
                Draw.blend();
                Draw.color(Color.black, 0.88 * alphaBoost);
                Drawf.tri(tx, ty, jWid * 0.17, jLen * 0.42, backAng);

                // Traveling exhaust shock-diamond pulsing aft along the plasma jet
                var shockProg = ((t * (0.042 + spdRoot * 0.048) + (side > 0 ? 0.5 : 0)) % 1.0);
                var sDist = 4.5 + shockProg * jLen * 0.60;
                var sx = tx + Angles.trnsx(backAng, sDist);
                var sy = ty + Angles.trnsy(backAng, sDist);
                var sAlpha = (1.0 - shockProg) * 0.75 * alphaBoost;
                if (sAlpha > 0.05) {
                    Draw.color(Color.white, COL_ANCIENT_GOLD, shockProg);
                    Draw.alpha(sAlpha);
                    Lines.stroke(1.25 * (1.0 - shockProg * 0.5));
                    Lines.poly(sx, sy, 4, (2.2 + 3.0 * (1.0 - shockProg)) * throttle, unit.rotation + 45);
                }

                Drawf.light(tx, ty, 44 * throttle, COL_ANCIENT_GOLD, 0.58 * alphaBoost);

                if (!Vars.headless && spdFrac > 0.04 && Mathf.chanceDelta(0.24)) {
                    warpWakeFx.at(tx + Mathf.range(3.0), ty + Mathf.range(3.0), backAng, COL_ANCIENT_GOLD);
                }
            }

            // Bank C: Twin Recessed Outer Wing-Nacelle Vernier Thrusters (+/-53.5, -213.5)
            for (var nSide = -1; nSide <= 1; nSide += 2) {
                var nx = unit.x + Angles.trnsx(rot, nSide * 53.5, -213.5);
                var ny = unit.y + Angles.trnsy(rot, nSide * 53.5, -213.5);
                var nPh = nSide * 2.9;

                drawBloom(nx, ny, 15.5 * throttle, COL_VOID_BRIGHT, 0.34 * alphaBoost, nPh);
                drawBloom(nx, ny, 5.8 * throttle, COL_ANCIENT_GOLD, 0.78 * alphaBoost, nPh + 1.1);

                var nLen = (16 + 21 * spdRoot + Mathf.absin(t + nPh, 1.8, 3.0)) * throttle;
                var nWid = (4.2 + 1.4 * spdRoot) * throttle;
                Draw.blend(Blending.additive);
                Draw.color(COL_VOID_BRIGHT, 0.44 * alphaBoost);
                Drawf.tri(nx, ny, nWid * 1.25, nLen * 1.12, backAng);
                Draw.color(COL_ANCIENT_GOLD, 0.86 * alphaBoost);
                Drawf.tri(nx, ny, nWid * 0.82, nLen, backAng);
                Draw.color(Color.white, 0.94 * alphaBoost);
                Drawf.tri(nx, ny, nWid * 0.38, nLen * 0.60, backAng);
                Draw.blend();
                Drawf.light(nx, ny, 28 * throttle, COL_VOID_BRIGHT, 0.40 * alphaBoost);
            }

            // 1. Pester-Style Black-Hole Singularity Engine in the open octagonal aft bay (0, -151.9)
            var ex = unit.x + Angles.trnsx(rot, 0, -151.9);
            var ey = unit.y + Angles.trnsy(rot, 0, -151.9);
            var rad = (21.7 + Mathf.absin(t, 4.0, 4.2)) * scale;

            drawSingularity(ex, ey, rad, t, activeCol);

            // Live Spine Power Conduit: pulsing energy stream from Aft Singularity Engine -> Dorsal Apex Reaper!
            var spStartX = unit.x + Angles.trnsx(rot, 0, -122.5);
            var spStartY = unit.y + Angles.trnsy(rot, 0, -122.5);
            var spEndX = unit.x + Angles.trnsx(rot, 0, -61.25);
            var spEndY = unit.y + Angles.trnsy(rot, 0, -61.25);
            var pulseAlpha = 0.45 + 0.35 * Mathf.sin(t * (s.frenzy ? 0.4 : 0.16));
            Draw.z(Layer.flyingUnit + 0.06);
            Draw.color(COL_ANCIENT_GOLD, activeCol, Mathf.clamp((s.tier - 1) / 4, 0, 1));
            Draw.alpha(pulseAlpha);
            Lines.stroke(4.2);
            Lines.line(spStartX, spStartY, spEndX, spEndY);
            Draw.color(Color.white, pulseAlpha * 0.9);
            Lines.stroke(1.6);
            Lines.line(spStartX, spStartY, spEndX, spEndY);

            // Traveling energy bead moving along the spine conduit into the Void Core
            var beadProg = ((t * (s.frenzy ? 0.055 : 0.026)) % 1.0);
            var bx = Mathf.lerp(spStartX, spEndX, beadProg);
            var by = Mathf.lerp(spStartY, spEndY, beadProg);
            Draw.color(Color.white, 0.9);
            Fill.poly(bx, by, 4, 3.8 + s.tier * 0.5, unit.rotation + 45);

            drawSovereignHullLife(unit, rot, t, scale, hoverBreath, gravX, gravY, s);
            drawSovereignShipboardDetails(unit, st, s, rot, t, scale, hoverBreath, spdRoot, ex, ey, rad, isRogue, paused);

            // Lightweight Ambient Idle Particle Emitters (Accretion motes into aft Singularity + Vent heat wisps)
            if (!Vars.headless && !paused && st != null) {
                if (st.nextSovAccretion == null || t >= st.nextSovAccretion) {
                    st.nextSovAccretion = t + Mathf.random(10, 18);
                    sovereignAccretionMoteFx.at(ex, ey, Mathf.random(360), Mathf.chance(0.35) ? COL_VOID_BRIGHT : COL_ANCIENT_GOLD);
                }
                if (st.nextSovVent == null || t >= st.nextSovVent) {
                    st.nextSovVent = t + Mathf.random(16, 28);
                    var vIdx = Math.floor(Mathf.random(0, 4));
                    var vCoords = [[-41.5, 16.0], [41.5, 16.0], [-38.0, -86.0], [38.0, -86.0]];
                    var vc = vCoords[vIdx];
                    var wx = unit.x + Angles.trnsx(rot, vc[0], vc[1]) + Mathf.range(2.5);
                    var wy = unit.y + Angles.trnsy(rot, vc[0], vc[1]) + Mathf.range(2.5);
                    sovereignVentWispFx.at(wx, wy, backAng + (vc[0] < 0 ? 25 : -25), vIdx < 2 ? COL_ANCIENT_ORANGE : COL_ANCIENT_GOLD);
                }
            }
        }

        // 2. Live Tier-Evolving Dorsal Aura around the mounted Apex Reaper super-turret (0, -40.25)
        if (s.power > 0 || s.frenzy) {
            var dx = unit.x + Angles.trnsx(rot, 0, -40.25);
            var dy = unit.y + Angles.trnsy(rot, 0, -40.25);
            var intensity = Mathf.clamp(s.power / 400 + 0.35, 0.35, 1.0);

            Draw.z(Layer.effect);
            var ringRad = 59.5 + Mathf.sin(t * 0.08) * 2.6;
            Draw.color(activeCol, intensity * 0.74);
            Lines.stroke(2.2 + intensity * 1.4);
            Lines.poly(dx, dy, 6, ringRad, t * (0.9 + s.tier * 0.35));

            if (s.tier >= 3) {
                var orbCount = s.tier >= 5 ? 6 : (s.tier >= 4 ? 4 : 3);
                var orbDist = (s.tier >= 5 ? 70.0 : 64.5) + Mathf.sin(t * 0.1) * 2.6;
                for (var k = 0; k < orbCount; k++) {
                    var oa = t * (1.8 + s.tier * 0.35) + k * (360 / orbCount);
                    var ox = dx + Angles.trnsx(oa, orbDist);
                    var oy = dy + Angles.trnsy(oa, orbDist);
                    Draw.color(activeCol, 0.92);
                    Drawf.tri(ox, oy, 5.4, s.tier >= 5 ? 15.0 : 12.0, oa + 90);
                    Draw.color(Color.white, 0.85);
                    Fill.circle(ox, oy, 2.5);
                }
            }

            if (s.tier >= 5) {
                Draw.color(COL_APEX_GOLD, COL_CRIMSON, 0.5 + 0.5 * Mathf.sin(t * 0.1));
                Draw.alpha(0.75);
                Lines.stroke(2.6);
                Lines.poly(dx, dy, 8, ringRad + 14.8, -t * 0.9);
            }
        }

        Draw.reset();
    },

    display: function(unit, table) {
        this.super$display(unit, table);
        if (unit == null || table == null) return;
        table.row();
        table.add(new Bar(
            prov(function() {
                var st = getStolenStats(unit);
                var hpK = st.hp >= 1000 ? Strings.fixed(st.hp / 1000, 1) + "k" : Math.round(st.hp);
                return "Kills " + st.kills + " | +" + hpK + " HP | +" + Math.round(st.armor) + " Arm";
            }),
            prov(function() {
                return COL_APEX_GOLD;
            }),
            floatp(function() {
                var st = getStolenStats(unit);
                return Mathf.clamp(st.hp / 300000, 0.04, 1);
            })
        )).growX().height(18).padTop(4);
        table.row();
        table.add(new Bar(
            prov(function() {
                var st = getStolenStats(unit);
                return "+" + Math.round(st.dmgBonus * 100) + "% Dmg | +" + Math.round(st.reloadBonus * 100) + "% Rld | +" + Math.round(st.speedBonus * 100) + "% Spd";
            }),
            prov(function() {
                return COL_VOID_BRIGHT;
            }),
            floatp(function() {
                var st = getStolenStats(unit);
                return Mathf.clamp(st.dmgBonus / 1.5, 0.04, 1);
            })
        )).growX().height(18).padTop(2);
        table.row();
        table.add(new Bar(
            prov(function() {
                var ts = getTurretState(unit);
                var s = computeScalingStats(ts, unit);
                return "T" + s.tier + " | " + s.power + " Hits | Exec " + Math.round(s.executePct * 100) + "%";
            }),
            prov(function() {
                var ts = getTurretState(unit);
                var s = computeScalingStats(ts, unit);
                return s.frenzy ? COL_CRIMSON : s.glowColor;
            }),
            floatp(function() {
                var ts = getTurretState(unit);
                var s = computeScalingStats(ts, unit);
                return Mathf.clamp(s.power / 1000, 0.06, 1);
            })
        )).growX().height(18).padTop(2);
    }
});

// Custom Adaptive Void Aegis + Apex Stat-Steal + Void Singularity Shockwave Pulse UnitEntity!
modRefs.sovereign = ancientSovereign;
ancientSovereign.constructor = prov(function() {
    return extend(UnitEntity, {
        update: function() {
            this.super$update();
            var k = String(this.id);

            // Update smooth native Mindustry Trail ribbons for the 5 recessed stern thruster nozzles
            if (!Vars.headless) {
                var trSet = sovereignTrails[k];
                if (!trSet) {
                    trSet = {
                        center: new Trail(22),
                        prongL: new Trail(28),
                        prongR: new Trail(28),
                        nacelleL: new Trail(18),
                        nacelleR: new Trail(18)
                    };
                    sovereignTrails[k] = trSet;
                }
                var tRot = this.rotation - 90;
                var maxSpd2 = Math.max(0.05, this.type.speed);
                var spdW = Mathf.clamp(Math.sqrt(this.vel.len2()) / maxSpd2, 0, 1) * this.elevation;
                if (spdW > 0.08) {
                    trSet.center.update(this.x + Angles.trnsx(tRot, 0, -222.0), this.y + Angles.trnsy(tRot, 0, -222.0), spdW);
                    trSet.prongL.update(this.x + Angles.trnsx(tRot, -31.5, -231.5), this.y + Angles.trnsy(tRot, -31.5, -231.5), spdW);
                    trSet.prongR.update(this.x + Angles.trnsx(tRot, 31.5, -231.5), this.y + Angles.trnsy(tRot, 31.5, -231.5), spdW);
                    trSet.nacelleL.update(this.x + Angles.trnsx(tRot, -53.5, -215.5), this.y + Angles.trnsy(tRot, -53.5, -215.5), spdW);
                    trSet.nacelleR.update(this.x + Angles.trnsx(tRot, 53.5, -215.5), this.y + Angles.trnsy(tRot, 53.5, -215.5), spdW);
                } else {
                    trSet.center.shorten();
                    trSet.prongL.shorten();
                    trSet.prongR.shorten();
                    trSet.nacelleL.shorten();
                    trSet.nacelleR.shorten();
                }
            }

            // Apply live Stolen Stats (HP, Armor, Damage, Fire Rate, Speed, Bonus Shield Regen!)
            var stolen = getStolenStats(this);
            if (stolen) {
                var targetMaxHp = SOVEREIGN_BASE_HP + stolen.hp;
                if (this.maxHealth !== targetMaxHp) {
                    this.maxHealth = targetMaxHp;
                }
                this.armor = SOVEREIGN_BASE_ARMOR + stolen.armor;
                this.damageMultiplier *= (1.0 + stolen.dmgBonus);
                this.reloadMultiplier *= (1.0 + stolen.reloadBonus);
                this.speedMultiplier *= (1.0 + stolen.speedBonus);
                if (stolen.shield > 0) {
                    var maxSh = SOVEREIGN_BASE_SHIELD + stolen.shield;
                    if (this.shield < maxSh) {
                        this.shield = Math.min(maxSh, this.shield + (stolen.shield * 0.00045) * Time.delta);
                    }
                }
            }

            // Balanced High-Diff Adaptive Void Aegis (4,500/hit, 42,000/s budget — Nucleoid + 2 Pesters genuinely threaten Sovereign!)
            var aegisCap = 42000;
            var a = sovereignAegis[k];
            if (a == null) a = aegisCap;
            a = Math.min(aegisCap, a + (aegisCap / 60) * Time.delta);
            sovereignAegis[k] = a;

            // Signature NH-style Void Singularity Shockwave Pulse (every 5s when enemies within 480 wu!)
            var ps = sovereignPulse[k];
            if (!ps) {
                ps = { cd: 90, charging: 0 };
                sovereignPulse[k] = ps;
            }
            if (ps.charging > 0) {
                ps.charging -= Time.delta;
                if (ps.charging <= 0) {
                    ps.charging = 0;
                    ps.cd = 480; // 8-second deliberate boss ultimate recharge
                    var rot = this.rotation - 90;
                    var sx = this.x + Angles.trnsx(rot, 0, -151.9);
                    var sy = this.y + Angles.trnsy(rot, 0, -151.9);
                    var pulseRad = 460;

                    if (!Vars.headless) {
                        voidSingularityShockwaveFx.at(sx, sy, pulseRad);
                        Effect.shake(12, 34, sx, sy);
                        playLayeredSfx(sx, sy, voidPulseSfx, 1.0, 1.0, null, 1, 0);
                    }

                    var st = getTurretState(this);
                    var snap = computeScalingStats(st, this);
                    var dmgScale = 1.0 + (stolen ? stolen.dmgBonus : 0);
                    var caught = [];
                    var selfUnit = this;
                    Units.nearbyEnemies(this.team, sx, sy, pulseRad, cons(function(other) {
                        if (other != null && !other.dead && other.id !== selfUnit.id) {
                            caught.push(other);
                        }
                    }));
                    for (var i = 0; i < caught.length; i++) {
                        var v = caught[i];
                        if (v.dead) continue;
                        markSovereignVictim(v, this);
                        if (v.shield > 0) {
                            var sh = Math.min(v.shield, 2600 * dmgScale);
                            v.shield -= sh;
                            v.shieldAlpha = 1.0;
                        }
                        dealVoidTrueDamage(v, 2400 * dmgScale, this);
                        if (!v.dead) v.damage(3000 * dmgScale);
                        checkSovereignKillSteal(v, this);
                        if (!v.dead) {
                            var ang = Angles.angle(sx, sy, v.x, v.y);
                            v.impulse(Angles.trnsx(ang, 460), Angles.trnsy(ang, 460));
                            var vdot = applyVoidStacks(v, snap, 1.15, 0.02, 260, 2);
                            if (vdot) tryExecuteUnit(v, vdot.execPct, this, 0);
                        }
                    }
                    // Also blast & corrode up to 10 meaningful enemy buildings inside 460 wu!
                    var caughtBuilds = [];
                    if (Vars.indexer != null) {
                        var myTeam = this.team;
                        Vars.indexer.eachBlock(null, sx, sy, pulseRad, boolf(function(bl) {
                            return bl != null && bl.team !== myTeam && !bl.dead && bl.isValid() && bl.maxHealth >= 300;
                        }), cons(function(bl) {
                            if (caughtBuilds.length < 10) caughtBuilds.push(bl);
                        }));
                    }
                    for (var bi = 0; bi < caughtBuilds.length; bi++) {
                        var bv = caughtBuilds[bi];
                        if (bv.dead || !bv.isValid()) continue;
                        var bMult = isCoreBuild(bv) ? 0.35 : 1.0;
                        dealVoidTrueDamageToBuilding(bv, 1800 * dmgScale * bMult, this);
                        if (!bv.dead && bv.isValid()) {
                            bv.damage(2200 * dmgScale * bMult);
                        }
                        if (!bv.dead && bv.isValid()) {
                            applyVoidToBuilding(bv, snap, 1.15, 0.02, 240, 2);
                        }
                    }

                    var totalCaught = caught.length + caughtBuilds.length;
                    if (totalCaught > 0) {
                        addHitStacks(this, Math.min(4, totalCaught));
                        siphonSovereign(this, 4200, 6200);
                    }
                }
            } else {
                ps.cd = Math.max(0, ps.cd - Time.delta);
                if (ps.cd <= 0 && !this.dead) {
                    var foundEnemy = false;
                    var selfU = this;
                    Units.nearbyEnemies(this.team, this.x, this.y, 480, cons(function(other) {
                        if (other != null && !other.dead && other.id !== selfU.id) {
                            foundEnemy = true;
                        }
                    }));
                    if (!foundEnemy && Vars.indexer != null) {
                        var myTeam2 = this.team;
                        Vars.indexer.eachBlock(null, this.x, this.y, 480, boolf(function(bl) {
                            return bl != null && bl.team !== myTeam2 && !bl.dead && bl.isValid() && bl.maxHealth >= 300;
                        }), cons(function(bl) {
                            foundEnemy = true;
                        }));
                    }
                    if (foundEnemy) {
                        ps.charging = 36; // 36-tick gravitational pull-in charge-up!
                        var r2 = this.rotation - 90;
                        var ex = this.x + Angles.trnsx(r2, 0, -151.9);
                        var ey = this.y + Angles.trnsy(r2, 0, -151.9);
                        if (!Vars.headless) {
                            voidPulseChargeFx.at(ex, ey);
                            playLayeredSfx(ex, ey, lanceChargeSfx, 0.78, 0.9, null, 1, 0);
                        }
                    } else {
                        ps.cd = 30; // re-check every 0.5s
                    }
                }
            }
        },
        rawDamage: function(amount) {
            var k = String(this.id);
            var aegisCap = 42000;
            var a = sovereignAegis[k];
            if (a == null) a = aegisCap;
            var capped = Math.min(amount, 4500);
            var allowed = Math.min(a, capped);
            sovereignAegis[k] = Math.max(0, a - allowed);
            if (allowed > 0) {
                this.super$rawDamage(allowed);
            }
        },
        kill: function() {
            if (this.dead || !this.type.killable) return;
            // Skip crash-fall spiral so Ancient Sovereign immediately engages emergency warp-escape!
            this.elevation = 0;
            this.super$kill();
        }
    });
});

// Unique Ancient Sovereign Emergency Warp-Escape Effect (Nucleoid jump-out mechanic + custom hull afterimages & multi-stream trails!)
var sovereignEscapeJumpFx = new Effect(135, 5000, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var rot = e.rotation;
    var ux = Angles.trnsx(rot, 1);
    var uy = Angles.trnsy(rot, 1);
    var rx = Angles.trnsx(rot - 90, 1);
    var ry = Angles.trnsy(rot - 90, 1);
    var jumpDist = 2400;
    fxRand.setSeed(e.id);

    // 1) Departure Warp-Ignition Cross-Flash + Expanding Pale-Gold Ring + Collapsing Departure Black Hole
    e.scaled(20, cons(function(f) {
        drawEndFlash(f.x, f.y, 1.85, COL_ANCIENT_GOLD, f.fin(), f.fout());
    }));

    Draw.z(Layer.effect + 0.03);
    var depRingR = 32 + Interp.circleOut.apply(fin) * 290;
    Draw.color(Color.white, COL_ANCIENT_GOLD, Math.min(1, fin * 1.3));
    Lines.stroke(9.0 * fout);
    Lines.circle(e.x, e.y, depRingR);

    // 4 Departure Hyperspace Barrier Chevrons spaced forward along the first 520 wu
    e.scaled(46, cons(function(c) {
        var cfin = c.fin();
        var cfout = c.fout();
        Draw.z(Layer.effect + 0.04);
        for (var ch = 0; ch < 4; ch++) {
            var chDist = 90 + ch * 135 + Interp.pow3Out.apply(cfin) * (60 + ch * 35);
            var cx = e.x + ux * chDist;
            var cy = e.y + uy * chDist;
            var span = (110 - ch * 14) * (0.65 + 0.55 * Interp.pow2Out.apply(cfin));
            Draw.color(ch % 2 === 0 ? COL_ANCIENT_GOLD : COL_VOID_BRIGHT, Color.white, cfout * 0.4);
            Lines.stroke((4.2 - ch * 0.6) * cfout);
            Lines.line(cx + rx * span, cy + ry * span, cx + ux * 58, cy + uy * 58);
            Lines.line(cx - rx * span, cy - ry * span, cx + ux * 58, cy + uy * 58);
        }
    }));

    // Collapsing departure black-hole imprint where the Sovereign vanished
    e.scaled(56, cons(function(h) {
        var hout = Interp.pow2In.apply(h.fout());
        Draw.z(Layer.effect + 0.09);
        Draw.color(COL_ANCIENT_GOLD, hout);
        Fill.circle(e.x, e.y, 76 * hout);
        Draw.color(Color.white, hout);
        Fill.circle(e.x, e.y, 64 * hout);
        Draw.color(Color.black);
        Fill.circle(e.x, e.y, 54 * hout);
    }));

    // 2) UNIQUE MULTI-STREAM WARP TRAILS (Center Black-Hole Rift + Twin Stern Thrusters + Twin Wingtip Amethyst Ribbons!)
    var trailLayer = Layer.flyingUnitLow - 0.001;
    Draw.z(trailLayer);

    // 2A) Center Stern Black-Hole Singularity Tunnel (0, -152) -> 2,400 wu Pale-Gold/Violet wake with pitch-black void core!
    var coreStartX = e.x + ux * (-152);
    var coreStartY = e.y + uy * (-152);
    var coreEndX = coreStartX + ux * jumpDist;
    var coreEndY = coreStartY + uy * jumpDist;

    e.scaled(92, cons(function(t) {
        var tf = Interp.slowFast.apply(t.fout());
        Draw.z(trailLayer + 0.01);
        Draw.color(COL_VOID_BRIGHT, COL_ANCIENT_GOLD, t.fout() * 0.55);
        Drawf.tri(coreEndX, coreEndY, 54 * tf, jumpDist + 140, rot + 180);
        Fill.circle(coreEndX, coreEndY, 34 * tf);
        Draw.color(COL_ANCIENT_GOLD, Color.white, t.fout() * 0.45);
        Drawf.tri(coreEndX, coreEndY, 34 * tf, jumpDist + 100, rot + 180);
        Draw.z(trailLayer + 0.03);
        Draw.color(Color.black);
        Drawf.tri(coreEndX, coreEndY, 20 * tf, jumpDist + 60, rot + 180);
        Fill.circle(coreEndX, coreEndY, 16 * tf);
    }));

    // Center void-tunnel slipstream streaks
    Draw.z(trailLayer + 0.02);
    Draw.color(COL_ANCIENT_GOLD, COL_VOID_BRIGHT, fin * 0.65);
    Lines.stroke(fout * 3.0);
    Angles.randLenVectors(e.id + 11, 36, jumpDist + 60, rot + 180, 2.2, new Floatc2({
        get: function(sx, sy) {
            Lines.lineAngle(coreEndX + sx, coreEndY + sy, rot + 180, fout * 85 + 10);
        }
    }));

    // 2B) Twin Stern Warp-Thruster Cones (+/-31.5, -230) — blazing Pale-Gold -> White hyper-jump trails!
    for (var ts = -1; ts <= 1; ts += 2) {
        var engX = e.x + rx * (31.5 * ts) + ux * (-230);
        var engY = e.y + ry * (31.5 * ts) + uy * (-230);
        var engEndX = engX + ux * jumpDist;
        var engEndY = engY + uy * jumpDist;

        e.scaled(82, cons(function(t) {
            var tf = Interp.slowFast.apply(t.fout());
            Draw.z(trailLayer + 0.015);
            Draw.color(COL_ANCIENT_GOLD, Color.white, t.fout() * 0.5);
            Drawf.tri(engEndX, engEndY, 24 * tf, jumpDist + fxRand.range(90), rot + 180);
            Fill.circle(engEndX, engEndY, 18 * tf);
            Draw.color(Color.white, t.fout());
            Drawf.tri(engEndX, engEndY, 10 * tf, jumpDist * 0.96, rot + 180);
        }));

        Draw.z(trailLayer + 0.02);
        Draw.color(Color.white, COL_ANCIENT_GOLD, fin);
        Lines.stroke(fout * 2.2);
        Angles.randLenVectors(e.id + 41 + ts * 7, 26, jumpDist + 40, rot + 180, 0.8, new Floatc2({
            get: function(sx, sy) {
                Lines.lineAngle(engEndX + sx, engEndY + sy, rot + 180, fout * 68);
            }
        }));
    }

    // 2C) Twin Outer Wingtip Amethyst-Violet Vortex Ribbons (+/-105, -70) + drifting diamond void shards!
    for (var ws = -1; ws <= 1; ws += 2) {
        var wX = e.x + rx * (105 * ws) + ux * (-70);
        var wY = e.y + ry * (105 * ws) + uy * (-70);
        var wDist = 2150;
        var wEndX = wX + ux * wDist;
        var wEndY = wY + uy * wDist;

        e.scaled(74, cons(function(t) {
            var tf = Interp.slowFast.apply(t.fout());
            Draw.z(trailLayer + 0.01);
            Draw.color(COL_VOID_BRIGHT, COL_VOID_MID, t.fin() * 0.5);
            Drawf.tri(wEndX, wEndY, 13 * tf, wDist, rot + 180);
            Draw.color(Color.white, t.fout() * 0.85);
            Drawf.tri(wEndX, wEndY, 4.5 * tf, wDist * 0.92, rot + 180);
        }));

        Draw.z(trailLayer + 0.025);
        Angles.randLenVectors(e.id + 83 + ws * 13, 18, wDist, rot + 180, 1.8, new Floatc2({
            get: function(sx, sy) {
                Draw.color(COL_VOID_BRIGHT, COL_ANCIENT_GOLD, fin);
                Fill.poly(wEndX + sx, wEndY + sy, 4, fout * 5.2, rot + 45 + fin * 90);
            }
        }));
    }

    // 3) Relativistic Warp-Launch Ghost Afterimages of the Ancient Sovereign Hull rocketing off-screen!
    if (e.data != null && e.data.fullIcon != null) {
        var reg = e.data.fullIcon;
        if (reg.found && reg.found() && reg.width > 0 && reg.height > 0) {
            e.scaled(28, cons(function(g) {
                var gfin = g.fin();
                var gfout = g.fout();
                var baseW = reg.width * Draw.scl;
                var baseH = reg.height * Draw.scl;

                Draw.z(Layer.flyingUnit + 0.04);
                Draw.blend(Blending.additive);
                for (var a = 3; a >= 0; a--) {
                    var lagFin = Mathf.clamp(gfin - a * 0.075, 0, 1);
                    var prog = Interp.pow5In.apply(lagFin);
                    var dist = prog * jumpDist;
                    var gx = e.x + ux * dist;
                    var gy = e.y + uy * dist;
                    var alpha = gfout * (a === 0 ? 0.92 : (0.48 - a * 0.10));
                    if (alpha <= 0.02) continue;

                    var sx = 1.0 - prog * 0.42;
                    var sy = 1.0 + prog * 1.45;
                    Tmp.c1.set(a % 2 === 0 ? COL_ANCIENT_GOLD : COL_VOID_BRIGHT);
                    Tmp.c1.lerp(Color.white, a === 0 ? 0.45 : 0.15);
                    Tmp.c1.a = Mathf.clamp(alpha, 0, 1);
                    Draw.color(Tmp.c1);
                    Draw.rect(reg, gx, gy, baseW * sx, baseH * sy, rot - 90);
                }
                Draw.blend();
            }));
        }
    }

    Drawf.light(e.x, e.y, 340 * fout, COL_ANCIENT_GOLD, 0.9);
    Draw.reset();
}));

var sovereignEscapeAbility = extend(Ability, {
    death: function(unit) {
        if (unit == null) return;
        if (isRogueSovereign(unit)) return;
        if (!Vars.headless) {
            Effect.shake(22, 42, unit.x, unit.y);
            sovereignEscapeJumpFx.at(unit.x, unit.y, unit.rotation, COL_ANCIENT_GOLD, unit.type);
            playLayeredSfx(unit.x, unit.y, voidPulseSfx, 0.78, 1.35, lanceSfx, 0.92, 1.15);
        }
    }
});
sovereignEscapeAbility.display = false;

ancientSovereign.flying = true;
ancientSovereign.lowAltitude = true;
ancientSovereign.faceTarget = false; // Colossal capital ship turns majestically while its 9 turrets track independently!
ancientSovereign.health = SOVEREIGN_BASE_HP; // 320,000 base HP -> grows via Apex Stat-Steal!
ancientSovereign.armor = SOVEREIGN_BASE_ARMOR; // 135 base armor -> grows via Apex Stat-Steal!
ancientSovereign.hitSize = 210; // Colossal Super-Dreadnought (bigger than Nucleoid's 200!)
ancientSovereign.speed = 0.52; // Hybrid override: increased flagship cruise speed
ancientSovereign.accel = 0.025;
ancientSovereign.drag = 0.025;
ancientSovereign.rotateSpeed = 0.55; // Hybrid override: improved turn rate
ancientSovereign.range = 1050;
ancientSovereign.engineSize = 0; // custom Pester-style black-hole singularity engine + sub-thrusters
ancientSovereign.engineOffset = 152;
ancientSovereign.fogRadius = 130;
ancientSovereign.outlineColor = Color.valueOf("2d2f39");
ancientSovereign.outlineRadius = 4;
ancientSovereign.alwaysUnlocked = true;
ancientSovereign.envEnabled = Env.any;
ancientSovereign.targetFlags = [BlockFlag.reactor, BlockFlag.turret, BlockFlag.core, null];
// Emergency warp-escape on defeat (Nucleoid mechanic: no wreck, no scorch, no crash damage, no explosion)
ancientSovereign.createWreck = false;
ancientSovereign.createScorch = false;
ancientSovereign.crashDamageMultiplier = 0;
ancientSovereign.deathExplosionEffect = Fx.none;
ancientSovereign.fallEffect = Fx.none;
ancientSovereign.fallEngineEffect = Fx.none;
ancientSovereign.deathSound = Sounds.none;
ancientSovereign.wreckSound = Sounds.none;
if (Sounds.loopHover != null) ancientSovereign.loopSound = Sounds.loopHover;

// Wide 240-deg New Horizon Ancient Pale-Gold Forward Aegis Shield Arc (120k base -> scales via stolen shield!)
var ancientShield = new ShieldArcAbility();
ancientShield.radius = 252;
ancientShield.angle = 240;
ancientShield.regen = 75;
ancientShield.cooldown = 60 * 8;
ancientShield.max = SOVEREIGN_BASE_SHIELD;
ancientShield.width = 15;
ancientShield.whenShooting = false;
ancientShield.color = COL_ANCIENT_GOLD;
ancientSovereign.abilities.add(ancientShield);
ancientSovereign.abilities.add(sovereignEscapeAbility);

// Mount the 5 animated turrets + 2 built-in hull weapon bays (prow spinal cannon + twin stern interceptor-debuffers!)
ancientSovereign.weapons.add(dorsalReaperWeapon);
ancientSovereign.weapons.add(solarObliteratorWeapon);
ancientSovereign.weapons.add(chronoSwarmWeapon);
ancientSovereign.weapons.add(ionProjectorAft);
ancientSovereign.weapons.add(ionProjectorFore);
ancientSovereign.weapons.add(aegisPrismPD);
ancientSovereign.weapons.add(prowSpinalCannon);
ancientSovereign.weapons.add(sternDisruptorWeapon);

// Grant cross-mod harmful status immunity (blocks New Horizon's entangled / EMP / disarm / slow!)
function applySovereignImmunities() {
    if (ancientSovereign == null || ancientSovereign.immunities == null) return;
    Vars.content.statusEffects().each(cons(function(st) {
        if (st == null || st === StatusEffects.overclock || st === StatusEffects.overdrive) return;
        var harmful = st.disarm || st.damage > 0 ||
            (st.healthMultiplier * st.reloadMultiplier * st.buildSpeedMultiplier * st.speedMultiplier < 1.0);
        if (harmful) {
            ancientSovereign.immunities.add(st);
        }
    }));
}
applySovereignImmunities();
Events.on(ContentInitEvent, cons(function() {
    applySovereignImmunities();
}));

if (ancientSovereign.shownPlanets != null) {
    Vars.content.planets().each(cons(function(p) {
        ancientSovereign.shownPlanets.add(p);
    }));
}

