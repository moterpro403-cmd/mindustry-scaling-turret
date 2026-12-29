// Apex Reaper v2.6.0 - Balanced-to-OP Scaling Turret & Ancient Sovereign Capital Ship Mod (Mindustry v7 & v8)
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
//  5. Ancient Sovereign: Balanced for a High-Diff 1v1 vs Nucleoid, compensated by Apex Stat-Steal Assimilation
//     (T1-T3 defeated foes grant FLAT HP/Armor/Shield/DMG/RoF; T4 -> Nucleoid-class bosses grant % of their stats!).

function pickSound(names) {
    for (var i = 0; i < names.length; i++) {
        try {
            var s = Sounds[names[i]];
            if (s != null) return s;
        } catch (err) {
            // Sound name not present in this Mindustry version; try next fallback
        }
    }
    return Sounds.none;
}

function loadModSound(modName, fallbackNames) {
    if (!Vars.headless && Vars.tree != null && typeof Vars.tree.loadSound === "function") {
        try {
            var s = Vars.tree.loadSound(modName);
            if (s != null && s !== Sounds.none) return s;
        } catch (err) {
            // Fall through cleanly to vanilla fallback
        }
    }
    return pickSound(fallbackNames);
}

// 11 Bespoke Bundled Ancient Sci-Fi .ogg Sound Effects (auto-fallback on headless)
var shootSfx       = loadModSound("ancient-reaper-fire",    ["shootSpectre", "shootBig", "shootDuo", "shoot"]);
var lanceChargeSfx = loadModSound("ancient-lance-charge",   ["lasercharge", "lasercharge2", "chargeCorvus", "chargeLancer"]);
var lanceSfx       = loadModSound("ancient-lance-fire",     ["shootForeshadow", "railgun", "shootSmite", "shootLancer", "laser"]);
var executeSfx     = loadModSound("ancient-execute-shatter",["explosionTitan", "explosionCore", "explosionbig", "plasmaboom", "bang"]);
var voidPulseSfx   = loadModSound("ancient-void-pulse",     ["shootMalign", "shootAfflict", "laserblast", "plasmaboom"]);
var tierUpSfx      = voidPulseSfx;
var solarShootSfx  = loadModSound("ancient-solar-fire",     ["shootCorvus", "shootMalign", "shootAfflict", "laserblast", "lasershoot"]);
var solarHitSfx    = loadModSound("ancient-solar-hit",      ["explosionTitan", "explosionQuad", "plasmaboom", "bang"]);
var swarmShootSfx  = loadModSound("ancient-swarm-launch",   ["shootMissileLarge", "shootMissile", "missileLarge", "missile", "shoot"]);
var swarmHitSfx    = loadModSound("ancient-swarm-hit",      ["explosion", "explosionDull", "dullExplosion", "bang"]);
var ionShootSfx    = loadModSound("ancient-ion-beam",       ["shootLancer", "shootArc", "laser", "spark", "shock"]);
var ionHitSfx      = pickSound(["shockBullet", "spark", "shock"]);
var prismShootSfx  = loadModSound("ancient-prism-pd",       ["shootSap", "shootPointDefense", "spark", "lasershoot"]);
var arcSfx         = pickSound(["shootArc", "spark", "shock"]);

// Reusable zero-GC colors
var COL_VOID_DARK = Color.valueOf("6d28d9");
var COL_VOID_MID = Color.valueOf("a855f7");
var COL_VOID_BRIGHT = Color.valueOf("e879f9");
var COL_CRIMSON = Color.valueOf("ff2a55");
var COL_LOCKON = Color.valueOf("ff1e4d");
var COL_CYAN = Color.valueOf("38bdf8");
var COL_AMBER = Color.valueOf("fbbf24");
var COL_APEX_GOLD = Color.valueOf("fde047");
var COL_ANCIENT_GOLD = Color.valueOf("f2e878");
var COL_ANCIENT_MID = Color.valueOf("d89f6b");
var COL_ANCIENT_ORANGE = Color.valueOf("ffa664");
var COL_ION_CYAN = Color.valueOf("7dd3fc");

// --- Per-entity JS state stores (avoids Rhino JavaAdapter custom-field errors) ---
var turretStates = {};
var unitDots = {};
var sovereignAegis = {};
var sovereignPulse = {};
var sovereignStolen = {};
var lastSovereignHit = {};
var stolenVictims = {};
var bossTrueBudget = {};
var modRefs = { sovereign: null };

var SOVEREIGN_BASE_HP = 320000;
var SOVEREIGN_BASE_ARMOR = 135;
var SOVEREIGN_BASE_SHIELD = 120000;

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

function getStolenStats(unit) {
    if (unit == null) return null;
    var k = String(unit.id);
    var st = sovereignStolen[k];
    if (!st) {
        st = {
            kills: 0,
            bossKills: 0,
            hp: 0,
            armor: 0,
            shield: 0,
            dmgBonus: 0,
            reloadBonus: 0,
            speedBonus: 0
        };
        sovereignStolen[k] = st;
    }
    return st;
}

function markSovereignVictim(victim, source) {
    if (victim == null || !(victim instanceof Unit) || !isSovereignUnit(source)) return;
    if (victim.id === source.id) return;
    lastSovereignHit[String(victim.id)] = {
        unit: victim,
        sov: source,
        time: Time.time
    };
}

function checkSovereignKillSteal(victim, source) {
    if (victim != null && (victim instanceof Unit) && (victim.dead || victim.health <= 0) && isSovereignUnit(source)) {
        if (typeof stealStatsFromVictim === "function") {
            stealStatsFromVictim(victim, source);
        }
    }
}

// Boss Singularity Attenuation for Current-HP% bursts on >40k HP bosses (scales up with stolen DMG!)
function capBossCurrentHpDamage(unit, rawDmg, sourceBuild) {
    if (unit == null || unit.maxHealth <= 40000 || rawDmg <= 0) return rawDmg;
    var stolenDmg = isSovereignUnit(sourceBuild) ? getStolenStats(sourceBuild).dmgBonus : 0;
    var hitCap = 6500 * (1.0 + stolenDmg * 0.65);
    return Math.min(rawDmg, hitCap);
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
    clearMap(sovereignPulse);
    clearMap(sovereignStolen);
    clearMap(lastSovereignHit);
    clearMap(stolenVictims);
    clearMap(bossTrueBudget);
}));

Events.on(UnitDestroyEvent, cons(function(ev) {
    if (ev != null && ev.unit != null) {
        var uid = String(ev.unit.id);
        // Trigger Apex Stat-Steal Assimilation if an Ancient Sovereign recently struck this foe!
        if (typeof stealStatsFromVictim === "function") {
            stealStatsFromVictim(ev.unit, null);
        }
        delete unitDots[uid];
        delete turretStates["u_" + uid];
        delete sovereignAegis[uid];
        delete sovereignPulse[uid];
        delete sovereignStolen[uid];
        delete lastSovereignHit[uid];
        delete stolenVictims[uid];
        delete bossTrueBudget[uid];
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

// --- New Horizon-Grade Geometric Attack Visual Effects ---
function drawAdditiveGlow(x, y, rad, col, alpha) {
    if (rad <= 0.5 || alpha <= 0.01) return;
    Tmp.c1.set(col != null ? col : Color.white);
    Tmp.c1.a = Mathf.clamp(alpha, 0, 1);
    Draw.blend(Blending.additive);
    Fill.light(x, y, Lines.circleVertices(rad), rad, Tmp.c1, Color.clear);
    Draw.blend();
}

var reaperShootEffect = new Effect(24, 140, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var fpow = e.fout(Interp.pow2Out);
    var finOut = e.fin(Interp.pow3Out);

    drawAdditiveGlow(e.x, e.y, 12 + finOut * 28, e.color, fout * 0.45);

    Draw.color(Color.white, e.color, fin * 0.85);
    // Elongated NH-style triShoot spear + swept back-fins
    Drawf.tri(e.x, e.y, 6.2 * fpow, 34 * fpow, e.rotation);
    Drawf.tri(e.x, e.y, 5.2 * fpow, 11 * fpow, e.rotation + 180);
    Drawf.tri(e.x, e.y, 3.8 * fpow, 20 * fpow, e.rotation + 34);
    Drawf.tri(e.x, e.y, 3.8 * fpow, 20 * fpow, e.rotation - 34);

    // Crisp white inner lance core
    Draw.color(Color.white, fout);
    Drawf.tri(e.x, e.y, 2.8 * fout, 22 * fout, e.rotation);

    // Expanding diamond shockwave + ring
    Draw.color(e.color, Color.white, fout * 0.4);
    Lines.stroke(fout * 2.2);
    Lines.poly(e.x, e.y, 4, 3 + finOut * 18, e.rotation + 45);
    Lines.stroke(fout * 1.4);
    Lines.circle(e.x, e.y, 2 + finOut * 14);

    // Directional needle sparks
    Angles.randLenVectors(e.id, 9, 8 + finOut * 38, e.rotation, 26, new Floatc2({
        get: function(x, y) {
            Lines.stroke(fout * 1.7);
            Lines.lineAngle(e.x + x, e.y + y, Mathf.angle(x, y), 3 + fout * 9);
        }
    }));
    Drawf.light(e.x, e.y, 48 * fout, e.color, 0.7);
    Draw.reset();
}));

var reaperHitEffect = new Effect(24, 120, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.pow3Out);
    var extend = Mathf.curve(fin, 0, 0.08);

    drawAdditiveGlow(e.x, e.y, 10 + finOut * 26, e.color, fout * 0.48);

    // NH square45 + expanding circle
    Draw.color(Color.white, e.color, fin * 0.8);
    Lines.stroke(fout * 2.6);
    Lines.circle(e.x, e.y, 3 + finOut * 22);
    Lines.stroke(fout * 1.8);
    Lines.poly(e.x, e.y, 4, 4 + finOut * 20, 45 + finOut * 45);

    // 4-point spinning cross-star flare + white core
    var rot = e.rotation + finOut * 40 + 45;
    for (var i = 0; i < 4; i++) {
        Draw.color(e.color, Color.white, fout * 0.35);
        Drawf.tri(e.x, e.y, 3.6 * fout, (8 + 20 * extend) * fout, rot + i * 90);
        Draw.color(Color.white, fout);
        Drawf.tri(e.x, e.y, 1.8 * fout, (5 + 11 * extend) * fout, rot + i * 90);
    }

    Draw.color(Color.white, e.color, fin);
    Angles.randLenVectors(e.id, 8, 5 + finOut * 28, new Floatc2({
        get: function(x, y) {
            Lines.stroke(fout * 1.5);
            Lines.lineAngle(e.x + x, e.y + y, Mathf.angle(x, y), 2.5 + fout * 7);
        }
    }));
    Drawf.light(e.x, e.y, 42 * fout, e.color, 0.65);
    Draw.reset();
}));

// New Horizon-style giant crossSpin muzzle blast when Central Plasma Lance fires!
var lanceShootFx = new Effect(42, 260, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.circleOut);
    var extend = Mathf.curve(fin, 0, 0.06);
    var rotSpin = e.fout(Interp.pow3In);

    drawAdditiveGlow(e.x, e.y, 24 + finOut * 72, e.color, fout * 0.65);

    // Dual expanding shockwave rings + Ancient hexagon
    Draw.color(Color.white, e.color, fin);
    Lines.stroke(fout * 4.5);
    Lines.circle(e.x, e.y, 6 + finOut * 44);
    Lines.stroke(fout * 2.4);
    Lines.poly(e.x, e.y, 6, 8 + finOut * 36, e.rotation + finOut * 60);

    // Giant counter-spinning 4+4 crossSpin star flares!
    for (var i = 0; i < 4; i++) {
        var a1 = e.rotation + 90 * i + 120 * rotSpin;
        Draw.color(e.color, Color.white, fout * 0.4);
        Drawf.tri(e.x, e.y, 6.5 * fout, (26 + 58 * extend) * fout, a1);
        Draw.color(Color.white, fout);
        Drawf.tri(e.x, e.y, 3.0 * fout, (14 + 32 * extend) * fout, a1);

        var a2 = e.rotation + 90 * i + 45 - 160 * rotSpin;
        Draw.color(COL_CRIMSON, e.color, fin);
        Drawf.tri(e.x, e.y, 4.2 * fout, (16 + 34 * extend) * fout, a2);
    }

    // Forward spear blast
    Draw.color(Color.white, e.color, fin * 0.5);
    Drawf.tri(e.x, e.y, 10 * fout, 68 * fout, e.rotation);
    Draw.color(Color.black);
    Fill.circle(e.x, e.y, 7.5 * fout);

    Drawf.light(e.x, e.y, 110 * fout, e.color, 0.85);
    Draw.reset();
}));

var lancePointEffect = new Effect(30, 120, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var fpow = e.fout(Interp.pow2Out);

    // Thick glowing outer violet-gold beam spine
    Draw.color(COL_VOID_BRIGHT, COL_ANCIENT_GOLD, fin * 0.5);
    Lines.stroke(fout * 5.2);
    Lines.lineAngle(e.x, e.y, e.rotation, 14 * fpow);
    Lines.lineAngle(e.x, e.y, e.rotation + 180, 14 * fpow);

    // Crisp white inner laser spine
    Draw.color(Color.white, fout);
    Lines.stroke(fout * 2.2);
    Lines.lineAngle(e.x, e.y, e.rotation, 13 * fpow);
    Lines.lineAngle(e.x, e.y, e.rotation + 180, 13 * fpow);

    // NH triLine transverse diamond chevrons + dark contrast core
    Draw.color(COL_CRIMSON, COL_VOID_BRIGHT, fout);
    Drawf.tri(e.x, e.y, 5.2 * fpow, 18 * fpow, e.rotation + 90);
    Drawf.tri(e.x, e.y, 5.2 * fpow, 18 * fpow, e.rotation - 90);
    Draw.color(Color.white, fout * 0.9);
    Drawf.tri(e.x, e.y, 2.4 * fout, 9 * fout, e.rotation + 90);
    Drawf.tri(e.x, e.y, 2.4 * fout, 9 * fout, e.rotation - 90);
    Draw.reset();
}));

var lancePierceEffect = new Effect(32, 160, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.circleOut);
    var extend = Mathf.curve(fin, 0, 0.08);

    drawAdditiveGlow(e.x, e.y, 16 + finOut * 44, COL_CRIMSON, fout * 0.55);

    Draw.color(Color.white, COL_CRIMSON, fin);
    Lines.stroke(fout * 3.6);
    Lines.circle(e.x, e.y, 5 + finOut * 34);
    Lines.stroke(fout * 2.0);
    Lines.poly(e.x, e.y, 4, 6 + finOut * 30, 45 + finOut * 55);

    for (var i = 0; i < 4; i++) {
        Drawf.tri(e.x, e.y, 4.8 * fout, (14 + 34 * extend) * fout, e.rotation + i * 90 + 45);
    }
    Drawf.tri(e.x, e.y, 6.2 * fout, 38 * fout, e.rotation);
    Drawf.tri(e.x, e.y, 5.0 * fout, 18 * fout, e.rotation + 180);

    Angles.randLenVectors(e.id, 10, 8 + finOut * 42, new Floatc2({
        get: function(x, y) {
            Lines.stroke(fout * 1.8);
            Lines.lineAngle(e.x + x, e.y + y, Mathf.angle(x, y), 4 + fout * 10);
        }
    }));
    Drawf.light(e.x, e.y, 70 * fout, COL_CRIMSON, 0.75);
    Draw.reset();
}));

// NH-style jagged multi-segment PosLightning Void Arc!
var voidArcEffect = new Effect(20, 180, cons(function(e) {
    if (e.data == null) return;
    var fin = e.fin();
    var fout = e.fout();
    var tx = e.data.x;
    var ty = e.data.y;
    var dx = tx - e.x;
    var dy = ty - e.y;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len < 1) return;
    var nx = -dy / len;
    var ny = dx / len;
    var segs = 5;
    var px = e.x;
    var py = e.y;
    var seed = e.id * 17;

    for (var i = 1; i <= segs; i++) {
        var frac = i / segs;
        var jitter = (i === segs) ? 0 : (Mathf.sin(seed + i * 4.7) * 9.5);
        var cx = e.x + dx * frac + nx * jitter;
        var cy = e.y + dy * frac + ny * jitter;

        Draw.color(COL_VOID_BRIGHT, COL_CRIMSON, fin);
        Lines.stroke(fout * 3.6);
        Lines.line(px, py, cx, cy);
        Draw.color(Color.white, fout * 0.95);
        Lines.stroke(fout * 1.4);
        Lines.line(px, py, cx, cy);

        px = cx;
        py = cy;
    }

    Draw.color(Color.white, COL_VOID_BRIGHT, fin);
    Drawf.tri(tx, ty, 3.0 * fout, 12 * fout, Mathf.angle(dx, dy));
    Drawf.tri(tx, ty, 3.0 * fout, 12 * fout, Mathf.angle(dx, dy) + 180);
    Draw.reset();
}));

var voidNovaEffect = new Effect(48, 320, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.circleOut);
    var maxR = Math.max(56, e.rotation);
    var rad = 10 + finOut * maxR;
    var extend = Mathf.curve(fin, 0, 0.08);

    drawAdditiveGlow(e.x, e.y, rad * 1.25, COL_CRIMSON, fout * 0.55);

    Draw.color(COL_VOID_DARK, COL_CRIMSON, fin);
    Draw.alpha(fout * 0.28);
    Fill.circle(e.x, e.y, rad * 0.72);

    // Expanding multi-stage shockwave rings + counter-rotating Ancient sigils
    Draw.color(Color.white, COL_CRIMSON, fin * 0.85);
    Lines.stroke(fout * 6.0);
    Lines.circle(e.x, e.y, rad);
    Lines.stroke(fout * 3.2);
    Lines.circle(e.x, e.y, rad * 0.76);
    Lines.stroke(fout * 2.8);
    Lines.poly(e.x, e.y, 6, rad * 0.92, finOut * 95);
    Draw.color(Color.white, COL_VOID_BRIGHT, fin);
    Lines.stroke(fout * 2.0);
    Lines.poly(e.x, e.y, 4, rad * 0.68, -finOut * 125 + 45);

    // 4 spinning star spears
    for (var i = 0; i < 4; i++) {
        Drawf.tri(e.x, e.y, 5.5 * fout, (maxR * 0.95 * extend) * fout, i * 90 + 45 + finOut * 65);
    }

    // Dark singularity center flash
    Draw.color(Color.black);
    Fill.circle(e.x, e.y, 12 * fout);

    Angles.randLenVectors(e.id, 18, 12 + finOut * maxR * 1.08, new Floatc2({
        get: function(x, y) {
            Draw.color(COL_VOID_BRIGHT, COL_CRIMSON, fin);
            Lines.stroke(fout * 2.0);
            Lines.lineAngle(e.x + x, e.y + y, Mathf.angle(x, y), 4 + fout * 14);
        }
    }));
    Drawf.light(e.x, e.y, rad * 1.8 * fout, COL_CRIMSON, 0.8);
    Draw.reset();
}));

var tierUpEffect = new Effect(60, 280, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.circleOut);
    var extend = Mathf.curve(fin, 0, 0.08);

    drawAdditiveGlow(e.x, e.y, 24 + finOut * 90, e.color, fout * 0.65);

    Draw.color(Color.white, e.color, fin);
    Lines.stroke(fout * 5.8);
    Lines.circle(e.x, e.y, 14 + finOut * 78);
    Lines.stroke(fout * 3.2);
    Lines.poly(e.x, e.y, 6, 12 + finOut * 62, finOut * 100);
    Lines.stroke(fout * 2.0);
    Lines.poly(e.x, e.y, 8, 10 + finOut * 48, -finOut * 80);

    for (var i = 0; i < 6; i++) {
        var ang = i * 60 + finOut * 50;
        Drawf.tri(e.x + Angles.trnsx(ang, 16 + finOut * 46), e.y + Angles.trnsy(ang, 16 + finOut * 46), 5.2 * fout, (16 + 22 * extend) * fout, ang);
    }
    for (var j = 0; j < 4; j++) {
        Drawf.tri(e.x, e.y, 5.0 * fout, 54 * extend * fout, j * 90 + 45 - finOut * 70);
    }
    Drawf.light(e.x, e.y, 120 * fout, e.color, 0.85);
    Draw.reset();
}));

// Signature 2-Stage Execute Guillotine Finisher (scales dynamically with target hitSize via e.rotation!)
var executeEffect = new Effect(84, 520, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var targetScale = Math.max(36, Math.min(180, e.rotation > 10 ? e.rotation * 0.85 : 58));

    if (fin < 0.26) {
        // STAGE 1: 4 Colossal Crimson-Gold Guillotine Blades slam INWARD + Singularity Collapse!
        var p1 = fin / 0.26;
        var p1In = Interp.pow3In.apply(p1);
        var p1Out = 1.0 - p1In;
        var sealR = targetScale * (1.55 - 0.65 * p1In);

        drawAdditiveGlow(e.x, e.y, sealR * 1.15, COL_CRIMSON, 0.35 + p1 * 0.45);

        // Ancient Crimson-Gold Lock-On Seal tightening onto target
        Draw.color(COL_CRIMSON, COL_APEX_GOLD, p1 * 0.6);
        Lines.stroke(2.2 + p1 * 4.0);
        Lines.circle(e.x, e.y, sealR);
        Lines.stroke(1.6 + p1 * 2.4);
        Lines.poly(e.x, e.y, 4, sealR * 0.92, 45 + p1 * 45);
        Lines.poly(e.x, e.y, 6, sealR * 1.08, -p1 * 60);

        // 4 Massive Guillotine Energy Blades slamming inward through the center!
        var bladeDist = targetScale * (1.85 * p1Out + 0.08);
        var bladeLen = targetScale * (0.7 + 0.9 * p1);
        for (var b = 0; b < 4; b++) {
            var ba = b * 90 + 45;
            var bx = e.x + Angles.trnsx(ba, bladeDist);
            var by = e.y + Angles.trnsy(ba, bladeDist);
            Draw.color(COL_CRIMSON, Color.white, p1 * 0.5);
            Drawf.tri(bx, by, 7.5 + p1 * 5.0, bladeLen, ba + 180);
            Draw.color(Color.white);
            Drawf.tri(bx, by, 3.2 + p1 * 2.5, bladeLen * 0.72, ba + 180);
        }

        // Collapsing pitch-black singularity orb
        Draw.color(Color.white);
        Fill.circle(e.x, e.y, targetScale * 0.26 * p1);
        Draw.color(Color.black);
        Fill.circle(e.x, e.y, targetScale * 0.20 * p1);
        Drawf.light(e.x, e.y, sealR * 1.6, COL_CRIMSON, 0.85);
    } else {
        // STAGE 2: REALITY SHATTERS — Colossal Supernova Shockwave + 8-Point crossSpin + 28 Crystal Shards!
        var p2 = (fin - 0.26) / 0.74;
        var p2Out = 1.0 - p2;
        var finOut = Interp.circleOut.apply(p2);
        var rotSpin = Interp.pow3In.apply(p2Out);
        var extend = Mathf.curve(p2, 0, 0.06);
        var rad = targetScale * 0.25 + finOut * (targetScale * 2.15);

        drawAdditiveGlow(e.x, e.y, rad * 1.35, COL_CRIMSON, p2Out * 0.78);

        // Expanding triple shockwave rings + counter-rotating Ancient glyphs
        Draw.color(Color.white, COL_CRIMSON, p2 * 0.85);
        Lines.stroke(p2Out * 8.5);
        Lines.circle(e.x, e.y, rad);
        Draw.color(COL_APEX_GOLD, COL_CRIMSON, p2);
        Lines.stroke(p2Out * 4.2);
        Lines.circle(e.x, e.y, rad * 0.74);
        Lines.stroke(p2Out * 3.6);
        Lines.poly(e.x, e.y, 4, rad * 0.90, 45 + finOut * 75);
        Lines.stroke(p2Out * 2.4);
        Lines.poly(e.x, e.y, 6, rad * 0.65, -finOut * 95);

        // Giant counter-spinning 8-point crossSpin reality-shatter blades!
        for (var i = 0; i < 4; i++) {
            var ang1 = 45 + i * 90 + 145 * rotSpin;
            Draw.color(COL_CRIMSON, Color.white, p2Out * 0.5);
            Drawf.tri(e.x, e.y, 9.5 * p2Out, (targetScale * 0.5 + targetScale * 1.75 * extend) * p2Out, ang1);
            Draw.color(Color.white, p2Out);
            Drawf.tri(e.x, e.y, 4.2 * p2Out, (targetScale * 0.3 + targetScale * 1.05 * extend) * p2Out, ang1);

            var ang2 = i * 90 - 180 * rotSpin;
            Draw.color(COL_VOID_BRIGHT, COL_APEX_GOLD, p2);
            Drawf.tri(e.x, e.y, 6.0 * p2Out, (targetScale * 0.3 + targetScale * 1.05 * extend) * p2Out, ang2);
        }

        // Blazing white-crimson rim -> pitch-black singularity implosion core!
        Draw.color(COL_CRIMSON, Color.white, p2Out * 0.55);
        Fill.circle(e.x, e.y, p2Out * targetScale * 0.44);
        Draw.color(Color.white);
        Fill.circle(e.x, e.y, p2Out * targetScale * 0.32);
        Draw.color(Color.black);
        Fill.circle(e.x, e.y, p2Out * targetScale * 0.24);

        // 28 double-ended crystal energy shards blasting outward
        Angles.randLenVectors(e.id, 28, targetScale * 0.25 + finOut * (targetScale * 2.2), new Floatc2({
            get: function(x, y) {
                var a = Mathf.angle(x, y);
                Draw.color(COL_VOID_BRIGHT, COL_CRIMSON, p2);
                Drawf.tri(e.x + x, e.y + y, p2Out * 5.2, p2Out * 20.0, a);
                Drawf.tri(e.x + x, e.y + y, p2Out * 5.2, p2Out * 7.5, a + 180);
                Draw.color(Color.black);
                Drawf.tri(e.x + x, e.y + y, p2Out * 2.2, p2Out * 10.0, a);
            }
        }));
        Drawf.light(e.x, e.y, rad * 1.7 * p2Out, COL_CRIMSON, 0.92);
    }
    Draw.reset();
}));

// --- 6 UNMISTAKABLE SPECIAL ON-HIT ANIMATIONS (Centered on Struck Enemy, Scaled to Boss Size!) ---

// 1. Void Dimension-Slash: Razor-sharp spatial tear slashing right across the struck enemy!
var voidSlashHitFx = new Effect(28, 280, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.pow3Out);
    var extend = Mathf.curve(fin, 0, 0.10);
    var sz = (e.data && e.data.rad) ? e.data.rad : 28;
    var slashAng = e.rotation + ((e.id % 2 === 0) ? 38 : -38);
    var slashLen = sz * (1.25 + 1.15 * extend);

    drawAdditiveGlow(e.x, e.y, sz * 1.15, e.color, fout * 0.55);

    // Outer crimson-violet spatial rift slash
    Draw.color(e.color, COL_CRIMSON, fin * 0.7);
    Drawf.tri(e.x, e.y, 7.5 * fout, slashLen, slashAng);
    Drawf.tri(e.x, e.y, 7.5 * fout, slashLen, slashAng + 180);

    // Secondary cross-cut micro-slash
    Draw.color(COL_APEX_GOLD, e.color, fin);
    Drawf.tri(e.x, e.y, 3.6 * fout, slashLen * 0.52, slashAng + 90);
    Drawf.tri(e.x, e.y, 3.6 * fout, slashLen * 0.52, slashAng - 90);

    // Blazing white blade edge + pitch-black void tear seam down the center!
    Draw.color(Color.white, fout);
    Drawf.tri(e.x, e.y, 3.4 * fout, slashLen * 0.86, slashAng);
    Drawf.tri(e.x, e.y, 3.4 * fout, slashLen * 0.86, slashAng + 180);
    Draw.color(Color.black);
    Drawf.tri(e.x, e.y, 1.8 * fout, slashLen * 0.62, slashAng);
    Drawf.tri(e.x, e.y, 1.8 * fout, slashLen * 0.62, slashAng + 180);

    // Expanding rift diamond ring
    Draw.color(Color.white, e.color, fin);
    Lines.stroke(fout * 2.4);
    Lines.poly(e.x, e.y, 4, sz * 0.35 + finOut * sz * 0.95, slashAng + 45);
    Drawf.light(e.x, e.y, slashLen * 1.2 * fout, e.color, 0.75);
    Draw.reset();
}));

// 2. Void Siphon Tether: Energy stream + plasma orb visibly draining from struck enemy into Sovereign!
var voidSiphonBeamFx = new Effect(24, 900, cons(function(e) {
    if (e.data == null) return;
    var fin = e.fin();
    var fout = e.fout();
    var tx = e.data.x;
    var ty = e.data.y;
    var dx = tx - e.x;
    var dy = ty - e.y;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len < 4) return;
    var nx = -dy / len;
    var ny = dx / len;
    var curveAmp = ((e.id % 2 === 0) ? 1 : -1) * Math.min(54, len * 0.16);
    var segs = 7;
    var px = e.x;
    var py = e.y;

    for (var i = 1; i <= segs; i++) {
        var u = i / segs;
        var arc = Math.sin(u * Math.PI) * curveAmp;
        var cx = e.x + dx * u + nx * arc;
        var cy = e.y + dy * u + ny * arc;
        Draw.color(COL_VOID_BRIGHT, COL_ANCIENT_GOLD, u);
        Draw.alpha(fout * 0.78);
        Lines.stroke(fout * 3.0);
        Lines.line(px, py, cx, cy);
        Draw.color(Color.white, fout * 0.85);
        Lines.stroke(fout * 1.1);
        Lines.line(px, py, cx, cy);
        px = cx;
        py = cy;
    }

    // Bright traveling energy orb racing from enemy -> Sovereign Void Core!
    var orbU = Interp.pow2Out.apply(fin);
    var orbArc = Math.sin(orbU * Math.PI) * curveAmp;
    var ox = e.x + dx * orbU + nx * orbArc;
    var oy = e.y + dy * orbU + ny * orbArc;
    Draw.color(COL_ANCIENT_GOLD, fout);
    Fill.poly(ox, oy, 4, 4.8 * fout, fin * 180 + 45);
    Draw.color(Color.white, fout);
    Fill.circle(ox, oy, 2.4 * fout);
    Draw.reset();
}));

// 3. Central Plasma Lance — Ancient Rune Gate Piercing Rupture right through the struck target!
var lanceGateImpactFx = new Effect(46, 360, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.circleOut);
    var rotSpin = e.fout(Interp.pow3In);
    var extend = Mathf.curve(fin, 0, 0.06);
    var sz = (e.data && e.data.rad) ? e.data.rad : 42;
    var rad = sz * 0.45 + finOut * (sz * 1.65);

    drawAdditiveGlow(e.x, e.y, rad * 1.3, COL_CRIMSON, fout * 0.68);

    // Double counter-rotating Ancient Rune Gate hexagons + shockwave circle
    Draw.color(Color.white, COL_CRIMSON, fin * 0.8);
    Lines.stroke(fout * 5.2);
    Lines.circle(e.x, e.y, rad);
    Lines.stroke(fout * 3.0);
    Lines.poly(e.x, e.y, 6, rad * 0.90, e.rotation + finOut * 85);
    Draw.color(COL_APEX_GOLD, COL_VOID_BRIGHT, fin);
    Lines.stroke(fout * 2.2);
    Lines.poly(e.x, e.y, 4, rad * 0.72, e.rotation - finOut * 110 + 45);

    // Giant 8-point counter-spinning crossSpin spears blasting through the target!
    for (var i = 0; i < 4; i++) {
        var a1 = e.rotation + i * 90 + 45 + 125 * rotSpin;
        Draw.color(COL_CRIMSON, Color.white, fout * 0.45);
        Drawf.tri(e.x, e.y, 6.8 * fout, (sz * 0.6 + sz * 1.65 * extend) * fout, a1);
        Draw.color(Color.white, fout);
        Drawf.tri(e.x, e.y, 3.0 * fout, (sz * 0.3 + sz * 0.95 * extend) * fout, a1);
    }

    // Directional exit-side rupture spike + dark event-horizon center
    Draw.color(Color.white, COL_APEX_GOLD, fin * 0.6);
    Drawf.tri(e.x, e.y, 9.5 * fout, sz * 2.2 * fout, e.rotation);
    Drawf.tri(e.x, e.y, 6.5 * fout, sz * 1.1 * fout, e.rotation + 180);
    Draw.color(Color.black);
    Fill.circle(e.x, e.y, sz * 0.24 * fout);

    Drawf.light(e.x, e.y, rad * 1.6 * fout, COL_CRIMSON, 0.85);
    Draw.reset();
}));

// 4. Solar-Obliterator Shield-Shatter Hexagon & Golden Corona Collapse!
var solarShieldBreakFx = new Effect(36, 300, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.circleOut);
    var extend = Mathf.curve(fin, 0, 0.08);
    var sz = (e.data && e.data.rad) ? e.data.rad : 36;
    var shielded = !!(e.data && e.data.shielded);
    var rad = sz * 0.5 + finOut * (sz * 1.25);

    drawAdditiveGlow(e.x, e.y, rad * 1.25, COL_ANCIENT_GOLD, fout * 0.62);

    if (shielded) {
        // Shattering Hexagonal Shield Dome + 6 outward-flying fractured hex-plates!
        Draw.color(Color.white, COL_ANCIENT_GOLD, fin * 0.75);
        Lines.stroke(fout * 4.5);
        Lines.poly(e.x, e.y, 6, rad, finOut * 25);
        Draw.color(COL_ION_CYAN, COL_ANCIENT_GOLD, fin);
        Lines.stroke(fout * 2.6);
        Lines.poly(e.x, e.y, 6, rad * 0.78, -finOut * 35);

        for (var i = 0; i < 6; i++) {
            var a = i * 60 + 30 + finOut * 18;
            var dist = rad * (0.72 + 0.45 * finOut);
            var px = e.x + Angles.trnsx(a, dist);
            var py = e.y + Angles.trnsy(a, dist);
            Draw.color(Color.white, COL_ANCIENT_GOLD, fin);
            Drawf.tri(px, py, 5.2 * fout, 18 * fout, a);
            Drawf.tri(px, py, 4.2 * fout, 9 * fout, a + 180);
        }
    } else {
        // Blazing Golden Solar Corona Collapse on hull!
        Draw.color(Color.white, COL_ANCIENT_GOLD, fin);
        Lines.stroke(fout * 4.0);
        Lines.circle(e.x, e.y, rad);
        Lines.stroke(fout * 2.2);
        Lines.poly(e.x, e.y, 4, rad * 0.85, 45 + finOut * 65);
        for (var j = 0; j < 4; j++) {
            var ang = e.rotation + j * 90 + 45 + finOut * 55;
            Draw.color(COL_ANCIENT_GOLD, Color.white, fout * 0.45);
            Drawf.tri(e.x, e.y, 5.8 * fout, (sz * 0.45 + sz * 1.35 * extend) * fout, ang);
            Draw.color(Color.white, fout);
            Drawf.tri(e.x, e.y, 2.5 * fout, (sz * 0.25 + sz * 0.75 * extend) * fout, ang);
        }
    }
    Drawf.light(e.x, e.y, rad * 1.5 * fout, COL_ANCIENT_GOLD, 0.8);
    Draw.reset();
}));

// 5. Chrono-Swarm Stasis Diamond Lock & Fracture Animation!
var chronoLockHitFx = new Effect(30, 220, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.pow2Out);
    var sz = (e.data && e.data.rad) ? e.data.rad : 24;

    drawAdditiveGlow(e.x, e.y, sz * 1.1, COL_ANCIENT_ORANGE, fout * 0.5);

    // Clamping outer chrono-amber diamond + expanding inner void-violet diamond
    var clampR = sz * (1.25 - 0.55 * finOut);
    Draw.color(COL_ANCIENT_GOLD, COL_ANCIENT_ORANGE, fin);
    Lines.stroke(fout * 3.0);
    Lines.poly(e.x, e.y, 4, clampR, 45 + finOut * 55);

    Draw.color(COL_VOID_BRIGHT, COL_ANCIENT_ORANGE, fin);
    Lines.stroke(fout * 2.2);
    Lines.poly(e.x, e.y, 4, sz * 0.35 + finOut * sz * 0.95, -finOut * 65);

    for (var i = 0; i < 4; i++) {
        var a = i * 90 + 45;
        var d = clampR + 3;
        Draw.color(Color.white, COL_ANCIENT_ORANGE, fin);
        Drawf.tri(e.x + Angles.trnsx(a, d), e.y + Angles.trnsy(a, d), 3.4 * fout, 11 * fout, a + 180);
    }
    Draw.reset();
}));

// 6. Ion-Disruptor Electric Diamond Cage & Forked Chain-Lightning Arc!
var ionCageHitFx = new Effect(24, 220, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.pow3Out);
    var sz = (e.data && e.data.rad) ? e.data.rad : 26;

    drawAdditiveGlow(e.x, e.y, sz * 1.15, COL_ION_CYAN, fout * 0.55);

    Draw.color(Color.white, COL_ION_CYAN, fin);
    Lines.stroke(fout * 3.2);
    Lines.poly(e.x, e.y, 4, sz * 0.55 + finOut * sz * 0.75, 45 + finOut * 75);
    Draw.color(COL_ANCIENT_GOLD, COL_ION_CYAN, fin);
    Lines.stroke(fout * 1.8);
    Lines.poly(e.x, e.y, 6, sz * 0.45 + finOut * sz * 0.65, -finOut * 60);

    for (var i = 0; i < 4; i++) {
        var a = i * 90 + finOut * 40;
        Draw.color(Color.white, COL_ION_CYAN, fin);
        Drawf.tri(e.x, e.y, 3.6 * fout, sz * 1.25 * fout, a);
    }
    Drawf.light(e.x, e.y, sz * 1.6 * fout, COL_ION_CYAN, 0.75);
    Draw.reset();
}));

var ionChainArcFx = new Effect(18, 260, cons(function(e) {
    if (e.data == null) return;
    var fin = e.fin();
    var fout = e.fout();
    var tx = e.data.x;
    var ty = e.data.y;
    var dx = tx - e.x;
    var dy = ty - e.y;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len < 1) return;
    var nx = -dy / len;
    var ny = dx / len;
    var segs = 6;
    var px = e.x;
    var py = e.y;
    var seed = e.id * 23;

    for (var i = 1; i <= segs; i++) {
        var frac = i / segs;
        var jitter = (i === segs) ? 0 : (Mathf.sin(seed + i * 5.3) * 11.0);
        var cx = e.x + dx * frac + nx * jitter;
        var cy = e.y + dy * frac + ny * jitter;
        Draw.color(COL_ION_CYAN, COL_ANCIENT_GOLD, fin);
        Lines.stroke(fout * 3.8);
        Lines.line(px, py, cx, cy);
        Draw.color(Color.white, fout);
        Lines.stroke(fout * 1.5);
        Lines.line(px, py, cx, cy);
        px = cx;
        py = cy;
    }
    Draw.color(Color.white, COL_ION_CYAN, fin);
    Fill.poly(tx, ty, 4, 5.0 * fout, 45);
    Draw.reset();
}));

var voidApplyEffect = new Effect(24, 90, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(COL_VOID_BRIGHT, COL_CRIMSON, fin);
    Lines.stroke(fout * 2.6);
    Lines.poly(e.x, e.y, 4, 3 + fout * 20, 45 + fin * 50);
    for (var i = 0; i < 4; i++) {
        var ang = i * 90 + 45;
        var d = 4 + fout * 16;
        Drawf.tri(e.x + Angles.trnsx(ang, d), e.y + Angles.trnsy(ang, d), 2.5 * fout, 9.0 * fout, ang + 180);
    }
    Draw.reset();
}));

var voidTickEffect = new Effect(28, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(COL_VOID_BRIGHT, COL_VOID_DARK, fin);
    Fill.poly(e.x, e.y + fin * 9, 4, fout * 3.2, 45 + fin * 110);
    Draw.color(COL_CRIMSON, COL_VOID_DARK, fin);
    Lines.stroke(fout * 1.2);
    Lines.circle(e.x, e.y + fin * 4, 1.5 + fin * 7.0);
    Draw.reset();
}));

var voidPulseEffect = new Effect(28, 120, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.pow2Out);
    var rad = Math.max(6, e.rotation * 0.55) + finOut * (10 + e.rotation * 0.52);
    Draw.color(COL_VOID_MID, COL_CRIMSON, fin);
    Lines.stroke(fout * 2.5);
    Lines.circle(e.x, e.y, rad);
    Lines.stroke(fout * 1.5);
    Lines.poly(e.x, e.y, 6, rad * 0.80, finOut * 65);
    Draw.color(Color.white, COL_VOID_BRIGHT, fin);
    Angles.randLenVectors(e.id, 7, 3 + finOut * (12 + e.rotation * 0.48), new Floatc2({
        get: function(x, y) {
            Lines.stroke(fout * 1.4);
            Lines.lineAngle(e.x + x, e.y + y, Mathf.angle(x, y), 2.5 + fout * 5.5);
        }
    }));
    Draw.reset();
}));

// --- Apex Stat-Steal Assimilation VFX (T1-T3 Soul Orb & T4-Nucleoid Boss Assimilation Crown!) ---
var statStealSoulFx = new Effect(34, 1100, cons(function(e) {
    if (e.data == null) return;
    var fin = e.fin();
    var fout = e.fout();
    var tx = e.data.x;
    var ty = e.data.y;
    var isBoss = !!e.data.boss;
    var dx = tx - e.x;
    var dy = ty - e.y;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len < 4) return;
    var nx = -dy / len;
    var ny = dx / len;
    var strands = isBoss ? 3 : 1;

    for (var s = 0; s < strands; s++) {
        var dir = (s === 0) ? 1 : (s === 1 ? -1 : 0);
        var amp = dir * Math.min(72, len * 0.22);
        var segs = 8;
        var px = e.x;
        var py = e.y;
        for (var i = 1; i <= segs; i++) {
            var u = i / segs;
            var arc = Math.sin(u * Math.PI) * amp;
            var cx = e.x + dx * u + nx * arc;
            var cy = e.y + dy * u + ny * arc;
            Draw.color(isBoss ? COL_APEX_GOLD : COL_VOID_BRIGHT, isBoss ? COL_CRIMSON : COL_ANCIENT_GOLD, u);
            Draw.alpha(fout * (isBoss ? 0.90 : 0.72));
            Lines.stroke(fout * (isBoss ? 4.4 : 2.6));
            Lines.line(px, py, cx, cy);
            Draw.color(Color.white, fout * 0.9);
            Lines.stroke(fout * (isBoss ? 1.7 : 1.0));
            Lines.line(px, py, cx, cy);
            px = cx;
            py = cy;
        }
        var orbU = Interp.pow2Out.apply(fin);
        var orbArc = Math.sin(orbU * Math.PI) * amp;
        var ox = e.x + dx * orbU + nx * orbArc;
        var oy = e.y + dy * orbU + ny * orbArc;
        Draw.color(isBoss ? COL_APEX_GOLD : COL_VOID_BRIGHT, fout);
        Fill.poly(ox, oy, 4, (isBoss ? 7.5 : 4.5) * fout, fin * 220 + 45);
        Draw.color(Color.white, fout);
        Fill.circle(ox, oy, (isBoss ? 3.8 : 2.1) * fout);
    }
    Draw.reset();
}));

var statStealCrownFx = new Effect(54, 380, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.circleOut);
    var isBoss = !!(e.data && e.data.boss);
    var maxR = isBoss ? 155 : 78;
    var rad = 24 + finOut * maxR;

    drawAdditiveGlow(e.x, e.y, rad * 1.15, isBoss ? COL_APEX_GOLD : COL_VOID_BRIGHT, fout * (isBoss ? 0.65 : 0.40));

    Draw.color(Color.white, isBoss ? COL_APEX_GOLD : COL_VOID_BRIGHT, fin * 0.8);
    Lines.stroke(fout * (isBoss ? 6.0 : 3.0));
    Lines.circle(e.x, e.y, rad);
    Lines.stroke(fout * (isBoss ? 3.2 : 1.8));
    Lines.poly(e.x, e.y, 6, rad * 0.88, finOut * 90);
    if (isBoss) {
        Draw.color(COL_CRIMSON, COL_APEX_GOLD, fin);
        Lines.stroke(fout * 2.4);
        Lines.poly(e.x, e.y, 8, rad * 0.72, -finOut * 110);
        for (var i = 0; i < 6; i++) {
            var a = i * 60 + finOut * 55;
            Drawf.tri(e.x + Angles.trnsx(a, rad * 0.72), e.y + Angles.trnsy(a, rad * 0.72), 5.5 * fout, 26 * fout, a);
        }
    }
    Drawf.light(e.x, e.y, rad * 1.4 * fout, isBoss ? COL_APEX_GOLD : COL_VOID_BRIGHT, 0.8);
    Draw.reset();
}));

function isEntityAlive(ent) {
    if (ent == null || ent.dead) return false;
    if (typeof ent.isAdded === "function") return ent.isAdded();
    return !!ent.added;
}

// Apex Stat-Steal Assimilation:
//  - T1-T3 defeated foes (< 4,000 maxHP): steal FLAT HP, Armor, Shield, Damage & Fire Rate!
//  - T4 -> Nucleoid-Class bosses (>= 4,000 maxHP): steal a PERCENTAGE of the foe's Max HP, Armor & Shield + huge DMG/RoF!
function stealStatsFromVictim(victim, explicitSovereign) {
    if (victim == null || !(victim instanceof Unit)) return false;
    var vid = String(victim.id);
    if (stolenVictims[vid]) return false;

    var rec = lastSovereignHit[vid];
    delete lastSovereignHit[vid];

    var sov = isSovereignUnit(explicitSovereign) ? explicitSovereign : null;
    if (sov == null && rec != null && isSovereignUnit(rec.sov) && (Time.time - rec.time) <= 600) {
        sov = rec.sov;
    }
    if (!isEntityAlive(sov)) return false;
    if (victim.team === sov.team || victim.id === sov.id) return false;

    var st = getStolenStats(sov);
    if (!st) return false;
    stolenVictims[vid] = true;

    var vMaxHp = Math.max(1, victim.maxHealth || (victim.type != null ? victim.type.health : 100));
    var vArmor = Math.max(0, victim.armor || (victim.type != null ? victim.type.armor : 0));
    var vShield = Math.max(0, victim.shield || 0);

    var gainHp = 0;
    var gainArmor = 0;
    var gainShield = 0;
    var gainDmg = 0;
    var gainReload = 0;
    var gainSpeed = 0;
    var bonusStacks = 0;
    var isPctBoss = false;

    if (vMaxHp < 450) {
        // T1 Unit: Flat steal
        gainHp = 350;
        gainArmor = 0.35;
        gainShield = 200;
        gainDmg = 0.004;
        gainReload = 0.0025;
        gainSpeed = 0.001;
    } else if (vMaxHp < 1500) {
        // T2 Unit: Flat steal
        gainHp = 850;
        gainArmor = 0.75;
        gainShield = 500;
        gainDmg = 0.008;
        gainReload = 0.0045;
        gainSpeed = 0.0015;
    } else if (vMaxHp < 4000) {
        // T3 Unit: Flat steal
        gainHp = 1800;
        gainArmor = 1.5;
        gainShield = 1000;
        gainDmg = 0.015;
        gainReload = 0.0075;
        gainSpeed = 0.0025;
    } else if (vMaxHp < 15000) {
        // T4 Unit: Percentage steal (12% HP, 10% Armor)
        isPctBoss = true;
        gainHp = vMaxHp * 0.12;
        gainArmor = Math.max(2.0, vArmor * 0.10);
        gainShield = Math.max(vMaxHp * 0.08, vShield * 0.12);
        gainDmg = 0.035;
        gainReload = 0.018;
        gainSpeed = 0.005;
        bonusStacks = 4;
    } else if (vMaxHp < 50000) {
        // T5 Unit: Percentage steal (15% HP, 12% Armor)
        isPctBoss = true;
        gainHp = vMaxHp * 0.15;
        gainArmor = Math.max(4.0, vArmor * 0.12);
        gainShield = Math.max(vMaxHp * 0.08, vShield * 0.15);
        gainDmg = 0.06;
        gainReload = 0.03;
        gainSpeed = 0.009;
        bonusStacks = 8;
    } else if (vMaxHp < 500000) {
        // T6+ / Pester Boss: Percentage steal (18% HP, 15% Armor)
        isPctBoss = true;
        gainHp = vMaxHp * 0.18;
        gainArmor = Math.max(8.0, vArmor * 0.15);
        gainShield = Math.max(vMaxHp * 0.08, vShield * 0.18);
        gainDmg = 0.12;
        gainReload = 0.06;
        gainSpeed = 0.018;
        bonusStacks = 15;
    } else {
        // Nucleoid-Class Flagship (>= 500k HP): Massive Percentage steal (18% HP, 18% Armor, +18% DMG!)
        isPctBoss = true;
        gainHp = vMaxHp * 0.18;
        gainArmor = Math.max(15.0, vArmor * 0.18);
        gainShield = Math.max(vMaxHp * 0.08, vShield * 0.18);
        gainDmg = 0.18;
        gainReload = 0.09;
        gainSpeed = 0.03;
        bonusStacks = 30;
    }

    st.kills += 1;
    if (isPctBoss) st.bossKills += 1;
    st.hp = Math.min(3200000, st.hp + gainHp);
    st.armor = Math.min(520, st.armor + gainArmor);
    st.shield = Math.min(500000, st.shield + gainShield);
    st.dmgBonus = Math.min(5.0, st.dmgBonus + gainDmg);
    st.reloadBonus = Math.min(1.6, st.reloadBonus + gainReload);
    st.speedBonus = Math.min(0.35, st.speedBonus + gainSpeed);

    // Immediately apply stolen HP/Armor/Shield surge to Sovereign!
    sov.maxHealth = SOVEREIGN_BASE_HP + st.hp;
    sov.health = Math.min(sov.maxHealth, sov.health + gainHp);
    sov.armor = SOVEREIGN_BASE_ARMOR + st.armor;
    sov.shield = Math.min(SOVEREIGN_BASE_SHIELD + st.shield, sov.shield + gainShield);
    if (bonusStacks > 0) {
        addHitStacks(sov, bonusStacks);
    }

    if (!Vars.headless) {
        var rot = sov.rotation - 90;
        var coreX = sov.x + Angles.trnsx(rot, 0, -40.25);
        var coreY = sov.y + Angles.trnsy(rot, 0, -40.25);
        statStealSoulFx.at(victim.x, victim.y, 0, isPctBoss ? COL_APEX_GOLD : COL_VOID_BRIGHT, {
            x: coreX,
            y: coreY,
            boss: isPctBoss
        });
        if (isPctBoss || st.kills % 5 === 0) {
            statStealCrownFx.at(coreX, coreY, 0, isPctBoss ? COL_APEX_GOLD : COL_VOID_BRIGHT, { boss: isPctBoss });
        }
        if (isPctBoss) {
            Effect.shake(7, 20, coreX, coreY);
            voidPulseSfx.at(coreX, coreY, 1.15, 0.85);
        }
    }
    return true;
}

// Genuine Void True Damage: strips shield first, then directly erodes health
// (bypasses armor & status immunities; applies fair Boss Singularity Attenuation on >40k HP bosses
// so fresh Ancient Sovereign fights a High-Diff battle vs Nucleoid, scaling up as it steals boss stats!)
function dealVoidTrueDamage(unit, amount, sourceBuild) {
    if (unit == null || unit.dead || !unit.type.killable || amount <= 0) return;
    if (isSovereignUnit(sourceBuild)) {
        markSovereignVictim(unit, sourceBuild);
    }

    var dmg = amount;
    if (unit.maxHealth > 40000) {
        var stolenDmg = isSovereignUnit(sourceBuild) ? getStolenStats(sourceBuild).dmgBonus : 0;
        var dpsCap = 28000 * (1.0 + stolenDmg * 0.75);
        var burstCap = 4500 * (1.0 + stolenDmg * 0.60);
        var uk = String(unit.id);
        var bud = bossTrueBudget[uk];
        if (bud == null) bud = dpsCap;
        dmg = Math.min(dmg, Math.min(burstCap, bud));
        bossTrueBudget[uk] = Math.max(0, bud - dmg);
        if (dmg <= 0) return;
    }

    unit.hitTime = 1.0;
    var rem = dmg;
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
        checkSovereignKillSteal(unit, sourceBuild);
    }
}

// Void Siphon: balanced sustain for High-Diff boss duels + visible Void Siphon Tether!
function siphonSovereign(sourceBuild, hullHeal, shieldHeal, fromX, fromY, chance) {
    if (!isSovereignUnit(sourceBuild) || !isEntityAlive(sourceBuild)) return;
    var st = getStolenStats(sourceBuild);
    var shieldCap = SOVEREIGN_BASE_SHIELD + (st ? st.shield : 0);
    if (hullHeal > 0 && sourceBuild.health < sourceBuild.maxHealth) {
        sourceBuild.health = Math.min(sourceBuild.maxHealth, sourceBuild.health + hullHeal);
    }
    if (shieldHeal > 0) {
        sourceBuild.shield = Math.min(shieldCap, sourceBuild.shield + shieldHeal);
    }
    if (!Vars.headless && fromX != null && fromY != null && Mathf.chance(chance != null ? chance : 0.65)) {
        var rot = sourceBuild.rotation - 90;
        var coreX = sourceBuild.x + Angles.trnsx(rot, 0, -40.25);
        var coreY = sourceBuild.y + Angles.trnsy(rot, 0, -40.25);
        voidSiphonBeamFx.at(fromX, fromY, 0, COL_VOID_BRIGHT, { x: coreX, y: coreY });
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
    if (snap != null && isSovereignUnit(snap.sourceBuild)) {
        markSovereignVictim(unit, snap.sourceBuild);
    }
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

    // On mega-bosses (> 200k HP like Pester & Nucleoid), cap Execute threshold at 16% base (up to 24% w/ stolen stats)
    // so Nucleoid gets its full dramatic Pester phase before Sovereign clutches the Execute!
    var effectiveExec = execPct;
    if (unit.maxHealth > 200000) {
        var stolenDmg = isSovereignUnit(sourceBuild) ? getStolenStats(sourceBuild).dmgBonus : 0;
        var bossExecCap = Math.min(0.24, 0.16 + stolenDmg * 0.08);
        effectiveExec = Math.min(execPct, bossExecCap);
    }

    if (unit.health <= unit.maxHealth * effectiveExec) {
        var ux = unit.x;
        var uy = unit.y;
        var uSize = unit.hitSize || 24;
        var depth = chainDepth || 0;

        if (!Vars.headless) {
            executeEffect.at(ux, uy, uSize);
            Effect.shake(Math.min(18, 9 + uSize * 0.06), 30, ux, uy);
            executeSfx.at(ux, uy, Mathf.random(0.94, 1.08), depth > 0 ? 0.75 : 1.0);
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
                siphonSovereign(sourceBuild, 18000, 18000, ux, uy, 1.0);
                snap = computeScalingStats(st, sourceBuild);
                // Tier 3+: Trigger 3-second Execute Frenzy (+45% fire rate!)
                if (snap.tier >= 3) {
                    st.frenzyTimer = 180;
                }
            }
        }

        // Harvest defeated foe's stats immediately if executed by Ancient Sovereign!
        if (isSovereignUnit(sourceBuild)) {
            stealStatsFromVictim(unit, sourceBuild);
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
                var novaDmg = capBossCurrentHpDamage(v, v.health * snap.currentHpPct * (snap.tier >= 5 ? 0.75 : 0.55), sourceBuild) * (v.maxHealth > 40000 ? 1.5 : 1.0);
                if (novaDmg > 0) {
                    if (isSovereignUnit(sourceBuild)) {
                        markSovereignVictim(v, sourceBuild);
                        dealVoidTrueDamage(v, novaDmg * 0.5, sourceBuild);
                        if (!v.dead) v.damage(novaDmg * 0.5);
                        checkSovereignKillSteal(v, sourceBuild);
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
        if (isSovereignUnit(snap.sourceBuild)) markSovereignVictim(target, snap.sourceBuild);
        if (!Vars.headless) {
            voidArcEffect.at(originUnit.x, originUnit.y, 0, COL_VOID_BRIGHT, { x: target.x, y: target.y });
        }
        var arcDmg = capBossCurrentHpDamage(target, target.health * snap.currentHpPct * 0.45, snap.sourceBuild) * (target.maxHealth > 40000 ? 0.5 : 1.0);
        if (arcDmg > 0) {
            target.damage(arcDmg);
            checkSovereignKillSteal(target, snap.sourceBuild);
        }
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
    if (unit.maxHealth > 200000) {
        var sDmg = (dot && isSovereignUnit(dot.sourceBuild)) ? getStolenStats(dot.sourceBuild).dmgBonus : 0;
        execPct = Math.min(execPct, Math.min(0.24, 0.16 + sDmg * 0.08));
    }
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

// --- Global Void Corrosion True-Damage DoT Ticker + Boss Singularity Budget Refill ---
Events.run(Trigger.update, function() {
    if (!Vars.state.isPlaying()) return;
    var dt = Time.delta;
    if (dt <= 0) return;

    // Refill per-boss Void True Damage DPS budgets smoothly every frame
    for (var bk in bossTrueBudget) {
        if (!Object.prototype.hasOwnProperty.call(bossTrueBudget, bk)) continue;
        var bdot = unitDots[bk];
        var sDmg = (bdot && isSovereignUnit(bdot.sourceBuild)) ? getStolenStats(bdot.sourceBuild).dmgBonus : 0;
        var cap = 28000 * (1.0 + sDmg * 0.75);
        bossTrueBudget[bk] = Math.min(cap, bossTrueBudget[bk] + (cap / 60) * dt);
    }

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
            dealVoidTrueDamage(unit, trueDmgPerTick, dot.sourceBuild);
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

    // Instant Stat-Steal sweep for defeated flying units (whose crash-spiral delays UnitDestroyEvent) + expiry cleanup
    var hitExpire = [];
    for (var hk in lastSovereignHit) {
        if (!Object.prototype.hasOwnProperty.call(lastSovereignHit, hk)) continue;
        var rec = lastSovereignHit[hk];
        if (!rec || rec.unit == null || (Time.time - rec.time) > 600) {
            hitExpire.push(hk);
        } else if (rec.unit.dead || rec.unit.health <= 0) {
            stealStatsFromVictim(rec.unit, rec.sov);
            hitExpire.push(hk);
        }
    }
    for (var he = 0; he < hitExpire.length; he++) {
        delete lastSovereignHit[hitExpire[he]];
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
        var snap = (b != null && b.data != null && typeof b.data === "object")
            ? b.data
            : computeScalingStats(b != null && b.owner != null ? getTurretState(b.owner) : null, b != null ? b.owner : null);

        if (entity instanceof Unit && isSovereignUnit(snap.sourceBuild)) {
            markSovereignVictim(entity, snap.sourceBuild);
        }

        this.super$hitEntity(b, entity, health);
        if (entity instanceof Unit) checkSovereignKillSteal(entity, snap.sourceBuild);

        addHitStacks(snap.sourceBuild, 1);

        if (entity instanceof Unit) {
            var unit = entity;
            if (unit.dead) return;

            var fromSov = isSovereignUnit(snap.sourceBuild);
            if (fromSov) {
                siphonSovereign(snap.sourceBuild, 1200, 1600, unit.x, unit.y, 1.0);
            }

            if (!Vars.headless) {
                var gateRad = Math.max(28, Math.min(130, (unit.hitSize || 24) * 0.72));
                lanceGateImpactFx.at(unit.x, unit.y, b != null ? b.rotation() : 0, snap.glowColor, { rad: gateRad });
            }

            // 1.5x Current-HP% hit damage (attenuated on >40k bosses, scaling up with stolen stats!)
            var curDmg = capBossCurrentHpDamage(unit, unit.health * snap.currentHpPct * 1.5, snap.sourceBuild) * (unit.maxHealth > 40000 ? 1.35 : 1.0);
            if (curDmg > 0) {
                if (fromSov) {
                    dealVoidTrueDamage(unit, curDmg * 0.45, snap.sourceBuild);
                    if (!unit.dead) unit.damage(curDmg * 0.55);
                    checkSovereignKillSteal(unit, snap.sourceBuild);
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
            var snap = (b != null && b.data != null && typeof b.data === "object")
                ? b.data
                : computeScalingStats(b != null && b.owner != null ? getTurretState(b.owner) : null, b != null ? b.owner : null);

            if (entity instanceof Unit && isSovereignUnit(snap.sourceBuild)) {
                markSovereignVictim(entity, snap.sourceBuild);
            }

            this.super$hitEntity(b, entity, health);
            if (entity instanceof Unit) checkSovereignKillSteal(entity, snap.sourceBuild);

            addHitStacks(snap.sourceBuild, 1);

            if (entity instanceof Unit) {
                var unit = entity;
                if (unit.dead) return;

                var fromSov = isSovereignUnit(snap.sourceBuild);
                if (fromSov) {
                    siphonSovereign(snap.sourceBuild, 750, 1000, unit.x, unit.y, 0.72);
                }

                // Special On-Hit Animation: Void Dimension-Slash tearing right across the struck enemy!
                if (!Vars.headless) {
                    var slashRad = Math.max(22, Math.min(125, (unit.hitSize || 20) * 0.68));
                    voidSlashHitFx.at(unit.x, unit.y, b != null ? b.rotation() : 0, fromSov ? COL_VOID_BRIGHT : snap.glowColor, { rad: slashRad });
                }

                // 1) Current Health Damage (attenuated on >40k bosses, scaling up with stolen stats!)
                var curPct = snap.currentHpPct * opts.curHpMult;
                var currentHpDamage = capBossCurrentHpDamage(unit, unit.health * curPct, snap.sourceBuild);
                if (currentHpDamage > 0) {
                    if (fromSov) {
                        dealVoidTrueDamage(unit, currentHpDamage * 0.35, snap.sourceBuild);
                        if (!unit.dead) unit.damage(currentHpDamage * 0.65);
                        checkSovereignKillSteal(unit, snap.sourceBuild);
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
                        lanceShootFx.at(lx, ly, this.rotation, s.glowColor);
                        Effect.shake(5.5, 18, lx, ly);
                        lanceSfx.at(lx, ly, Mathf.random(0.95, 1.1), 0.92);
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

// 1. Solar-Obliterator Lance: Charge-Up Anticipation, Muzzle Lance, Trail & crossSpin Impact!
var solarChargeFx = new Effect(20, 120, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var collapse = e.fout(Interp.pow2Out);

    drawAdditiveGlow(e.x, e.y, 10 + fin * 22, COL_ANCIENT_GOLD, fin * 0.55);

    // Collapsing Ancient hexagon + counter-rotating diamond converging onto muzzle!
    Draw.color(COL_ANCIENT_GOLD, Color.white, fin * 0.7);
    Lines.stroke(0.8 + fin * 2.4);
    Lines.poly(e.x, e.y, 6, 4 + collapse * 28, e.rotation + fin * 90);
    Lines.stroke(0.6 + fin * 1.6);
    Lines.poly(e.x, e.y, 4, 3 + collapse * 22, e.rotation - fin * 110 + 45);

    // Inward-streaming plasma charge needles
    for (var i = 0; i < 6; i++) {
        var ang = e.rotation + i * 60 + fin * 40;
        var dist = 4 + collapse * 32;
        var px = e.x + Angles.trnsx(ang, dist);
        var py = e.y + Angles.trnsy(ang, dist);
        Draw.color(Color.white, COL_ANCIENT_ORANGE, fout);
        Drawf.tri(px, py, 2.6 * fin, 9.0 * fin, ang + 180);
    }

    // Intensifying core star flare right at firing moment
    Draw.color(Color.white, fin);
    Fill.circle(e.x, e.y, 1.5 + fin * 4.8);
    Drawf.tri(e.x, e.y, 2.6 * fin, 16 * fin, e.rotation);
    Drawf.tri(e.x, e.y, 2.6 * fin, 16 * fin, e.rotation + 180);
    Drawf.light(e.x, e.y, 48 * fin, COL_ANCIENT_GOLD, 0.7);
    Draw.reset();
}));
solarChargeFx.followParent = true;

var solarShootFx = new Effect(28, 170, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var fpow = e.fout(Interp.pow2Out);
    var finOut = e.fin(Interp.circleOut);

    drawAdditiveGlow(e.x, e.y, 16 + finOut * 44, COL_ANCIENT_GOLD, fout * 0.62);

    // Elongated NH triShoot golden lance + swept wings
    Draw.color(Color.white, COL_ANCIENT_GOLD, fin * 0.85);
    Drawf.tri(e.x, e.y, 8.5 * fpow, 48 * fpow, e.rotation);
    Drawf.tri(e.x, e.y, 6.2 * fpow, 14 * fpow, e.rotation + 180);
    Drawf.tri(e.x, e.y, 4.8 * fpow, 26 * fpow, e.rotation + 40);
    Drawf.tri(e.x, e.y, 4.8 * fpow, 26 * fpow, e.rotation - 40);
    Draw.color(Color.white, fout);
    Drawf.tri(e.x, e.y, 3.6 * fout, 30 * fout, e.rotation);

    // Shockwave diamond + orange halo ring
    Draw.color(COL_ANCIENT_GOLD, Color.white, fout * 0.5);
    Lines.stroke(fout * 3.0);
    Lines.poly(e.x, e.y, 4, 5 + finOut * 26, e.rotation + 45);
    Draw.color(COL_ANCIENT_ORANGE, fout * 0.85);
    Lines.stroke(fout * 2.0);
    Lines.circle(e.x, e.y, 4 + finOut * 22);

    Angles.randLenVectors(e.id, 10, 8 + finOut * 42, e.rotation, 32, new Floatc2({
        get: function(x, y) {
            Draw.color(Color.white, COL_ANCIENT_GOLD, fin);
            Lines.stroke(fout * 1.8);
            Lines.lineAngle(e.x + x, e.y + y, Mathf.angle(x, y), 3 + fout * 10);
        }
    }));
    Drawf.light(e.x, e.y, 72 * fout, COL_ANCIENT_GOLD, 0.8);
    Draw.reset();
}));

var solarTrailFx = new Effect(18, 60, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(Color.white, COL_ANCIENT_GOLD, fin);
    Drawf.tri(e.x, e.y, 2.8 * fout, 10.5 * fout, e.rotation + 180);
    Drawf.tri(e.x, e.y, 2.2 * fout, 5.5 * fout, e.rotation + 90);
    Drawf.tri(e.x, e.y, 2.2 * fout, 5.5 * fout, e.rotation - 90);
    Draw.color(COL_ANCIENT_ORANGE, fout * 0.7);
    Fill.poly(e.x, e.y, 4, 2.4 * fout, e.rotation + 45);
    Draw.reset();
}));

var solarHitFx = new Effect(42, 220, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.circleOut);
    var rotSpin = e.fout(Interp.pow3In);
    var extend = Mathf.curve(fin, 0, 0.06);

    drawAdditiveGlow(e.x, e.y, 18 + finOut * 58, COL_ANCIENT_GOLD, fout * 0.68);

    Draw.color(COL_ANCIENT_GOLD, COL_ANCIENT_ORANGE, fin);
    Draw.alpha(fout * 0.30);
    Fill.circle(e.x, e.y, 8 + finOut * 30);

    // Expanding double shockwave rings + NH square45 diamond
    Draw.color(Color.white, COL_ANCIENT_GOLD, fin * 0.85);
    Lines.stroke(fout * 4.5);
    Lines.circle(e.x, e.y, 6 + finOut * 44);
    Lines.stroke(fout * 2.4);
    Lines.poly(e.x, e.y, 4, 6 + finOut * 38, 45 + finOut * 55);

    // Giant spinning 4+4 golden crossSpinBlast star flare!
    for (var i = 0; i < 4; i++) {
        var a1 = e.rotation + i * 90 + 45 + 110 * rotSpin;
        Draw.color(COL_ANCIENT_GOLD, Color.white, fout * 0.45);
        Drawf.tri(e.x, e.y, 5.4 * fout, (14 + 46 * extend) * fout, a1);
        Draw.color(Color.white, fout);
        Drawf.tri(e.x, e.y, 2.4 * fout, (8 + 24 * extend) * fout, a1);

        var a2 = e.rotation + i * 90 - 130 * rotSpin;
        Draw.color(COL_ANCIENT_ORANGE, COL_ANCIENT_GOLD, fin);
        Drawf.tri(e.x, e.y, 3.2 * fout, (10 + 26 * extend) * fout, a2);
    }

    // Dark-amber hot plasma center
    Draw.color(Color.white);
    Fill.circle(e.x, e.y, 8.5 * fout);
    Draw.color(Color.valueOf("3c2414"));
    Fill.circle(e.x, e.y, 4.5 * fout);

    // Crisp outward plasma sparks
    Angles.randLenVectors(e.id, 14, 8 + finOut * 52, new Floatc2({
        get: function(x, y) {
            Draw.color(Color.white, COL_ANCIENT_ORANGE, fin);
            Lines.stroke(fout * 1.9);
            Lines.lineAngle(e.x + x, e.y + y, Mathf.angle(x, y), 4 + fout * 12);
        }
    }));
    Drawf.light(e.x, e.y, 96 * fout, COL_ANCIENT_GOLD, 0.85);
    Draw.reset();
}));

// 2. Chrono-Swarm VLS Missiles: Smoke Plume Launch, Ember Ribbon Trail & Diamond Cluster Blast!
var swarmLaunchFx = new Effect(34, 130, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.pow2Out);

    drawAdditiveGlow(e.x, e.y, 10 + finOut * 20, COL_ANCIENT_ORANGE, fout * 0.45);

    // Hexagonal VLS launch seal ring
    Draw.color(COL_ANCIENT_ORANGE, COL_ANCIENT_GOLD, fin);
    Lines.stroke(fout * 2.4);
    Lines.poly(e.x, e.y, 6, 3 + finOut * 16, finOut * 65);

    // NH missileShoot-style billowing thruster smoke plume
    Draw.color(Color.valueOf("6e7080"), Color.valueOf("2d2f39"), fin);
    Draw.alpha(fout * 0.58);
    Angles.randLenVectors(e.id, 10, 5 + finOut * 28, e.rotation + 180, 32, new Floatc2({
        get: function(x, y) {
            Fill.circle(e.x + x, e.y + y, 1.4 + fout * 4.4);
        }
    }));

    // Bright forward ignition spike
    Draw.color(Color.white, COL_ANCIENT_ORANGE, fin);
    Drawf.tri(e.x, e.y, 4.4 * fout, 20 * fout, e.rotation);
    Drawf.tri(e.x, e.y, 3.2 * fout, 10 * fout, e.rotation + 180);
    Draw.reset();
}));

var swarmTrailFx = new Effect(22, 60, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(Color.valueOf("6e7080"), fout * 0.35);
    Fill.circle(e.x, e.y, 1.0 + fout * 2.8);
    Draw.color(Color.white, COL_ANCIENT_ORANGE, fin);
    Fill.poly(e.x, e.y, 4, 2.2 * fout, e.rotation + 45 + fin * 70);
    Draw.reset();
}));

var swarmDetonateFx = new Effect(32, 160, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.circleOut);
    var extend = Mathf.curve(fin, 0, 0.08);

    drawAdditiveGlow(e.x, e.y, 12 + finOut * 36, COL_ANCIENT_ORANGE, fout * 0.55);

    Draw.color(COL_ANCIENT_ORANGE, COL_VOID_MID, fin);
    Draw.alpha(fout * 0.30);
    Fill.circle(e.x, e.y, 6 + finOut * 26);

    Draw.color(Color.white, COL_ANCIENT_GOLD, fin);
    Lines.stroke(fout * 3.0);
    Lines.poly(e.x, e.y, 4, 5 + finOut * 30, 45 - finOut * 50);
    Draw.color(COL_VOID_BRIGHT, fout * 0.85);
    Lines.stroke(fout * 1.8);
    Lines.circle(e.x, e.y, 4 + finOut * 26);

    for (var i = 0; i < 4; i++) {
        Draw.color(COL_ANCIENT_ORANGE, Color.white, fout * 0.45);
        Drawf.tri(e.x, e.y, 3.8 * fout, (10 + 24 * extend) * fout, i * 90 + 45 - finOut * 45);
    }

    Angles.randLenVectors(e.id, 10, 6 + finOut * 36, new Floatc2({
        get: function(x, y) {
            Draw.color(COL_ANCIENT_GOLD, COL_VOID_BRIGHT, fin);
            Fill.poly(e.x + x, e.y + y, 4, fout * 3.0, 45 + fin * 80);
        }
    }));
    Drawf.light(e.x, e.y, 64 * fout, COL_ANCIENT_ORANGE, 0.75);
    Draw.reset();
}));

// 3. Ion-Disruptor Rail Projector: NH triLine Electric Rail Chevrons + Cyan Cross-Blast!
var ionRailPointFx = new Effect(20, 90, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var fpow = e.fout(Interp.pow2Out);

    // Outer cyan glow spine + white inner core
    Draw.color(COL_ION_CYAN, COL_ANCIENT_GOLD, fin * 0.45);
    Lines.stroke(fout * 3.8);
    Lines.lineAngle(e.x, e.y, e.rotation, 12 * fpow);
    Lines.lineAngle(e.x, e.y, e.rotation + 180, 12 * fpow);
    Draw.color(Color.white, fout);
    Lines.stroke(fout * 1.6);
    Lines.lineAngle(e.x, e.y, e.rotation, 11 * fpow);
    Lines.lineAngle(e.x, e.y, e.rotation + 180, 11 * fpow);

    // Golden-cyan NH triLine transverse chevrons
    Draw.color(COL_ANCIENT_GOLD, COL_ION_CYAN, fin);
    Drawf.tri(e.x, e.y, 3.4 * fpow, 11.5 * fpow, e.rotation + 90);
    Drawf.tri(e.x, e.y, 3.4 * fpow, 11.5 * fpow, e.rotation - 90);
    Draw.reset();
}));

var ionShootFx = new Effect(20, 100, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.pow3Out);

    drawAdditiveGlow(e.x, e.y, 10 + finOut * 24, COL_ION_CYAN, fout * 0.55);

    Draw.color(Color.white, COL_ION_CYAN, fin);
    Drawf.tri(e.x, e.y, 5.2 * fout, 28 * fout, e.rotation);
    Drawf.tri(e.x, e.y, 3.4 * fout, 12 * fout, e.rotation + 180);
    Lines.stroke(fout * 2.2);
    Lines.poly(e.x, e.y, 4, 3 + finOut * 16, e.rotation + 45);
    Draw.color(COL_ANCIENT_GOLD, fout * 0.85);
    Lines.stroke(fout * 1.3);
    Lines.poly(e.x, e.y, 4, 2 + finOut * 12, e.rotation);
    Drawf.light(e.x, e.y, 44 * fout, COL_ION_CYAN, 0.7);
    Draw.reset();
}));

var ionHitFx = new Effect(24, 120, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.circleOut);
    var extend = Mathf.curve(fin, 0, 0.08);

    drawAdditiveGlow(e.x, e.y, 10 + finOut * 30, COL_ION_CYAN, fout * 0.55);

    Draw.color(Color.white, COL_ION_CYAN, fin);
    Lines.stroke(fout * 2.8);
    Lines.poly(e.x, e.y, 4, 4 + finOut * 22, 45 + finOut * 65);
    for (var i = 0; i < 4; i++) {
        Drawf.tri(e.x, e.y, 3.0 * fout, (8 + 20 * extend) * fout, i * 90 + 45 + finOut * 30);
    }
    Draw.color(COL_ANCIENT_GOLD, fout * 0.9);
    Angles.randLenVectors(e.id, 8, 5 + finOut * 30, new Floatc2({
        get: function(x, y) {
            Lines.stroke(fout * 1.6);
            Lines.lineAngle(e.x + x, e.y + y, Mathf.angle(x, y), 3.5 + fout * 7);
        }
    }));
    Drawf.light(e.x, e.y, 50 * fout, COL_ION_CYAN, 0.7);
    Draw.reset();
}));

// 4. Aegis Prism Point-Defense: Sparkling Crystalline Golden Star Intercept
var prismShootFx = new Effect(14, 70, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(Color.white, COL_ANCIENT_GOLD, fin);
    Drawf.tri(e.x, e.y, 3.6 * fout, 17 * fout, e.rotation);
    Lines.stroke(fout * 1.6);
    Lines.poly(e.x, e.y, 4, 2 + fin * 10, 45);
    Draw.reset();
}));

var prismHitFx = new Effect(18, 80, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.pow2Out);
    drawAdditiveGlow(e.x, e.y, 6 + finOut * 16, COL_ANCIENT_GOLD, fout * 0.5);
    Draw.color(Color.white, COL_ANCIENT_GOLD, fin);
    Lines.stroke(fout * 2.2);
    Lines.poly(e.x, e.y, 4, 3 + finOut * 15, 45 + finOut * 55);
    for (var i = 0; i < 4; i++) {
        Drawf.tri(e.x, e.y, 2.2 * fout, 12 * fout, i * 90 + 45);
    }
    Draw.reset();
}));

// 5. Ship Primary Apex Reaper Trail & Dark-Core crossSpin Impact!
var shipReaperTrailFx = new Effect(20, 70, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    Draw.color(COL_VOID_BRIGHT, COL_ANCIENT_GOLD, fin);
    Drawf.tri(e.x, e.y, 3.6 * fout, 13 * fout, e.rotation + 180);
    Drawf.tri(e.x, e.y, 2.2 * fout, 6.5 * fout, e.rotation + 90);
    Drawf.tri(e.x, e.y, 2.2 * fout, 6.5 * fout, e.rotation - 90);
    Draw.color(Color.black);
    Fill.circle(e.x, e.y, 1.8 * fout);
    Draw.reset();
}));

var shipReaperHitFx = new Effect(38, 220, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.circleOut);
    var rotSpin = e.fout(Interp.pow3In);
    var extend = Mathf.curve(fin, 0, 0.06);

    drawAdditiveGlow(e.x, e.y, 16 + finOut * 56, COL_VOID_BRIGHT, fout * 0.65);

    Draw.color(Color.white, COL_VOID_BRIGHT, fin);
    Lines.stroke(fout * 4.4);
    Lines.circle(e.x, e.y, 5 + finOut * 42);
    Lines.stroke(fout * 2.4);
    Lines.poly(e.x, e.y, 4, 6 + finOut * 36, 45 + finOut * 60);

    for (var i = 0; i < 4; i++) {
        var a1 = e.rotation + i * 90 + 45 + 120 * rotSpin;
        Draw.color(COL_VOID_BRIGHT, Color.white, fout * 0.45);
        Drawf.tri(e.x, e.y, 5.2 * fout, (14 + 44 * extend) * fout, a1);
        Draw.color(Color.white, fout);
        Drawf.tri(e.x, e.y, 2.3 * fout, (8 + 24 * extend) * fout, a1);
    }

    Draw.color(COL_APEX_GOLD);
    Fill.circle(e.x, e.y, 9.0 * fout);
    Draw.color(Color.black);
    Fill.circle(e.x, e.y, 5.5 * fout);

    Angles.randLenVectors(e.id, 12, 8 + finOut * 48, new Floatc2({
        get: function(x, y) {
            Draw.color(COL_APEX_GOLD, COL_VOID_BRIGHT, fin);
            Lines.stroke(fout * 1.8);
            Lines.lineAngle(e.x + x, e.y + y, Mathf.angle(x, y), 4 + fout * 11);
        }
    }));
    Drawf.light(e.x, e.y, 90 * fout, COL_VOID_BRIGHT, 0.85);
    Draw.reset();
}));

// 6. Ancient Sovereign Signature Ability: Void Singularity Shockwave Charge & Blast!
var voidPulseChargeFx = new Effect(32, 220, cons(function(e) {
    var fin = e.fin();
    var collapse = e.fout(Interp.pow2Out);

    drawAdditiveGlow(e.x, e.y, 18 + fin * 56, COL_ANCIENT_GOLD, fin * 0.65);

    Draw.color(COL_ANCIENT_GOLD, COL_CRIMSON, fin * 0.6);
    Lines.stroke(1.2 + fin * 3.8);
    Lines.circle(e.x, e.y, 10 + collapse * 90);
    Lines.stroke(1.0 + fin * 2.6);
    Lines.poly(e.x, e.y, 6, 12 + collapse * 76, fin * 120);
    Lines.stroke(0.9 + fin * 2.2);
    Lines.poly(e.x, e.y, 8, 8 + collapse * 64, -fin * 95);

    for (var i = 0; i < 8; i++) {
        var ang = i * 45 + fin * 65;
        var dist = 12 + collapse * 88;
        Draw.color(Color.white, COL_ANCIENT_GOLD, 1 - fin);
        Drawf.tri(e.x + Angles.trnsx(ang, dist), e.y + Angles.trnsy(ang, dist), 4.0 * fin, 16.0 * fin, ang + 180);
    }

    Draw.color(Color.black);
    Fill.circle(e.x, e.y, 4 + fin * 16);
    Drawf.light(e.x, e.y, 130 * fin, COL_ANCIENT_GOLD, 0.85);
    Draw.reset();
}));

var voidSingularityShockwaveFx = new Effect(75, 1150, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.circleOut);
    var rotSpin = e.fout(Interp.pow3In);
    var extend = Mathf.curve(fin, 0, 0.05);
    var maxR = Math.max(180, e.rotation);
    var rad = 16 + finOut * maxR;

    drawAdditiveGlow(e.x, e.y, rad * 1.15, COL_ANCIENT_GOLD, fout * 0.52);

    // Massive expanding Ancient Pale-Gold + Crimson shockwave rings
    Draw.color(Color.white, COL_ANCIENT_GOLD, fin * 0.8);
    Lines.stroke(fout * 10.5);
    Lines.circle(e.x, e.y, rad);
    Draw.color(COL_CRIMSON, COL_VOID_BRIGHT, fin);
    Lines.stroke(fout * 5.2);
    Lines.circle(e.x, e.y, rad * 0.84);

    // Giant counter-rotating Ancient geometric glyph rings
    Draw.color(COL_ANCIENT_GOLD, Color.white, fout * 0.4);
    Lines.stroke(fout * 3.6);
    Lines.poly(e.x, e.y, 6, rad * 0.92, finOut * 75);
    Lines.stroke(fout * 2.4);
    Lines.poly(e.x, e.y, 4, rad * 0.72, 45 - finOut * 95);

    // Colossal 8-point NH crossSpinBlast flares!
    for (var i = 0; i < 4; i++) {
        var a1 = i * 90 + 45 + 140 * rotSpin;
        Draw.color(COL_ANCIENT_GOLD, Color.white, fout * 0.45);
        Drawf.tri(e.x, e.y, 11 * fout, (45 + 170 * extend) * fout, a1);
        Draw.color(Color.white, fout);
        Drawf.tri(e.x, e.y, 4.8 * fout, (24 + 95 * extend) * fout, a1);

        var a2 = i * 90 - 175 * rotSpin;
        Draw.color(COL_CRIMSON, COL_VOID_BRIGHT, fin);
        Drawf.tri(e.x, e.y, 7.2 * fout, (30 + 110 * extend) * fout, a2);
    }

    // Center dark singularity flash
    Draw.color(Color.white);
    Fill.circle(e.x, e.y, 26 * fout);
    Draw.color(Color.black);
    Fill.circle(e.x, e.y, 18 * fout);

    // 28 outward-shooting needle energy sparks
    Angles.randLenVectors(e.id, 28, 20 + finOut * (maxR + 30), new Floatc2({
        get: function(x, y) {
            Draw.color(Color.white, COL_ANCIENT_GOLD, fin);
            Lines.stroke(fout * 2.6);
            Lines.lineAngle(e.x + x, e.y + y, Mathf.angle(x, y), 6 + fout * 22);
        }
    }));
    Drawf.light(e.x, e.y, rad * 1.5 * fout, COL_ANCIENT_GOLD, 0.9);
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

// Weapon 2 Bullet: Solar-Obliterator Lance Bolt (Custom Energy Spear + Shield-Shredder + 3-Chain Lightning!)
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
            // 2.2x bonus shield disruption against boss shields (like Nucleoid & Pester!)
            if (entity.shield > 0) {
                hadShield = true;
                var shDmg = Math.min(entity.shield, 920);
                entity.shield -= shDmg;
                entity.shieldAlpha = 1.0;
            }
            if (!Vars.headless) {
                var solRad = Math.max(26, Math.min(130, (entity.hitSize || 24) * 0.72));
                solarShieldBreakFx.at(entity.x, entity.y, b != null ? b.rotation() : 0, COL_ANCIENT_GOLD, { rad: solRad, shielded: hadShield });
            }
        }
        if (b != null && isSovereignUnit(b.owner)) {
            addHitStacks(b.owner, 1);
            siphonSovereign(b.owner, 320, 460, entity != null ? entity.x : b.x, entity != null ? entity.y : b.y, 0.45);
        }
    }
});
solarLanceBullet.speed = 14.5;
solarLanceBullet.damage = 420;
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
                if (!Vars.headless) {
                    var cRad = Math.max(20, Math.min(105, (entity.hitSize || 20) * 0.65));
                    chronoLockHitFx.at(entity.x, entity.y, 0, COL_ANCIENT_ORANGE, { rad: cRad });
                }
                var st = getTurretState(b.owner);
                var snap = computeScalingStats(st, b.owner);
                var dot = applyVoidStacks(entity, snap, 0.9, 0.01, 240, 1);
                if (dot) tryExecuteUnit(entity, dot.execPct, b.owner, 0);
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

// Weapon 4 Bullet: Instant Piercing Ion-Disruptor Rail Beam (Electric Cage + Forked Chain-Lightning Arcs!)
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
            if (!Vars.headless) {
                var iRad = Math.max(22, Math.min(110, (entity.hitSize || 22) * 0.68));
                ionCageHitFx.at(entity.x, entity.y, 0, COL_ION_CYAN, { rad: iRad });
            }
            // Forked Ion Chain-Lightning to up to 2 nearby enemies!
            if (b != null && b.team != null) {
                var chained = [];
                Units.nearbyEnemies(b.team, entity.x, entity.y, 145, cons(function(other) {
                    if (other != null && !other.dead && other.id !== entity.id && chained.length < 2) {
                        chained.push(other);
                    }
                }));
                for (var ci = 0; ci < chained.length; ci++) {
                    var target = chained[ci];
                    if (target.dead) continue;
                    if (isSovereignUnit(b.owner)) markSovereignVictim(target, b.owner);
                    if (!Vars.headless) {
                        ionChainArcFx.at(entity.x, entity.y, 0, COL_ION_CYAN, { x: target.x, y: target.y });
                    }
                    if (target.shield > 0) {
                        target.shield = Math.max(0, target.shield - 240);
                        target.shieldAlpha = 1.0;
                    }
                    target.damage(120);
                    checkSovereignKillSteal(target, b.owner);
                    target.apply(StatusEffects.shocked, 45);
                }
            }
        }
        if (b != null && isSovereignUnit(b.owner)) {
            addHitStacks(b.owner, 1);
            siphonSovereign(b.owner, 160, 240, entity != null ? entity.x : b.x, entity != null ? entity.y : b.y, 0.25);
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

// --- 1. Dorsal Ancient-Forged Apex Reaper Super-Turret (0, -40.25) ---
function addReaperWeaponParts(weapon) {
    var wL = new RegionPart("-wing-l");
    wL.under = true;
    wL.outline = false;
    wL.progress = DrawPart.PartProgress.warmup;
    wL.moveX = -6.65;
    wL.moveY = 1.4;
    wL.moveRot = 10;
    wL.heatColor = Color.valueOf("c084fc");
    weapon.parts.add(wL);

    var wR = new RegionPart("-wing-r");
    wR.under = true;
    wR.outline = false;
    wR.progress = DrawPart.PartProgress.warmup;
    wR.moveX = 6.65;
    wR.moveY = 1.4;
    wR.moveRot = -10;
    wR.heatColor = Color.valueOf("c084fc");
    weapon.parts.add(wR);

    var bR = new RegionPart("-barrel-r");
    bR.under = true;
    bR.outline = false;
    bR.recoilIndex = 0;
    bR.progress = DrawPart.PartProgress.warmup;
    bR.moveX = 0.88;
    bR.moveY = 4.2;
    bR.heatColor = Color.valueOf("ff3b8d");
    bR.moves.add(new DrawPart.PartMove(DrawPart.PartProgress.recoil, 0, -9.6, 0));
    weapon.parts.add(bR);

    var bL = new RegionPart("-barrel-l");
    bL.under = true;
    bL.outline = false;
    bL.recoilIndex = 1;
    bL.progress = DrawPart.PartProgress.warmup;
    bL.moveX = -0.88;
    bL.moveY = 4.2;
    bL.heatColor = Color.valueOf("ff3b8d");
    bL.moves.add(new DrawPart.PartMove(DrawPart.PartProgress.recoil, 0, -9.6, 0));
    weapon.parts.add(bL);

    var lP = new RegionPart("-lance");
    lP.under = true;
    lP.outline = false;
    lP.progress = DrawPart.PartProgress.warmup;
    lP.moveY = 6.65;
    lP.heatColor = COL_VOID_BRIGHT;
    weapon.parts.add(lP);

    var lSpark = new ShapePart();
    lSpark.y = 77.0;
    lSpark.sides = 4;
    lSpark.hollow = false;
    lSpark.radius = 0;
    lSpark.radiusTo = 6.3;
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
    cRing.radius = 5.6;
    cRing.radiusTo = 16.1;
    cRing.stroke = 0;
    cRing.strokeTo = 2.8;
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
    cBlades.radius = 4.55;
    cBlades.radiusTo = 7.35;
    cBlades.triLength = 0;
    cBlades.triLengthTo = 14.7;
    cBlades.haloRadius = 9.8;
    cBlades.haloRadiusTo = 19.6;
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
                var lx = mx + Angles.trnsx(wRot, 0, 77.0);
                var ly = my + Angles.trnsy(wRot, 0, 77.0);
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
dorsalReaperWeapon.rotateSpeed = 1.65;
dorsalReaperWeapon.top = true;
dorsalReaperWeapon.x = 0;
dorsalReaperWeapon.y = -40.25;
dorsalReaperWeapon.shootY = 108.5;
dorsalReaperWeapon.reload = 28;
dorsalReaperWeapon.recoil = 4.2;
dorsalReaperWeapon.recoils = 2;
dorsalReaperWeapon.recoilTime = 20;
dorsalReaperWeapon.cooldownTime = 30;
dorsalReaperWeapon.shootWarmupSpeed = 0.08;
dorsalReaperWeapon.minWarmup = 0.5;
dorsalReaperWeapon.shootCone = 24;
dorsalReaperWeapon.shake = 3.6;
dorsalReaperWeapon.shadow = 56;
dorsalReaperWeapon.heatColor = Color.valueOf("ff3b8d");
dorsalReaperWeapon.shootSound = shootSfx;
dorsalReaperWeapon.shoot = new ShootAlternate(31.5);
dorsalReaperWeapon.bullet = shipReaperBulletVisual;
addReaperWeaponParts(dorsalReaperWeapon);

// --- 2. Mid-Hull Twin Solar-Obliterator Lance Cannons (+/-73.5, -52.5) ---
var solarObliteratorWeapon = new Weapon("scaling-turret-ancient-solar-cannon");
solarObliteratorWeapon.mirror = true;
solarObliteratorWeapon.alternate = true;
solarObliteratorWeapon.rotate = true;
solarObliteratorWeapon.rotateSpeed = 2.1;
solarObliteratorWeapon.top = true;
solarObliteratorWeapon.x = 73.5;
solarObliteratorWeapon.y = -52.5;
solarObliteratorWeapon.shootY = 52.5;
solarObliteratorWeapon.reload = 38;
solarObliteratorWeapon.recoil = 5.25;
solarObliteratorWeapon.cooldownTime = 32;
solarObliteratorWeapon.shootWarmupSpeed = 0.08;
solarObliteratorWeapon.minWarmup = 0.45;
solarObliteratorWeapon.shootCone = 18;
solarObliteratorWeapon.shake = 3.4;
solarObliteratorWeapon.shadow = 32;
solarObliteratorWeapon.heatColor = COL_ANCIENT_ORANGE;
solarObliteratorWeapon.parentizeEffects = true;
solarObliteratorWeapon.chargeSound = lanceChargeSfx;
solarObliteratorWeapon.shootSound = solarShootSfx;
var solarShootPattern = new ShootPattern();
solarShootPattern.shots = 1;
solarShootPattern.firstShotDelay = 18; // Crisp NH-style 18-tick charge-up anticipation!
solarObliteratorWeapon.shoot = solarShootPattern;
solarObliteratorWeapon.bullet = solarLanceBullet;

var solarClawL = new RegionPart("-claw-l");
solarClawL.under = true;
solarClawL.outline = false;
solarClawL.progress = DrawPart.PartProgress.warmup;
solarClawL.moveX = -3.85;
solarClawL.moveY = 1.75;
solarClawL.moveRot = 7;
solarClawL.heatColor = COL_ANCIENT_GOLD;
solarObliteratorWeapon.parts.add(solarClawL);

var solarClawR = new RegionPart("-claw-r");
solarClawR.under = true;
solarClawR.outline = false;
solarClawR.progress = DrawPart.PartProgress.warmup;
solarClawR.moveX = 3.85;
solarClawR.moveY = 1.75;
solarClawR.moveRot = -7;
solarClawR.heatColor = COL_ANCIENT_GOLD;
solarObliteratorWeapon.parts.add(solarClawR);

var solarBarrel = new RegionPart("-barrel");
solarBarrel.under = true;
solarBarrel.outline = false;
solarBarrel.progress = DrawPart.PartProgress.recoil;
solarBarrel.moveY = -8.05;
solarBarrel.heatColor = COL_ANCIENT_ORANGE;
solarObliteratorWeapon.parts.add(solarBarrel);

var solarChargeStar = new ShapePart();
solarChargeStar.y = 38.5;
solarChargeStar.sides = 4;
solarChargeStar.hollow = false;
solarChargeStar.radius = 0;
solarChargeStar.radiusTo = 5.6;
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
chronoSwarmWeapon.rotateSpeed = 2.0;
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
swarmWingL.outline = false;
swarmWingL.progress = DrawPart.PartProgress.recoil;
swarmWingL.moveX = -4.2;
swarmWingL.moveRot = 6;
swarmWingL.heatColor = COL_ANCIENT_ORANGE;
chronoSwarmWeapon.parts.add(swarmWingL);

var swarmWingR = new RegionPart("-wing-r");
swarmWingR.under = true;
swarmWingR.outline = false;
swarmWingR.progress = DrawPart.PartProgress.recoil;
swarmWingR.moveX = 4.2;
swarmWingR.moveRot = -6;
swarmWingR.heatColor = COL_ANCIENT_ORANGE;
chronoSwarmWeapon.parts.add(swarmWingR);

// --- 4. Forward Prow: Twin Ion-Disruptor Rail Projectors (+/-47.25, +42.0) ---
var ionProjectorWeapon = new Weapon("scaling-turret-ancient-ion-projector");
ionProjectorWeapon.mirror = true;
ionProjectorWeapon.alternate = true;
ionProjectorWeapon.rotate = true;
ionProjectorWeapon.rotateSpeed = 3.8;
ionProjectorWeapon.top = true;
ionProjectorWeapon.x = 47.25;
ionProjectorWeapon.y = 42.0;
ionProjectorWeapon.shootY = 30.6;
ionProjectorWeapon.reload = 20;
ionProjectorWeapon.recoil = 3.15;
ionProjectorWeapon.recoils = 2;
ionProjectorWeapon.recoilTime = 16;
ionProjectorWeapon.shootCone = 20;
ionProjectorWeapon.shadow = 21;
ionProjectorWeapon.heatColor = COL_ION_CYAN;
ionProjectorWeapon.shootSound = ionShootSfx;
ionProjectorWeapon.shoot = new ShootAlternate(9.6);
ionProjectorWeapon.bullet = ionDisruptorBeam;

var ionBarrelR = new RegionPart("-barrel-r");
ionBarrelR.under = true;
ionBarrelR.outline = false;
ionBarrelR.recoilIndex = 0;
ionBarrelR.progress = DrawPart.PartProgress.recoil;
ionBarrelR.moveY = -5.95;
ionBarrelR.heatColor = COL_ION_CYAN;
ionProjectorWeapon.parts.add(ionBarrelR);

var ionBarrelL = new RegionPart("-barrel-l");
ionBarrelL.under = true;
ionBarrelL.outline = false;
ionBarrelL.recoilIndex = 1;
ionBarrelL.progress = DrawPart.PartProgress.recoil;
ionBarrelL.moveY = -5.95;
ionBarrelL.heatColor = COL_ION_CYAN;
ionProjectorWeapon.parts.add(ionBarrelL);

var ionCoreRing = new ShapePart();
ionCoreRing.y = 0.0;
ionCoreRing.hollow = true;
ionCoreRing.sides = 4;
ionCoreRing.radius = 4.4;
ionCoreRing.radiusTo = 9.8;
ionCoreRing.stroke = 0;
ionCoreRing.strokeTo = 2.1;
ionCoreRing.rotateSpeed = 3.8;
ionCoreRing.progress = DrawPart.PartProgress.warmup;
ionCoreRing.color = COL_ION_CYAN;
ionCoreRing.colorTo = COL_ANCIENT_GOLD;
ionCoreRing.layer = Layer.effect;
ionProjectorWeapon.parts.add(ionCoreRing);

// --- 5. Outer Wing-Blades: Twin Aegis Prism Point-Defense Arrays (+/-105.0, -70.0) ---
var aegisPrismPD = new PointDefenseWeapon("scaling-turret-ancient-aegis-pd");
aegisPrismPD.mirror = true;
aegisPrismPD.x = 105.0;
aegisPrismPD.y = -70.0;
aegisPrismPD.reload = 2.5;
aegisPrismPD.targetInterval = 3;
aegisPrismPD.targetSwitchInterval = 3;
aegisPrismPD.shadow = 18;
aegisPrismPD.color = COL_ANCIENT_GOLD;
aegisPrismPD.shootSound = prismShootSfx;
aegisPrismPD.shootSoundVolume = 0.55;

var prismHalo = new HaloPart();
prismHalo.y = 0;
prismHalo.shapes = 4;
prismHalo.tri = true;
prismHalo.radius = 2.45;
prismHalo.radiusTo = 3.85;
prismHalo.triLength = 0;
prismHalo.triLengthTo = 7.35;
prismHalo.haloRadius = 7.0;
prismHalo.haloRadiusTo = 12.6;
prismHalo.haloRotateSpeed = 3.2;
prismHalo.progress = DrawPart.PartProgress.warmup;
prismHalo.color = COL_ANCIENT_GOLD;
prismHalo.colorTo = Color.white;
prismHalo.layer = Layer.effect;
aegisPrismPD.parts.add(prismHalo);

var pdBullet = new BulletType();
pdBullet.shootEffect = prismShootFx;
pdBullet.hitEffect = prismHitFx;
pdBullet.maxRange = 480;
pdBullet.damage = 550;
aegisPrismPD.bullet = pdBullet;

// ============================================================================
// NEW HORIZON ANCIENT-CLASS SIGNATURE ATTACK ANIMATIONS (v2.9.0)
// Faithfully modeled after Nucleoid, Pester, and Laugra combat visuals!
// ============================================================================

// 1. NH Pester / Nucleoid Black-Core "Shuttle" Space-Rift Slash (FxBuilder.shuttleTrail(true))
var nhShuttleSlashFx = new Effect(62, 600, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var len = (e.data && typeof e.data === "number") ? e.data : ((e.data && e.data.len) ? e.data.len : 85);
    var col = e.color != null ? e.color : COL_ANCIENT_GOLD;
    var swing = Interp.swingOut.apply(Mathf.curve(fin, 0, 0.7)) * e.fout(0.2);
    var wobble = 1.0 + Mathf.absin(Time.time, 0.8, 0.08);
    var bladeW = (len / 14.0) * fout * wobble;
    var bladeL = len * 2.35 * swing * wobble;

    // Radial energy spark streaks scattering out of the space rift
    Draw.z(Layer.effect);
    Draw.color(col, Color.white, fout * 0.35);
    Lines.stroke(fout * 2.2);
    var sparks = Math.max(8, Math.min(26, Math.round(len / 5)));
    Angles.randLenVectors(e.id, sparks, e.finpow() * len * 1.1, e.rotation, 360, new Floatc2({
        get: function(x, y) {
            Lines.lineAngle(e.x + x, e.y + y, Mathf.angle(x, y), fout * len * 0.18 + 3.0);
        }
    }));

    // Outer luminous pale-gold / void rift blade snapping outward in both directions
    drawAdditiveGlow(e.x, e.y, len * 0.9 * fout, col, fout * 0.45);
    Draw.color(col, Color.white, fout * 0.45);
    Drawf.tri(e.x, e.y, bladeW, bladeL, e.rotation);
    Drawf.tri(e.x, e.y, bladeW, bladeL, e.rotation + 180);

    // Signature NH pitch-black inner void core slicing space open!
    Draw.z(Layer.effect + 0.05);
    Draw.color(Color.black);
    Drawf.tri(e.x, e.y, bladeW * 0.62, bladeL * 0.68, e.rotation);
    Drawf.tri(e.x, e.y, bladeW * 0.62, bladeL * 0.68, e.rotation + 180);

    Drawf.light(e.x, e.y, len * 1.4 * fout, col, 0.75);
    Draw.reset();
}));

// 2. NH Nucleoid Executor instShoot Double-Chevron Railgun Muzzle Flash
var nhInstShootFx = new Effect(24, 240, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var col = e.color != null ? e.color : COL_ANCIENT_GOLD;
    drawAdditiveGlow(e.x, e.y, 44 * fout, col, fout * 0.65);

    Draw.color(col);
    for (var s = -1; s <= 1; s += 2) {
        Drawf.tri(e.x, e.y, 11 * fout, 54 * fout, e.rotation + s * 42);
        Drawf.tri(e.x, e.y, 7 * fout, 34 * fout, e.rotation + s * 88);
    }
    Drawf.tri(e.x, e.y, 14 * fout, 82 * fout, e.rotation);
    Draw.color(Color.white);
    Drawf.tri(e.x, e.y, 6.5 * fout, 52 * fout, e.rotation);
    Lines.stroke(fout * 2.6);
    Lines.circle(e.x, e.y, 8 + e.fin(Interp.pow3Out) * 34);
    Drawf.light(e.x, e.y, 70 * fout, col, 0.8);
    Draw.reset();
}));

// 3. NH Nucleoid Executor instHit + sharpBlast + square45 + lineCircleOut Impact!
var nhInstHitFx = new Effect(42, 340, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.pow3Out);
    var col = e.color != null ? e.color : COL_ANCIENT_GOLD;
    var sz = (e.data && typeof e.data === "number") ? e.data : 72;

    drawAdditiveGlow(e.x, e.y, sz * 1.15 * fout, col, fout * 0.58);

    // Multi-spike instHit diamond blades
    Mathf.rand.setSeed(e.id);
    for (var j = 0; j < 4; j++) {
        var r = e.rotation + Mathf.rand.range(75);
        var len = sz * (0.75 + Mathf.rand.random(0.55));
        Draw.color(col);
        Drawf.tri(e.x, e.y, 13 * fout, len, r);
        Drawf.tri(e.x, e.y, 13 * fout, sz * 0.32, r + 180);
        Draw.color(Color.white);
        Drawf.tri(e.x, e.y, 6 * fout, len * 0.58, r);
        Drawf.tri(e.x, e.y, 6 * fout, sz * 0.18, r + 180);
    }

    // sharpBlast radial razor petals
    Draw.color(col, Color.white, fout * 0.35);
    Angles.randLenVectors(e.id + 7, 14, sz * 0.18 + finOut * sz * 1.15, new Floatc2({
        get: function(x, y) {
            var a = Mathf.angle(x, y);
            Drawf.tri(e.x + x, e.y + y, 5.5 * fout, 22 * fout, a);
            Drawf.tri(e.x + x, e.y + y, 5.5 * fout, 9 * fout, a + 180);
        }
    }));

    // lineCircleOut + rotating square45 diamond frame
    Draw.color(col, Color.white, fout * 0.5);
    Lines.stroke(fout * 3.0);
    Lines.circle(e.x, e.y, finOut * sz * 1.1);
    Lines.stroke(fout * 2.2);
    Lines.poly(e.x, e.y, 4, 12 + finOut * sz * 0.85, 45 + fin * 35);
    Drawf.light(e.x, e.y, sz * 1.5 * fout, col, 0.85);
    Draw.reset();
}));

// 4. NH Nucleoid Ancient Ball (Star-Mine) Tri-Beam Detonation Effect
var nhStarMineDetonateFx = new Effect(66, 420, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.pow3Out);
    var col = e.color != null ? e.color : COL_ANCIENT_GOLD;

    drawAdditiveGlow(e.x, e.y, 130 * fout, col, fout * 0.65);

    // Collapsing bright star-core + dual shockwave rings
    Draw.color(col, Color.white, fout * 0.65);
    Fill.circle(e.x, e.y, fout * 22);
    Lines.stroke(fout * 3.4);
    Lines.circle(e.x, e.y, finOut * 95);
    Lines.stroke(fout * 2.2);
    Lines.circle(e.x, e.y, fin * 62);
    Lines.stroke(fout * 2.0);
    Lines.poly(e.x, e.y, 4, finOut * 78, 45 - fin * 45);

    // 24 radiant golden needle sparks
    Angles.randLenVectors(e.id, 24, 16 + finOut * 105, new Floatc2({
        get: function(x, y) {
            Lines.lineAngle(e.x + x, e.y + y, Mathf.angle(x, y), e.fslope() * 14 + 4);
        }
    }));

    Draw.color(Color.white);
    Fill.circle(e.x, e.y, fout * 13);
    Drawf.light(e.x, e.y, 140 * fout, col, 0.85);
    Draw.reset();
}));

// 5. NH Laugra Veil-Lance Geometric Cross-Blast + Square45 Impact
var nhVeilCrossBlastFx = new Effect(32, 240, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.pow2Out);
    var col = e.color != null ? e.color : COL_ANCIENT_GOLD;

    drawAdditiveGlow(e.x, e.y, 58 * fout, col, fout * 0.5);

    // 4-arm sharp geometric crossBlast
    Draw.color(col);
    for (var i = 0; i < 4; i++) {
        var ang = e.rotation + i * 90 + 45;
        Drawf.tri(e.x, e.y, 8.5 * fout, 46 * fout, ang);
    }
    Draw.color(Color.white);
    for (var j = 0; j < 4; j++) {
        var ang2 = e.rotation + j * 90 + 45;
        Drawf.tri(e.x, e.y, 4.0 * fout, 26 * fout, ang2);
    }

    // Crisp square45 diamond ring
    Draw.color(COL_ION_CYAN, col, fin);
    Lines.stroke(fout * 2.2);
    Lines.poly(e.x, e.y, 4, 8 + finOut * 38, 45);
    Drawf.light(e.x, e.y, 65 * fout, col, 0.72);
    Draw.reset();
}));

// 6. NH Executor Charge Sightline Anticipation Effect
var nhExecutorChargeFx = new Effect(22, 260, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var col = e.color != null ? e.color : COL_ANCIENT_GOLD;
    drawAdditiveGlow(e.x, e.y, 26 * fin, col, fin * 0.55);

    // Converging diamond star & twin rail charge lines
    Draw.color(col, Color.white, fin * 0.75);
    Lines.stroke(fin * 2.4);
    Lines.poly(e.x, e.y, 4, 34 * fout + 4, 45 + fin * 90);
    for (var s = -1; s <= 1; s += 2) {
        Drawf.tri(e.x, e.y, 4.5 * fin, 36 * fin, e.rotation + s * 90);
    }
    Draw.color(Color.white);
    Fill.circle(e.x, e.y, 5.5 * fin);
    Draw.reset();
}));

// ============================================================================
// 4 NEW UNIQUE ANCIENT CAPITAL WEAPON SYSTEMS (Total: 9 Unique Systems, 15 Turrets!)
// ============================================================================

// --- 6. Left Bow Asymmetric: Singularity Rift Projector (-42.0, +128.0) ---
// Fires a hovering Black-Hole Orb with NH BlackHoleTargetDrawer target-lock spikes
// & violent Black-Core Shuttle Space-Rift Slashes across locked enemies!
var singularityRiftOrb = extend(BasicBulletType, {
    update: function(b) {
        this.super$update(b);
        if (b == null) return;
        if (b.data == null || typeof b.data !== "object") {
            b.data = { pulseTimer: 8, targets: [] };
        }
        b.data.pulseTimer += Time.delta;
        if (b.data.pulseTimer >= 16) {
            b.data.pulseTimer = 0;
            var locked = [];
            Units.nearbyEnemies(b.team, b.x, b.y, 185, cons(function(other) {
                if (other != null && !other.dead && locked.length < 6) {
                    locked.push(other);
                }
            }));
            b.data.targets = locked;

            var fromSov = isSovereignUnit(b.owner);
            var st = fromSov ? getTurretState(b.owner) : null;
            var snap = st ? computeScalingStats(st, b.owner) : null;
            var stolen = fromSov ? getStolenStats(b.owner) : null;
            var dmgScale = 1.0 + (stolen ? stolen.dmgBonus : 0);

            for (var i = 0; i < locked.length; i++) {
                var t = locked[i];
                if (t == null || t.dead) continue;
                if (fromSov) markSovereignVictim(t, b.owner);

                // Gravity pull inward toward the black-hole orb
                var pullAng = Angles.angle(t.x, t.y, b.x, b.y);
                t.impulse(Angles.trnsx(pullAng, 145), Angles.trnsy(pullAng, 145));

                // Deal rift slice damage (first 3 targets get dramatic Black-Core Shuttle Slashes!)
                dealVoidTrueDamage(t, 360 * dmgScale, b.owner);
                if (!t.dead) t.damage(420 * dmgScale);
                if (fromSov) checkSovereignKillSteal(t, b.owner);

                if (!t.dead && snap != null) {
                    var dot = applyVoidStacks(t, snap, 0.85, 0.01, 220, 1);
                    if (dot) tryExecuteUnit(t, dot.execPct, b.owner, 0);
                }
                if (!Vars.headless && i < 3) {
                    var slashLen = Math.max(46, Math.min(115, (t.hitSize || 24) * 1.45));
                    nhShuttleSlashFx.at(t.x, t.y, Mathf.random(360), i % 2 === 0 ? COL_ANCIENT_GOLD : COL_VOID_BRIGHT, slashLen);
                }
            }
            if (locked.length > 0 && fromSov) {
                addHitStacks(b.owner, 1);
                siphonSovereign(b.owner, 380, 520, b.x, b.y, 0.45);
            }
        }
    },

    draw: function(b) {
        var fin = b.fin();
        var fout = b.fout();
        var t = Time.time;
        var rad = (13.5 + Mathf.absin(t, 3.5, 2.5)) * Mathf.clamp(fin * 6, 0.15, 1) * Mathf.clamp(fout * 5, 0.15, 1);

        Draw.z(Layer.effect + 0.02);
        drawAdditiveGlow(b.x, b.y, rad * 3.2, COL_VOID_BRIGHT, 0.45);

        // Spinning Ancient Pale-Gold + Void Gravitational Accretion Spires
        Draw.color(COL_ANCIENT_GOLD, 0.92);
        for (var i = 0; i < 4; i++) {
            Drawf.tri(b.x, b.y, rad * 0.34, rad * 2.5, t * 2.4 + i * 90);
        }
        Draw.color(COL_VOID_BRIGHT, 0.88);
        Lines.stroke(2.0);
        Lines.poly(b.x, b.y, 6, rad * 1.75, -t * 3.2);

        // Pitch-Black Event Horizon with white gravitational lens rim
        Draw.color(COL_ANCIENT_GOLD);
        Fill.circle(b.x, b.y, rad * 1.08);
        Draw.color(Color.white);
        Fill.circle(b.x, b.y, rad * 0.86);
        Draw.color(Color.black);
        Fill.circle(b.x, b.y, rad * 0.70);

        // Signature NH BlackHoleTargetDrawer: shrinking 4-spike target-lock crosshairs on every locked foe!
        if (b.data != null && b.data.targets != null && b.data.targets.length > 0) {
            Draw.color(COL_ANCIENT_GOLD, Color.white, fin * 0.65);
            Draw.alpha(Mathf.clamp(Interp.pow3Out.apply(fin) * 1.1, 0.25, 1.0));
            Lines.stroke(2.0 * fout + 0.6);
            for (var k = 0; k < b.data.targets.length; k++) {
                var tgt = b.data.targets[k];
                if (tgt == null || tgt.dead) continue;
                var hs = tgt.hitSize || 24;
                var spikeR = hs * (0.55 + fout * 1.15);
                var spikeL = hs * 0.35 * b.fslope() + 10.0 * fin + 4.0;
                Lines.spikes(tgt.x, tgt.y, spikeR, spikeL, 4, 45 + t * 1.2);
            }
        }

        Drawf.light(b.x, b.y, 180, COL_VOID_BRIGHT, 0.85);
        Draw.reset();
    },

    despawned: function(b) {
        this.super$despawned(b);
        if (!Vars.headless && b != null) {
            nhInstHitFx.at(b.x, b.y, b.rotation(), COL_VOID_BRIGHT, 95);
            nhShuttleSlashFx.at(b.x, b.y, b.rotation() + 45, COL_ANCIENT_GOLD, 110);
            nhShuttleSlashFx.at(b.x, b.y, b.rotation() - 45, COL_VOID_BRIGHT, 95);
        }
    }
});
singularityRiftOrb.speed = 8.2;
singularityRiftOrb.drag = 0.028;
singularityRiftOrb.lifetime = 112;
singularityRiftOrb.damage = 280;
singularityRiftOrb.splashDamage = 360;
singularityRiftOrb.splashDamageRadius = 110;
singularityRiftOrb.collides = false;
singularityRiftOrb.hittable = false;
singularityRiftOrb.absorbable = false;
singularityRiftOrb.despawnHit = true;
singularityRiftOrb.shootEffect = nhInstShootFx;
singularityRiftOrb.hitEffect = Fx.none;
singularityRiftOrb.despawnEffect = Fx.none;
singularityRiftOrb.despawnSound = voidPulseSfx;
singularityRiftOrb.hitShake = 9.0;
singularityRiftOrb.despawnShake = 11.0;

var riftProjectorWeapon = new Weapon("scaling-turret-ancient-rift-projector");
riftProjectorWeapon.mirror = false;
riftProjectorWeapon.rotate = true;
riftProjectorWeapon.rotateSpeed = 1.8;
riftProjectorWeapon.top = true;
riftProjectorWeapon.x = -42.0;
riftProjectorWeapon.y = 128.0;
riftProjectorWeapon.shootY = 30.0;
riftProjectorWeapon.reload = 195;
riftProjectorWeapon.recoil = 4.0;
riftProjectorWeapon.cooldownTime = 75;
riftProjectorWeapon.shootWarmupSpeed = 0.06;
riftProjectorWeapon.minWarmup = 0.55;
riftProjectorWeapon.shootCone = 24;
riftProjectorWeapon.shake = 7.5;
riftProjectorWeapon.shadow = 34;
riftProjectorWeapon.heatColor = COL_VOID_BRIGHT;
riftProjectorWeapon.chargeSound = lanceChargeSfx;
riftProjectorWeapon.shootSound = voidPulseSfx;
var riftPattern = new ShootPattern();
riftPattern.shots = 1;
riftPattern.firstShotDelay = 20;
riftProjectorWeapon.shoot = riftPattern;
riftProjectorWeapon.bullet = singularityRiftOrb;

var riftJawL = new RegionPart("-jaw-l");
riftJawL.under = true;
riftJawL.outline = false;
riftJawL.progress = DrawPart.PartProgress.warmup;
riftJawL.moveX = -4.5;
riftJawL.moveY = 2.0;
riftJawL.moveRot = 8;
riftJawL.heatColor = COL_ANCIENT_GOLD;
riftProjectorWeapon.parts.add(riftJawL);

var riftJawR = new RegionPart("-jaw-r");
riftJawR.under = true;
riftJawR.outline = false;
riftJawR.progress = DrawPart.PartProgress.warmup;
riftJawR.moveX = 4.5;
riftJawR.moveY = 2.0;
riftJawR.moveRot = -8;
riftJawR.heatColor = COL_ANCIENT_GOLD;
riftProjectorWeapon.parts.add(riftJawR);

var riftCorePart = new ShapePart();
riftCorePart.y = 26.0;
riftCorePart.sides = 6;
riftCorePart.hollow = true;
riftCorePart.radius = 0;
riftCorePart.radiusTo = 9.0;
riftCorePart.stroke = 0;
riftCorePart.strokeTo = 2.2;
riftCorePart.rotateSpeed = -4.2;
riftCorePart.progress = DrawPart.PartProgress.warmup;
riftCorePart.color = COL_VOID_BRIGHT;
riftCorePart.colorTo = COL_ANCIENT_GOLD;
riftCorePart.layer = Layer.effect;
riftProjectorWeapon.parts.add(riftCorePart);

// --- 7. Right Bow Asymmetric: Ancient Executor Twin Railgun (+38.0, +102.0) ---
// Modeled after Nucleoid's ancient-executor: speed 26 hyper-velocity rail slugs,
// instShoot double-chevron muzzle, instHit + sharpBlast + Micro-Rift Shuttle Slash on hit!
var executorRailSlug = extend(BasicBulletType, {
    draw: function(b) {
        this.drawTrail(b);
        var rot = b.rotation();
        Draw.z(Layer.bullet + 0.08);
        drawAdditiveGlow(b.x, b.y, 26, COL_ANCIENT_GOLD, 0.55);

        Draw.color(COL_ANCIENT_GOLD);
        Drawf.tri(b.x, b.y, 11.0, 48.0, rot);
        Drawf.tri(b.x, b.y, 11.0, 20.0, rot + 180);
        Draw.color(Color.white);
        Drawf.tri(b.x, b.y, 5.2, 34.0, rot);
        Drawf.tri(b.x, b.y, 5.2, 12.0, rot + 180);

        Lines.stroke(1.6);
        Draw.color(COL_ANCIENT_GOLD, 0.85);
        Lines.poly(b.x, b.y, 4, 10.5, Time.time * 8.0);
        Drawf.light(b.x, b.y, 55, COL_ANCIENT_GOLD, 0.8);
        Draw.reset();
    },

    hitEntity: function(b, entity, health) {
        if (entity instanceof Unit && b != null && isSovereignUnit(b.owner)) {
            markSovereignVictim(entity, b.owner);
        }
        this.super$hitEntity(b, entity, health);
        if (entity instanceof Unit && b != null) checkSovereignKillSteal(entity, b.owner);

        if (entity instanceof Unit && !entity.dead) {
            if (entity.shield > 0) {
                entity.shield = Math.max(0, entity.shield - 600);
                entity.shieldAlpha = 1.0;
            }
            if (!Vars.headless) {
                var hRad = Math.max(58, Math.min(120, (entity.hitSize || 28) * 1.15));
                nhInstHitFx.at(entity.x, entity.y, b != null ? b.rotation() : 0, COL_ANCIENT_GOLD, hRad);
                nhShuttleSlashFx.at(entity.x, entity.y, (b != null ? b.rotation() : 0) + Mathf.range(35), COL_ANCIENT_GOLD, hRad * 0.95);
            }
            if (b != null && isSovereignUnit(b.owner)) {
                addHitStacks(b.owner, 1);
                siphonSovereign(b.owner, 340, 480, entity.x, entity.y, 0.5);
                var st = getTurretState(b.owner);
                var snap = computeScalingStats(st, b.owner);
                var dot = applyVoidStacks(entity, snap, 1.0, 0.015, 260, 1);
                if (dot) tryExecuteUnit(entity, dot.execPct, b.owner, 0);
            }
        }
    }
});
executorRailSlug.speed = 26.0;
executorRailSlug.lifetime = 30; // 780 wu hyper-velocity reach!
executorRailSlug.damage = 340;
executorRailSlug.pierce = true;
executorRailSlug.pierceArmor = true;
executorRailSlug.pierceCap = 4;
executorRailSlug.pierceDamageFactor = 0.25;
executorRailSlug.lightning = 3;
executorRailSlug.lightningLength = 12;
executorRailSlug.lightningDamage = 120;
executorRailSlug.lightningColor = COL_ANCIENT_GOLD;
executorRailSlug.trailColor = COL_ANCIENT_GOLD;
executorRailSlug.trailLength = 42;
executorRailSlug.trailWidth = 3.6;
executorRailSlug.hitColor = COL_ANCIENT_GOLD;
executorRailSlug.chargeEffect = nhExecutorChargeFx;
executorRailSlug.shootEffect = nhInstShootFx;
executorRailSlug.hitEffect = Fx.none;
executorRailSlug.despawnEffect = nhInstHitFx;
executorRailSlug.hitSound = solarHitSfx;
executorRailSlug.hitSoundVolume = 0.72;
executorRailSlug.hitShake = 8.0;

var executorRailWeapon = new Weapon("scaling-turret-ancient-executor-rail");
executorRailWeapon.mirror = false;
executorRailWeapon.rotate = true;
executorRailWeapon.rotateSpeed = 1.5;
executorRailWeapon.top = true;
executorRailWeapon.x = 38.0;
executorRailWeapon.y = 102.0;
executorRailWeapon.shootY = 44.0;
executorRailWeapon.reload = 135;
executorRailWeapon.recoil = 5.5;
executorRailWeapon.cooldownTime = 55;
executorRailWeapon.shootWarmupSpeed = 0.07;
executorRailWeapon.minWarmup = 0.5;
executorRailWeapon.shootCone = 14;
executorRailWeapon.shake = 7.0;
executorRailWeapon.shadow = 34;
executorRailWeapon.heatColor = COL_ANCIENT_GOLD;
executorRailWeapon.parentizeEffects = true;
executorRailWeapon.chargeSound = lanceChargeSfx;
executorRailWeapon.shootSound = lanceSfx;
var execShoot = new ShootAlternate(11.0);
execShoot.shots = 2;
execShoot.shotDelay = 4;
execShoot.firstShotDelay = 20;
executorRailWeapon.shoot = execShoot;
executorRailWeapon.bullet = executorRailSlug;

var execBarrelPart = new RegionPart("-barrel");
execBarrelPart.under = true;
execBarrelPart.outline = false;
execBarrelPart.progress = DrawPart.PartProgress.recoil;
execBarrelPart.moveY = -9.5;
execBarrelPart.heatColor = COL_ANCIENT_GOLD;
executorRailWeapon.parts.add(execBarrelPart);

// --- 8. Mid-Aft Twin: Astral Star-Casters (+/-42.0, -96.0) ---
// Modeled after Nucleoid's nucleoid_ancientBall: spinning decelerating Ancient Star-Mine
// that detonates into 3 sweeping 340-wu Golden Piercing Lasers!
var astralTriLaserBullet = extend(LaserBulletType, {
    hitEntity: function(b, entity, health) {
        if (entity instanceof Unit && b != null && isSovereignUnit(b.owner)) {
            markSovereignVictim(entity, b.owner);
        }
        this.super$hitEntity(b, entity, health);
        if (entity instanceof Unit && b != null) checkSovereignKillSteal(entity, b.owner);
        if (b != null && isSovereignUnit(b.owner)) {
            addHitStacks(b.owner, 1);
        }
    }
});
astralTriLaserBullet.length = 340;
astralTriLaserBullet.width = 24;
astralTriLaserBullet.damage = 190;
astralTriLaserBullet.lifetime = 36;
astralTriLaserBullet.sideAngle = 18;
astralTriLaserBullet.sideWidth = 1.2;
astralTriLaserBullet.sideLength = 34;
astralTriLaserBullet.lightningSpacing = 45;
astralTriLaserBullet.lightningLength = 7;
astralTriLaserBullet.lightningDelay = 1.1;
astralTriLaserBullet.lightningDamage = 75;
astralTriLaserBullet.lightningColor = COL_ANCIENT_GOLD;
astralTriLaserBullet.hitColor = COL_ANCIENT_GOLD;
astralTriLaserBullet.colors = [Color.valueOf("f2e87844"), COL_ANCIENT_GOLD, Color.white];
astralTriLaserBullet.hitEffect = nhVeilCrossBlastFx;
astralTriLaserBullet.despawnEffect = Fx.none;

var astralStarMineBullet = extend(BasicBulletType, {
    draw: function(b) {
        this.drawTrail(b);
        var t = Time.time;
        var spin = t * 5.2 + b.id * 37;
        var rad = 11.5 + Mathf.absin(t, 2.5, 2.0);

        Draw.z(Layer.bullet + 0.06);
        drawAdditiveGlow(b.x, b.y, rad * 2.4, COL_ANCIENT_GOLD, 0.52);

        // Spinning 4-point Ancient Gold star-mine + diamond halo
        Draw.color(COL_ANCIENT_ORANGE);
        for (var i = 0; i < 4; i++) {
            Drawf.tri(b.x, b.y, 7.5, rad * 2.1, spin + i * 90);
        }
        Draw.color(COL_ANCIENT_GOLD);
        for (var j = 0; j < 4; j++) {
            Drawf.tri(b.x, b.y, 4.5, rad * 1.45, spin + 45 + j * 90);
        }
        Lines.stroke(1.5);
        Lines.poly(b.x, b.y, 4, rad * 1.35, -spin * 0.7);
        Draw.color(Color.white);
        Fill.circle(b.x, b.y, 5.2);
        Drawf.light(b.x, b.y, 65, COL_ANCIENT_GOLD, 0.8);
        Draw.reset();
    },

    despawned: function(b) {
        if (b != null && isSovereignUnit(b.owner)) {
            Units.nearbyEnemies(b.team, b.x, b.y, 110, cons(function(other) {
                if (other != null && !other.dead) markSovereignVictim(other, b.owner);
            }));
        }
        this.super$despawned(b);
    }
});
astralStarMineBullet.speed = 11.2;
astralStarMineBullet.drag = 0.032;
astralStarMineBullet.lifetime = 64;
astralStarMineBullet.damage = 220;
astralStarMineBullet.splashDamage = 180;
astralStarMineBullet.splashDamageRadius = 85;
astralStarMineBullet.collides = false;
astralStarMineBullet.despawnHit = true;
astralStarMineBullet.trailColor = COL_ANCIENT_GOLD;
astralStarMineBullet.trailLength = 18;
astralStarMineBullet.trailWidth = 3.8;
astralStarMineBullet.shootEffect = nhInstShootFx;
astralStarMineBullet.hitEffect = nhStarMineDetonateFx;
astralStarMineBullet.despawnEffect = nhStarMineDetonateFx;
astralStarMineBullet.hitSound = solarHitSfx;
astralStarMineBullet.despawnSound = solarHitSfx;
astralStarMineBullet.hitShake = 7.0;
astralStarMineBullet.despawnShake = 7.0;
astralStarMineBullet.fragBullets = 3;
astralStarMineBullet.fragSpread = 34;
astralStarMineBullet.fragRandomSpread = 14;
astralStarMineBullet.fragBullet = astralTriLaserBullet;

var starCasterWeapon = new Weapon("scaling-turret-ancient-star-caster");
starCasterWeapon.mirror = true;
starCasterWeapon.alternate = true;
starCasterWeapon.rotate = true;
starCasterWeapon.rotateSpeed = 2.0;
starCasterWeapon.top = true;
starCasterWeapon.x = 42.0;
starCasterWeapon.y = -96.0;
starCasterWeapon.shootY = 24.0;
starCasterWeapon.reload = 145;
starCasterWeapon.recoil = 3.5;
starCasterWeapon.cooldownTime = 50;
starCasterWeapon.shootWarmupSpeed = 0.07;
starCasterWeapon.minWarmup = 0.45;
starCasterWeapon.shootCone = 24;
starCasterWeapon.shake = 5.0;
starCasterWeapon.shadow = 26;
starCasterWeapon.heatColor = COL_ANCIENT_GOLD;
starCasterWeapon.shootSound = solarShootSfx;
starCasterWeapon.bullet = astralStarMineBullet;

var starFinL = new RegionPart("-fin-l");
starFinL.under = true;
starFinL.outline = false;
starFinL.progress = DrawPart.PartProgress.warmup;
starFinL.moveX = -4.2;
starFinL.moveY = 1.6;
starFinL.moveRot = 10;
starFinL.heatColor = COL_ANCIENT_GOLD;
starCasterWeapon.parts.add(starFinL);

var starFinR = new RegionPart("-fin-r");
starFinR.under = true;
starFinR.outline = false;
starFinR.progress = DrawPart.PartProgress.warmup;
starFinR.moveX = 4.2;
starFinR.moveY = 1.6;
starFinR.moveRot = -10;
starFinR.heatColor = COL_ANCIENT_GOLD;
starCasterWeapon.parts.add(starFinR);

var starChamberPart = new ShapePart();
starChamberPart.y = 0.0;
starChamberPart.sides = 4;
starChamberPart.hollow = true;
starChamberPart.radius = 4.0;
starChamberPart.radiusTo = 9.5;
starChamberPart.stroke = 0;
starChamberPart.strokeTo = 1.8;
starChamberPart.rotateSpeed = 4.0;
starChamberPart.progress = DrawPart.PartProgress.warmup;
starChamberPart.color = COL_ANCIENT_GOLD;
starChamberPart.colorTo = Color.white;
starChamberPart.layer = Layer.effect;
starCasterWeapon.parts.add(starChamberPart);

// --- 9. Forward Wing Blades Twin: Veil Phase-Lancers (+/-100.0, -8.0) ---
// Modeled after Laugra's veil_laugra: razor-fast Phase-Strike Bolts + square45/crossBlast!
var veilPhaseBolt = extend(BasicBulletType, {
    draw: function(b) {
        this.drawTrail(b);
        var rot = b.rotation();
        Draw.z(Layer.bullet + 0.05);
        drawAdditiveGlow(b.x, b.y, 16, COL_ION_CYAN, 0.42);

        Draw.color(COL_ANCIENT_GOLD);
        Drawf.tri(b.x, b.y, 7.5, 32.0, rot);
        Drawf.tri(b.x, b.y, 7.5, 13.0, rot + 180);
        Draw.color(COL_ION_CYAN);
        Drawf.tri(b.x, b.y, 4.2, 22.0, rot);
        Draw.color(Color.white);
        Drawf.tri(b.x, b.y, 2.2, 14.0, rot);
        Drawf.light(b.x, b.y, 34, COL_ION_CYAN, 0.65);
        Draw.reset();
    },

    hitEntity: function(b, entity, health) {
        if (entity instanceof Unit && b != null && isSovereignUnit(b.owner)) {
            markSovereignVictim(entity, b.owner);
        }
        this.super$hitEntity(b, entity, health);
        if (entity instanceof Unit && b != null) checkSovereignKillSteal(entity, b.owner);
        if (entity instanceof Unit && !entity.dead) {
            if (entity.shield > 0) {
                entity.shield = Math.max(0, entity.shield - 260);
                entity.shieldAlpha = 1.0;
            }
            if (b != null && isSovereignUnit(b.owner)) {
                addHitStacks(b.owner, 1);
                siphonSovereign(b.owner, 140, 200, entity.x, entity.y, 0.25);
            }
        }
    }
});
veilPhaseBolt.speed = 18.5;
veilPhaseBolt.lifetime = 38; // 703 wu fast phase-strike range!
veilPhaseBolt.damage = 175;
veilPhaseBolt.pierce = true;
veilPhaseBolt.pierceArmor = true;
veilPhaseBolt.pierceCap = 3;
veilPhaseBolt.pierceDamageFactor = 0.2;
veilPhaseBolt.trailColor = COL_ION_CYAN;
veilPhaseBolt.trailLength = 20;
veilPhaseBolt.trailWidth = 2.4;
veilPhaseBolt.hitColor = COL_ANCIENT_GOLD;
veilPhaseBolt.shootEffect = ionShootFx;
veilPhaseBolt.hitEffect = nhVeilCrossBlastFx;
veilPhaseBolt.despawnEffect = nhVeilCrossBlastFx;
veilPhaseBolt.hitSound = swarmHitSfx;
veilPhaseBolt.hitSoundVolume = 0.45;
veilPhaseBolt.hitShake = 2.2;

var veilLancerWeapon = new Weapon("scaling-turret-ancient-veil-lancer");
veilLancerWeapon.mirror = true;
veilLancerWeapon.alternate = true;
veilLancerWeapon.rotate = true;
veilLancerWeapon.rotateSpeed = 3.4;
veilLancerWeapon.top = true;
veilLancerWeapon.x = 100.0;
veilLancerWeapon.y = -8.0;
veilLancerWeapon.shootY = 30.0;
veilLancerWeapon.reload = 42;
veilLancerWeapon.recoil = 2.6;
veilLancerWeapon.cooldownTime = 26;
veilLancerWeapon.shootWarmupSpeed = 0.09;
veilLancerWeapon.minWarmup = 0.35;
veilLancerWeapon.shootCone = 18;
veilLancerWeapon.shake = 2.2;
veilLancerWeapon.shadow = 22;
veilLancerWeapon.heatColor = COL_ION_CYAN;
veilLancerWeapon.shootSound = ionShootSfx;
veilLancerWeapon.bullet = veilPhaseBolt;

var veilProngL = new RegionPart("-prong-l");
veilProngL.under = true;
veilProngL.outline = false;
veilProngL.progress = DrawPart.PartProgress.warmup;
veilProngL.moveX = -2.2;
veilProngL.moveY = 2.6;
veilProngL.heatColor = COL_ANCIENT_GOLD;
veilLancerWeapon.parts.add(veilProngL);

var veilProngR = new RegionPart("-prong-r");
veilProngR.under = true;
veilProngR.outline = false;
veilProngR.progress = DrawPart.PartProgress.warmup;
veilProngR.moveX = 2.2;
veilProngR.moveY = 2.6;
veilProngR.heatColor = COL_ANCIENT_GOLD;
veilLancerWeapon.parts.add(veilProngR);

var veilCrystalPart = new ShapePart();
veilCrystalPart.y = 2.0;
veilCrystalPart.sides = 4;
veilCrystalPart.hollow = false;
veilCrystalPart.radius = 0;
veilCrystalPart.radiusTo = 4.2;
veilCrystalPart.rotateSpeed = 4.5;
veilCrystalPart.progress = DrawPart.PartProgress.warmup;
veilCrystalPart.color = COL_ION_CYAN;
veilCrystalPart.colorTo = Color.white;
veilCrystalPart.layer = Layer.effect;
veilLancerWeapon.parts.add(veilCrystalPart);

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

        // 1. Pester-Style Black-Hole Singularity Engine in the open octagonal aft bay (0, -151.9)
        if (scale > 0.01) {
            var ex = unit.x + Angles.trnsx(rot, 0, -151.9);
            var ey = unit.y + Angles.trnsy(rot, 0, -151.9);
            var rad = (21.7 + Mathf.absin(t, 4.0, 4.2)) * scale;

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

            // Twin rear Ancient sub-thrusters at (+/-38.5, -236.25) + ambient warp-wake sparks
            for (var side = -1; side <= 1; side += 2) {
                var tx = unit.x + Angles.trnsx(rot, side * 38.5, -236.25);
                var ty = unit.y + Angles.trnsy(rot, side * 38.5, -236.25);
                var tr = (7.7 + Mathf.absin(t, 3.0, 1.9)) * scale;
                Draw.color(COL_ANCIENT_GOLD, 0.84);
                Drawf.tri(tx, ty, tr * 1.15, tr * 3.8, unit.rotation + 180);
                Draw.color(Color.white, 0.92);
                Fill.circle(tx, ty, tr * 0.58);
                if (!Vars.headless && unit.vel.len2() > 0.01 && Mathf.chanceDelta(0.28)) {
                    warpWakeFx.at(tx + Mathf.range(4.2), ty + Mathf.range(4.2), unit.rotation + 180, COL_ANCIENT_GOLD);
                }
            }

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
                return "Assimilated: " + st.kills + " (" + st.bossKills + " Boss) | +" + hpK + " HP | +" + Math.round(st.armor) + " Arm";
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
                return "Stolen: +" + Math.round(st.dmgBonus * 100) + "% DMG | +" + Math.round(st.reloadBonus * 100) + "% RoF | +" + Math.round(st.speedBonus * 100) + "% Spd";
            }),
            prov(function() {
                return COL_VOID_BRIGHT;
            }),
            floatp(function() {
                var st = getStolenStats(unit);
                return Mathf.clamp(st.dmgBonus / 1.5, 0.04, 1);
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
                    ps.cd = 300; // 5-second recharge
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
                            var sh = Math.min(v.shield, 1800 * dmgScale);
                            v.shield -= sh;
                            v.shieldAlpha = 1.0;
                        }
                        dealVoidTrueDamage(v, 1800 * dmgScale, this);
                        if (!v.dead) v.damage(2200 * dmgScale);
                        checkSovereignKillSteal(v, this);
                        if (!v.dead) {
                            var ang = Angles.angle(sx, sy, v.x, v.y);
                            v.impulse(Angles.trnsx(ang, 420), Angles.trnsy(ang, 420));
                            var vdot = applyVoidStacks(v, snap, 1.1, 0.02, 260, 2);
                            if (vdot) tryExecuteUnit(v, vdot.execPct, this, 0);
                        }
                    }
                    if (caught.length > 0) {
                        addHitStacks(this, Math.min(4, caught.length));
                        siphonSovereign(this, 3200, 4800);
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
                    if (foundEnemy) {
                        ps.charging = 32; // 32-tick dramatic charge-up!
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
        }
    });
});

ancientSovereign.flying = true;
ancientSovereign.lowAltitude = true;
ancientSovereign.faceTarget = false; // Colossal capital ship turns majestically while its 9 turrets track independently!
ancientSovereign.health = SOVEREIGN_BASE_HP; // 320,000 base HP -> grows via Apex Stat-Steal!
ancientSovereign.armor = SOVEREIGN_BASE_ARMOR; // 135 base armor -> grows via Apex Stat-Steal!
ancientSovereign.hitSize = 210; // Colossal Super-Dreadnought (bigger than Nucleoid's 200!)
ancientSovereign.speed = 0.30; // Heavy dreadnought cruise speed (weighted capital-ship mass)
ancientSovereign.accel = 0.025;
ancientSovereign.drag = 0.025;
ancientSovereign.rotateSpeed = 0.28; // Authentic slow capital-ship turn rate (Nucleoid = 0.25)
ancientSovereign.range = 680;
ancientSovereign.engineSize = 0; // custom Pester-style black-hole singularity engine + sub-thrusters
ancientSovereign.engineOffset = 152;
ancientSovereign.fogRadius = 130;
ancientSovereign.outlineColor = Color.valueOf("2d2f39");
ancientSovereign.outlineRadius = 4;
ancientSovereign.alwaysUnlocked = true;
ancientSovereign.envEnabled = Env.any;
ancientSovereign.targetFlags = [BlockFlag.reactor, BlockFlag.turret, BlockFlag.core, null];
ancientSovereign.deathSound = executeSfx;
ancientSovereign.deathExplosionEffect = voidSingularityShockwaveFx;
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

// Mount all 9 UNIQUE weapon systems (15 total animated turrets!)
ancientSovereign.weapons.add(dorsalReaperWeapon);
ancientSovereign.weapons.add(riftProjectorWeapon);
ancientSovereign.weapons.add(executorRailWeapon);
ancientSovereign.weapons.add(solarObliteratorWeapon);
ancientSovereign.weapons.add(starCasterWeapon);
ancientSovereign.weapons.add(veilLancerWeapon);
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


