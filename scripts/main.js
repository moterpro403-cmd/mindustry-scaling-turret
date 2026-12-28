// Apex Reaper - Scaling Turret Mod for Mindustry (v7 & v8 compatible)
// Mechanics:
//  1. Permanently scales with every hit landed AND every material fed into it.
//  2. Direct hits deal % Current Health damage (mitigated by armor, plus flat base damage).
//  3. Applies stacking Void Corrosion DoT dealing % Max Health TRUE damage/s (ignores armor).
//  4. Low-Health Execute instantly kills enemies below the scaling execute threshold
//     on either direct hits or DoT ticks, awarding bonus Hit Stacks.
//  5. Full New Horizon-style multi-part mechanical & energy animations.

function pickSound(names) {
    for (var i = 0; i < names.length; i++) {
        if (Sounds[names[i]] != null) return Sounds[names[i]];
    }
    return Sounds.none;
}

var shootSfx = pickSound(["shootSpectre", "shootBig", "shootDuo", "shoot"]);
var executeSfx = pickSound(["explosionCore", "explosionbig", "explosion", "plasmaboom", "bang"]);

// --- Per-entity JS state stores (avoids Rhino JavaAdapter custom-field errors) ---
var turretStates = {};
var unitDots = {};

function clearMap(obj) {
    for (var k in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, k)) {
            delete obj[k];
        }
    }
}

function getTurretState(build) {
    if (build == null) return null;
    var key = String(build.id);
    var st = turretStates[key];
    if (!st) {
        st = {
            hitStacks: 0,
            materialPower: 0,
            phaseBonus: 0,
            surgeBonus: 0,
            executes: 0,
            infuseExcess: false
        };
        turretStates[key] = st;
    }
    return st;
}

// Clear runtime maps on map reload / unit destruction to avoid leaks
Events.on(ResetEvent, cons(function() {
    clearMap(turretStates);
    clearMap(unitDots);
}));

Events.on(UnitDestroyEvent, cons(function(ev) {
    if (ev != null && ev.unit != null) {
        delete unitDots[String(ev.unit.id)];
    }
}));

// --- Material infusion weights ---
function getMaterialWeight(item) {
    if (item == null) return 0;
    if (item === Items.surgeAlloy) return 16;
    if (item === Items.phaseFabric) return 14;
    if (Items.carbide != null && item === Items.carbide) return 15;
    if (item === Items.thorium) return 8;
    if (Items.tungsten != null && item === Items.tungsten) return 7;
    if (item === Items.plastanium) return 6;
    if (Items.oxide != null && item === Items.oxide) return 6;
    if (item === Items.titanium) return 4;
    if (Items.beryllium != null && item === Items.beryllium) return 3;
    if (item === Items.silicon || item === Items.graphite || item === Items.metaglass) return 2;
    if (item === Items.pyratite || item === Items.blastCompound) return 5;
    return 1; // copper, lead, scrap, coal, sand, spore-pod, etc.
}

// --- Live scaling stat formulas ---
function computeScalingStats(st, build) {
    var hits = st ? st.hitStacks : 0;
    var mats = st ? st.materialPower : 0;
    var phase = st ? st.phaseBonus : 0;
    var surge = st ? st.surgeBonus : 0;

    // Combined scaling power: both hitting enemies and feeding materials scale the turret
    var power = hits + mats * 0.5;
    var root = Math.sqrt(Math.max(0, power));

    // 1. Direct Hit: % of target CURRENT health (4.5% base -> up to 35%)
    var currentHpPct = Math.min(0.35, 0.045 + root * 0.0085);

    // 2. DoT: % of target MAX health per second per stack as TRUE damage (1.5% -> up to 7.5%/s per stack)
    var dotPctPerStack = Math.min(0.075, 0.015 + root * 0.0018 + surge * 0.00035);
    var maxDotStacks = Math.min(10, 5 + Math.floor(root / 10) + Math.floor(surge / 25));

    // 3. Low-Health Execute threshold: % of target MAX health (10% base -> up to 32%)
    var executePct = Math.min(0.32, 0.10 + root * 0.0045 + phase * 0.0005);

    // 4. Reload speed multiplier: 1.0x -> up to 3.2x
    var reloadMult = Math.min(3.2, 1.0 + root * 0.085);

    // Visual evolution tier & glow ramp
    var tier = 1;
    var glowColor = Color.valueOf("38bdf8"); // Tier 1: Cyan Overclock
    if (power >= 400) {
        tier = 4;
        glowColor = Color.valueOf("ff3b5c"); // Tier 4: Apex Crimson Singularity
    } else if (power >= 150) {
        tier = 3;
        glowColor = Color.valueOf("c084fc"); // Tier 3: Void Violet
    } else if (power >= 40) {
        tier = 2;
        glowColor = Color.valueOf("fbbf24"); // Tier 2: Solar Amber
    }

    return {
        power: power,
        tier: tier,
        currentHpPct: currentHpPct,
        dotPctPerStack: dotPctPerStack,
        maxDotStacks: maxDotStacks,
        executePct: executePct,
        reloadMult: reloadMult,
        glowColor: glowColor,
        sourceBuild: build || null
    };
}

// --- New Horizon-Style Custom Visual Effects ---
var reaperShootEffect = new Effect(18, 90, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(Color.white, e.color, fin);
    // Elongated razor railgun muzzle flash
    Drawf.tri(e.x, e.y, 4.5 * fout, 22 * fout, e.rotation);
    Drawf.tri(e.x, e.y, 4.5 * fout, 6 * fout, e.rotation + 180);
    // Twin angled shock chevrons
    Drawf.tri(e.x, e.y, 3.2 * fout, 13 * fout, e.rotation + 38);
    Drawf.tri(e.x, e.y, 3.2 * fout, 13 * fout, e.rotation - 38);
    // Expanding muzzle shock ring
    Lines.stroke(fout * 1.8);
    Lines.circle(e.x, e.y, 2 + fin * 10);
    // Forward rail sparks
    Angles.randLenVectors(e.id, 6, 6 + fin * 26, e.rotation, 24, new Floatc2({
        get: function(x, y) {
            Lines.stroke(fout * 1.4);
            Lines.lineAngle(e.x + x, e.y + y, Mathf.angle(x, y), 2 + fout * 5);
        }
    }));
}));

var reaperHitEffect = new Effect(16, 70, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(Color.white, e.color, fin);
    Lines.stroke(fout * 2.0);
    Lines.circle(e.x, e.y, 3 + fin * 15);
    // 4-point impact cross flash
    for (var i = 0; i < 4; i++) {
        Drawf.tri(e.x, e.y, 2.4 * fout, 10 * fout, e.rotation + i * 90 + 45);
    }
    Angles.randLenVectors(e.id, 5, 4 + fin * 18, new Floatc2({
        get: function(x, y) {
            Fill.circle(e.x + x, e.y + y, fout * 2.0);
        }
    }));
}));

var executeEffect = new Effect(42, 160, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var rad = 10 + fin * 46;

    // Dark void implosion flash
    Draw.color(Color.valueOf("3b0764"), Color.valueOf("ff2a55"), fin);
    Fill.circle(e.x, e.y, fout * 16);

    // Expanding crimson shockwave + rotated diamond wave
    Draw.color(Color.valueOf("ff2a55"), Color.white, fout * 0.55);
    Lines.stroke(fout * 4.0);
    Lines.circle(e.x, e.y, rad);

    Lines.stroke(fout * 2.5);
    Lines.poly(e.x, e.y, 4, rad * 0.85, 45 + fin * 35);

    // Double Crimson-White Guillotine X-Slash
    var slash = 8 + fin * 24;
    Draw.color(Color.valueOf("ff2a55"));
    Lines.stroke(fout * 6.0);
    Lines.line(e.x - slash, e.y - slash, e.x + slash, e.y + slash);
    Lines.line(e.x + slash, e.y - slash, e.x - slash, e.y + slash);

    Draw.color(Color.white);
    Lines.stroke(fout * 2.6);
    Lines.line(e.x - slash * 0.88, e.y - slash * 0.88, e.x + slash * 0.88, e.y + slash * 0.88);
    Lines.line(e.x + slash * 0.88, e.y - slash * 0.88, e.x - slash * 0.88, e.y + slash * 0.88);

    // Radiating void-crimson execution shards
    Draw.color(Color.valueOf("c084fc"), Color.valueOf("ff2a55"), fin);
    Angles.randLenVectors(e.id, 16, 10 + fin * 48, new Floatc2({
        get: function(x, y) {
            Drawf.tri(e.x + x, e.y + y, fout * 3.5, fout * 9.5, Mathf.angle(x, y));
        }
    }));
}));

var COL_VOID_DARK = Color.valueOf("6d28d9");
var COL_VOID_MID = Color.valueOf("a855f7");
var COL_VOID_BRIGHT = Color.valueOf("e879f9");
var COL_CRIMSON = Color.valueOf("ff2a55");
var COL_LOCKON = Color.valueOf("ff1e4d");

var voidApplyEffect = new Effect(22, 80, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    // Contracting violet-crimson fracture diamond snapping onto the target
    Draw.color(COL_VOID_BRIGHT, COL_CRIMSON, fin);
    Lines.stroke(fout * 2.4);
    Lines.poly(e.x, e.y, 4, 3 + fout * 18, 45 + fin * 45);
    // 4 razor inward corner flashes
    for (var i = 0; i < 4; i++) {
        var ang = i * 90 + 45;
        var d = 4 + fout * 14;
        Drawf.tri(e.x + Angles.trnsx(ang, d), e.y + Angles.trnsy(ang, d), 2.2 * fout, 7.5 * fout, ang + 180);
    }
}));

var voidTickEffect = new Effect(28, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    // Rising glowing void rune diamond + ripple ring
    Draw.color(COL_VOID_BRIGHT, COL_VOID_DARK, fin);
    Fill.poly(e.x, e.y + fin * 9, 4, fout * 3.0, 45 + fin * 110);
    Draw.color(COL_CRIMSON, COL_VOID_DARK, fin);
    Lines.stroke(fout * 1.15);
    Lines.circle(e.x, e.y + fin * 4, 1.5 + fin * 6.5);
}));

var voidPulseEffect = new Effect(26, 100, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var rad = Math.max(6, e.rotation * 0.55) + fin * (8 + e.rotation * 0.45);
    // Expanding dark-violet / crimson true-damage melt wave
    Draw.color(COL_VOID_MID, COL_CRIMSON, fin);
    Lines.stroke(fout * 2.2);
    Lines.circle(e.x, e.y, rad);
    Lines.stroke(fout * 1.3);
    Lines.poly(e.x, e.y, 6, rad * 0.78, fin * 60);
    // Tiny jagged void arcs bursting off the armor
    Draw.color(Color.white, COL_VOID_BRIGHT, fin);
    Angles.randLenVectors(e.id, 6, 3 + fin * (10 + e.rotation * 0.45), new Floatc2({
        get: function(x, y) {
            Lines.stroke(fout * 1.3);
            Lines.lineAngle(e.x + x, e.y + y, Mathf.angle(x, y), 2 + fout * 4.5);
        }
    }));
}));

var infuseEffect = new Effect(24, 90, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(e.color, Color.white, fin * 0.6);
    // Contracting vortex ring pulling material energy inward
    Lines.stroke(fout * 2.2);
    Lines.poly(e.x, e.y, 6, 2 + fout * 18, fin * 90);
    Angles.randLenVectors(e.id, 4, 2 + fout * 22, new Floatc2({
        get: function(x, y) {
            Fill.circle(e.x + x, e.y + y, fout * 2.2);
        }
    }));
}));

// --- Execute Helper ---
function tryExecuteUnit(unit, execPct, sourceBuild) {
    if (unit == null || unit.dead || !unit.type.killable) return false;
    if (unit.maxHealth <= 0) return false;

    if (unit.health <= unit.maxHealth * execPct) {
        if (!Vars.headless) {
            executeEffect.at(unit.x, unit.y);
            Effect.shake(5, 16, unit.x, unit.y);
            executeSfx.at(unit.x, unit.y, Mathf.random(0.9, 1.1), 0.8);
        }
        delete unitDots[String(unit.id)];

        // Award bonus Hit Stacks & track executes on the turret that applied it
        if (sourceBuild != null && sourceBuild.added && !sourceBuild.dead) {
            var st = getTurretState(sourceBuild);
            if (st) {
                st.hitStacks += 3;
                st.executes += 1;
            }
        }

        unit.kill();
        return true;
    }
    return false;
}

// --- Custom StatusEffect: Max-Health % True Damage DoT + Execute + Rich Live VFX ---
var voidCorrosion = extend(StatusEffect, "void-corrosion", {
    // Signature works on both v7 (Unit, float) and v8 (Unit, StatusEntry)
    update: function(unit, entryOrTime) {
        if (unit == null || unit.dead) return;

        var key = String(unit.id);
        var dot = unitDots[key];
        if (!dot) {
            // Safe fallback if status persisted across a save reload
            dot = {
                dotPctPerStack: 0.015,
                stacks: 1,
                execPct: 0.10,
                pulseTimer: 0,
                sourceBuild: null
            };
            unitDots[key] = dot;
        }

        // Max-Health % True Damage per second:
        // damagePierce bypasses Armor; scaling by healthMultiplier & team rule ensures exact % Max HP true damage.
        var pctPerSec = dot.dotPctPerStack * dot.stacks;
        var trueDmgPerTick = unit.maxHealth * pctPerSec * (Time.delta / 60);
        if (trueDmgPerTick > 0) {
            var hm = unit.healthMultiplier > 0 ? unit.healthMultiplier : 1;
            var ruleMult = Vars.state.rules.unitHealth(unit.team);
            var safeRuleMult = ruleMult > 0 ? ruleMult : 1;
            unit.damagePierce(trueDmgPerTick * hm * safeRuleMult, false);
        }

        // Visual void-burn particles & periodic true-damage melt waves
        if (!Vars.headless) {
            if (Mathf.chanceDelta(0.26 + dot.stacks * 0.06)) {
                Tmp.v1.rnd(Mathf.range(unit.type.hitSize * 0.55));
                voidTickEffect.at(unit.x + Tmp.v1.x, unit.y + Tmp.v1.y);
            }
            dot.pulseTimer = (dot.pulseTimer || 0) + Time.delta;
            var pulseInterval = Math.max(16, 36 - dot.stacks * 2);
            if (dot.pulseTimer >= pulseInterval) {
                dot.pulseTimer = 0;
                voidPulseEffect.at(unit.x, unit.y, unit.type.hitSize);
            }
        }

        // Low-Health Execute check on every DoT tick
        tryExecuteUnit(unit, dot.execPct, dot.sourceBuild);
    },

    // Live per-frame animated void aura, orbiting stack shards & crimson execute lock-on reticle
    draw: function(unit) {
        if (unit == null || unit.dead) return;

        var dot = unitDots[String(unit.id)];
        var stacks = dot ? dot.stacks : 1;
        var execPct = dot ? dot.execPct : 0.10;
        var t = Time.time;
        var hitRad = Math.max(6, unit.hitSize * 0.62);
        var intensity = Mathf.clamp(0.45 + stacks * 0.08, 0.45, 1.0);
        var hpFrac = unit.maxHealth > 0 ? (unit.health / unit.maxHealth) : 1;
        var nearExec = hpFrac <= Math.min(0.95, execPct * 1.9);

        Draw.z(Layer.effect);

        // 1. Rotating outer Void Fracture Hex Ring (spins faster per stack)
        var ringRad = hitRad + 3.2 + Mathf.sin(t * 0.12) * 0.9;
        Draw.color(COL_VOID_MID, COL_CRIMSON, nearExec ? 0.75 : Mathf.clamp(stacks / 10, 0, 0.65));
        Draw.alpha(intensity * 0.78);
        Lines.stroke(0.95 + Math.min(1.4, stacks * 0.16));
        Lines.poly(unit.x, unit.y, 6, ringRad, t * (1.2 + stacks * 0.35));

        // 2. Orbiting Void Crystal Shards representing active DoT stacks (1..8 visible shards)
        var shardCount = Math.min(8, Math.max(1, stacks));
        var shardDist = ringRad + 2.2;
        for (var i = 0; i < shardCount; i++) {
            var ang = -t * (1.8 + stacks * 0.25) + i * (360 / shardCount);
            var sx = unit.x + Angles.trnsx(ang, shardDist);
            var sy = unit.y + Angles.trnsy(ang, shardDist);
            Draw.color(nearExec ? COL_CRIMSON : COL_VOID_BRIGHT, 0.92);
            Drawf.tri(sx, sy, 1.9, 4.8, ang + 90);
            Draw.color(Color.white, 0.8);
            Fill.circle(sx, sy, 0.9);
        }

        // 3. High-Stack Corruption Sigil (counter-rotating inner diamond + void glow at 3+ stacks)
        if (stacks >= 3) {
            Draw.color(COL_VOID_DARK, 0.22 + Math.min(0.25, stacks * 0.03));
            Fill.circle(unit.x, unit.y, hitRad * 0.65);

            Draw.color(COL_VOID_BRIGHT, 0.65);
            Lines.stroke(0.9);
            Lines.poly(unit.x, unit.y, 4, hitRad * 0.85, -t * 2.1 + 45);
        }

        // 4. EXECUTE DANGER-ZONE RETICLE: pulsing crimson converging guillotine brackets!
        if (nearExec) {
            var pulse = 0.55 + 0.45 * Mathf.sin(t * 0.35);
            var lockRad = hitRad + 5.5 - pulse * 2.2;
            Draw.color(COL_LOCKON, 0.75 + pulse * 0.25);
            Lines.stroke(1.4 + pulse * 0.8);
            Lines.circle(unit.x, unit.y, lockRad);

            // 4 converging crimson execute arrowheads + inner X flash
            for (var j = 0; j < 4; j++) {
                var a2 = t * 2.4 + j * 90 + 45;
                var bx = unit.x + Angles.trnsx(a2, lockRad + 3.0);
                var by = unit.y + Angles.trnsy(a2, lockRad + 3.0);
                Drawf.tri(bx, by, 2.8, 6.2, a2 + 180);
            }

            // Faint pulsing crimson X warning across the unit
            var xLen = hitRad * 0.55;
            Draw.color(Color.white, COL_LOCKON, 0.55);
            Draw.alpha(0.45 + pulse * 0.4);
            Lines.stroke(1.2);
            Lines.line(unit.x - xLen, unit.y - xLen, unit.x + xLen, unit.y + xLen);
            Lines.line(unit.x + xLen, unit.y - xLen, unit.x - xLen, unit.y + xLen);
        }

        Draw.reset();
    },

    onRemoved: function(unit) {
        if (unit != null) {
            delete unitDots[String(unit.id)];
        }
    }
});

voidCorrosion.color = COL_VOID_MID;
voidCorrosion.effect = Fx.none;
voidCorrosion.effectChance = 0;
voidCorrosion.applyEffect = voidApplyEffect;
voidCorrosion.applyExtend = true;
voidCorrosion.parentizeApplyEffect = true;
voidCorrosion.damage = 0; // handled in custom update() as Max-HP% true damage
voidCorrosion.show = true;

// --- Custom Scaling Bullet Factory ---
function makeScalingBullet(opts) {
    var bullet = extend(BasicBulletType, {
        hitEntity: function(b, entity, health) {
            this.super$hitEntity(b, entity, health);

            var snap = (b != null && b.data != null && typeof b.data === "object")
                ? b.data
                : computeScalingStats(null, null);

            var ownerBuild = snap.sourceBuild;
            if (ownerBuild != null && ownerBuild.added && !ownerBuild.dead) {
                var st = getTurretState(ownerBuild);
                if (st) st.hitStacks += 1;
            }

            if (entity instanceof Unit) {
                var unit = entity;
                if (unit.dead) return;

                // 1) Current Health Damage (mitigated by armor via unit.damage)
                var curPct = snap.currentHpPct * opts.curHpMult;
                var currentHpDamage = unit.health * curPct;
                if (currentHpDamage > 0) {
                    unit.damage(currentHpDamage);
                }

                if (unit.dead) return;

                // 2) Apply / Stack Max-HP% True Damage DoT
                var key = String(unit.id);
                var dotPct = snap.dotPctPerStack * opts.dotMult;
                var execPct = Math.min(0.38, snap.executePct + opts.execBonus);
                var dot = unitDots[key];
                if (!dot) {
                    dot = {
                        dotPctPerStack: dotPct,
                        stacks: 1,
                        execPct: execPct,
                        pulseTimer: 0,
                        sourceBuild: ownerBuild
                    };
                    unitDots[key] = dot;
                } else {
                    dot.stacks = Math.min(snap.maxDotStacks, dot.stacks + 1);
                    dot.dotPctPerStack = Math.max(dot.dotPctPerStack, dotPct);
                    dot.execPct = Math.max(dot.execPct, execPct);
                    if (ownerBuild != null) dot.sourceBuild = ownerBuild;
                }
                unit.apply(voidCorrosion, opts.dotDuration);

                // 3) Low-Health Execute check immediately on hit
                tryExecuteUnit(unit, dot.execPct, ownerBuild);
            }
        },

        hitTile: function(b, build, x, y, initialHealth, direct) {
            this.super$hitTile(b, build, x, y, initialHealth, direct);

            if (!direct || build == null || build.team === b.team || build.dead) return;

            var snap = (b != null && b.data != null && typeof b.data === "object")
                ? b.data
                : computeScalingStats(null, null);

            var ownerBuild = snap.sourceBuild;
            if (ownerBuild != null && ownerBuild.added && !ownerBuild.dead) {
                var st = getTurretState(ownerBuild);
                if (st) st.hitStacks += 1;
            }

            // Apply reduced Current-HP% hit damage vs enemy structures
            var bldgCurDmg = build.health * snap.currentHpPct * opts.curHpMult * 0.35;
            if (bldgCurDmg > 0) {
                build.damage(bldgCurDmg);
            }
        }
    });

    bullet.speed = opts.speed;
    bullet.damage = opts.flatDamage;
    bullet.lifetime = opts.lifetime;
    bullet.width = opts.width;
    bullet.height = opts.height;
    bullet.ammoMultiplier = opts.ammoMultiplier;
    bullet.reloadMultiplier = opts.reloadMultiplier;
    if (opts.homingPower) {
        bullet.homingPower = opts.homingPower;
        bullet.homingRange = 80;
    }
    bullet.frontColor = opts.frontColor;
    bullet.backColor = opts.backColor;
    bullet.trailColor = opts.backColor;
    bullet.trailLength = 10;
    bullet.trailWidth = opts.width * 0.24;
    bullet.hitColor = opts.backColor;
    bullet.hitEffect = reaperHitEffect;
    bullet.despawnEffect = reaperHitEffect;
    bullet.shootEffect = reaperShootEffect;
    bullet.knockback = 0.5;
    return bullet;
}

// --- Ammo Bullet Variants (Wave 1 Early-Game -> Endgame) ---
var copperBullet = makeScalingBullet({
    speed: 7.4,
    flatDamage: 12,
    lifetime: 40,
    width: 9,
    height: 14,
    ammoMultiplier: 2,
    reloadMultiplier: 0.95,
    curHpMult: 0.85,
    dotMult: 0.85,
    execBonus: 0.0,
    dotDuration: 210,
    frontColor: Color.valueOf("fed7aa"),
    backColor: Color.valueOf("ea580c")
});

var leadBullet = makeScalingBullet({
    speed: 7.6,
    flatDamage: 14,
    lifetime: 39,
    width: 9,
    height: 15,
    ammoMultiplier: 2,
    reloadMultiplier: 1.0,
    curHpMult: 0.9,
    dotMult: 0.9,
    execBonus: 0.0,
    dotDuration: 220,
    frontColor: Color.valueOf("ddd6fe"),
    backColor: Color.valueOf("8b5cf6")
});

var coalBullet = makeScalingBullet({
    speed: 7.6,
    flatDamage: 16,
    lifetime: 39,
    width: 10,
    height: 15,
    ammoMultiplier: 3,
    reloadMultiplier: 0.98,
    curHpMult: 0.95,
    dotMult: 1.05,
    execBonus: 0.0,
    dotDuration: 240,
    frontColor: Color.valueOf("fde68a"),
    backColor: Color.valueOf("dc2626")
});

var siliconBullet = makeScalingBullet({
    speed: 8.4,
    flatDamage: 19,
    lifetime: 37,
    width: 10,
    height: 16,
    ammoMultiplier: 3,
    reloadMultiplier: 1.12,
    homingPower: 0.06,
    curHpMult: 1.0,
    dotMult: 1.0,
    execBonus: 0.005,
    dotDuration: 240,
    frontColor: Color.valueOf("e0f2fe"),
    backColor: Color.valueOf("6366f1")
});

var graphiteBullet = makeScalingBullet({
    speed: 8.0,
    flatDamage: 20,
    lifetime: 38,
    width: 10,
    height: 16,
    ammoMultiplier: 3,
    reloadMultiplier: 1.0,
    curHpMult: 1.0,
    dotMult: 1.0,
    execBonus: 0.0,
    dotDuration: 240,
    frontColor: Color.valueOf("e2e8f0"),
    backColor: Color.valueOf("64748b")
});

var titaniumBullet = makeScalingBullet({
    speed: 8.6,
    flatDamage: 26,
    lifetime: 36,
    width: 11,
    height: 18,
    ammoMultiplier: 3,
    reloadMultiplier: 1.15,
    curHpMult: 1.1,
    dotMult: 1.1,
    execBonus: 0.01,
    dotDuration: 260,
    frontColor: Color.valueOf("bae6fd"),
    backColor: Color.valueOf("38bdf8")
});

var plastaniumBullet = makeScalingBullet({
    speed: 8.4,
    flatDamage: 30,
    lifetime: 36,
    width: 12,
    height: 19,
    ammoMultiplier: 4,
    reloadMultiplier: 1.1,
    curHpMult: 1.25,
    dotMult: 1.15,
    execBonus: 0.015,
    dotDuration: 270,
    frontColor: Color.valueOf("d9f99d"),
    backColor: Color.valueOf("84cc16")
});

var thoriumBullet = makeScalingBullet({
    speed: 9.0,
    flatDamage: 38,
    lifetime: 35,
    width: 13,
    height: 21,
    ammoMultiplier: 4,
    reloadMultiplier: 1.05,
    curHpMult: 1.3,
    dotMult: 1.35,
    execBonus: 0.02,
    dotDuration: 300,
    frontColor: Color.valueOf("fbcfe8"),
    backColor: Color.valueOf("ec4899")
});

var phaseBullet = makeScalingBullet({
    speed: 9.6,
    flatDamage: 42,
    lifetime: 33,
    width: 13,
    height: 22,
    ammoMultiplier: 5,
    reloadMultiplier: 1.2,
    curHpMult: 1.35,
    dotMult: 1.4,
    execBonus: 0.05,
    dotDuration: 320,
    frontColor: Color.valueOf("fde68a"),
    backColor: Color.valueOf("f43f5e")
});

var surgeBullet = makeScalingBullet({
    speed: 10.0,
    flatDamage: 52,
    lifetime: 32,
    width: 14,
    height: 23,
    ammoMultiplier: 5,
    reloadMultiplier: 1.25,
    curHpMult: 1.45,
    dotMult: 1.6,
    execBonus: 0.03,
    dotDuration: 340,
    frontColor: Color.valueOf("fef08a"),
    backColor: Color.valueOf("a855f7")
});

// --- Apex Reaper Scaling Turret Block ---
var apexReaper = extend(ItemTurret, "apex-reaper", {
    setBars: function() {
        this.super$setBars();

        this.addBar("scale-power", func(function(e) {
            return new Bar(
                prov(function() {
                    var st = getTurretState(e);
                    var s = computeScalingStats(st, e);
                    return "T" + s.tier + " | Hits: " + st.hitStacks + " | Mats: " + st.materialPower + " | Cur: " + (s.currentHpPct * 100).toFixed(1) + "%";
                }),
                prov(function() {
                    var st = getTurretState(e);
                    return computeScalingStats(st, e).glowColor;
                }),
                floatp(function() {
                    var st = getTurretState(e);
                    var s = computeScalingStats(st, e);
                    return Mathf.clamp(s.power / 400, 0.05, 1);
                })
            );
        }));

        this.addBar("dot-exec", func(function(e) {
            return new Bar(
                prov(function() {
                    var st = getTurretState(e);
                    var s = computeScalingStats(st, e);
                    return "True DoT: " + (s.dotPctPerStack * 100).toFixed(1) + "%x" + s.maxDotStacks +
                        " | Exec <= " + (s.executePct * 100).toFixed(1) + "% (" + st.executes + ")";
                }),
                prov(function() {
                    return Color.valueOf("ff3b5c");
                }),
                floatp(function() {
                    var st = getTurretState(e);
                    var s = computeScalingStats(st, e);
                    return Mathf.clamp(s.executePct / 0.32, 0.1, 1);
                })
            );
        }));
    }
});

// Block properties (4x4 New Horizon-tier heavy siege turret)
apexReaper.size = 4;
apexReaper.health = 3200;
apexReaper.range = 280;
apexReaper.reload = 38;
apexReaper.recoil = 2.0;
apexReaper.recoils = 2; // independent left/right barrel recoil!
apexReaper.recoilTime = 24;
apexReaper.cooldownTime = 35;
apexReaper.shootWarmupSpeed = 0.065;
apexReaper.minWarmup = 0.65; // wings & rails deploy smoothly before opening fire!
apexReaper.rotateSpeed = 5.5;
apexReaper.inaccuracy = 1.2;
apexReaper.shootCone = 18;
apexReaper.maxAmmo = 60;
apexReaper.ammoPerShot = 1;
apexReaper.shake = 1.8;
apexReaper.shoot = new ShootAlternate(10.5);
apexReaper.shootY = 18.5;
apexReaper.shootSound = shootSfx;
apexReaper.ammoUseEffect = Fx.casing3;
apexReaper.heatColor = Color.valueOf("ff3b8d");
apexReaper.outlineRadius = 2;
apexReaper.outlineColor = Color.valueOf("232530");
apexReaper.coolant = apexReaper.consume(new ConsumeCoolant(0.45));
apexReaper.coolantMultiplier = 2.0;
apexReaper.targetAir = true;
apexReaper.targetGround = true;
apexReaper.configurable = true;
apexReaper.alwaysUnlocked = true;
apexReaper.envEnabled = Env.any;
apexReaper.category = Category.turret;
apexReaper.buildVisibility = BuildVisibility.shown;
apexReaper.requirements = ItemStack.with(
    Items.copper, 90,
    Items.lead, 65
);

// --- New Horizon-Style Multi-Part Mechanical + Geometric Singularity Drawer ---
var reaperDrawer = new DrawTurret();

// 1. Armored Side Truss Wings (flare open on warmup exposing violet hydraulic pistons)
var wingL = new RegionPart("-wing-l");
wingL.under = true;
wingL.outline = true;
wingL.progress = DrawPart.PartProgress.warmup;
wingL.moveX = -2.8;
wingL.moveY = 0.5;
wingL.moveRot = 8;
wingL.heatColor = Color.valueOf("c084fc");
reaperDrawer.parts.add(wingL);

var wingR = new RegionPart("-wing-r");
wingR.under = true;
wingR.outline = true;
wingR.progress = DrawPart.PartProgress.warmup;
wingR.moveX = 2.8;
wingR.moveY = 0.5;
wingR.moveRot = -8;
wingR.heatColor = Color.valueOf("c084fc");
reaperDrawer.parts.add(wingR);

// 2. Twin Split Railgun Barrels (extend on warmup + independent alternating recoil!)
var barrelR = new RegionPart("-barrel-r");
barrelR.under = true;
barrelR.outline = true;
barrelR.recoilIndex = 0; // matches first ShootAlternate shot (right side)
barrelR.progress = DrawPart.PartProgress.warmup;
barrelR.moveX = 0.5;
barrelR.moveY = 1.6;
barrelR.heatColor = Color.valueOf("ff3b8d");
barrelR.moves.add(new DrawPart.PartMove(DrawPart.PartProgress.recoil, 0, -3.8, 0));
reaperDrawer.parts.add(barrelR);

var barrelL = new RegionPart("-barrel-l");
barrelL.under = true;
barrelL.outline = true;
barrelL.recoilIndex = 1; // matches second ShootAlternate shot (left side)
barrelL.progress = DrawPart.PartProgress.warmup;
barrelL.moveX = -0.5;
barrelL.moveY = 1.6;
barrelL.heatColor = Color.valueOf("ff3b8d");
barrelL.moves.add(new DrawPart.PartMove(DrawPart.PartProgress.recoil, 0, -3.8, 0));
reaperDrawer.parts.add(barrelL);

// 3. Central Violet Plasma Lance (slides forward on warmup)
var lancePart = new RegionPart("-lance");
lancePart.under = true;
lancePart.outline = true;
lancePart.progress = DrawPart.PartProgress.warmup;
lancePart.moveY = 2.6;
lancePart.heatColor = Color.valueOf("e879f9");
reaperDrawer.parts.add(lancePart);

// 4. Spinning 4-Point Star Flare at the extended Plasma Lance tip
var lanceSpark = new ShapePart();
lanceSpark.y = 11.5;
lanceSpark.sides = 4;
lanceSpark.hollow = false;
lanceSpark.radius = 0;
lanceSpark.radiusTo = 2.6;
lanceSpark.rotateSpeed = 4.5;
lanceSpark.progress = DrawPart.PartProgress.warmup;
lanceSpark.color = Color.valueOf("e879f9");
lanceSpark.colorTo = Color.white;
lanceSpark.layer = Layer.effect;
reaperDrawer.parts.add(lanceSpark);

// 5. Singularity Core Inner Counter-Rotating Hexagon Ring (centered at y = -4.0)
var coreRingInner = new ShapePart();
coreRingInner.y = -4.0;
coreRingInner.hollow = true;
coreRingInner.circle = false;
coreRingInner.sides = 6;
coreRingInner.radius = 2.2;
coreRingInner.radiusTo = 6.2;
coreRingInner.stroke = 0;
coreRingInner.strokeTo = 1.3;
coreRingInner.rotateSpeed = -2.6;
coreRingInner.progress = DrawPart.PartProgress.warmup;
coreRingInner.color = Color.valueOf("f43f5e");
coreRingInner.colorTo = Color.valueOf("e879f9");
coreRingInner.layer = Layer.effect;
reaperDrawer.parts.add(coreRingInner);

// 6. 4-Blade Void Tri-Halo orbiting the Singularity Core
var coreHaloBlades = new HaloPart();
coreHaloBlades.y = -4.0;
coreHaloBlades.shapes = 4;
coreHaloBlades.tri = true;
coreHaloBlades.radius = 2.0;
coreHaloBlades.radiusTo = 3.2;
coreHaloBlades.triLength = 0;
coreHaloBlades.triLengthTo = 6.4;
coreHaloBlades.haloRadius = 4.2;
coreHaloBlades.haloRadiusTo = 8.0;
coreHaloBlades.haloRotateSpeed = 2.1;
coreHaloBlades.progress = DrawPart.PartProgress.warmup;
coreHaloBlades.color = Color.valueOf("c084fc");
coreHaloBlades.colorTo = Color.valueOf("ff3b6b");
coreHaloBlades.layer = Layer.effect;
reaperDrawer.parts.add(coreHaloBlades);

// 7. 8 Precision Outer Counter-Orbiting Energy Ticks
var coreOuterTicks = new HaloPart();
coreOuterTicks.y = -4.0;
coreOuterTicks.shapes = 8;
coreOuterTicks.tri = true;
coreOuterTicks.radius = 1.2;
coreOuterTicks.radiusTo = 1.8;
coreOuterTicks.triLength = 0;
coreOuterTicks.triLengthTo = 3.0;
coreOuterTicks.haloRadius = 7.5;
coreOuterTicks.haloRadiusTo = 11.8;
coreOuterTicks.haloRotateSpeed = -1.2;
coreOuterTicks.progress = DrawPart.PartProgress.warmup;
coreOuterTicks.color = Color.valueOf("38bdf8");
coreOuterTicks.colorTo = Color.valueOf("c084fc");
coreOuterTicks.layer = Layer.effect;
reaperDrawer.parts.add(coreOuterTicks);

apexReaper.drawer = reaperDrawer;

// Populate ammoTypes directly (early-game Copper/Lead/Coal/Scrap through endgame Surge/Carbide)
apexReaper.ammoTypes.put(Items.copper, copperBullet);
apexReaper.ammoTypes.put(Items.lead, leadBullet);
apexReaper.ammoTypes.put(Items.scrap, leadBullet);
apexReaper.ammoTypes.put(Items.coal, coalBullet);
apexReaper.ammoTypes.put(Items.graphite, graphiteBullet);
apexReaper.ammoTypes.put(Items.silicon, siliconBullet);
apexReaper.ammoTypes.put(Items.metaglass, siliconBullet);
apexReaper.ammoTypes.put(Items.pyratite, coalBullet);
apexReaper.ammoTypes.put(Items.titanium, titaniumBullet);
apexReaper.ammoTypes.put(Items.plastanium, plastaniumBullet);
apexReaper.ammoTypes.put(Items.thorium, thoriumBullet);
apexReaper.ammoTypes.put(Items.phaseFabric, phaseBullet);
apexReaper.ammoTypes.put(Items.surgeAlloy, surgeBullet);
if (Items.beryllium != null) apexReaper.ammoTypes.put(Items.beryllium, titaniumBullet);
if (Items.tungsten != null) apexReaper.ammoTypes.put(Items.tungsten, thoriumBullet);
if (Items.carbide != null) apexReaper.ammoTypes.put(Items.carbide, surgeBullet);
apexReaper.limitRange(8);

// Ensure visibility on Serpulo, Erekir, and every planet in Mindustry v8
if (apexReaper.shownPlanets != null) {
    Vars.content.planets().each(cons(function(p) {
        apexReaper.shownPlanets.add(p);
    }));
}

// Config handler for toggling Excess Material Infusion mode
apexReaper.config(java.lang.Boolean, new Cons2({
    get: function(build, val) {
        var st = getTurretState(build);
        if (st) st.infuseExcess = (val != null && typeof val.booleanValue === "function") ? val.booleanValue() : Boolean(val);
    }
}));

// --- Custom Turret Building Instance ---
apexReaper.buildType = function() {
    return extend(ItemTurret.ItemTurretBuild, apexReaper, {
        baseReloadSpeed: function() {
            var st = getTurretState(this);
            var s = computeScalingStats(st, this);
            return this.super$baseReloadSpeed() * s.reloadMult;
        },

        handleBullet: function(bullet, offsetX, offsetY, angleOffset) {
            this.super$handleBullet(bullet, offsetX, offsetY, angleOffset);
            if (bullet != null) {
                var st = getTurretState(this);
                bullet.data = computeScalingStats(st, this);
            }
        },

        acceptItem: function(source, item) {
            if (this.super$acceptItem(source, item)) return true;
            var st = getTurretState(this);
            return st != null && st.infuseExcess && item != null;
        },

        acceptStack: function(item, amount, source) {
            var st = getTurretState(this);
            if (st != null && st.infuseExcess && item != null) {
                return amount;
            }
            return this.super$acceptStack(item, amount, source);
        },

        handleItem: function(source, item) {
            var st = getTurretState(this);
            if (st != null && item != null) {
                st.materialPower += getMaterialWeight(item);
                if (item === Items.phaseFabric) st.phaseBonus += 1;
                if (item === Items.surgeAlloy) st.surgeBonus += 1;
            }

            if (this.super$acceptItem(source, item)) {
                this.super$handleItem(source, item);
            } else if (item != null && !Vars.headless && Mathf.chance(0.5)) {
                infuseEffect.at(this.x, this.y, 0, item.color);
            }
        },

        buildConfiguration: function(table) {
            var self = this;
            var cell = table.button(Icon.download, Styles.clearTogglei, run(function() {
                var st = getTurretState(self);
                self.configure(java.lang.Boolean.valueOf(!st.infuseExcess));
            })).size(42).update(cons(function(btn) {
                var st = getTurretState(self);
                btn.setChecked(st != null && st.infuseExcess);
            }));
            if (typeof cell.tooltip === "function") {
                cell.tooltip("Infuse Excess Materials (devour incoming items to permanently scale)");
            }
        },

        config: function() {
            var st = getTurretState(this);
            return java.lang.Boolean.valueOf(st != null && st.infuseExcess);
        },

        draw: function() {
            this.super$draw();

            // Dynamic Tier-Evolving New Horizon Animations around the turret
            var st = getTurretState(this);
            var s = computeScalingStats(st, this);
            var warm = this.warmup();
            var t = Time.time;

            if (s.power > 0 || warm > 0.05 || (st && st.infuseExcess)) {
                var intensity = Mathf.clamp(s.power / 250 + warm * 0.35, 0.28, 1.0);
                Draw.z(Layer.effect);

                // Tier 1+: Rotating hexagonal aura ring
                var ringRad = 18.0 + Mathf.sin(t * 0.07) * 1.1;
                Draw.color(s.glowColor, intensity * 0.72);
                Lines.stroke(1.1 + intensity * 0.9);
                Lines.poly(this.x, this.y, 6, ringRad, t * (0.8 + s.tier * 0.35));

                // Tier 2+: Secondary counter-rotating diamond sigil
                if (s.tier >= 2 || warm > 0.5) {
                    Draw.color(Color.white, s.glowColor, 0.55);
                    Draw.alpha(intensity * 0.55);
                    Lines.stroke(0.9 + warm * 0.6);
                    Lines.poly(this.x, this.y, 4, ringRad + 2.6, -t * 1.35 + 45);
                }

                // Tier 3+: Orbiting Void Energy Nodes / Reaper Shards
                if (s.tier >= 3) {
                    var orbCount = s.tier >= 4 ? 4 : 3;
                    var orbDist = 21.5 + Mathf.sin(t * 0.1) * 1.2;
                    for (var i = 0; i < orbCount; i++) {
                        var ang = t * (1.8 + s.tier * 0.35) + i * (360 / orbCount);
                        var ox = this.x + Angles.trnsx(ang, orbDist);
                        var oy = this.y + Angles.trnsy(ang, orbDist);
                        Draw.color(s.glowColor, 0.9);
                        Drawf.tri(ox, oy, 2.6, 5.8, ang + 90);
                        Draw.color(Color.white, 0.85);
                        Fill.circle(ox, oy, 1.3);
                    }
                }

                // Energy charge filaments from Singularity Core to Twin Railgun Muzzles when warmed up!
                if (warm > 0.25) {
                    var rot = this.rotation;
                    var cx = this.x + Angles.trnsx(rot - 90, 0, -4.0);
                    var cy = this.y + Angles.trnsy(rot - 90, 0, -4.0);
                    var pulse = 0.55 + 0.45 * Mathf.sin(t * 0.25);
                    for (var side = -1; side <= 1; side += 2) {
                        var mx = this.x + Angles.trnsx(rot - 90, side * 5.6, 17.5);
                        var my = this.y + Angles.trnsy(rot - 90, side * 5.6, 17.5);
                        Draw.color(s.glowColor, warm * pulse * 0.6);
                        Lines.stroke(0.9 + warm * 0.9);
                        Lines.line(cx, cy, mx, my);
                        Draw.color(Color.white, warm * pulse * 0.75);
                        Fill.circle(mx, my, 1.2 + warm * 1.1);
                    }
                }

                // Contracting Material Intake Vortex when Infuse Excess Mode is ON
                if (st && st.infuseExcess) {
                    var phase = (t * 0.03) % 1.0;
                    var inRad = 22.0 * (1.0 - phase) + 4.0;
                    Draw.color(Color.white, (1.0 - phase) * 0.55);
                    Lines.stroke(1.1);
                    Lines.circle(this.x, this.y, inRad);
                }

                Draw.reset();
            }
        },

        onRemoved: function() {
            this.super$onRemoved();
            delete turretStates[String(this.id)];
        },

        version: function() {
            return 3;
        },

        write: function(write) {
            this.super$write(write);
            var st = getTurretState(this);
            write.i(st.hitStacks);
            write.i(st.materialPower);
            write.i(st.phaseBonus);
            write.i(st.surgeBonus);
            write.i(st.executes);
            write.bool(st.infuseExcess);
        },

        read: function(read, revision) {
            this.super$read(read, revision);
            var st = getTurretState(this);
            if (revision >= 3) {
                st.hitStacks = read.i();
                st.materialPower = read.i();
                st.phaseBonus = read.i();
                st.surgeBonus = read.i();
                st.executes = read.i();
                st.infuseExcess = read.bool();
            }
        }
    });
};
