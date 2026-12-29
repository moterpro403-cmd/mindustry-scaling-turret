// Apex Reaper v2.2.0 - Balanced-to-OP Scaling Turret & Ancient Sovereign Capital Ship Mod (Mindustry v7 & v8)
// Core Philosophy: Humble, fair early-game start -> Earned late-game hyper-carry apex godhood.
// Mechanics:
//  1. Pure Hit Scaling (+1 per direct hit, +3 bonus stacks on Executes) across 5 Evolution Tiers:
//     - T1 Dormant     (0-49)    : Balanced early-game turret (90 Copper, 65 Lead; slow start).
//     - T2 Awakened    (50-149)  : Unlocks Void Arc (hits arc to nearby enemies, spreading DoT).
//     - T3 Overclocked (150-399) : Unlocks Central Plasma Lance (every 5th shot) + Execute Frenzy (+45% fire rate).
//     - T4 Sovereign   (400-999) : Unlocks Chain-Execute Void Nova (64r), Lance every 4th shot, 2x Void Arc.
//     - T5 Singularity (1000+)   : Earned OP Apex: 370 range, Lance every 3rd shot, 92r 3-chain Void Nova, 3x Arc.
//  2. Direct hits deal % Current Health damage (mitigated by armor, plus flat base damage).
//  3. Void Corrosion DoT deals stacking % Max Health TRUE damage/s (ignores armor) with live VFX & lock-on reticle.
//  4. Low-Health Execute kills enemies below threshold on hits, DoT ticks, Plasma Lance beams, or Void Novas.

function pickSound(names) {
    for (var i = 0; i < names.length; i++) {
        if (Sounds[names[i]] != null) return Sounds[names[i]];
    }
    return Sounds.none;
}

var shootSfx = pickSound(["shootSpectre", "shootBig", "shootDuo", "shoot"]);
var lanceSfx = pickSound(["shootForeshadow", "railgun", "shootSmite", "shootLancer", "laser"]);
var executeSfx = pickSound(["explosionTitan", "explosionCore", "explosionReactorNeoplasm", "explosionbig", "plasmaboom", "bang"]);
var arcSfx = pickSound(["shootArc", "spark", "shock"]);
var tierUpSfx = pickSound(["shootMalign", "shootAfflict", "laserblast", "unlock"]);

// Reusable zero-GC colors
var COL_VOID_DARK = Color.valueOf("6d28d9");
var COL_VOID_MID = Color.valueOf("a855f7");
var COL_VOID_BRIGHT = Color.valueOf("e879f9");
var COL_CRIMSON = Color.valueOf("ff2a55");
var COL_LOCKON = Color.valueOf("ff1e4d");
var COL_CYAN = Color.valueOf("38bdf8");
var COL_AMBER = Color.valueOf("fbbf24");
var COL_APEX_GOLD = Color.valueOf("fde047");

// --- Per-entity JS state stores (avoids Rhino JavaAdapter custom-field errors) ---
var turretStates = {};
var unitDots = {};
var sovereignAegis = {};
var modRefs = { sovereign: null };

function clearMap(obj) {
    for (var k in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, k)) {
            delete obj[k];
        }
    }
}

function isSovereignUnit(owner) {
    return owner != null && (owner instanceof Unit) && modRefs.sovereign != null && owner.type === modRefs.sovereign;
}

function getTurretState(owner) {
    if (owner == null) return null;
    var key = (owner instanceof Unit ? "u_" : "b_") + String(owner.id);
    var st = turretStates[key];
    if (!st) {
        var startStacks = isSovereignUnit(owner) ? 60 : 0; // Capital Ship launches battle-forged at T2 Awakened!
        st = {
            hitStacks: startStacks,
            executes: 0,
            shotCounter: 0,
            frenzyTimer: 0,
            lastTier: startStacks >= 50 ? 2 : 1
        };
        turretStates[key] = st;
    }
    return st;
}

Events.on(ResetEvent, cons(function() {
    clearMap(turretStates);
    clearMap(unitDots);
    clearMap(sovereignAegis);
}));

Events.on(UnitDestroyEvent, cons(function(ev) {
    if (ev != null && ev.unit != null) {
        var uid = String(ev.unit.id);
        delete unitDots[uid];
        delete turretStates["u_" + uid];
        delete sovereignAegis[uid];
    }
}));

// --- 5-Tier Balanced-to-OP Hit Scaling Formulas ---
function computeScalingStats(st, build) {
    var hits = st ? st.hitStacks : 0;
    var frenzy = st ? (st.frenzyTimer > 0) : false;
    var root = Math.sqrt(Math.max(0, hits));

    // Tier thresholds: balanced early, earned hyper-carry at T4/T5
    var tier = 1;
    var tierName = "Dormant";
    var glowColor = COL_CYAN;
    var dynRange = 250;
    var arcTargets = 0;
    var lanceInterval = 0; // 0 = locked until T3
    var novaRadius = 0;    // 0 = locked until T4
    var maxChains = 0;

    if (hits >= 1000) {
        tier = 5;
        tierName = "SINGULARITY";
        glowColor = COL_APEX_GOLD;
        dynRange = 370;
        arcTargets = 3;
        lanceInterval = 3;
        novaRadius = 92;
        maxChains = 3;
    } else if (hits >= 400) {
        tier = 4;
        tierName = "Sovereign";
        glowColor = COL_CRIMSON;
        dynRange = 335;
        arcTargets = 2;
        lanceInterval = 4;
        novaRadius = 64;
        maxChains = 2;
    } else if (hits >= 150) {
        tier = 3;
        tierName = "Overclocked";
        glowColor = COL_VOID_MID;
        dynRange = 305;
        arcTargets = 1;
        lanceInterval = 5;
    } else if (hits >= 50) {
        tier = 2;
        tierName = "Awakened";
        glowColor = COL_AMBER;
        dynRange = 275;
        arcTargets = 1;
    }

    // 1. Direct Hit: % of target CURRENT health (3.5% humble start -> 38% OP apex)
    var currentHpPct = Math.min(0.38, 0.035 + root * 0.0095 + (tier >= 5 ? 0.04 : 0));

    // 2. DoT: % of target MAX health per second per stack as TRUE damage (1.0% start -> 8.5%/s apex)
    var dotPctPerStack = Math.min(0.085, 0.010 + root * 0.0020 + (tier >= 5 ? 0.01 : 0));
    var maxDotStacks = Math.min(12, 4 + Math.floor(root / 5) + (tier >= 5 ? 2 : 0));

    // 3. Low-Health Execute threshold: % of target MAX health (8% start -> 34% apex; up to 40% with Phase ammo)
    var executePct = Math.min(0.34, 0.08 + root * 0.0068 + (tier >= 5 ? 0.03 : 0));

    // 4. Reload speed multiplier: 1.0x start -> 3.4x apex (x1.45 during Execute Frenzy!)
    var baseMult = Math.min(3.4, 1.0 + root * 0.072 + (tier >= 5 ? 0.25 : 0));
    var reloadMult = frenzy ? (baseMult * 1.45) : baseMult;

    return {
        power: hits,
        tier: tier,
        tierName: tierName,
        range: dynRange,
        arcTargets: arcTargets,
        lanceInterval: lanceInterval,
        novaRadius: novaRadius,
        maxChains: maxChains,
        frenzy: frenzy,
        currentHpPct: currentHpPct,
        dotPctPerStack: dotPctPerStack,
        maxDotStacks: maxDotStacks,
        executePct: executePct,
        reloadMult: reloadMult,
        glowColor: glowColor,
        sourceBuild: build || null
    };
}

// --- Custom Visual Effects ---
var reaperShootEffect = new Effect(18, 90, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(Color.white, e.color, fin);
    Drawf.tri(e.x, e.y, 4.5 * fout, 22 * fout, e.rotation);
    Drawf.tri(e.x, e.y, 4.5 * fout, 6 * fout, e.rotation + 180);
    Drawf.tri(e.x, e.y, 3.2 * fout, 13 * fout, e.rotation + 38);
    Drawf.tri(e.x, e.y, 3.2 * fout, 13 * fout, e.rotation - 38);
    Lines.stroke(fout * 1.8);
    Lines.circle(e.x, e.y, 2 + fin * 10);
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
    for (var i = 0; i < 4; i++) {
        Drawf.tri(e.x, e.y, 2.4 * fout, 10 * fout, e.rotation + i * 90 + 45);
    }
    Angles.randLenVectors(e.id, 5, 4 + fin * 18, new Floatc2({
        get: function(x, y) {
            Fill.circle(e.x + x, e.y + y, fout * 2.0);
        }
    }));
}));

var lancePointEffect = new Effect(24, 90, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(Color.white, e.color, fin);
    Drawf.tri(e.x, e.y, 3.8 * fout, 11 * fout, e.rotation + 90);
    Drawf.tri(e.x, e.y, 3.8 * fout, 11 * fout, e.rotation - 90);
    Lines.stroke(fout * 1.6);
    Lines.lineAngle(e.x, e.y, e.rotation, 12 * fout);
    Lines.lineAngle(e.x, e.y, e.rotation + 180, 12 * fout);
}));

var lancePierceEffect = new Effect(22, 90, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(Color.white, COL_CRIMSON, fin);
    Lines.stroke(fout * 2.4);
    Lines.circle(e.x, e.y, 4 + fin * 22);
    Drawf.tri(e.x, e.y, 4.5 * fout, 24 * fout, e.rotation);
    Drawf.tri(e.x, e.y, 4.5 * fout, 12 * fout, e.rotation + 180);
}));

var voidArcEffect = new Effect(16, 120, cons(function(e) {
    if (e.data == null) return;
    var fout = e.fout();
    var tx = e.data.x;
    var ty = e.data.y;
    var mx = (e.x + tx) * 0.5 + Mathf.range(5);
    var my = (e.y + ty) * 0.5 + Mathf.range(5);
    Draw.color(COL_VOID_BRIGHT, COL_CRIMSON, e.fin());
    Lines.stroke(fout * 2.6);
    Lines.line(e.x, e.y, mx, my);
    Lines.line(mx, my, tx, ty);
    Draw.color(Color.white, fout * 0.9);
    Lines.stroke(fout * 1.1);
    Lines.line(e.x, e.y, mx, my);
    Lines.line(mx, my, tx, ty);
}));

var voidNovaEffect = new Effect(34, 240, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var maxR = Math.max(48, e.rotation);
    var rad = 8 + fin * maxR;
    Draw.color(COL_VOID_DARK, COL_CRIMSON, fin);
    Draw.alpha(fout * 0.25);
    Fill.circle(e.x, e.y, rad * 0.72);
    Draw.color(COL_CRIMSON, COL_VOID_BRIGHT, fin);
    Lines.stroke(fout * 4.5);
    Lines.circle(e.x, e.y, rad);
    Lines.stroke(fout * 2.5);
    Lines.poly(e.x, e.y, 6, rad * 0.88, fin * 90);
    Draw.color(Color.white, COL_CRIMSON, fin);
    Lines.stroke(fout * 1.8);
    Lines.poly(e.x, e.y, 4, rad * 0.65, -fin * 120 + 45);
}));

var tierUpEffect = new Effect(45, 200, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(Color.white, e.color, fin);
    Lines.stroke(fout * 4.5);
    Lines.circle(e.x, e.y, 12 + fin * 56);
    Lines.stroke(fout * 3.0);
    Lines.poly(e.x, e.y, 6, 10 + fin * 44, fin * 90);
    for (var i = 0; i < 6; i++) {
        var ang = i * 60 + fin * 45;
        Drawf.tri(e.x + Angles.trnsx(ang, 14 + fin * 34), e.y + Angles.trnsy(ang, 14 + fin * 34), 4 * fout, 14 * fout, ang);
    }
}));

var executeEffect = new Effect(42, 160, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var rad = 10 + fin * 46;

    Draw.color(Color.valueOf("3b0764"), COL_CRIMSON, fin);
    Fill.circle(e.x, e.y, fout * 16);

    Draw.color(COL_CRIMSON, Color.white, fout * 0.55);
    Lines.stroke(fout * 4.0);
    Lines.circle(e.x, e.y, rad);

    Lines.stroke(fout * 2.5);
    Lines.poly(e.x, e.y, 4, rad * 0.85, 45 + fin * 35);

    var slash = 8 + fin * 24;
    Draw.color(COL_CRIMSON);
    Lines.stroke(fout * 6.0);
    Lines.line(e.x - slash, e.y - slash, e.x + slash, e.y + slash);
    Lines.line(e.x + slash, e.y - slash, e.x - slash, e.y + slash);

    Draw.color(Color.white);
    Lines.stroke(fout * 2.6);
    Lines.line(e.x - slash * 0.88, e.y - slash * 0.88, e.x + slash * 0.88, e.y + slash * 0.88);
    Lines.line(e.x + slash * 0.88, e.y - slash * 0.88, e.x - slash * 0.88, e.y + slash * 0.88);

    Draw.color(COL_VOID_BRIGHT, COL_CRIMSON, fin);
    Angles.randLenVectors(e.id, 16, 10 + fin * 48, new Floatc2({
        get: function(x, y) {
            Drawf.tri(e.x + x, e.y + y, fout * 3.5, fout * 9.5, Mathf.angle(x, y));
        }
    }));
}));

var voidApplyEffect = new Effect(22, 80, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(COL_VOID_BRIGHT, COL_CRIMSON, fin);
    Lines.stroke(fout * 2.4);
    Lines.poly(e.x, e.y, 4, 3 + fout * 18, 45 + fin * 45);
    for (var i = 0; i < 4; i++) {
        var ang = i * 90 + 45;
        var d = 4 + fout * 14;
        Drawf.tri(e.x + Angles.trnsx(ang, d), e.y + Angles.trnsy(ang, d), 2.2 * fout, 7.5 * fout, ang + 180);
    }
}));

var voidTickEffect = new Effect(28, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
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
    Draw.color(COL_VOID_MID, COL_CRIMSON, fin);
    Lines.stroke(fout * 2.2);
    Lines.circle(e.x, e.y, rad);
    Lines.stroke(fout * 1.3);
    Lines.poly(e.x, e.y, 6, rad * 0.78, fin * 60);
    Draw.color(Color.white, COL_VOID_BRIGHT, fin);
    Angles.randLenVectors(e.id, 6, 3 + fin * (10 + e.rotation * 0.45), new Floatc2({
        get: function(x, y) {
            Lines.stroke(fout * 1.3);
            Lines.lineAngle(e.x + x, e.y + y, Mathf.angle(x, y), 2 + fout * 4.5);
        }
    }));
}));

function isEntityAlive(ent) {
    if (ent == null || ent.dead) return false;
    if (typeof ent.isAdded === "function") return ent.isAdded();
    return !!ent.added;
}

// Genuine Void True Damage: strips shield first, then directly erodes health
// (bypasses armor, status immunities like NHUnitTypes.immunise, and boss rawDamage DPS caps!)
function dealVoidTrueDamage(unit, amount) {
    if (unit == null || unit.dead || !unit.type.killable || amount <= 0) return;
    unit.hitTime = 1.0;
    var rem = amount;
    if (unit.shield > 0) {
        var sh = Math.min(unit.shield, rem);
        unit.shield -= sh;
        unit.shieldAlpha = 1.0;
        rem -= sh;
    }
    if (rem > 0) {
        unit.health -= rem;
        if (unit.health <= 0 && !unit.dead) {
            unit.kill();
        }
    }
}

// Void Siphon: heals Ancient Sovereign hull & shield on landed Apex Reaper hits / Executes
function siphonSovereign(sourceBuild, hullHeal, shieldHeal) {
    if (!isSovereignUnit(sourceBuild) || !isEntityAlive(sourceBuild)) return;
    if (hullHeal > 0 && sourceBuild.health < sourceBuild.maxHealth) {
        sourceBuild.health = Math.min(sourceBuild.maxHealth, sourceBuild.health + hullHeal);
    }
    if (shieldHeal > 0) {
        sourceBuild.shield = Math.min(220000, sourceBuild.shield + shieldHeal);
    }
}

// --- Stack & Tier Progression Helper ---
function addHitStacks(build, count) {
    if (!isEntityAlive(build)) return;
    var st = getTurretState(build);
    if (!st) return;
    var mult = isSovereignUnit(build) ? 3 : 1;
    st.hitStacks += count * mult;
    var s = computeScalingStats(st, build);
    if (s.tier > st.lastTier) {
        st.lastTier = s.tier;
        if (!Vars.headless) {
            tierUpEffect.at(build.x, build.y, 0, s.glowColor);
            Effect.shake(4 + s.tier, 18, build.x, build.y);
            tierUpSfx.at(build.x, build.y, 1.0, 0.85);
        }
    }
}

// --- Apply / Stack Void Corrosion Helper (tracks even status-immune bosses!) ---
function applyVoidStacks(unit, snap, dotMult, execBonus, dotDuration, stacksToAdd) {
    if (unit == null || unit.dead) return null;
    var key = String(unit.id);
    var dotPct = snap.dotPctPerStack * dotMult;
    var execPct = Math.min(0.42, snap.executePct + execBonus);
    var dot = unitDots[key];
    if (!dot) {
        dot = {
            unit: unit,
            remaining: dotDuration,
            dotPctPerStack: dotPct,
            stacks: Math.min(snap.maxDotStacks, stacksToAdd),
            execPct: execPct,
            pulseTimer: 0,
            sourceBuild: snap.sourceBuild
        };
        unitDots[key] = dot;
    } else {
        dot.unit = unit;
        dot.remaining = Math.max(dot.remaining || 0, dotDuration);
        dot.stacks = Math.min(snap.maxDotStacks, dot.stacks + stacksToAdd);
        dot.dotPctPerStack = Math.max(dot.dotPctPerStack, dotPct);
        dot.execPct = Math.max(dot.execPct, execPct);
        if (snap.sourceBuild != null) dot.sourceBuild = snap.sourceBuild;
    }
    unit.apply(voidCorrosion, dotDuration);
    return dot;
}

// --- Execute + Frenzy + T4/T5 Chain-Execute Void Nova Helper ---
function tryExecuteUnit(unit, execPct, sourceBuild, chainDepth) {
    if (unit == null || unit.dead || !unit.type.killable) return false;
    if (unit.maxHealth <= 0) return false;

    if (unit.health <= unit.maxHealth * execPct) {
        var ux = unit.x;
        var uy = unit.y;
        var depth = chainDepth || 0;

        if (!Vars.headless) {
            executeEffect.at(ux, uy);
            Effect.shake(5, 16, ux, uy);
            executeSfx.at(ux, uy, Mathf.random(0.9, 1.1), depth > 0 ? 0.65 : 0.85);
        }
        delete unitDots[String(unit.id)];

        var ownerTeam = null;
        var snap = null;
        if (isEntityAlive(sourceBuild)) {
            ownerTeam = sourceBuild.team;
            var st = getTurretState(sourceBuild);
            if (st) {
                st.executes += 1;
                addHitStacks(sourceBuild, 3);
                siphonSovereign(sourceBuild, 45000, 45000);
                snap = computeScalingStats(st, sourceBuild);
                // Tier 3+: Trigger 3-second Execute Frenzy (+45% fire rate!)
                if (snap.tier >= 3) {
                    st.frenzyTimer = 180;
                }
            }
        }

        unit.kill();

        // Tier 4 & 5: Chain-Execute Void Nova shockwave!
        if (snap != null && snap.novaRadius > 0 && ownerTeam != null && depth < snap.maxChains) {
            var novaR = isSovereignUnit(sourceBuild) ? snap.novaRadius * 1.65 : snap.novaRadius;
            if (!Vars.headless) {
                voidNovaEffect.at(ux, uy, novaR);
            }
            var victims = [];
            Units.nearbyEnemies(ownerTeam, ux, uy, novaR, cons(function(other) {
                if (other != null && !other.dead && other.id !== unit.id) {
                    victims.push(other);
                }
            }));
            for (var i = 0; i < victims.length; i++) {
                var v = victims[i];
                if (v.dead) continue;
                var novaDmg = v.health * snap.currentHpPct * (snap.tier >= 5 ? 0.75 : 0.55);
                if (novaDmg > 0) {
                    if (isSovereignUnit(sourceBuild)) {
                        dealVoidTrueDamage(v, novaDmg * 0.5);
                        if (!v.dead) v.damage(novaDmg * 0.5);
                    } else {
                        v.damage(novaDmg);
                    }
                }
                if (!v.dead) {
                    var vdot = applyVoidStacks(v, snap, 1.0, 0, 260, 2);
                    if (vdot) {
                        tryExecuteUnit(v, vdot.execPct, sourceBuild, depth + 1);
                    }
                }
            }
        }
        return true;
    }
    return false;
}

// --- Tier 2+ Void Arc Helper (jumps DoT to nearby enemies) ---
function triggerVoidArc(originUnit, ownerTeam, snap, dotMult, execBonus) {
    if (snap == null || snap.arcTargets <= 0 || originUnit == null || ownerTeam == null) return;
    var arcR = isSovereignUnit(snap.sourceBuild) ? 130 : 58;
    var nearby = [];
    Units.nearbyEnemies(ownerTeam, originUnit.x, originUnit.y, arcR, cons(function(other) {
        if (other != null && !other.dead && other.id !== originUnit.id) {
            nearby.push(other);
        }
    }));
    var count = Math.min(snap.arcTargets, nearby.length);
    if (count > 0 && !Vars.headless && Mathf.chance(0.45)) {
        arcSfx.at(originUnit.x, originUnit.y, Mathf.random(1.0, 1.25), 0.35);
    }
    for (var i = 0; i < count; i++) {
        var target = nearby[i];
        if (target.dead) continue;
        if (!Vars.headless) {
            voidArcEffect.at(originUnit.x, originUnit.y, 0, COL_VOID_BRIGHT, { x: target.x, y: target.y });
        }
        var arcDmg = target.health * snap.currentHpPct * 0.45;
        if (arcDmg > 0) target.damage(arcDmg);
        if (!target.dead) {
            var adot = applyVoidStacks(target, snap, dotMult * 0.85, execBonus, 210, 1);
            if (adot) tryExecuteUnit(target, adot.execPct, snap.sourceBuild, 0);
        }
    }
}

// Shared Void Corrosion VFX renderer (works on both normal units AND status-immune bosses!)
function drawVoidCorrosionVfx(unit, dot) {
    if (unit == null || unit.dead) return;
    var stacks = dot ? dot.stacks : 1;
    var execPct = dot ? dot.execPct : 0.08;
    var t = Time.time;
    var hitRad = Math.max(6, unit.hitSize * 0.62);
    var intensity = Mathf.clamp(0.45 + stacks * 0.075, 0.45, 1.0);
    var hpFrac = unit.maxHealth > 0 ? (unit.health / unit.maxHealth) : 1;
    var nearExec = hpFrac <= Math.min(0.95, execPct * 1.9);

    Draw.z(Layer.effect);

    var ringRad = hitRad + 3.2 + Mathf.sin(t * 0.12) * 0.9;
    Draw.color(COL_VOID_MID, COL_CRIMSON, nearExec ? 0.75 : Mathf.clamp(stacks / 10, 0, 0.65));
    Draw.alpha(intensity * 0.78);
    Lines.stroke(0.95 + Math.min(2.2, stacks * 0.18));
    Lines.poly(unit.x, unit.y, 6, ringRad, t * (1.2 + stacks * 0.35));

    var shardCount = Math.min(8, Math.max(1, stacks));
    var shardDist = ringRad + 2.6;
    for (var i = 0; i < shardCount; i++) {
        var ang = -t * (1.8 + stacks * 0.25) + i * (360 / shardCount);
        var sx = unit.x + Angles.trnsx(ang, shardDist);
        var sy = unit.y + Angles.trnsy(ang, shardDist);
        Draw.color(nearExec ? COL_CRIMSON : COL_VOID_BRIGHT, 0.92);
        Drawf.tri(sx, sy, Math.min(4.5, 1.9 + hitRad * 0.03), Math.min(12, 4.8 + hitRad * 0.08), ang + 90);
        Draw.color(Color.white, 0.8);
        Fill.circle(sx, sy, Math.min(2.2, 0.9 + hitRad * 0.015));
    }

    if (stacks >= 3) {
        Draw.color(COL_VOID_DARK, 0.20 + Math.min(0.22, stacks * 0.025));
        Fill.circle(unit.x, unit.y, hitRad * 0.65);
        Draw.color(COL_VOID_BRIGHT, 0.65);
        Lines.stroke(1.0);
        Lines.poly(unit.x, unit.y, 4, hitRad * 0.85, -t * 2.1 + 45);
    }

    if (nearExec) {
        var pulse = 0.55 + 0.45 * Mathf.sin(t * 0.35);
        var lockRad = hitRad + 6.0 - pulse * 2.4;
        Draw.color(COL_LOCKON, 0.78 + pulse * 0.22);
        Lines.stroke(1.5 + pulse * 1.0);
        Lines.circle(unit.x, unit.y, lockRad);

        for (var j = 0; j < 4; j++) {
            var a2 = t * 2.4 + j * 90 + 45;
            var bx = unit.x + Angles.trnsx(a2, lockRad + 3.5);
            var by = unit.y + Angles.trnsy(a2, lockRad + 3.5);
            Drawf.tri(bx, by, Math.min(6.0, 2.8 + hitRad * 0.04), Math.min(14.0, 6.2 + hitRad * 0.09), a2 + 180);
        }

        var xLen = hitRad * 0.55;
        Draw.color(Color.white, COL_LOCKON, 0.55);
        Draw.alpha(0.45 + pulse * 0.4);
        Lines.stroke(1.4);
        Lines.line(unit.x - xLen, unit.y - xLen, unit.x + xLen, unit.y + xLen);
        Lines.line(unit.x + xLen, unit.y - xLen, unit.x - xLen, unit.y + xLen);
    }

    Draw.reset();
}

// --- Global Void Corrosion True-Damage DoT Ticker (bypasses status immunity & boss DPS caps!) ---
Events.run(Trigger.update, function() {
    if (!Vars.state.isPlaying()) return;
    var dt = Time.delta;
    if (dt <= 0) return;

    var toDelete = [];
    for (var key in unitDots) {
        if (!Object.prototype.hasOwnProperty.call(unitDots, key)) continue;
        var dot = unitDots[key];
        if (!dot || !dot.unit || dot.unit.dead || !isEntityAlive(dot.unit)) {
            toDelete.push(key);
            continue;
        }
        dot.remaining = (dot.remaining || 0) - dt;
        if (dot.remaining <= 0) {
            toDelete.push(key);
            continue;
        }

        var unit = dot.unit;
        var pctPerSec = dot.dotPctPerStack * dot.stacks;
        var trueDmgPerTick = unit.maxHealth * pctPerSec * (dt / 60);
        if (trueDmgPerTick > 0) {
            dealVoidTrueDamage(unit, trueDmgPerTick);
        }
        if (unit.dead) {
            toDelete.push(key);
            continue;
        }

        if (!Vars.headless) {
            if (Mathf.chanceDelta(0.24 + dot.stacks * 0.04)) {
                Tmp.v1.rnd(Mathf.range(unit.type.hitSize * 0.55));
                voidTickEffect.at(unit.x + Tmp.v1.x, unit.y + Tmp.v1.y);
            }
            dot.pulseTimer = (dot.pulseTimer || 0) + dt;
            var pulseInterval = Math.max(16, 36 - dot.stacks * 2);
            if (dot.pulseTimer >= pulseInterval) {
                dot.pulseTimer = 0;
                voidPulseEffect.at(unit.x, unit.y, unit.type.hitSize);
            }
        }

        if (tryExecuteUnit(unit, dot.execPct, dot.sourceBuild, 0)) {
            toDelete.push(key);
        }
    }
    for (var d = 0; d < toDelete.length; d++) {
        delete unitDots[toDelete[d]];
    }
});

// Render Void Corrosion VFX on status-immune bosses (where StatusEffect.draw is skipped!)
Events.run(Trigger.draw, function() {
    if (Vars.headless || !Vars.state.isGame()) return;
    for (var key in unitDots) {
        if (!Object.prototype.hasOwnProperty.call(unitDots, key)) continue;
        var dot = unitDots[key];
        if (!dot || !dot.unit || dot.unit.dead) continue;
        if (!dot.unit.hasEffect(voidCorrosion)) {
            drawVoidCorrosionVfx(dot.unit, dot);
        }
    }
});

// --- Custom StatusEffect: Max-Health % True Damage DoT Badge & VFX ---
var voidCorrosion = extend(StatusEffect, "void-corrosion", {
    update: function(unit, entryOrTime) {
        // Damage & execute are ticked universally by Trigger.update above so status-immune bosses cannot dodge it!
    },

    draw: function(unit) {
        if (unit == null || unit.dead) return;
        drawVoidCorrosionVfx(unit, unitDots[String(unit.id)]);
    },

    onRemoved: function(unit) {
        // Handled cleanly by Trigger.update so status-immune cleanups don't wipe tracked boss DoT
    }
});

voidCorrosion.color = COL_VOID_MID;
voidCorrosion.effect = Fx.none;
voidCorrosion.effectChance = 0;
voidCorrosion.applyEffect = voidApplyEffect;
voidCorrosion.applyExtend = true;
voidCorrosion.parentizeApplyEffect = true;
voidCorrosion.damage = 0;
voidCorrosion.show = true;

// --- Tier 3+ Central Plasma Lance Piercing Rail Beam ---
var plasmaLanceBullet = extend(RailBulletType, {
    hitEntity: function(b, entity, health) {
        this.super$hitEntity(b, entity, health);

        var snap = (b != null && b.data != null && typeof b.data === "object")
            ? b.data
            : computeScalingStats(b != null && b.owner != null ? getTurretState(b.owner) : null, b != null ? b.owner : null);

        addHitStacks(snap.sourceBuild, 1);

        if (entity instanceof Unit) {
            var unit = entity;
            if (unit.dead) return;

            var fromSov = isSovereignUnit(snap.sourceBuild);
            if (fromSov) siphonSovereign(snap.sourceBuild, 3200, 4200);

            // 1.5x Current-HP% hit damage (with Void True Pierce on boss-tier Ancient Sovereign!)
            var curDmg = unit.health * snap.currentHpPct * 1.5;
            if (curDmg > 0) {
                if (fromSov) {
                    dealVoidTrueDamage(unit, curDmg * 0.45);
                    if (!unit.dead) unit.damage(curDmg * 0.55);
                } else {
                    unit.damage(curDmg);
                }
            }
            if (unit.dead) return;

            // Applies +2 Void Corrosion stacks immediately!
            var dot = applyVoidStacks(unit, snap, fromSov ? 1.55 : 1.3, fromSov ? 0.04 : 0.02, 320, 2);
            if (dot) {
                tryExecuteUnit(unit, dot.execPct, snap.sourceBuild, 0);
            }
        }
    }
});
plasmaLanceBullet.length = 580;
plasmaLanceBullet.damage = 160;
plasmaLanceBullet.pierceCap = 8;
plasmaLanceBullet.pierceDamageFactor = 0.05;
plasmaLanceBullet.pointEffectSpace = 18;
plasmaLanceBullet.pointEffect = lancePointEffect;
plasmaLanceBullet.pierceEffect = lancePierceEffect;
plasmaLanceBullet.trailColor = COL_VOID_BRIGHT;

// --- Plastanium Cluster Void Shrapnel Frag ---
var voidFragBullet = extend(BasicBulletType, {
    hitEntity: function(b, entity, health) {
        this.super$hitEntity(b, entity, health);
        if (entity instanceof Unit && !entity.dead) {
            var snap = (b != null && b.data != null && typeof b.data === "object")
                ? b.data
                : computeScalingStats(b != null && b.owner != null ? getTurretState(b.owner) : null, b != null ? b.owner : null);
            var dot = applyVoidStacks(entity, snap, 0.75, 0, 180, 1);
            if (dot) tryExecuteUnit(entity, dot.execPct, snap.sourceBuild, 0);
        }
    }
});
voidFragBullet.speed = 5.5;
voidFragBullet.lifetime = 16;
voidFragBullet.damage = 14;
voidFragBullet.width = 6;
voidFragBullet.height = 10;
voidFragBullet.frontColor = Color.valueOf("d9f99d");
voidFragBullet.backColor = COL_VOID_MID;
voidFragBullet.trailColor = COL_VOID_MID;
voidFragBullet.trailLength = 5;
voidFragBullet.trailWidth = 1.4;

// --- Custom Scaling Bullet Factory ---
function makeScalingBullet(opts) {
    var bullet = extend(BasicBulletType, {
        hitEntity: function(b, entity, health) {
            this.super$hitEntity(b, entity, health);

            var snap = (b != null && b.data != null && typeof b.data === "object")
                ? b.data
                : computeScalingStats(null, null);

            addHitStacks(snap.sourceBuild, 1);

            if (entity instanceof Unit) {
                var unit = entity;
                if (unit.dead) return;

                var fromSov = isSovereignUnit(snap.sourceBuild);
                if (fromSov) siphonSovereign(snap.sourceBuild, 1600, 2200);

                // 1) Current Health Damage (boss-tier Sovereign converts 35% into armor/cap-piercing Void True Damage!)
                var curPct = snap.currentHpPct * opts.curHpMult;
                var currentHpDamage = unit.health * curPct;
                if (currentHpDamage > 0) {
                    if (fromSov) {
                        dealVoidTrueDamage(unit, currentHpDamage * 0.35);
                        if (!unit.dead) unit.damage(currentHpDamage * 0.65);
                    } else {
                        unit.damage(currentHpDamage);
                    }
                }

                if (unit.dead) return;

                // 2) Apply / Stack Max-HP% True Damage DoT
                var dot = applyVoidStacks(unit, snap, opts.dotMult, opts.execBonus, opts.dotDuration, fromSov ? 2 : 1);

                // Optional ammo bonus status (e.g. Coal/Pyratite burning)
                if (opts.extraStatus != null) {
                    unit.apply(opts.extraStatus, 180);
                }

                // 3) Tier 2+ Void Arc jump to nearby enemies
                if (snap.arcTargets > 0) {
                    triggerVoidArc(unit, b.team, snap, opts.dotMult, opts.execBonus);
                }

                // 4) Low-Health Execute check
                if (dot) {
                    tryExecuteUnit(unit, dot.execPct, snap.sourceBuild, 0);
                }
            }
        },

        hitTile: function(b, build, x, y, initialHealth, direct) {
            this.super$hitTile(b, build, x, y, initialHealth, direct);

            if (!direct || build == null || build.team === b.team || build.dead) return;

            var snap = (b != null && b.data != null && typeof b.data === "object")
                ? b.data
                : computeScalingStats(null, null);

            addHitStacks(snap.sourceBuild, 1);

            var bldgCurDmg = build.health * snap.currentHpPct * opts.curHpMult * 0.32;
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
        bullet.homingRange = 95;
    }
    if (opts.pierceCap) {
        bullet.pierce = true;
        bullet.pierceCap = opts.pierceCap;
        bullet.pierceDamageFactor = 0.2;
    }
    if (opts.fragBullets) {
        bullet.fragBullets = opts.fragBullets;
        bullet.fragBullet = voidFragBullet;
        bullet.fragSpread = 28;
    }
    if (opts.lightning) {
        bullet.lightning = opts.lightning;
        bullet.lightningLength = 7;
        bullet.lightningDamage = 18;
        bullet.lightningColor = COL_VOID_BRIGHT;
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
    bullet.knockback = 0.45;
    return bullet;
}

// --- Distinct Ammo Variants (Balanced Wave-1 Farmers -> OP Endgame Specialists) ---
var copperBullet = makeScalingBullet({
    speed: 7.4,
    flatDamage: 10,
    lifetime: 40,
    width: 9,
    height: 14,
    ammoMultiplier: 2,
    reloadMultiplier: 0.95,
    curHpMult: 0.80,
    dotMult: 0.80,
    execBonus: 0.0,
    dotDuration: 200,
    frontColor: Color.valueOf("fed7aa"),
    backColor: Color.valueOf("ea580c")
});

var leadBullet = makeScalingBullet({
    speed: 7.6,
    flatDamage: 12,
    lifetime: 39,
    width: 9,
    height: 15,
    ammoMultiplier: 2,
    reloadMultiplier: 1.0,
    curHpMult: 0.85,
    dotMult: 0.85,
    execBonus: 0.0,
    dotDuration: 210,
    frontColor: Color.valueOf("ddd6fe"),
    backColor: Color.valueOf("8b5cf6")
});

var coalBullet = makeScalingBullet({
    speed: 7.6,
    flatDamage: 15,
    lifetime: 39,
    width: 10,
    height: 15,
    ammoMultiplier: 3,
    reloadMultiplier: 0.98,
    curHpMult: 0.92,
    dotMult: 1.05,
    execBonus: 0.0,
    dotDuration: 240,
    extraStatus: StatusEffects.burning,
    frontColor: Color.valueOf("fde68a"),
    backColor: Color.valueOf("dc2626")
});

var graphiteBullet = makeScalingBullet({
    speed: 8.2,
    flatDamage: 19,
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

var siliconBullet = makeScalingBullet({
    speed: 8.8,
    flatDamage: 18,
    lifetime: 37,
    width: 10,
    height: 16,
    ammoMultiplier: 3,
    reloadMultiplier: 1.15,
    homingPower: 0.08,
    curHpMult: 1.0,
    dotMult: 1.0,
    execBonus: 0.01,
    dotDuration: 240,
    frontColor: Color.valueOf("e0f2fe"),
    backColor: Color.valueOf("6366f1")
});

var titaniumBullet = makeScalingBullet({
    speed: 9.0,
    flatDamage: 24,
    lifetime: 36,
    width: 11,
    height: 18,
    ammoMultiplier: 3,
    reloadMultiplier: 1.15,
    curHpMult: 1.12,
    dotMult: 1.12,
    execBonus: 0.01,
    dotDuration: 260,
    frontColor: Color.valueOf("bae6fd"),
    backColor: Color.valueOf("38bdf8")
});

var plastaniumBullet = makeScalingBullet({
    speed: 8.6,
    flatDamage: 26,
    lifetime: 36,
    width: 12,
    height: 19,
    ammoMultiplier: 4,
    reloadMultiplier: 1.1,
    fragBullets: 3,
    curHpMult: 1.22,
    dotMult: 1.15,
    execBonus: 0.015,
    dotDuration: 270,
    frontColor: Color.valueOf("d9f99d"),
    backColor: Color.valueOf("84cc16")
});

var thoriumBullet = makeScalingBullet({
    speed: 9.8,
    flatDamage: 36,
    lifetime: 35,
    width: 13,
    height: 21,
    ammoMultiplier: 4,
    reloadMultiplier: 1.05,
    pierceCap: 3,
    curHpMult: 1.30,
    dotMult: 1.35,
    execBonus: 0.02,
    dotDuration: 300,
    frontColor: Color.valueOf("fbcfe8"),
    backColor: Color.valueOf("ec4899")
});

var phaseBullet = makeScalingBullet({
    speed: 13.0,
    flatDamage: 40,
    lifetime: 30,
    width: 13,
    height: 23,
    ammoMultiplier: 5,
    reloadMultiplier: 1.22,
    curHpMult: 1.35,
    dotMult: 1.40,
    execBonus: 0.06,
    dotDuration: 320,
    frontColor: Color.valueOf("fde68a"),
    backColor: Color.valueOf("f43f5e")
});

var surgeBullet = makeScalingBullet({
    speed: 10.6,
    flatDamage: 48,
    lifetime: 32,
    width: 14,
    height: 23,
    ammoMultiplier: 5,
    reloadMultiplier: 1.25,
    lightning: 2,
    curHpMult: 1.45,
    dotMult: 1.65,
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
                    var frenzyTag = s.frenzy ? " [FRENZY!]" : "";
                    return "T" + s.tier + " " + s.tierName + frenzyTag + " | Hits: " + st.hitStacks + " | Cur: " + (s.currentHpPct * 100).toFixed(1) + "%";
                }),
                prov(function() {
                    var st = getTurretState(e);
                    var s = computeScalingStats(st, e);
                    return s.frenzy ? COL_CRIMSON : s.glowColor;
                }),
                floatp(function() {
                    var st = getTurretState(e);
                    var s = computeScalingStats(st, e);
                    return Mathf.clamp(s.power / 1000, 0.04, 1);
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
                    return COL_CRIMSON;
                }),
                floatp(function() {
                    var st = getTurretState(e);
                    var s = computeScalingStats(st, e);
                    return Mathf.clamp(s.executePct / 0.34, 0.1, 1);
                })
            );
        }));
    }
});

// Block properties (Balanced humble start -> OP earned Singularity)
apexReaper.size = 4;
apexReaper.health = 2800;
apexReaper.range = 250;
apexReaper.reload = 52; // deliberately steady at T1 -> ramps to 3.4x (+Frenzy!) by T5
apexReaper.recoil = 2.0;
apexReaper.recoils = 2;
apexReaper.recoilTime = 24;
apexReaper.cooldownTime = 35;
apexReaper.shootWarmupSpeed = 0.065;
apexReaper.minWarmup = 0.65;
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

var barrelR = new RegionPart("-barrel-r");
barrelR.under = true;
barrelR.outline = true;
barrelR.recoilIndex = 0;
barrelR.progress = DrawPart.PartProgress.warmup;
barrelR.moveX = 0.5;
barrelR.moveY = 1.6;
barrelR.heatColor = Color.valueOf("ff3b8d");
barrelR.moves.add(new DrawPart.PartMove(DrawPart.PartProgress.recoil, 0, -3.8, 0));
reaperDrawer.parts.add(barrelR);

var barrelL = new RegionPart("-barrel-l");
barrelL.under = true;
barrelL.outline = true;
barrelL.recoilIndex = 1;
barrelL.progress = DrawPart.PartProgress.warmup;
barrelL.moveX = -0.5;
barrelL.moveY = 1.6;
barrelL.heatColor = Color.valueOf("ff3b8d");
barrelL.moves.add(new DrawPart.PartMove(DrawPart.PartProgress.recoil, 0, -3.8, 0));
reaperDrawer.parts.add(barrelL);

var lancePart = new RegionPart("-lance");
lancePart.under = true;
lancePart.outline = true;
lancePart.progress = DrawPart.PartProgress.warmup;
lancePart.moveY = 2.6;
lancePart.heatColor = COL_VOID_BRIGHT;
reaperDrawer.parts.add(lancePart);

var lanceSpark = new ShapePart();
lanceSpark.y = 11.5;
lanceSpark.sides = 4;
lanceSpark.hollow = false;
lanceSpark.radius = 0;
lanceSpark.radiusTo = 2.6;
lanceSpark.rotateSpeed = 4.5;
lanceSpark.progress = DrawPart.PartProgress.warmup;
lanceSpark.color = COL_VOID_BRIGHT;
lanceSpark.colorTo = Color.white;
lanceSpark.layer = Layer.effect;
reaperDrawer.parts.add(lanceSpark);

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
coreRingInner.colorTo = COL_VOID_BRIGHT;
coreRingInner.layer = Layer.effect;
reaperDrawer.parts.add(coreRingInner);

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
coreOuterTicks.color = COL_CYAN;
coreOuterTicks.colorTo = Color.valueOf("c084fc");
coreOuterTicks.layer = Layer.effect;
reaperDrawer.parts.add(coreOuterTicks);

apexReaper.drawer = reaperDrawer;

// Populate ammoTypes directly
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
apexReaper.limitRange(10);

if (apexReaper.shownPlanets != null) {
    Vars.content.planets().each(cons(function(p) {
        apexReaper.shownPlanets.add(p);
    }));
}

// --- Custom Turret Building Instance ---
apexReaper.buildType = function() {
    return extend(ItemTurret.ItemTurretBuild, apexReaper, {
        updateTile: function() {
            this.super$updateTile();
            var st = getTurretState(this);
            if (st && st.frenzyTimer > 0) {
                st.frenzyTimer = Math.max(0, st.frenzyTimer - Time.delta);
            }
        },

        range: function() {
            var st = getTurretState(this);
            return computeScalingStats(st, this).range;
        },

        baseReloadSpeed: function() {
            var st = getTurretState(this);
            var s = computeScalingStats(st, this);
            return this.super$baseReloadSpeed() * s.reloadMult;
        },

        handleBullet: function(bullet, offsetX, offsetY, angleOffset) {
            this.super$handleBullet(bullet, offsetX, offsetY, angleOffset);
            var st = getTurretState(this);
            var s = computeScalingStats(st, this);
            if (bullet != null) {
                bullet.data = s;
                // Dynamically stretch bullet lifetime to match expanded T2-T5 turret range!
                if (bullet.type.speed > 0.1) {
                    bullet.lifetime = (s.range + 16) / bullet.type.speed;
                }
            }

            // Tier 3+: Central Plasma Lance fires every 5th (T3) / 4th (T4) / 3rd (T5) shot!
            if (st && s.lanceInterval > 0) {
                st.shotCounter += 1;
                if (st.shotCounter >= s.lanceInterval) {
                    st.shotCounter = 0;
                    var lx = this.x + Angles.trnsx(this.rotation - 90, 0, 14);
                    var ly = this.y + Angles.trnsy(this.rotation - 90, 0, 14);
                    plasmaLanceBullet.length = s.range + 24;
                    plasmaLanceBullet.create(this, this.team, lx, ly, this.rotation, -1, 1, 1, s);
                    if (!Vars.headless) {
                        reaperShootEffect.at(lx, ly, this.rotation, s.glowColor);
                        lanceSfx.at(lx, ly, Mathf.random(0.95, 1.15), 0.7);
                    }
                }
            }
        },

        draw: function() {
            this.super$draw();

            var st = getTurretState(this);
            var s = computeScalingStats(st, this);
            var warm = this.warmup();
            var t = Time.time;

            if (s.power > 0 || warm > 0.05) {
                var intensity = Mathf.clamp(s.power / 400 + warm * 0.35, 0.28, 1.0);
                var activeCol = s.frenzy ? COL_CRIMSON : s.glowColor;
                Draw.z(Layer.effect);

                // Tier 1+: Rotating hexagonal aura ring
                var ringRad = 18.0 + Mathf.sin(t * 0.07) * 1.1;
                Draw.color(activeCol, intensity * 0.72);
                Lines.stroke(1.1 + intensity * 0.9);
                Lines.poly(this.x, this.y, 6, ringRad, t * (0.8 + s.tier * 0.35 + (s.frenzy ? 1.5 : 0)));

                // Tier 2+: Secondary counter-rotating diamond sigil
                if (s.tier >= 2 || warm > 0.5) {
                    Draw.color(Color.white, activeCol, 0.55);
                    Draw.alpha(intensity * 0.58);
                    Lines.stroke(0.9 + warm * 0.6);
                    Lines.poly(this.x, this.y, 4, ringRad + 2.6, -t * 1.45 + 45);
                }

                // Tier 3+: Orbiting Void Reaper Shards (3 at T3, 4 at T4, 6 blazing blades at T5!)
                if (s.tier >= 3) {
                    var orbCount = s.tier >= 5 ? 6 : (s.tier >= 4 ? 4 : 3);
                    var orbDist = (s.tier >= 5 ? 23.0 : 21.5) + Mathf.sin(t * 0.1) * 1.2;
                    for (var i = 0; i < orbCount; i++) {
                        var ang = t * (1.8 + s.tier * 0.35 + (s.frenzy ? 1.8 : 0)) + i * (360 / orbCount);
                        var ox = this.x + Angles.trnsx(ang, orbDist);
                        var oy = this.y + Angles.trnsy(ang, orbDist);
                        Draw.color(activeCol, 0.94);
                        Drawf.tri(ox, oy, 2.6, s.tier >= 5 ? 7.2 : 5.8, ang + 90);
                        Draw.color(Color.white, 0.88);
                        Fill.circle(ox, oy, 1.3);
                    }
                }

                // Tier 5 Singularity Crown: outer golden-crimson double ring
                if (s.tier >= 5) {
                    Draw.color(COL_APEX_GOLD, COL_CRIMSON, 0.5 + 0.5 * Mathf.sin(t * 0.1));
                    Draw.alpha(0.7);
                    Lines.stroke(1.4);
                    Lines.poly(this.x, this.y, 8, ringRad + 6.5, -t * 0.9);
                }

                // Core-to-Muzzle Energy Filaments when warmed up (intensify during Execute Frenzy!)
                if (warm > 0.25) {
                    var rot = this.rotation;
                    var cx = this.x + Angles.trnsx(rot - 90, 0, -4.0);
                    var cy = this.y + Angles.trnsy(rot - 90, 0, -4.0);
                    var pulse = 0.55 + 0.45 * Mathf.sin(t * (s.frenzy ? 0.45 : 0.25));
                    for (var side = -1; side <= 1; side += 2) {
                        var mx = this.x + Angles.trnsx(rot - 90, side * 5.6, 17.5);
                        var my = this.y + Angles.trnsy(rot - 90, side * 5.6, 17.5);
                        Draw.color(activeCol, warm * pulse * (s.frenzy ? 0.85 : 0.6));
                        Lines.stroke(0.9 + warm * (s.frenzy ? 1.35 : 0.9));
                        Lines.line(cx, cy, mx, my);
                        Draw.color(Color.white, warm * pulse * 0.8);
                        Fill.circle(mx, my, 1.2 + warm * 1.1);
                    }
                }

                Draw.reset();
            }
        },

        onRemoved: function() {
            this.super$onRemoved();
            delete turretStates["b_" + String(this.id)];
        },

        version: function() {
            return 4;
        },

        write: function(write) {
            this.super$write(write);
            var st = getTurretState(this);
            write.i(st.hitStacks);
            write.i(st.executes);
        },

        read: function(read, revision) {
            this.super$read(read, revision);
            var st = getTurretState(this);
            if (revision === 3) {
                st.hitStacks = read.i();
                read.i();
                read.i();
                read.i();
                st.executes = read.i();
                read.bool();
            } else if (revision >= 4) {
                st.hitStacks = read.i();
                st.executes = read.i();
            }
            st.lastTier = computeScalingStats(st, this).tier;
        }
    });
};

// ============================================================================
// ANCIENT SOVEREIGN — Polished New Horizon-Grade Endgame Boss Dreadnought (v2.4.0)
// 5 Completely Unique, Detailed, Animated Weapon Systems (9 Mounted Turrets):
//  1. Dorsal (0, -23)     : Ancient-Forged Apex Reaper (5-Tier Scaling Void Siege + Plasma Lance)
//  2. Mid-Hull (+/-42,-30): Twin Solar-Obliterator Lance Cannons (Shield-Shredding Piercing Solar Lances + Chain Lightning)
//  3. Aft (+/-37, -86)    : Twin Chrono-Swarm VLS Missile Pods (4-Salvo Curving Homing Missiles + Void Corrosion)
//  4. Prow (+/-27, +24)   : Twin Ion-Disruptor Rail Projectors (Instant Piercing Electric Ion Beams + Shock)
//  5. Wings (+/-60, -40)  : Twin Aegis Prism Point-Defense Arrays (Ultra-Fast Crystalline Missile Interceptors)
// ============================================================================

var COL_ANCIENT_GOLD = Color.valueOf("f2e878");
var COL_ANCIENT_MID = Color.valueOf("d89f6b");
var COL_ANCIENT_ORANGE = Color.valueOf("ffa664");
var COL_ION_CYAN = Color.valueOf("7dd3fc");

// Distinct layered SFX palette (safe v7 & v8 sound resolution)
var solarShootSfx = pickSound(["shootCorvus", "shootMalign", "shootAfflict", "laserblast", "lasershoot"]);
var solarHitSfx   = pickSound(["explosionTitan", "explosionQuad", "plasmaboom", "bang"]);
var swarmShootSfx = pickSound(["shootMissileLarge", "shootMissile", "missileLarge", "missile", "shoot"]);
var swarmHitSfx   = pickSound(["explosion", "explosionDull", "dullExplosion", "bang"]);
var ionShootSfx   = pickSound(["shootLancer", "shootArc", "laser", "spark", "shock"]);
var ionHitSfx     = pickSound(["shockBullet", "spark", "shock"]);
var prismShootSfx = pickSound(["shootSap", "shootPointDefense", "spark", "lasershoot"]);

function playLayeredSfx(x, y, sfxA, pitchA, volA, sfxB, pitchB, volB) {
    if (Vars.headless) return;
    if (sfxA != null && sfxA !== Sounds.none) {
        sfxA.at(x, y, pitchA + Mathf.range(0.06), volA);
    }
    if (sfxB != null && sfxB !== Sounds.none) {
        sfxB.at(x, y, pitchB + Mathf.range(0.06), volB);
    }
}

// --- Custom Multi-Layer New Horizon-Style VFX Suite ---

// 1. Solar-Obliterator Lance Muzzle Flash & 45-deg Diamond Star-Burst Impact
var solarShootFx = new Effect(22, 110, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(Color.white, COL_ANCIENT_GOLD, fin);
    Drawf.tri(e.x, e.y, 6.5 * fout, 34 * fout, e.rotation);
    Drawf.tri(e.x, e.y, 5.0 * fout, 10 * fout, e.rotation + 180);
    Drawf.tri(e.x, e.y, 4.0 * fout, 18 * fout, e.rotation + 45);
    Drawf.tri(e.x, e.y, 4.0 * fout, 18 * fout, e.rotation - 45);
    Lines.stroke(fout * 2.4);
    Lines.poly(e.x, e.y, 4, 4 + fin * 18, e.rotation + 45);
    Draw.color(COL_ANCIENT_ORANGE, fout * 0.75);
    Lines.stroke(fout * 1.6);
    Lines.circle(e.x, e.y, 3 + fin * 14);
}));

var solarHitFx = new Effect(28, 140, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(COL_ANCIENT_GOLD, COL_ANCIENT_ORANGE, fin);
    Draw.alpha(fout * 0.25);
    Fill.circle(e.x, e.y, 6 + fin * 22);
    Draw.color(Color.white, COL_ANCIENT_GOLD, fin);
    Lines.stroke(fout * 3.0);
    Lines.circle(e.x, e.y, 4 + fin * 26);
    Lines.stroke(fout * 2.0);
    Lines.poly(e.x, e.y, 4, 5 + fin * 24, 45 + fin * 45);
    for (var i = 0; i < 4; i++) {
        Drawf.tri(e.x, e.y, 3.6 * fout, 20 * fout, e.rotation + i * 90 + 45);
    }
    Angles.randLenVectors(e.id, 10, 6 + fin * 34, new Floatc2({
        get: function(x, y) {
            Lines.stroke(fout * 1.6);
            Lines.lineAngle(e.x + x, e.y + y, Mathf.angle(x, y), 3 + fout * 7);
        }
    }));
}));

// 2. Chrono-Swarm VLS Missile Launch Backblast & Cluster Diamond Detonation
var swarmLaunchFx = new Effect(20, 80, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(COL_ANCIENT_ORANGE, COL_ANCIENT_GOLD, fin);
    Lines.stroke(fout * 2.0);
    Lines.poly(e.x, e.y, 6, 3 + fin * 12, fin * 60);
    Draw.color(Color.valueOf("6e7080"), fout * 0.55);
    Angles.randLenVectors(e.id, 5, 4 + fin * 16, e.rotation + 180, 42, new Floatc2({
        get: function(x, y) {
            Fill.circle(e.x + x, e.y + y, 1.5 + fout * 3.2);
        }
    }));
    Draw.color(Color.white, COL_ANCIENT_ORANGE, fin);
    Drawf.tri(e.x, e.y, 3.4 * fout, 14 * fout, e.rotation);
}));

var swarmDetonateFx = new Effect(24, 110, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(COL_ANCIENT_ORANGE, COL_VOID_MID, fin);
    Draw.alpha(fout * 0.28);
    Fill.circle(e.x, e.y, 5 + fin * 20);
    Draw.color(Color.white, COL_ANCIENT_GOLD, fin);
    Lines.stroke(fout * 2.4);
    Lines.poly(e.x, e.y, 4, 4 + fin * 22, 45 - fin * 40);
    Draw.color(COL_VOID_BRIGHT, fout * 0.85);
    Lines.stroke(fout * 1.4);
    Lines.circle(e.x, e.y, 3 + fin * 18);
    Angles.randLenVectors(e.id, 7, 5 + fin * 26, new Floatc2({
        get: function(x, y) {
            Fill.poly(e.x + x, e.y + y, 4, fout * 2.6, 45);
        }
    }));
}));

// 3. Ion-Disruptor Rail Projector Beam Chevrons & Electric Diamond Impact
var ionRailPointFx = new Effect(16, 70, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(Color.white, COL_ION_CYAN, fin);
    Lines.stroke(fout * 2.0);
    Lines.lineAngle(e.x, e.y, e.rotation, 11 * fout);
    Lines.lineAngle(e.x, e.y, e.rotation + 180, 11 * fout);
    Draw.color(COL_ANCIENT_GOLD, fout * 0.9);
    Drawf.tri(e.x, e.y, 2.6 * fout, 7.5 * fout, e.rotation + 90);
    Drawf.tri(e.x, e.y, 2.6 * fout, 7.5 * fout, e.rotation - 90);
}));

var ionShootFx = new Effect(16, 70, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(Color.white, COL_ION_CYAN, fin);
    Drawf.tri(e.x, e.y, 4.0 * fout, 20 * fout, e.rotation);
    Lines.stroke(fout * 1.8);
    Lines.poly(e.x, e.y, 4, 2 + fin * 12, e.rotation);
}));

var ionHitFx = new Effect(18, 90, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(Color.white, COL_ION_CYAN, fin);
    Lines.stroke(fout * 2.2);
    Lines.poly(e.x, e.y, 4, 3 + fin * 16, 45 + fin * 60);
    Draw.color(COL_ANCIENT_ORANGE, fout * 0.85);
    Angles.randLenVectors(e.id, 6, 4 + fin * 22, new Floatc2({
        get: function(x, y) {
            Lines.stroke(fout * 1.4);
            Lines.lineAngle(e.x + x, e.y + y, Mathf.angle(x, y), 3 + fout * 5);
        }
    }));
}));

// 4. Aegis Prism Point-Defense Crystalline Intercept Burst
var prismShootFx = new Effect(12, 50, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(Color.white, COL_ANCIENT_GOLD, fin);
    Drawf.tri(e.x, e.y, 3.0 * fout, 13 * fout, e.rotation);
    Lines.stroke(fout * 1.3);
    Lines.poly(e.x, e.y, 4, 2 + fin * 7, 45);
}));

var prismHitFx = new Effect(14, 60, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(Color.white, COL_ANCIENT_GOLD, fin);
    Lines.stroke(fout * 2.0);
    Lines.poly(e.x, e.y, 4, 2 + fin * 12, 45 + fin * 45);
    for (var i = 0; i < 4; i++) {
        Drawf.tri(e.x, e.y, 1.8 * fout, 8 * fout, i * 90 + 45);
    }
}));

// 5. Warp-Engine Subtle Wake Diamond Particle
var warpWakeFx = new Effect(24, 60, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(Color.white, e.color, fin);
    Fill.poly(e.x, e.y, 4, fout * 2.8, e.rotation + fin * 70);
    Lines.stroke(fout * 1.0);
    Lines.circle(e.x, e.y, 1.2 + fin * 5.5);
}));

// ============================================================================
// UNIQUE WEAPON BULLETS (Each feeds Sovereign's Void Core + distinct role!)
// ============================================================================

// Weapon 2 Bullet: Solar-Obliterator Lance Bolt (Shield-Shredder + 3-Chain Solar Lightning!)
var solarLanceBullet = extend(BasicBulletType, {
    hitEntity: function(b, entity, health) {
        this.super$hitEntity(b, entity, health);
        if (entity instanceof Unit && !entity.dead) {
            // 2.2x bonus shield disruption against boss shields (like Nucleoid & Pester!)
            if (entity.shield > 0) {
                var shDmg = Math.min(entity.shield, 920);
                entity.shield -= shDmg;
                entity.shieldAlpha = 1.0;
            }
        }
        if (b != null && isSovereignUnit(b.owner)) {
            addHitStacks(b.owner, 1);
            siphonSovereign(b.owner, 520, 750);
            if (Mathf.chance(0.45)) {
                playLayeredSfx(b.x, b.y, solarHitSfx, 1.2, 0.35, arcSfx, 1.15, 0.3);
            }
        }
    }
});
solarLanceBullet.speed = 13.5;
solarLanceBullet.damage = 420;
solarLanceBullet.lifetime = 42; // 567 wu range
solarLanceBullet.width = 13;
solarLanceBullet.height = 28;
solarLanceBullet.frontColor = Color.white;
solarLanceBullet.backColor = COL_ANCIENT_GOLD;
solarLanceBullet.trailColor = COL_ANCIENT_ORANGE;
solarLanceBullet.trailLength = 12;
solarLanceBullet.trailWidth = 2.8;
solarLanceBullet.hitColor = COL_ANCIENT_GOLD;
solarLanceBullet.shootEffect = solarShootFx;
solarLanceBullet.hitEffect = solarHitFx;
solarLanceBullet.despawnEffect = solarHitFx;
solarLanceBullet.pierce = true;
solarLanceBullet.pierceArmor = true;
solarLanceBullet.pierceCap = 4;
solarLanceBullet.pierceDamageFactor = 0.15;
solarLanceBullet.lightning = 3;
solarLanceBullet.lightningLength = 10;
solarLanceBullet.lightningDamage = 150;
solarLanceBullet.lightningColor = COL_ANCIENT_GOLD;

// Weapon 3 Bullet: Chrono-Swarm Homing Seeker Missile (Curving Arcs + Splash + Void Corrosion!)
var chronoSwarmMissile = extend(BasicBulletType, {
    hitEntity: function(b, entity, health) {
        this.super$hitEntity(b, entity, health);
        if (b != null && isSovereignUnit(b.owner)) {
            addHitStacks(b.owner, 1);
            siphonSovereign(b.owner, 300, 420);
            if (entity instanceof Unit && !entity.dead) {
                var st = getTurretState(b.owner);
                var snap = computeScalingStats(st, b.owner);
                var dot = applyVoidStacks(entity, snap, 0.9, 0.01, 240, 1);
                if (dot) tryExecuteUnit(entity, dot.execPct, b.owner, 0);
            }
            if (Mathf.chance(0.4)) {
                playLayeredSfx(b.x, b.y, swarmHitSfx, 1.3, 0.35, null, 1, 0);
            }
        }
    }
});
chronoSwarmMissile.speed = 9.2;
chronoSwarmMissile.damage = 260;
chronoSwarmMissile.splashDamage = 140;
chronoSwarmMissile.splashDamageRadius = 36;
chronoSwarmMissile.lifetime = 68; // ~625 wu curving seeker range!
chronoSwarmMissile.width = 9;
chronoSwarmMissile.height = 17;
chronoSwarmMissile.homingPower = 0.14;
chronoSwarmMissile.homingRange = 460;
chronoSwarmMissile.homingDelay = 6;
chronoSwarmMissile.weaveScale = 5;
chronoSwarmMissile.weaveMag = 2.4;
chronoSwarmMissile.pierceArmor = true;
chronoSwarmMissile.frontColor = Color.white;
chronoSwarmMissile.backColor = COL_ANCIENT_ORANGE;
chronoSwarmMissile.trailColor = COL_ANCIENT_GOLD;
chronoSwarmMissile.trailLength = 11;
chronoSwarmMissile.trailWidth = 2.0;
chronoSwarmMissile.hitColor = COL_ANCIENT_ORANGE;
chronoSwarmMissile.shootEffect = swarmLaunchFx;
chronoSwarmMissile.hitEffect = swarmDetonateFx;
chronoSwarmMissile.despawnEffect = swarmDetonateFx;

// Weapon 4 Bullet: Instant Piercing Ion-Disruptor Rail Beam (Electric Arcs + Shield Disrupt!)
var ionDisruptorBeam = extend(RailBulletType, {
    hitEntity: function(b, entity, health) {
        this.super$hitEntity(b, entity, health);
        if (entity instanceof Unit && !entity.dead) {
            entity.apply(StatusEffects.shocked, 60);
            if (entity.shield > 0) {
                var sh = Math.min(entity.shield, 480);
                entity.shield -= sh;
                entity.shieldAlpha = 1.0;
            }
        }
        if (b != null && isSovereignUnit(b.owner)) {
            addHitStacks(b.owner, 1);
            siphonSovereign(b.owner, 260, 380);
            if (Mathf.chance(0.45)) {
                playLayeredSfx(b.x, b.y, ionHitSfx, 1.35, 0.3, null, 1, 0);
            }
        }
    }
});
ionDisruptorBeam.length = 510;
ionDisruptorBeam.damage = 240;
ionDisruptorBeam.pierceCap = 5;
ionDisruptorBeam.pierceDamageFactor = 0.1;
ionDisruptorBeam.pointEffectSpace = 16;
ionDisruptorBeam.pointEffect = ionRailPointFx;
ionDisruptorBeam.pierceEffect = ionHitFx;
ionDisruptorBeam.endEffect = ionHitFx;
ionDisruptorBeam.shootEffect = ionShootFx;
ionDisruptorBeam.trailColor = COL_ION_CYAN;

// Weapon 1 Bullet: Main Dorsal Apex Reaper Bullet (Boss-Scale 5-tier scaling + Void True Pierce!)
var shipReaperBullet = makeScalingBullet({
    speed: 13.5,
    flatDamage: 280,
    lifetime: 46,
    width: 15,
    height: 26,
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

// ============================================================================
// 5 UNIQUE ANIMATED WEAPON DEFINITIONS (All 9 Mounts!)
// ============================================================================

// --- 1. Dorsal Ancient-Forged Apex Reaper Super-Turret (0, -23.0) ---
function addReaperWeaponParts(weapon) {
    var wL = new RegionPart("-wing-l");
    wL.under = true;
    wL.outline = false;
    wL.progress = DrawPart.PartProgress.warmup;
    wL.moveX = -3.8;
    wL.moveY = 0.8;
    wL.moveRot = 10;
    wL.heatColor = Color.valueOf("c084fc");
    weapon.parts.add(wL);

    var wR = new RegionPart("-wing-r");
    wR.under = true;
    wR.outline = false;
    wR.progress = DrawPart.PartProgress.warmup;
    wR.moveX = 3.8;
    wR.moveY = 0.8;
    wR.moveRot = -10;
    wR.heatColor = Color.valueOf("c084fc");
    weapon.parts.add(wR);

    var bR = new RegionPart("-barrel-r");
    bR.under = true;
    bR.outline = false;
    bR.recoilIndex = 0;
    bR.progress = DrawPart.PartProgress.warmup;
    bR.moveX = 0.5;
    bR.moveY = 2.4;
    bR.heatColor = Color.valueOf("ff3b8d");
    bR.moves.add(new DrawPart.PartMove(DrawPart.PartProgress.recoil, 0, -5.5, 0));
    weapon.parts.add(bR);

    var bL = new RegionPart("-barrel-l");
    bL.under = true;
    bL.outline = false;
    bL.recoilIndex = 1;
    bL.progress = DrawPart.PartProgress.warmup;
    bL.moveX = -0.5;
    bL.moveY = 2.4;
    bL.heatColor = Color.valueOf("ff3b8d");
    bL.moves.add(new DrawPart.PartMove(DrawPart.PartProgress.recoil, 0, -5.5, 0));
    weapon.parts.add(bL);

    var lP = new RegionPart("-lance");
    lP.under = true;
    lP.outline = false;
    lP.progress = DrawPart.PartProgress.warmup;
    lP.moveY = 3.8;
    lP.heatColor = COL_VOID_BRIGHT;
    weapon.parts.add(lP);

    var lSpark = new ShapePart();
    lSpark.y = 44.0;
    lSpark.sides = 4;
    lSpark.hollow = false;
    lSpark.radius = 0;
    lSpark.radiusTo = 3.6;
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
    cRing.radius = 3.2;
    cRing.radiusTo = 9.2;
    cRing.stroke = 0;
    cRing.strokeTo = 1.6;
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
    cBlades.radius = 2.6;
    cBlades.radiusTo = 4.2;
    cBlades.triLength = 0;
    cBlades.triLengthTo = 8.4;
    cBlades.haloRadius = 5.6;
    cBlades.haloRadiusTo = 11.2;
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
        var bossRange = s.range + 300;
        if (bullet != null) {
            bullet.data = s;
            if (bullet.type.speed > 0.1) {
                bullet.lifetime = (bossRange + 30) / bullet.type.speed;
            }
            playLayeredSfx(bullet.x, bullet.y, arcSfx, 1.35, 0.35, null, 1, 0);
        }

        // Tier 3+: Fire the Central Plasma Lance right out of the ship's dorsal Apex Reaper!
        if (st && s.lanceInterval > 0) {
            st.shotCounter += 1;
            if (st.shotCounter >= s.lanceInterval) {
                st.shotCounter = 0;
                var wRot = unit.rotation - 90 + mount.rotation;
                var mx = unit.x + Angles.trnsx(unit.rotation - 90, this.x, this.y);
                var my = unit.y + Angles.trnsy(unit.rotation - 90, this.x, this.y);
                var lx = mx + Angles.trnsx(wRot, 0, 44);
                var ly = my + Angles.trnsy(wRot, 0, 44);
                var aimAngle = unit.rotation + mount.rotation;
                plasmaLanceBullet.length = bossRange + 50;
                plasmaLanceBullet.create(unit, unit.team, lx, ly, aimAngle, -1, 1, 1, s);
                if (!Vars.headless) {
                    reaperShootEffect.at(lx, ly, aimAngle, s.glowColor);
                    playLayeredSfx(lx, ly, lanceSfx, 0.92, 0.85, executeSfx, 0.65, 0.4);
                }
            }
        }
    }
});

dorsalReaperWeapon.mirror = false;
dorsalReaperWeapon.rotate = true;
dorsalReaperWeapon.rotateSpeed = 3.2;
dorsalReaperWeapon.top = true;
dorsalReaperWeapon.x = 0;
dorsalReaperWeapon.y = -23.0;
dorsalReaperWeapon.shootY = 62.0;
dorsalReaperWeapon.reload = 28;
dorsalReaperWeapon.recoil = 2.4;
dorsalReaperWeapon.recoils = 2;
dorsalReaperWeapon.recoilTime = 20;
dorsalReaperWeapon.cooldownTime = 30;
dorsalReaperWeapon.shootWarmupSpeed = 0.08;
dorsalReaperWeapon.minWarmup = 0.5;
dorsalReaperWeapon.shootCone = 24;
dorsalReaperWeapon.shake = 2.6;
dorsalReaperWeapon.shadow = 32;
dorsalReaperWeapon.heatColor = Color.valueOf("ff3b8d");
dorsalReaperWeapon.shootSound = shootSfx;
dorsalReaperWeapon.shoot = new ShootAlternate(18.0);
dorsalReaperWeapon.bullet = shipReaperBullet;
addReaperWeaponParts(dorsalReaperWeapon);

// --- 2. Mid-Hull Twin Solar-Obliterator Lance Cannons (+/-42.0, -30.0) ---
var solarObliteratorWeapon = new Weapon("scaling-turret-ancient-solar-cannon");
solarObliteratorWeapon.mirror = true;
solarObliteratorWeapon.alternate = true;
solarObliteratorWeapon.rotate = true;
solarObliteratorWeapon.rotateSpeed = 3.6;
solarObliteratorWeapon.top = true;
solarObliteratorWeapon.x = 42.0;
solarObliteratorWeapon.y = -30.0;
solarObliteratorWeapon.shootY = 30.0;
solarObliteratorWeapon.reload = 34;
solarObliteratorWeapon.recoil = 2.8;
solarObliteratorWeapon.cooldownTime = 32;
solarObliteratorWeapon.shootWarmupSpeed = 0.08;
solarObliteratorWeapon.minWarmup = 0.45;
solarObliteratorWeapon.shootCone = 18;
solarObliteratorWeapon.shake = 2.0;
solarObliteratorWeapon.shadow = 18;
solarObliteratorWeapon.heatColor = COL_ANCIENT_ORANGE;
solarObliteratorWeapon.shootSound = solarShootSfx;
solarObliteratorWeapon.bullet = solarLanceBullet;

var solarClawL = new RegionPart("-claw-l");
solarClawL.under = true;
solarClawL.outline = false;
solarClawL.progress = DrawPart.PartProgress.warmup;
solarClawL.moveX = -2.2;
solarClawL.moveY = 1.0;
solarClawL.moveRot = 7;
solarClawL.heatColor = COL_ANCIENT_GOLD;
solarObliteratorWeapon.parts.add(solarClawL);

var solarClawR = new RegionPart("-claw-r");
solarClawR.under = true;
solarClawR.outline = false;
solarClawR.progress = DrawPart.PartProgress.warmup;
solarClawR.moveX = 2.2;
solarClawR.moveY = 1.0;
solarClawR.moveRot = -7;
solarClawR.heatColor = COL_ANCIENT_GOLD;
solarObliteratorWeapon.parts.add(solarClawR);

var solarBarrel = new RegionPart("-barrel");
solarBarrel.under = true;
solarBarrel.outline = false;
solarBarrel.progress = DrawPart.PartProgress.recoil;
solarBarrel.moveY = -4.6;
solarBarrel.heatColor = COL_ANCIENT_ORANGE;
solarObliteratorWeapon.parts.add(solarBarrel);

var solarChargeStar = new ShapePart();
solarChargeStar.y = 22.0;
solarChargeStar.sides = 4;
solarChargeStar.hollow = false;
solarChargeStar.radius = 0;
solarChargeStar.radiusTo = 3.2;
solarChargeStar.rotateSpeed = 5.0;
solarChargeStar.progress = DrawPart.PartProgress.warmup;
solarChargeStar.color = COL_ANCIENT_GOLD;
solarChargeStar.colorTo = Color.white;
solarChargeStar.layer = Layer.effect;
solarObliteratorWeapon.parts.add(solarChargeStar);

// --- 3. Aft Bastions: Twin Chrono-Swarm VLS Missile Pods (+/-37.0, -86.0) ---
var chronoSwarmWeapon = new Weapon("scaling-turret-ancient-swarm-pod");
chronoSwarmWeapon.mirror = true;
chronoSwarmWeapon.alternate = false;
chronoSwarmWeapon.rotate = true;
chronoSwarmWeapon.rotateSpeed = 2.6;
chronoSwarmWeapon.top = true;
chronoSwarmWeapon.x = 37.0;
chronoSwarmWeapon.y = -86.0;
chronoSwarmWeapon.shootY = 6.0;
chronoSwarmWeapon.reload = 76;
chronoSwarmWeapon.recoil = 1.5;
chronoSwarmWeapon.inaccuracy = 28;
chronoSwarmWeapon.shootCone = 65;
chronoSwarmWeapon.cooldownTime = 45;
chronoSwarmWeapon.shadow = 16;
chronoSwarmWeapon.heatColor = COL_ANCIENT_ORANGE;
chronoSwarmWeapon.shootSound = swarmShootSfx;
var swarmPattern = new ShootPattern();
swarmPattern.shots = 4;
swarmPattern.shotDelay = 4.5;
chronoSwarmWeapon.shoot = swarmPattern;
chronoSwarmWeapon.bullet = chronoSwarmMissile;

var swarmWingL = new RegionPart("-wing-l");
swarmWingL.under = true;
swarmWingL.outline = false;
swarmWingL.progress = DrawPart.PartProgress.recoil;
swarmWingL.moveX = -2.4;
swarmWingL.moveRot = 6;
swarmWingL.heatColor = COL_ANCIENT_ORANGE;
chronoSwarmWeapon.parts.add(swarmWingL);

var swarmWingR = new RegionPart("-wing-r");
swarmWingR.under = true;
swarmWingR.outline = false;
swarmWingR.progress = DrawPart.PartProgress.recoil;
swarmWingR.moveX = 2.4;
swarmWingR.moveRot = -6;
swarmWingR.heatColor = COL_ANCIENT_ORANGE;
chronoSwarmWeapon.parts.add(swarmWingR);

// --- 4. Forward Prow: Twin Ion-Disruptor Rail Projectors (+/-27.0, +24.0) ---
var ionProjectorWeapon = new Weapon("scaling-turret-ancient-ion-projector");
ionProjectorWeapon.mirror = true;
ionProjectorWeapon.alternate = true;
ionProjectorWeapon.rotate = true;
ionProjectorWeapon.rotateSpeed = 5.5;
ionProjectorWeapon.top = true;
ionProjectorWeapon.x = 27.0;
ionProjectorWeapon.y = 24.0;
ionProjectorWeapon.shootY = 17.5;
ionProjectorWeapon.reload = 20;
ionProjectorWeapon.recoil = 1.8;
ionProjectorWeapon.recoils = 2;
ionProjectorWeapon.recoilTime = 16;
ionProjectorWeapon.shootCone = 20;
ionProjectorWeapon.shadow = 12;
ionProjectorWeapon.heatColor = COL_ION_CYAN;
ionProjectorWeapon.shootSound = ionShootSfx;
ionProjectorWeapon.shoot = new ShootAlternate(5.5);
ionProjectorWeapon.bullet = ionDisruptorBeam;

var ionBarrelR = new RegionPart("-barrel-r");
ionBarrelR.under = true;
ionBarrelR.outline = false;
ionBarrelR.recoilIndex = 0;
ionBarrelR.progress = DrawPart.PartProgress.recoil;
ionBarrelR.moveY = -3.4;
ionBarrelR.heatColor = COL_ION_CYAN;
ionProjectorWeapon.parts.add(ionBarrelR);

var ionBarrelL = new RegionPart("-barrel-l");
ionBarrelL.under = true;
ionBarrelL.outline = false;
ionBarrelL.recoilIndex = 1;
ionBarrelL.progress = DrawPart.PartProgress.recoil;
ionBarrelL.moveY = -3.4;
ionBarrelL.heatColor = COL_ION_CYAN;
ionProjectorWeapon.parts.add(ionBarrelL);

var ionCoreRing = new ShapePart();
ionCoreRing.y = 0.0;
ionCoreRing.hollow = true;
ionCoreRing.sides = 4;
ionCoreRing.radius = 2.5;
ionCoreRing.radiusTo = 5.6;
ionCoreRing.stroke = 0;
ionCoreRing.strokeTo = 1.2;
ionCoreRing.rotateSpeed = 3.8;
ionCoreRing.progress = DrawPart.PartProgress.warmup;
ionCoreRing.color = COL_ION_CYAN;
ionCoreRing.colorTo = COL_ANCIENT_GOLD;
ionCoreRing.layer = Layer.effect;
ionProjectorWeapon.parts.add(ionCoreRing);

// --- 5. Outer Wing-Blades: Twin Aegis Prism Point-Defense Arrays (+/-60.0, -40.0) ---
var aegisPrismPD = new PointDefenseWeapon("scaling-turret-ancient-aegis-pd");
aegisPrismPD.mirror = true;
aegisPrismPD.x = 60.0;
aegisPrismPD.y = -40.0;
aegisPrismPD.reload = 2.5;
aegisPrismPD.targetInterval = 3;
aegisPrismPD.targetSwitchInterval = 3;
aegisPrismPD.shadow = 10;
aegisPrismPD.color = COL_ANCIENT_GOLD;
aegisPrismPD.shootSound = prismShootSfx;

var prismHalo = new HaloPart();
prismHalo.y = 0;
prismHalo.shapes = 4;
prismHalo.tri = true;
prismHalo.radius = 1.4;
prismHalo.radiusTo = 2.2;
prismHalo.triLength = 0;
prismHalo.triLengthTo = 4.2;
prismHalo.haloRadius = 4.0;
prismHalo.haloRadiusTo = 7.2;
prismHalo.haloRotateSpeed = 3.2;
prismHalo.progress = DrawPart.PartProgress.warmup;
prismHalo.color = COL_ANCIENT_GOLD;
prismHalo.colorTo = Color.white;
prismHalo.layer = Layer.effect;
aegisPrismPD.parts.add(prismHalo);

var pdBullet = new BulletType();
pdBullet.shootEffect = prismShootFx;
pdBullet.hitEffect = prismHitFx;
pdBullet.maxRange = 360;
pdBullet.damage = 550;
aegisPrismPD.bullet = pdBullet;

// --- Ancient Sovereign Endgame Boss Dreadnought UnitType ---
var ancientSovereign = extend(UnitType, "ancient-sovereign", {
    draw: function(unit) {
        this.super$draw(unit);

        if (unit == null || unit.dead) return;
        var st = getTurretState(unit);
        var s = computeScalingStats(st, unit);
        var rot = unit.rotation - 90;
        var t = Time.time;
        var scale = unit.elevation;
        var activeCol = s.frenzy ? COL_CRIMSON : s.glowColor;

        // 1. Pester-Style Black-Hole Singularity Engine in the open octagonal aft bay (0, -86.8)
        if (scale > 0.01) {
            var ex = unit.x + Angles.trnsx(rot, 0, -86.8);
            var ey = unit.y + Angles.trnsy(rot, 0, -86.8);
            var rad = (12.4 + Mathf.absin(t, 4.0, 2.4)) * scale;

            Draw.z(Layer.flyingUnit + 0.05);
            Draw.color(COL_ANCIENT_GOLD, 0.20);
            Fill.circle(ex, ey, rad * 1.45);

            // 4 spinning Ancient Pale-Gold energy spires
            Draw.color(COL_ANCIENT_GOLD, 0.94);
            var ang1 = t * 1.5;
            for (var i = 0; i < 4; i++) {
                Drawf.tri(ex, ey, rad * 0.34, rad * 2.4, ang1 + i * 90);
            }

            // 4 counter-spinning Void-Tier spires (reacting live to the mounted Apex Reaper tier!)
            Draw.color(activeCol, 0.88);
            var ang2 = -t * 2.15 + 45;
            for (var j = 0; j < 4; j++) {
                Drawf.tri(ex, ey, rad * 0.25, rad * 1.85, ang2 + j * 90);
            }

            // Crisp event-horizon rim & pitch-black singularity core
            Draw.color(COL_ANCIENT_GOLD);
            Fill.circle(ex, ey, rad);
            Draw.color(Color.white);
            Fill.circle(ex, ey, rad * 0.78);
            Draw.color(Color.black);
            Fill.circle(ex, ey, rad * 0.64);

            // Twin rear Ancient sub-thrusters at (+/-22.0, -135.0) + ambient warp-wake sparks
            for (var side = -1; side <= 1; side += 2) {
                var tx = unit.x + Angles.trnsx(rot, side * 22.0, -135.0);
                var ty = unit.y + Angles.trnsy(rot, side * 22.0, -135.0);
                var tr = (4.4 + Mathf.absin(t, 3.0, 1.1)) * scale;
                Draw.color(COL_ANCIENT_GOLD, 0.84);
                Drawf.tri(tx, ty, tr * 1.15, tr * 3.8, unit.rotation + 180);
                Draw.color(Color.white, 0.92);
                Fill.circle(tx, ty, tr * 0.58);
                if (!Vars.headless && unit.vel.len2() > 0.02 && Mathf.chanceDelta(0.28)) {
                    warpWakeFx.at(tx + Mathf.range(2.5), ty + Mathf.range(2.5), unit.rotation + 180, COL_ANCIENT_GOLD);
                }
            }

            // Live Spine Power Conduit: pulsing energy stream from Aft Singularity Engine -> Dorsal Apex Reaper!
            var spStartX = unit.x + Angles.trnsx(rot, 0, -70.0);
            var spStartY = unit.y + Angles.trnsy(rot, 0, -70.0);
            var spEndX = unit.x + Angles.trnsx(rot, 0, -35.0);
            var spEndY = unit.y + Angles.trnsy(rot, 0, -35.0);
            var pulseAlpha = 0.45 + 0.35 * Mathf.sin(t * (s.frenzy ? 0.4 : 0.16));
            Draw.z(Layer.flyingUnit + 0.06);
            Draw.color(COL_ANCIENT_GOLD, activeCol, Mathf.clamp((s.tier - 1) / 4, 0, 1));
            Draw.alpha(pulseAlpha);
            Lines.stroke(2.4);
            Lines.line(spStartX, spStartY, spEndX, spEndY);
            Draw.color(Color.white, pulseAlpha * 0.9);
            Lines.stroke(0.9);
            Lines.line(spStartX, spStartY, spEndX, spEndY);

            // Traveling energy bead moving along the spine conduit into the Void Core
            var beadProg = ((t * (s.frenzy ? 0.055 : 0.026)) % 1.0);
            var bx = Mathf.lerp(spStartX, spEndX, beadProg);
            var by = Mathf.lerp(spStartY, spEndY, beadProg);
            Draw.color(Color.white, 0.9);
            Fill.poly(bx, by, 4, 2.2 + s.tier * 0.3, unit.rotation + 45);
        }

        // 2. Live Tier-Evolving Dorsal Aura around the mounted Apex Reaper super-turret (0, -23.0)
        if (s.power > 0 || s.frenzy) {
            var dx = unit.x + Angles.trnsx(rot, 0, -23.0);
            var dy = unit.y + Angles.trnsy(rot, 0, -23.0);
            var intensity = Mathf.clamp(s.power / 400 + 0.35, 0.35, 1.0);

            Draw.z(Layer.effect);
            var ringRad = 34.0 + Mathf.sin(t * 0.08) * 1.5;
            Draw.color(activeCol, intensity * 0.74);
            Lines.stroke(1.4 + intensity * 1.0);
            Lines.poly(dx, dy, 6, ringRad, t * (0.9 + s.tier * 0.35));

            if (s.tier >= 3) {
                var orbCount = s.tier >= 5 ? 6 : (s.tier >= 4 ? 4 : 3);
                var orbDist = (s.tier >= 5 ? 40.0 : 37.0) + Mathf.sin(t * 0.1) * 1.5;
                for (var k = 0; k < orbCount; k++) {
                    var oa = t * (1.8 + s.tier * 0.35) + k * (360 / orbCount);
                    var ox = dx + Angles.trnsx(oa, orbDist);
                    var oy = dy + Angles.trnsy(oa, orbDist);
                    Draw.color(activeCol, 0.92);
                    Drawf.tri(ox, oy, 3.2, s.tier >= 5 ? 8.8 : 7.0, oa + 90);
                    Draw.color(Color.white, 0.85);
                    Fill.circle(ox, oy, 1.5);
                }
            }

            if (s.tier >= 5) {
                Draw.color(COL_APEX_GOLD, COL_CRIMSON, 0.5 + 0.5 * Mathf.sin(t * 0.1));
                Draw.alpha(0.75);
                Lines.stroke(1.7);
                Lines.poly(dx, dy, 8, ringRad + 8.5, -t * 0.9);
            }
        }

        Draw.reset();
    }
});

// Custom Adaptive Void Aegis UnitEntity: caps incoming burst damage like NucleoidEntity!
modRefs.sovereign = ancientSovereign;
ancientSovereign.constructor = prov(function() {
    return extend(UnitEntity, {
        update: function() {
            this.super$update();
            var k = String(this.id);
            var a = sovereignAegis[k];
            if (a == null) a = 24000;
            a = Math.min(24000, a + (24000 / 60) * Time.delta);
            sovereignAegis[k] = a;
        },
        rawDamage: function(amount) {
            var k = String(this.id);
            var a = sovereignAegis[k];
            if (a == null) a = 24000;
            var capped = Math.min(amount, 2600);
            var allowed = Math.min(a, capped);
            sovereignAegis[k] = Math.max(0, a - allowed);
            if (allowed > 0) {
                this.super$rawDamage(allowed);
            }
        }
    });
});

ancientSovereign.flying = true;
ancientSovereign.lowAltitude = true;
ancientSovereign.health = 480000;
ancientSovereign.armor = 200;
ancientSovereign.hitSize = 92;
ancientSovereign.speed = 0.62;
ancientSovereign.accel = 0.045;
ancientSovereign.drag = 0.04;
ancientSovereign.rotateSpeed = 1.15;
ancientSovereign.range = 560;
ancientSovereign.engineSize = 0; // custom Pester-style black-hole singularity engine + sub-thrusters
ancientSovereign.engineOffset = 87;
ancientSovereign.fogRadius = 80;
ancientSovereign.outlineColor = Color.valueOf("2d2f39");
ancientSovereign.outlineRadius = 3;
ancientSovereign.alwaysUnlocked = true;
ancientSovereign.envEnabled = Env.any;
ancientSovereign.targetFlags = [BlockFlag.reactor, BlockFlag.turret, BlockFlag.core, null];
if (Sounds.loopHover != null) ancientSovereign.loopSound = Sounds.loopHover;

// Wide 240-deg New Horizon Ancient Pale-Gold Forward Aegis Shield Arc
var ancientShield = new ShieldArcAbility();
ancientShield.radius = 144;
ancientShield.angle = 240;
ancientShield.regen = 160;
ancientShield.cooldown = 60 * 8;
ancientShield.max = 220000;
ancientShield.width = 10;
ancientShield.whenShooting = false;
ancientShield.color = COL_ANCIENT_GOLD;
ancientSovereign.abilities.add(ancientShield);

// Mount all 5 UNIQUE weapon systems (9 total turrets!)
ancientSovereign.weapons.add(dorsalReaperWeapon);
ancientSovereign.weapons.add(solarObliteratorWeapon);
ancientSovereign.weapons.add(chronoSwarmWeapon);
ancientSovereign.weapons.add(ionProjectorWeapon);
ancientSovereign.weapons.add(aegisPrismPD);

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

// --- Ancient Ship Dock (4x4 UnitFactory so players can build Ancient Sovereign in-game!) ---
var ancientDock = new UnitFactory("ancient-dock");
ancientDock.size = 4;
ancientDock.health = 2400;
ancientDock.category = Category.units;
ancientDock.buildVisibility = BuildVisibility.shown;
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


