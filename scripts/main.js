// Apex Reaper v2.24.1 - Balanced-to-OP Scaling Turret, Ancient Sovereign & Hyper Ancient Jump Gate Mod (Mindustry v7 & v8)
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
var buildingDots = {};
var sovereignAegis = {};
var sovereignPulse = {};
var sovereignTrails = {};
var sovereignStolen = {};
var jumpGateStates = {};
var activeGateSpawners = [];
var lastSovereignHit = {};
var stolenVictims = {};
var bossTrueBudget = {};
var vfxCooldowns = {
    cleave: -999,
    pylon: -999,
    execBldg: -999,
    nova: -999,
    slash: -999,
    chrono: -999,
    ionCage: -999,
    ionArc: -999,
    siphon: -999,
    voidArc: -999
};
var MAX_BUILDING_DOTS = 10;
var modRefs = { sovereign: null };

function canPlayVfx(key, minTicks) {
    var last = vfxCooldowns[key];
    if (last != null && (Time.time - last) < minTicks) return false;
    vfxCooldowns[key] = Time.time;
    return true;
}

function canPlayBigCleave() {
    return canPlayVfx("cleave", 90);
}

function canPlayPylonGate() {
    return canPlayVfx("pylon", 65);
}

function canPlayBldgExecVfx() {
    return canPlayVfx("execBldg", 10);
}

function canTriggerNova() {
    return canPlayVfx("nova", 12);
}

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
    clearMap(buildingDots);
    clearMap(sovereignAegis);
    clearMap(sovereignPulse);
    clearMap(sovereignTrails);
    clearMap(sovereignStolen);
    clearMap(jumpGateStates);
    activeGateSpawners.length = 0;
    clearMap(lastSovereignHit);
    clearMap(stolenVictims);
    clearMap(bossTrueBudget);
    for (var vk in vfxCooldowns) {
        if (Object.prototype.hasOwnProperty.call(vfxCooldowns, vk)) {
            vfxCooldowns[vk] = -999;
        }
    }
}));

Events.on(BlockDestroyEvent, cons(function(ev) {
    if (ev != null && ev.tile != null && ev.tile.build != null) {
        var bid = String(ev.tile.build.id);
        delete buildingDots[bid];
        delete turretStates["b_" + bid];
        delete jumpGateStates[bid];
    }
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
        delete sovereignTrails[uid];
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

// Clean minimal New Horizon instShoot muzzle flash (big effects only trigger on hit!)
var lanceShootFx = new Effect(18, 120, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var col = e.color != null ? e.color : COL_VOID_BRIGHT;

    if (fin < 0.45) {
        var bf = fin / 0.45;
        var bfo = 1.0 - bf;
        Draw.color(Color.white, col, bf);
        Lines.stroke(bfo * 2.4 + 0.2);
        Lines.circle(e.x, e.y, bf * 34);
    }

    Draw.color(col);
    Drawf.tri(e.x, e.y, 5.5 * fout, 42 * fout, e.rotation);
    Drawf.tri(e.x, e.y, 4.5 * fout, 24 * fout, e.rotation + 90);
    Drawf.tri(e.x, e.y, 4.5 * fout, 24 * fout, e.rotation - 90);
    Draw.color(Color.white);
    Drawf.tri(e.x, e.y, 2.8 * fout, 24 * fout, e.rotation);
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

// Direct port of New Horizon FxPresets.energyUnitBlast in Sovereign Amethyst-Violet & Pale Gold
var voidNovaEffect = new Effect(110, 1200, cons(function(e) {
    var rad = Math.max(70, e.rotation * 1.15);
    var fin = e.fin();
    var fout = e.fout();
    fxRand.setSeed(e.id);

    Draw.z(Layer.effect + 0.01);
    Draw.color(Color.white, COL_ANCIENT_GOLD, Math.min(1, fin * 0.25 + 0.55));
    Lines.stroke(9.0 * fout);
    Lines.circle(e.x, e.y, Interp.circleOut.apply(fin) * rad);

    e.scaled(88, cons(function(i) {
        var ifin = i.fin();
        var ifout = i.fout();
        var icirc = Interp.circleOut.apply(ifout);
        var ifoutPow = Interp.pow2Out.apply(ifout);

        Draw.color(COL_ANCIENT_GOLD, COL_VOID_BRIGHT, ifin * 0.65);
        Fill.circle(i.x, i.y, rad * ifout * 0.42);
        Lines.stroke(14 * ifout);
        Lines.circle(i.x, i.y, Interp.circleOut.apply(ifin) * rad * 1.15);

        var count = Math.max(10, Math.min(26, Math.floor(rad / 6)));
        Angles.randLenVectors(i.id, count, rad / 6, rad * (1 + icirc) * 0.5, new Floatc2({
            get: function(x, y) {
                var angle = Mathf.angle(x, y);
                var w = ifoutPow * fxRand.random(rad / 10, rad / 7.5);
                var len = fxRand.random(rad * 0.48, rad * 0.98) * icirc;

                Draw.color(COL_VOID_BRIGHT, COL_ANCIENT_GOLD, ifout * 0.5);
                Drawf.tri(i.x + x, i.y + y, w, rad / 8 * icirc, angle - 180);
                Drawf.tri(i.x + x, i.y + y, w, len, angle);

                Draw.color(Color.black);
                var w2 = w * ifout;
                Drawf.tri(i.x + x, i.y + y, w2 * 0.5, rad / 8 * icirc * 0.9 * ifout, angle - 180);
                Drawf.tri(i.x + x, i.y + y, w2 * 0.5, len / 1.5 * ifout, angle);
            }
        }));

        Draw.color(Color.black);
        Fill.circle(i.x, i.y, rad * ifout * 0.34);
    }));

    Drawf.light(e.x, e.y, rad * fout * 3.0 * Mathf.curve(fin, 0, 0.05), COL_ANCIENT_GOLD, 0.78);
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

// ============================================================================
// HIGH-CRAFT PHASED CINEMATIC BOSS VFX (v2.13.0 — Restraint, Contrast, Zero Spam)
// ============================================================================

// Helper: Draw a delicate forked lightning bolt with organic micro-branches
function drawForkedArc(x1, y1, x2, y2, col, width, seed, alpha) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len < 2 || alpha <= 0.02) return;
    var nx = -dy / len;
    var ny = dx / len;
    var segs = 5;
    var px = x1;
    var py = y1;
    var flick = Math.floor(Time.time * 0.45);

    for (var i = 1; i <= segs; i++) {
        var u = i / segs;
        var jit = (i === segs) ? 0 : Mathf.sin(seed * 19.3 + i * 11.7 + flick * 7.1) * Math.min(14, len * 0.22);
        var cx = x1 + dx * u + nx * jit;
        var cy = y1 + dy * u + ny * jit;

        Draw.color(col, alpha * 0.82);
        Lines.stroke(width * 1.9);
        Lines.line(px, py, cx, cy);
        Draw.color(Color.white, alpha);
        Lines.stroke(width * 0.85);
        Lines.line(px, py, cx, cy);

        // Delicate organic micro-branch off mid-segments
        if ((i === 2 || i === 3) && Math.abs(Mathf.sin(seed + i * 3.7)) > 0.35) {
            var bAng = Mathf.angle(dx, dy) + (i === 2 ? 42 : -46) + Mathf.sin(seed * 5 + flick) * 18;
            var bLen = len * (0.22 + 0.14 * Math.abs(Mathf.cos(seed + i)));
            var bx = cx + Angles.trnsx(bAng, bLen);
            var by = cy + Angles.trnsy(bAng, bLen);
            Draw.color(col, alpha * 0.55);
            Lines.stroke(width * 0.9);
            Lines.line(cx, cy, bx, by);
            Draw.color(Color.white, alpha * 0.65);
            Lines.stroke(width * 0.4);
            Lines.line(cx, cy, bx, by);
        }
        px = cx;
        py = cy;
    }
}

// --- PROVEN NEW HORIZON & FLAMEOUT HIT VFX PORTS (Tuned to Ancient Sovereign Sprite Palette) ---
var fxRand = new Rand();

function foutMargin(fin, margin) {
    if (fin >= 1.0 - margin) {
        return Math.max(0, 1.0 - (fin - (1.0 - margin)) / margin);
    }
    return 1.0;
}

// 1. Direct port of New Horizon FxBuilder.shuttleTrail(true) — Nucleoid's razor-sharp dark-core slash!
function drawShuttleSlash(x, y, ang, len, outerCol, seed, fin, fout) {
    var col = outerCol != null ? outerCol : COL_ANCIENT_GOLD;
    var fexp = Interp.exp10Out.apply(fout);
    var swing = Interp.swingOut.apply(Mathf.curve(fin, 0, 0.7));
    var ftail = foutMargin(fin, 0.2);
    var pulseW = Mathf.absin(0.8, 0.07) + 1.0;
    var pulseL = Mathf.absin(0.8, 0.12) + 1.0;

    // Clean radial velocity streaks (exact NH shuttleTrail spark formula)
    Draw.z(Layer.effect + 0.02);
    Draw.color(col, Color.white, fout * 0.35);
    Lines.stroke(fout * 2.4);
    var sparkCount = Math.max(10, Math.min(28, Math.floor(len / 14)));
    Angles.randLenVectors(seed, sparkCount, Interp.pow2Out.apply(fin) * len * 0.85, ang, 360, new Floatc2({
        get: function(sx, sy) {
            Lines.lineAngle(x + sx, y + sy, Mathf.angle(sx, sy), fout * len * 0.14 + len * 0.022);
        }
    }));

    // Outer Champagne-Gold / Amethyst-Violet razor blade
    var bw = (len / 17.0) * fexp * pulseW;
    var bl = len * 2.85 * swing * pulseL * ftail;
    if (bw < 0.15 || bl < 1.0) return;

    Draw.z(Layer.effect + 0.04);
    Draw.color(col, Color.white, fout * 0.25);
    Drawf.tri(x, y, bw, bl, ang);
    Drawf.tri(x, y, bw, bl, ang + 180);

    // Pitch-black singularity core blade at 0.66x scale (exact NH dark shuttleTrail look!)
    var len1 = len * 0.66;
    var bw1 = (len1 / 17.0) * fexp * pulseW;
    var bl1 = len1 * 2.85 * swing * pulseL * ftail;
    Draw.z(Layer.effect + 0.08);
    Draw.color(Color.black);
    Drawf.tri(x, y, bw1, bl1, ang);
    Drawf.tri(x, y, bw1, bl1, ang + 180);
}

// 2. Direct port of FlameOut FlameFX.endFlash — snappy blinding boss cross-flash!
function drawEndFlash(x, y, scl, col, fin, fout) {
    var f = Interp.pow2In.apply(Mathf.curve(fin, 0, 0.1));
    var fo = Mathf.curve(fout, 0.4, 1.0);
    var f2 = Interp.pow2Out.apply(Mathf.curve(fin, 0.1, 0.75));

    Draw.z(Layer.effect + 0.10);
    Draw.color(Color.white, col != null ? col : COL_ANCIENT_GOLD, fin * 0.4);
    for (var i = 0; i < 4; i++) {
        Drawf.tri(x, y, 5.0 * fo * scl, (5.0 + 120.0 * f) * fo * scl, i * 90);
    }
    for (var j = 0; j < 2; j++) {
        Drawf.tri(x, y, 7.0 * fout * scl, (7.0 + 310.0 * f2) * scl, j * 180);
    }
}

// 3. Direct port of New Horizon FxPresets.crossSpinBlast — sleek counter-spinning star flare!
function drawCrossSpinBlast(x, y, baseRot, scl, col1, col2, fin, fout) {
    var extend = Mathf.curve(fin, 0, 0.04) * scl;
    var rot = Interp.pow3In.apply(fout);
    var wCurve = Interp.pow2Out.apply(fout) * scl;

    Draw.z(Layer.effect + 0.06);
    Draw.color(col1 != null ? col1 : COL_ANCIENT_GOLD, Color.white, fout * 0.35);
    for (var i = -1; i <= 1; i += 2) {
        Drawf.tri(x, y, 9.0 * wCurve, (45 + 155 * extend) * fout, baseRot + 180 * rot + 90 * i + 45);
        Drawf.tri(x, y, 9.0 * wCurve, (45 + 155 * extend) * fout, baseRot + 180 * rot + 90 * i - 45);
    }
    Draw.color(col2 != null ? col2 : COL_VOID_BRIGHT, Color.white, fout * 0.25);
    for (var j = -1; j <= 1; j += 2) {
        Drawf.tri(x, y, 5.5 * wCurve, (22 + 85 * extend) * fout, baseRot + 270 * rot + 90 * j + 45);
        Drawf.tri(x, y, 5.5 * wCurve, (22 + 85 * extend) * fout, baseRot + 270 * rot + 90 * j - 45);
    }
}

// Boss Execute Finisher: FlameOut endFlash + New Horizon energyUnitBlast + giant dark-core shuttleTrail!
var executeEffect = new Effect(115, 2800, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var rad = Math.max(95, Math.min(220, e.rotation > 10 ? e.rotation * 1.35 : 115));
    var cutAng = 36 + (e.id % 5) * 9;
    fxRand.setSeed(e.id);

    // 1) Snappy FlameOut endFlash on the opening 18 ticks!
    e.scaled(18, cons(function(f) {
        drawEndFlash(f.x, f.y, Math.max(0.85, rad / 110.0), COL_ANCIENT_GOLD, f.fin(), f.fout());
    }));

    // 2) New Horizon energyUnitBlast in Sovereign Pale Gold + Amethyst-Violet + Pitch-Black!
    Draw.z(Layer.effect + 0.02);
    Draw.color(Color.white, COL_ANCIENT_GOLD, Math.min(1, fin * 0.25 + 0.55));
    Lines.stroke(11.0 * fout);
    Lines.circle(e.x, e.y, Interp.circleOut.apply(fin) * rad * 1.25);

    e.scaled(96, cons(function(i) {
        var ifin = i.fin();
        var ifout = i.fout();
        var icirc = Interp.circleOut.apply(ifout);
        var ifoutPow = Interp.pow2Out.apply(ifout);

        Draw.color(COL_ANCIENT_GOLD, COL_VOID_BRIGHT, ifin * 0.55);
        Fill.circle(i.x, i.y, rad * ifout * 0.45);
        Lines.stroke(16.0 * ifout);
        Lines.circle(i.x, i.y, Interp.circleOut.apply(ifin) * rad * 1.45);

        var count = Math.max(14, Math.min(28, Math.floor(rad / 5.5)));
        Angles.randLenVectors(i.id, count, rad / 6, rad * (1 + icirc) * 0.6, new Floatc2({
            get: function(x, y) {
                var angle = Mathf.angle(x, y);
                var w = ifoutPow * fxRand.random(rad / 10, rad / 7.5);
                var len = fxRand.random(rad * 0.55, rad * 1.15) * icirc;

                Draw.color(COL_VOID_BRIGHT, COL_ANCIENT_GOLD, ifout * 0.6);
                Drawf.tri(i.x + x, i.y + y, w, rad / 8 * icirc, angle - 180);
                Drawf.tri(i.x + x, i.y + y, w, len, angle);

                Draw.color(Color.black);
                var w2 = w * ifout;
                Drawf.tri(i.x + x, i.y + y, w2 * 0.5, rad / 8 * icirc * 0.9 * ifout, angle - 180);
                Drawf.tri(i.x + x, i.y + y, w2 * 0.5, len / 1.5 * ifout, angle);
            }
        }));

        Draw.color(Color.black);
        Fill.circle(i.x, i.y, rad * ifout * 0.36);
    }));

    // 3) ONE giant clean New Horizon dark-core shuttleTrail slash cutting right across!
    e.scaled(76, cons(function(s) {
        drawShuttleSlash(s.x, s.y, cutAng, Math.max(290, rad * 2.4), COL_ANCIENT_GOLD, e.id + 17, s.fin(), s.fout());
    }));

    Drawf.light(e.x, e.y, rad * fout * 3.4 * Mathf.curve(fin, 0, 0.05), COL_ANCIENT_GOLD, 0.88);
    Draw.reset();
}));

// --- CLEAN, PROVEN PER-WEAPON HIT EFFECTS (Matched to Sovereign Sprite Palette) ---

// 1. Dorsal Apex Reaper Primary Shell Hit — Quick New Horizon dark-core shuttleTrail cut!
var voidSlashHitFx = new Effect(24, 380, cons(function(e) {
    var sz = (e.data && e.data.rad) ? e.data.rad : 36;
    var cutAng = e.rotation + ((e.id % 2 === 0) ? 35 : -35);
    var len = Math.max(46, Math.min(92, sz * 1.45));
    drawShuttleSlash(e.x, e.y, cutAng, len, COL_VOID_BRIGHT, e.id, e.fin(), e.fout());
    Draw.reset();
}));

// 2. Void Siphon Tether: Subtle energy filament draining from struck enemy into Sovereign Core
var voidSiphonBeamFx = new Effect(20, 900, cons(function(e) {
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
    var curveAmp = ((e.id % 2 === 0) ? 1 : -1) * Math.min(54, len * 0.14);
    var segs = 6;
    var px = e.x;
    var py = e.y;

    for (var i = 1; i <= segs; i++) {
        var u = i / segs;
        var arc = Math.sin(u * Math.PI) * curveAmp;
        var cx = e.x + dx * u + nx * arc;
        var cy = e.y + dy * u + ny * arc;
        Draw.color(COL_VOID_BRIGHT, COL_ANCIENT_GOLD, u);
        Draw.alpha(fout * 0.55);
        Lines.stroke(fout * 2.2);
        Lines.line(px, py, cx, cy);
        px = cx;
        py = cy;
    }

    var orbU = Interp.pow2Out.apply(fin);
    var orbArc = Math.sin(orbU * Math.PI) * curveAmp;
    var ox = e.x + dx * orbU + nx * orbArc;
    var oy = e.y + dy * orbU + ny * orbArc;
    Draw.color(Color.white, fout * 0.9);
    Fill.circle(ox, oy, 3.0 * fout);
    Draw.reset();
}));

// 3. Central Plasma Lance Impact — Clean New Horizon dark-core shuttleTrail + FlameOut endFlash!
var lanceGateImpactFx = new Effect(66, 2200, cons(function(e) {
    var sz = (e.data && e.data.rad) ? e.data.rad : 54;
    var isBig = !(e.data && e.data.big === false);
    var cleaveAng = e.rotation + ((e.id % 2 === 0) ? 40 : -40);

    if (isBig) {
        drawShuttleSlash(e.x, e.y, cleaveAng, Math.max(250, sz * 4.2), COL_ANCIENT_GOLD, e.id, e.fin(), e.fout());
        e.scaled(16, cons(function(f) {
            drawEndFlash(f.x, f.y, 0.95, COL_VOID_BRIGHT, f.fin(), f.fout());
        }));
    } else {
        drawShuttleSlash(e.x, e.y, cleaveAng, Math.max(68, sz * 1.65), COL_VOID_BRIGHT, e.id, e.fin(), e.fout());
    }
    Draw.reset();
}));

// 4. Heavy Solar-Obliterator Hit — Direct port of New Horizon FxPresets.crossSpinBlast in Warm Amber & Pale Gold!
var solarShieldBreakFx = new Effect(72, 900, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var sz = (e.data && e.data.rad) ? e.data.rad : 48;
    var shielded = !!(e.data && e.data.shielded);
    var showGate = !(e.data && e.data.gate === false);

    if (showGate) {
        drawCrossSpinBlast(e.x, e.y, e.rotation, Math.max(0.85, Math.min(1.65, sz / 42.0)), COL_ANCIENT_GOLD, COL_ANCIENT_ORANGE, fin, fout);
    }

    if (shielded) {
        var finOut = Interp.pow3Out.apply(fin);
        var rad = sz * 0.95 + finOut * sz * 1.5;
        Draw.z(Layer.effect + 0.06);
        Draw.color(Color.white, COL_ANCIENT_GOLD, fin * 0.7);
        Lines.stroke(fout * 4.5);
        Lines.poly(e.x, e.y, 6, rad, finOut * 16);
    }
    Drawf.light(e.x, e.y, 180 * fout, COL_ANCIENT_GOLD, 0.85);
    Draw.reset();
}));

// 5. Chrono-Swarm Missile Hit — Clean Amber Diamond Pop + FlameOut sparks!
var chronoLockHitFx = new Effect(20, 220, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = Interp.pow3Out.apply(fin);
    var sz = (e.data && e.data.rad) ? e.data.rad : 30;
    var r = Math.max(26, Math.min(58, sz * (1.25 - 0.35 * finOut)));

    Draw.z(Layer.effect + 0.05);
    Draw.color(COL_ANCIENT_ORANGE, COL_ANCIENT_GOLD, fin);
    Lines.stroke(2.4 * fout);
    Lines.poly(e.x, e.y, 4, r, 45);
    Angles.randLenVectors(e.id, 6, 8 + finOut * r * 1.4, new Floatc2({
        get: function(x, y) {
            Draw.color(Color.white, COL_ANCIENT_ORANGE, fin);
            Lines.stroke(1.8 * fout);
            Lines.lineAngle(e.x + x, e.y + y, Mathf.angle(x, y), 4 + 10 * fout);
        }
    }));
    Draw.reset();
}));

// 6. Ion-Disruptor Rail Hit — Direct port of FlameOut empathyLightningHit + clean Cyan-Gold forked arcs!
var ionCageHitFx = new Effect(22, 340, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = Interp.pow3Out.apply(fin);
    var sz = (e.data && e.data.rad) ? e.data.rad : 34;
    var r = Math.max(40, Math.min(82, sz * 1.0 + finOut * sz * 1.1));
    fxRand.setSeed(e.id);

    Draw.z(Layer.effect + 0.05);
    Draw.color(Color.white, COL_ION_CYAN, fin);
    Lines.stroke(0.8 + fout * 2.2);
    for (var k = 0; k < 8; k++) {
        var rot = e.rotation + fxRand.range(45);
        var len = fxRand.random(r * 1.25) * fin;
        Lines.lineAngle(e.x + Angles.trnsx(rot, len), e.y + Angles.trnsy(rot, len), rot, 6.5 * fout + 1.5);
    }

    for (var i = 0; i < 3; i++) {
        var a = (e.id * 47 + i * 120) % 360;
        drawForkedArc(e.x, e.y, e.x + Angles.trnsx(a, r * 1.35), e.y + Angles.trnsy(a, r * 1.35), COL_ION_CYAN, 1.8 * fout, e.id + i * 17, fout * 0.9);
    }
    Drawf.light(e.x, e.y, r * 1.5 * fout, COL_ION_CYAN, 0.72);
    Draw.reset();
}));

var ionChainArcFx = new Effect(20, 420, cons(function(e) {
    if (e.data == null) return;
    var fout = e.fout();
    drawForkedArc(e.x, e.y, e.data.x, e.data.y, COL_ION_CYAN, 2.6 * fout, e.id, fout);
    Draw.color(Color.white, fout);
    Fill.circle(e.data.x, e.data.y, 5.8 * fout);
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
    if (!Vars.headless && fromX != null && fromY != null && Mathf.chance(chance != null ? chance : 0.65) && canPlayVfx("siphon", 6)) {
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

// --- Building Helpers for Void Corrosion DoT, Execute, Arc & Nova ---
function getBuildSize(build) {
    if (build == null) return 16;
    if (build.block != null && build.block.size) return build.block.size * 8;
    return 16;
}

function isCoreBuild(build) {
    return build != null && build.block != null && (build.block instanceof CoreBlock);
}

function dealVoidTrueDamageToBuilding(build, amount, sourceBuild) {
    if (build == null || build.dead || !build.isValid() || amount <= 0) return;
    var dmg = amount;
    if (isCoreBuild(build) && build.maxHealth > 0) {
        dmg = Math.min(dmg, build.maxHealth * 0.14);
    }
    build.damagePierce(dmg);
}

function countBuildingDots() {
    var n = 0;
    for (var k in buildingDots) {
        if (Object.prototype.hasOwnProperty.call(buildingDots, k)) n++;
    }
    return n;
}

function applyVoidToBuilding(build, snap, dotMult, execBonus, dotDuration, stacksToAdd) {
    if (build == null || build.dead || !build.isValid() || snap == null) return null;
    // Skip tiny 1x1 filler blocks (conveyors, conduits, junctions, power nodes) from DoT tracking to prevent base-grid lag
    if (build.maxHealth < 350) return null;
    var key = String(build.id);
    var scaleFactor = isCoreBuild(build) ? 0.45 : 0.75;
    var dotPct = snap.dotPctPerStack * dotMult * scaleFactor;
    var execPct = Math.min(0.32, snap.executePct + execBonus);
    var dot = buildingDots[key];
    if (!dot) {
        if (countBuildingDots() >= MAX_BUILDING_DOTS) return null;
        dot = {
            build: build,
            remaining: dotDuration,
            dotPctPerStack: dotPct,
            stacks: Math.min(snap.maxDotStacks, stacksToAdd),
            execPct: execPct,
            pulseTimer: 0,
            sourceBuild: snap.sourceBuild
        };
        buildingDots[key] = dot;
    } else {
        dot.build = build;
        dot.remaining = Math.max(dot.remaining || 0, dotDuration);
        dot.stacks = Math.min(snap.maxDotStacks, dot.stacks + stacksToAdd);
        dot.dotPctPerStack = Math.max(dot.dotPctPerStack, dotPct);
        dot.execPct = Math.max(dot.execPct, execPct);
        if (snap.sourceBuild != null) dot.sourceBuild = snap.sourceBuild;
    }
    return dot;
}

function triggerExecuteNova(ux, uy, skipId, isOriginBuild, ownerTeam, snap, sourceBuild, depth) {
    if (isOriginBuild) return; // Buildings never trigger chain-reaction Void Novas!
    if (snap == null || snap.novaRadius <= 0 || ownerTeam == null || depth >= Math.min(2, snap.maxChains)) return;
    if (!canTriggerNova()) return;
    var novaR = isSovereignUnit(sourceBuild) ? snap.novaRadius * 1.4 : snap.novaRadius;
    if (!Vars.headless) {
        voidNovaEffect.at(ux, uy, novaR);
    }
    var victims = [];
    Units.nearbyEnemies(ownerTeam, ux, uy, novaR, cons(function(other) {
        if (victims.length < 6 && other != null && !other.dead && other.id !== skipId) {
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

    // Splash nearby enemy structures (capped at 6, NO recursive building execute chains!)
    if (Vars.indexer != null) {
        var bVictims = [];
        Vars.indexer.eachBlock(null, ux, uy, novaR, boolf(function(b) {
            return b != null && b.team !== ownerTeam && !b.dead && b.isValid() && b.maxHealth >= 350;
        }), cons(function(b) {
            if (bVictims.length < 6) bVictims.push(b);
        }));
        for (var bi = 0; bi < bVictims.length; bi++) {
            var bv = bVictims[bi];
            if (bv.dead || !bv.isValid()) continue;
            var bNovaDmg = bv.health * snap.currentHpPct * (snap.tier >= 5 ? 0.5 : 0.35) * (isCoreBuild(bv) ? 0.45 : 1.0);
            if (bNovaDmg > 0) {
                dealVoidTrueDamageToBuilding(bv, bNovaDmg, sourceBuild);
            }
            if (!bv.dead && bv.isValid()) {
                applyVoidToBuilding(bv, snap, 1.0, 0, 220, 1);
            }
        }
    }
}

function tryExecuteBuilding(build, execPct, sourceBuild, chainDepth) {
    if (build == null || build.dead || !build.isValid() || build.maxHealth < 350) return false;
    var effectiveExec = isCoreBuild(build) ? Math.min(execPct * 0.55, 0.14) : Math.min(execPct, 0.28);
    if (build.health <= build.maxHealth * effectiveExec) {
        var bx = build.x;
        var by = build.y;
        var bSize = getBuildSize(build);
        var bid = build.id;

        if (!Vars.headless && canPlayBldgExecVfx()) {
            executeEffect.at(bx, by, bSize);
            Effect.shake(Math.min(10, 5 + bSize * 0.06), 18, bx, by);
            executeSfx.at(bx, by, Mathf.random(0.94, 1.08), 0.72);
        }
        delete buildingDots[String(bid)];

        if (isEntityAlive(sourceBuild)) {
            var st = getTurretState(sourceBuild);
            if (st) {
                st.executes += 1;
                addHitStacks(sourceBuild, 1);
                siphonSovereign(sourceBuild, 3000, 4000, bx, by, 0.55);
                var snap = computeScalingStats(st, sourceBuild);
                if (snap.tier >= 3) {
                    st.frenzyTimer = 180;
                }
            }
        }

        // Clean single-target building finish — NO recursive Void Nova or Cleave Zone chain reaction!
        build.kill();
        return true;
    }
    return false;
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
        var uid = unit.id;

        if (!Vars.headless) {
            executeEffect.at(ux, uy, uSize);
            Effect.shake(Math.min(18, 9 + uSize * 0.06), 30, ux, uy);
            executeSfx.at(ux, uy, Mathf.random(0.94, 1.08), depth > 0 ? 0.75 : 1.0);
        }
        delete unitDots[String(uid)];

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
            if (depth === 0 && ownerTeam != null) {
                spawnSovereignCleaveZone(sourceBuild, ownerTeam, ux, uy, 220, 34, true, uid);
            }
        }

        unit.kill();

        // Tier 4 & 5: Chain-Execute Void Nova shockwave (hits BOTH nearby enemy units AND buildings!)
        triggerExecuteNova(ux, uy, uid, false, ownerTeam, snap, sourceBuild, depth);
        return true;
    }
    return false;
}

// --- Tier 2+ Void Arc Helper (jumps DoT to nearby enemy units AND buildings!) ---
function triggerVoidArc(origin, ownerTeam, snap, dotMult, execBonus) {
    if (snap == null || snap.arcTargets <= 0 || origin == null || ownerTeam == null) return;
    var originIsBuild = !(origin instanceof Unit);
    var ox = origin.x;
    var oy = origin.y;
    var oid = origin.id;
    var arcR = isSovereignUnit(snap.sourceBuild) ? 130 : 64;
    var nearby = [];
    Units.nearbyEnemies(ownerTeam, ox, oy, arcR, cons(function(other) {
        if (other != null && !other.dead && (originIsBuild || other.id !== oid)) {
            nearby.push({ ent: other, isBuild: false });
        }
    }));
    if (nearby.length < snap.arcTargets && Vars.indexer != null) {
        Vars.indexer.eachBlock(null, ox, oy, arcR, boolf(function(b) {
            return b != null && b.team !== ownerTeam && !b.dead && b.isValid() && (!originIsBuild || b.id !== oid);
        }), cons(function(b) {
            if (nearby.length < snap.arcTargets) {
                nearby.push({ ent: b, isBuild: true });
            }
        }));
    }
    var count = Math.min(snap.arcTargets, nearby.length);
    var showArcVfx = count > 0 && !Vars.headless && canPlayVfx("voidArc", 3);
    if (showArcVfx && Mathf.chance(0.45)) {
        arcSfx.at(ox, oy, Mathf.random(1.0, 1.25), 0.35);
    }
    for (var i = 0; i < count; i++) {
        var entry = nearby[i];
        var target = entry.ent;
        if (target == null || target.dead) continue;
        if (!entry.isBuild) {
            if (isSovereignUnit(snap.sourceBuild)) markSovereignVictim(target, snap.sourceBuild);
            if (showArcVfx) {
                voidArcEffect.at(ox, oy, 0, COL_VOID_BRIGHT, { x: target.x, y: target.y });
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
        } else {
            if (!target.isValid()) continue;
            if (showArcVfx) {
                voidArcEffect.at(ox, oy, 0, COL_VOID_BRIGHT, { x: target.x, y: target.y });
            }
            var bArcDmg = target.health * snap.currentHpPct * 0.40 * (isCoreBuild(target) ? 0.45 : 1.0);
            if (bArcDmg > 0) {
                dealVoidTrueDamageToBuilding(target, bArcDmg, snap.sourceBuild);
            }
            if (!target.dead && target.isValid()) {
                var bdot = applyVoidToBuilding(target, snap, dotMult * 0.85, execBonus, 210, 1);
                if (bdot) tryExecuteBuilding(target, bdot.execPct, snap.sourceBuild, 0);
            }
        }
    }
}

// Shared Void Corrosion VFX renderer (works on units, status-immune bosses, AND buildings!)
function drawVoidCorrosionAt(tx, ty, size, hp, maxHp, dot, isBuild) {
    var stacks = dot ? dot.stacks : 1;
    var execPct = dot ? dot.execPct : 0.08;
    if (!isBuild && maxHp > 200000) {
        var sDmg = (dot && isSovereignUnit(dot.sourceBuild)) ? getStolenStats(dot.sourceBuild).dmgBonus : 0;
        execPct = Math.min(execPct, Math.min(0.24, 0.16 + sDmg * 0.08));
    } else if (isBuild) {
        execPct = Math.min(execPct, 0.30);
    }
    var t = Time.time;
    var hitRad = Math.max(6, size * 0.62);
    var intensity = Mathf.clamp(0.45 + stacks * 0.075, 0.45, 1.0);
    var hpFrac = maxHp > 0 ? (hp / maxHp) : 1;
    var nearExec = hpFrac <= Math.min(0.95, execPct * 1.9);

    Draw.z(Layer.effect);

    var ringRad = hitRad + 3.2 + Mathf.sin(t * 0.12) * 0.9;
    Draw.color(COL_VOID_MID, COL_CRIMSON, nearExec ? 0.75 : Mathf.clamp(stacks / 10, 0, 0.65));
    Draw.alpha(intensity * 0.78);
    Lines.stroke(0.95 + Math.min(2.2, stacks * 0.18));
    Lines.poly(tx, ty, 6, ringRad, t * (1.2 + stacks * 0.35));

    var shardCount = Math.min(8, Math.max(1, stacks));
    var shardDist = ringRad + 2.6;
    for (var i = 0; i < shardCount; i++) {
        var ang = -t * (1.8 + stacks * 0.25) + i * (360 / shardCount);
        var sx = tx + Angles.trnsx(ang, shardDist);
        var sy = ty + Angles.trnsy(ang, shardDist);
        Draw.color(nearExec ? COL_CRIMSON : COL_VOID_BRIGHT, 0.92);
        Drawf.tri(sx, sy, Math.min(4.5, 1.9 + hitRad * 0.03), Math.min(12, 4.8 + hitRad * 0.08), ang + 90);
        Draw.color(Color.white, 0.8);
        Fill.circle(sx, sy, Math.min(2.2, 0.9 + hitRad * 0.015));
    }

    if (stacks >= 3) {
        Draw.color(COL_VOID_DARK, 0.20 + Math.min(0.22, stacks * 0.025));
        Fill.circle(tx, ty, hitRad * 0.65);
        Draw.color(COL_VOID_BRIGHT, 0.65);
        Lines.stroke(1.0);
        Lines.poly(tx, ty, 4, hitRad * 0.85, -t * 2.1 + 45);
    }

    if (nearExec) {
        var pulse = 0.55 + 0.45 * Mathf.sin(t * 0.35);
        var lockRad = hitRad + 6.0 - pulse * 2.4;
        Draw.color(COL_LOCKON, 0.78 + pulse * 0.22);
        Lines.stroke(1.5 + pulse * 1.0);
        Lines.circle(tx, ty, lockRad);

        for (var j = 0; j < 4; j++) {
            var a2 = t * 2.4 + j * 90 + 45;
            var bx = tx + Angles.trnsx(a2, lockRad + 3.5);
            var by = ty + Angles.trnsy(a2, lockRad + 3.5);
            Drawf.tri(bx, by, Math.min(6.0, 2.8 + hitRad * 0.04), Math.min(14.0, 6.2 + hitRad * 0.09), a2 + 180);
        }

        var xLen = hitRad * 0.55;
        Draw.color(Color.white, COL_LOCKON, 0.55);
        Draw.alpha(0.45 + pulse * 0.4);
        Lines.stroke(1.4);
        Lines.line(tx - xLen, ty - xLen, tx + xLen, ty + xLen);
        Lines.line(tx + xLen, ty - xLen, tx - xLen, ty + xLen);
    }

    Draw.reset();
}

function drawVoidCorrosionVfx(unit, dot) {
    if (unit == null || unit.dead) return;
    drawVoidCorrosionAt(unit.x, unit.y, unit.hitSize || 20, unit.health, unit.maxHealth, dot, false);
}

// --- Global Void Corrosion True-Damage DoT Ticker (Units + Buildings) + Boss Singularity Budget Refill ---
Events.run(Trigger.update, function() {
    if (!Vars.state.isPlaying()) return;
    var dt = Time.delta;
    if (dt <= 0) return;

    // Refill per-boss Void True Damage DPS budgets smoothly every frame & prune stale full entries
    var budgetDelete = [];
    for (var bk in bossTrueBudget) {
        if (!Object.prototype.hasOwnProperty.call(bossTrueBudget, bk)) continue;
        var bdot = unitDots[bk];
        var sDmg = (bdot && isSovereignUnit(bdot.sourceBuild)) ? getStolenStats(bdot.sourceBuild).dmgBonus : 0;
        var cap = 28000 * (1.0 + sDmg * 0.75);
        var nextVal = Math.min(cap, bossTrueBudget[bk] + (cap / 60) * dt);
        if (!bdot && nextVal >= cap) {
            budgetDelete.push(bk);
        } else {
            bossTrueBudget[bk] = nextVal;
        }
    }
    for (var bdIdx = 0; bdIdx < budgetDelete.length; bdIdx++) {
        delete bossTrueBudget[budgetDelete[bdIdx]];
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

    // Tick Void Corrosion true-damage DoT + Execute on affected enemy buildings!
    var bToDelete = [];
    for (var bkey in buildingDots) {
        if (!Object.prototype.hasOwnProperty.call(buildingDots, bkey)) continue;
        var bdot2 = buildingDots[bkey];
        if (!bdot2 || !bdot2.build || bdot2.build.dead || !bdot2.build.isValid()) {
            bToDelete.push(bkey);
            continue;
        }
        bdot2.remaining = (bdot2.remaining || 0) - dt;
        if (bdot2.remaining <= 0) {
            bToDelete.push(bkey);
            continue;
        }

        var bld = bdot2.build;
        var bPctPerSec = bdot2.dotPctPerStack * bdot2.stacks;
        var bTrueDmg = bld.maxHealth * bPctPerSec * (dt / 60);
        if (bTrueDmg > 0) {
            dealVoidTrueDamageToBuilding(bld, bTrueDmg, bdot2.sourceBuild);
        }
        if (bld.dead || !bld.isValid()) {
            bToDelete.push(bkey);
            continue;
        }

        if (!Vars.headless) {
            var bSz = getBuildSize(bld);
            if (Mathf.chanceDelta(0.18 + bdot2.stacks * 0.03)) {
                Tmp.v1.rnd(Mathf.range(bSz * 0.55));
                voidTickEffect.at(bld.x + Tmp.v1.x, bld.y + Tmp.v1.y);
            }
            bdot2.pulseTimer = (bdot2.pulseTimer || 0) + dt;
            var bPulseInt = Math.max(20, 40 - bdot2.stacks * 2);
            if (bdot2.pulseTimer >= bPulseInt) {
                bdot2.pulseTimer = 0;
                voidPulseEffect.at(bld.x, bld.y, bSz);
            }
        }

        if (tryExecuteBuilding(bld, bdot2.execPct, bdot2.sourceBuild, 0)) {
            bToDelete.push(bkey);
        }
    }
    for (var bd = 0; bd < bToDelete.length; bd++) {
        delete buildingDots[bToDelete[bd]];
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

    // Update active Jump Gate Hyperspace Arrival Beacons (New Horizon Spawner countdown + orbiting trails!)
    if (typeof updateGateSpawners === "function" && activeGateSpawners.length > 0) {
        updateGateSpawners(dt);
    }
});

// Render Void Corrosion VFX on status-immune bosses AND affected enemy buildings!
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
    for (var bkey in buildingDots) {
        if (!Object.prototype.hasOwnProperty.call(buildingDots, bkey)) continue;
        var bdot = buildingDots[bkey];
        if (!bdot || !bdot.build || bdot.build.dead || !bdot.build.isValid()) continue;
        drawVoidCorrosionAt(bdot.build.x, bdot.build.y, getBuildSize(bdot.build), bdot.build.health, bdot.build.maxHealth, bdot, true);
    }
    if (typeof drawGateSpawners === "function" && activeGateSpawners.length > 0) {
        drawGateSpawners();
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
voidCorrosion.alwaysUnlocked = true;

// --- Nucleoid-Style Dimensional Slash Lock-On, Staggered Cleave & Hitter Detonation (Sovereign Gold & Violet) ---
var worldCleaverStrikeFx = new Effect(70, 2600, cons(function(e) {
    var d = e.data;
    var len = (d && d.len) ? d.len : 260;
    var showFlash = !(d && d.flash === false);
    var col = e.color != null ? e.color : COL_ANCIENT_GOLD;

    drawShuttleSlash(e.x, e.y, e.rotation, len, col, e.id, e.fin(), e.fout());
    if (showFlash) {
        e.scaled(16, cons(function(f) {
            drawEndFlash(f.x, f.y, Math.max(0.75, Math.min(1.4, len / 240.0)), COL_VOID_BRIGHT, f.fin(), f.fout());
        }));
    }
    Drawf.light(e.x, e.y, Math.min(280, len * 0.9) * e.fout(), col, 0.85);
    Draw.reset();
}));

// Direct port of New Horizon PesterEntity.hitter (square45 + crossBlast + sharpBlast) in Sovereign Gold & Violet!
var sovereignSlashHitterFx = new Effect(46, 520, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var col = e.color != null ? e.color : COL_ANCIENT_GOLD;
    fxRand.setSeed(e.id);

    // 1) Crisp expanding square45_8_45 diamond
    Draw.z(Layer.effect + 0.05);
    Draw.color(Color.white, col, fin);
    Lines.stroke(fout * 4.5);
    Lines.square(e.x, e.y, 10 + Interp.pow3Out.apply(fin) * 62, 45);

    // 2) New Horizon crossBlast 4-point sharp star
    var size = 115;
    var sizeDiv = size / 1.5;
    var randL = fxRand.random(sizeDiv);
    var starW = (size / 18.0) * (fout * 3.0 + 1.0) / 4.0 * (Interp.pow3In.apply(fout) + 0.5) / 1.5;
    var starL = (sizeDiv + randL) * Mathf.curve(fin, 0, 0.05) * Interp.pow3.apply(fout);
    Draw.color(COL_VOID_BRIGHT, Color.white, fout * 0.55);
    for (var i = 0; i < 4; i++) {
        Drawf.tri(e.x, e.y, starW, starL, i * 90 + 45);
    }

    // 3) New Horizon sharpBlast dark-cored directional shards
    var range = 74;
    var fInv = 1.0 + Interp.pow2OutInverse.apply(fout);
    Angles.randLenVectors(e.id, 10, range / 8, range * fInv * 0.5, new Floatc2({
        get: function(x, y) {
            var a = Mathf.angle(x, y);
            var w = Interp.pow2Out.apply(fout) * fxRand.random(range / 12, range / 6) * fout;
            var l = fxRand.random(range * 0.5, range * 1.1) * fout;

            Draw.color(col, COL_VOID_BRIGHT, fin * 0.5);
            Drawf.tri(e.x + x, e.y + y, w, (range / 3.0) * Interp.pow2In.apply(fout), a - 180);
            Drawf.tri(e.x + x, e.y + y, w, l, a);

            Draw.color(Color.black);
            var w2 = w * fout;
            Drawf.tri(e.x + x, e.y + y, w2 * 0.5, (range / 3.0) * Interp.pow2In.apply(fout) * 0.85 * fout, a - 180);
            Drawf.tri(e.x + x, e.y + y, w2 * 0.5, l / 1.5 * fout, a);
        }
    }));

    Drawf.light(e.x, e.y, 130 * fout, col, 0.8);
    Draw.reset();
}));

// Explosive per-target slash hitter (modeled on Nucleoid's BlackHoleBehavior -> hitter detonation)
var sovereignSlashHitterBullet = extend(BasicBulletType, {
    draw: function(b) {},
    hitEntity: function(b, entity, health) {
        var sourceBuild = (b != null && b.data != null && b.data.sourceBuild != null) ? b.data.sourceBuild : (b != null ? b.owner : null);
        var fromSov = isSovereignUnit(sourceBuild);

        if (entity instanceof Unit && fromSov) {
            markSovereignVictim(entity, sourceBuild);
        }
        this.super$hitEntity(b, entity, health);
        if (entity instanceof Unit && fromSov) {
            checkSovereignKillSteal(entity, sourceBuild);
            if (!entity.dead) {
                var snap = computeScalingStats(getTurretState(sourceBuild), sourceBuild);
                var dot = applyVoidStacks(entity, snap, 1.15, 0.02, 240, 1);
                if (dot) {
                    tryExecuteUnit(entity, dot.execPct, sourceBuild, 1);
                }
            }
        }
    },
    hitTile: function(b, build, x, y, initialHealth, direct) {
        this.super$hitTile(b, build, x, y, initialHealth, direct);
        if (!direct || b == null || build == null || build.team === b.team || build.dead || !build.isValid()) return;
        var sourceBuild = (b.data != null && b.data.sourceBuild != null) ? b.data.sourceBuild : b.owner;
        if (isSovereignUnit(sourceBuild)) {
            var snap = computeScalingStats(getTurretState(sourceBuild), sourceBuild);
            applyVoidToBuilding(build, snap, 1.15, 0.02, 220, 1);
        }
    }
});
sovereignSlashHitterBullet.speed = 0;
sovereignSlashHitterBullet.lifetime = 10;
sovereignSlashHitterBullet.hitSize = 18;
sovereignSlashHitterBullet.damage = 2400;
sovereignSlashHitterBullet.splashDamage = 750;
sovereignSlashHitterBullet.splashDamageRadius = 64;
sovereignSlashHitterBullet.scaledSplashDamage = true;
sovereignSlashHitterBullet.pierceArmor = true;
sovereignSlashHitterBullet.collides = true;
sovereignSlashHitterBullet.collidesAir = true;
sovereignSlashHitterBullet.collidesGround = true;
sovereignSlashHitterBullet.collidesTiles = true;
sovereignSlashHitterBullet.hittable = false;
sovereignSlashHitterBullet.absorbable = false;
sovereignSlashHitterBullet.keepVelocity = false;
sovereignSlashHitterBullet.despawnHit = true;
sovereignSlashHitterBullet.lightning = 4;
sovereignSlashHitterBullet.lightningDamage = 220;
sovereignSlashHitterBullet.lightningLength = 10;
sovereignSlashHitterBullet.lightningLengthRand = 14;
sovereignSlashHitterBullet.lightningColor = COL_VOID_BRIGHT;
sovereignSlashHitterBullet.hitColor = COL_ANCIENT_GOLD;
sovereignSlashHitterBullet.hitShake = 14;
sovereignSlashHitterBullet.despawnShake = 14;
sovereignSlashHitterBullet.hitSound = Sounds.explosion;
sovereignSlashHitterBullet.despawnSound = Sounds.explosion;
sovereignSlashHitterBullet.hitSoundVolume = 0.72;
sovereignSlashHitterBullet.hitEffect = sovereignSlashHitterFx;
sovereignSlashHitterBullet.despawnEffect = sovereignSlashHitterFx;

// Lock-On Cleave Zone (20-tick target marking -> staggered dark-core slashes + lightning + hitter blasts!)
var sovereignCleaveZoneBullet = extend(BasicBulletType, {
    update: function(b) {
        this.super$update(b);
        var d = b.data;
        if (d == null || d.targets == null) return;
        d.pruneT = (d.pruneT || 0) + Time.delta;
        if (d.pruneT >= 5) {
            d.pruneT = 0;
            var alive = [];
            for (var i = 0; i < d.targets.length; i++) {
                var item = d.targets[i];
                if (item != null && item.ent != null && item.ent.isValid()) {
                    item.x = item.ent.getX();
                    item.y = item.ent.getY();
                    alive.push(item);
                }
            }
            d.targets = alive;
        }
    },

    draw: function(b) {
        var d = b.data;
        if (d == null || d.targets == null || d.targets.length === 0) return;

        var fin = b.fin();
        var fout = b.fout();
        var fslope = b.fslope();
        var alpha = Math.min(1.0, Interp.pow3Out.apply(fin) * 1.1);

        Draw.z(Layer.effect + 0.04);
        // Clean Nucleoid BlackHoleTargetDrawer markers in Sovereign Pale Gold & Amethyst-Violet!
        for (var i = 0; i < d.targets.length; i++) {
            var item = d.targets[i];
            if (item == null || item.ent == null || !item.ent.isValid()) continue;
            var tx = item.ent.getX();
            var ty = item.ent.getY();
            var hs = item.size || 24;

            if (item.isBuild) {
                Draw.color(COL_ANCIENT_GOLD, Color.white, fin * 0.65);
                Draw.alpha(alpha * 0.42);
                Fill.square(tx, ty, hs * 0.5);
                Draw.alpha(alpha * 0.92);
                Lines.stroke(2.0 * fout + 0.5);
                Lines.square(tx, ty, hs * 0.52);
            } else {
                Draw.color(COL_VOID_BRIGHT, Color.white, fin * 0.7);
                Draw.alpha(alpha);
                Lines.stroke(2.2 * fout + 0.6);
                Lines.spikes(tx, ty, hs * (0.5 + fout * 2.0), hs * 0.5 * fslope + 12 * fin, 4, 45);
            }
        }
        Drawf.light(b.x, b.y, d.radius || 160, COL_ANCIENT_GOLD, 0.3 + fin * 0.7);
        Draw.reset();
    },

    despawned: function(b) {
        var d = b.data;
        if (d == null) return;
        var team = b.team;
        var owner = b.owner;
        var sourceBuild = d.sourceBuild != null ? d.sourceBuild : owner;
        var targets = d.targets;
        var baseAng = d.angle || 45;
        var isExecute = !!d.isExecute;
        var hitterDmg = b.damage > 0 ? b.damage : 2400;
        var dmgMult = d.dmgMult || 1.0;
        var lightDmg = 1500 * dmgMult;
        var fallbackX = b.x;
        var fallbackY = b.y;

        if (targets == null || targets.length === 0) {
            if (!isExecute) {
                if (!Vars.headless) {
                    worldCleaverStrikeFx.at(fallbackX, fallbackY, baseAng + 38, COL_ANCIENT_GOLD, { len: 280, flash: true });
                }
                sovereignSlashHitterBullet.create(owner, team, fallbackX, fallbackY, 0, hitterDmg, 1, 1, { sourceBuild: sourceBuild });
            }
            return;
        }

        for (var i = 0; i < targets.length; i++) {
            (function(idx, item) {
                var delay = (idx === 0 && !isExecute) ? 1.5 : Mathf.random(4, 36);
                Time.run(delay, run(function() {
                    if (Vars.state == null || !Vars.state.isPlaying()) return;
                    var valid = (item.ent != null && item.ent.isValid());
                    var tx = valid ? item.ent.getX() : item.x;
                    var ty = valid ? item.ent.getY() : item.y;
                    var sz = item.size || 24;

                    // 1) New Horizon shuttleTrail(true) dark-core slash across each marked target!
                    if (!Vars.headless) {
                        var isPrimaryBig = (idx < 3 || sz >= 52);
                        var cutAng = baseAng + ((idx % 2 === 0) ? 40 : -40) + Mathf.range(10);
                        var slashLen = isPrimaryBig
                            ? Math.max(240, Math.min(390, sz * 6.5))
                            : Math.max(115, Math.min(240, sz * 4.8));
                        var slashCol = (idx % 2 === 0) ? COL_ANCIENT_GOLD : COL_VOID_BRIGHT;
                        var jx = isPrimaryBig ? 0 : Mathf.range(sz * 0.5);
                        var jy = isPrimaryBig ? 0 : Mathf.range(sz * 0.5);
                        worldCleaverStrikeFx.at(tx + jx, ty + jy, cutAng, slashCol, {
                            len: slashLen,
                            flash: (idx === 0)
                        });
                    }

                    // 2) Twin chain lightning arcs in Sovereign Violet/Gold
                    for (var l = 0; l < 2; l++) {
                        Lightning.create(team, l === 0 ? COL_ANCIENT_GOLD : COL_VOID_BRIGHT, lightDmg, tx, ty, Mathf.random(360), 6 + Math.floor(Mathf.random(10)));
                    }

                    // 3) Explosive hitter detonation directly on the cleaved target
                    sovereignSlashHitterBullet.create(owner, team, tx, ty, 0, hitterDmg, 1, 1, { sourceBuild: sourceBuild });
                }));
            })(i, targets[i]);
        }
    }
});
sovereignCleaveZoneBullet.speed = 0;
sovereignCleaveZoneBullet.lifetime = 20;
sovereignCleaveZoneBullet.damage = 0;
sovereignCleaveZoneBullet.collides = false;
sovereignCleaveZoneBullet.collidesAir = false;
sovereignCleaveZoneBullet.collidesGround = false;
sovereignCleaveZoneBullet.collidesTiles = false;
sovereignCleaveZoneBullet.hittable = false;
sovereignCleaveZoneBullet.absorbable = false;
sovereignCleaveZoneBullet.keepVelocity = false;
sovereignCleaveZoneBullet.despawnHit = false;
sovereignCleaveZoneBullet.hitEffect = Fx.none;
sovereignCleaveZoneBullet.despawnEffect = Fx.none;

function spawnSovereignCleaveZone(owner, team, x, y, radius, angle, isExecute, skipUnitId) {
    if (team == null) return;
    var r = radius || 165;
    var targets = [];
    var maxTargets = 10;

    // 1) Prioritize enemy units inside cleave radius
    Units.nearbyEnemies(team, x, y, r, cons(function(u) {
        if (targets.length >= maxTargets) return;
        if (u == null || u.dead || !u.isValid()) return;
        if (skipUnitId != null && u.id === skipUnitId) return;
        targets.push({
            ent: u,
            x: u.getX(),
            y: u.getY(),
            size: Math.min(95, u.hitSize || 24),
            isBuild: false
        });
    }));

    // 2) Lock onto up to 5 meaningful enemy buildings inside cleave radius (skips tiny 1x1 filler blocks)
    if (targets.length < maxTargets && Vars.indexer != null) {
        var bCount = 0;
        Vars.indexer.eachBlock(null, x, y, r, boolf(function(build) {
            return build != null && build.team !== team && !build.dead && build.isValid() && build.maxHealth >= 350;
        }), cons(function(build) {
            if (targets.length >= maxTargets || bCount >= 5) return;
            bCount++;
            targets.push({
                ent: build,
                x: build.getX(),
                y: build.getY(),
                size: Math.min(80, build.hitSize ? build.hitSize() : (build.block ? build.block.size * 8 : 16)),
                isBuild: true
            });
        }));
    }

    if (isExecute && targets.length === 0) return;

    var dmgMult = isSovereignUnit(owner) ? (1.0 + getStolenStats(owner).dmgBonus) : 1.0;
    var hitterDmg = 2400 * dmgMult;
    sovereignCleaveZoneBullet.create(owner, team, x, y, angle || 0, hitterDmg, 1, 1, {
        targets: targets,
        radius: r,
        angle: angle || 0,
        isExecute: !!isExecute,
        sourceBuild: owner,
        dmgMult: dmgMult
    });
}

// --- Tier 3+ Central Plasma Lance Piercing Rail Beam ---
var plasmaLanceBullet = extend(RailBulletType, {
    hitEntity: function(b, entity, health) {
        var snap = (b != null && b.data != null && typeof b.data === "object")
            ? b.data
            : computeScalingStats(b != null && b.owner != null ? getTurretState(b.owner) : null, b != null ? b.owner : null);

        var fromSov = isSovereignUnit(snap.sourceBuild);

        if (entity instanceof Unit && fromSov) {
            markSovereignVictim(entity, snap.sourceBuild);
        }

        this.super$hitEntity(b, entity, health);
        if (entity instanceof Unit) checkSovereignKillSteal(entity, snap.sourceBuild);

        addHitStacks(snap.sourceBuild, 1);

        // Nucleoid-style Dimensional Slash Lock-On & Staggered Cleave Zone (hits BOTH enemy units & buildings!)
        var didCleaveZone = false;
        if (fromSov && b != null && entity != null && canPlayBigCleave()) {
            didCleaveZone = true;
            spawnSovereignCleaveZone(snap.sourceBuild, b.team, entity.x, entity.y, 165, b.rotation(), false, null);
        }

        if (entity instanceof Unit) {
            var unit = entity;
            if (unit.dead) return;

            if (fromSov) {
                siphonSovereign(snap.sourceBuild, 1200, 1600, unit.x, unit.y, 1.0);
            }

            if (!Vars.headless && !didCleaveZone) {
                var gateRad = Math.max(28, Math.min(130, (unit.hitSize || 24) * 0.72));
                lanceGateImpactFx.at(unit.x, unit.y, b != null ? b.rotation() : 0, snap.glowColor, { rad: gateRad, big: false });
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
    },

    hitTile: function(b, build, x, y, initialHealth, direct) {
        this.super$hitTile(b, build, x, y, initialHealth, direct);
        if (!direct || b == null || build == null || build.team === b.team) return;
        var snap = (b.data != null && typeof b.data === "object")
            ? b.data
            : computeScalingStats(b.owner != null ? getTurretState(b.owner) : null, b.owner);
        var fromSov = isSovereignUnit(snap.sourceBuild);
        addHitStacks(snap.sourceBuild, 1);

        var didCleaveZone = false;
        if (fromSov && canPlayBigCleave()) {
            didCleaveZone = true;
            spawnSovereignCleaveZone(snap.sourceBuild, b.team, x, y, 165, b.rotation(), false, null);
        }
        if (build.dead || !build.isValid()) return;

        if (fromSov) {
            siphonSovereign(snap.sourceBuild, 1000, 1400, build.x, build.y, 0.85);
        }
        if (!Vars.headless && !didCleaveZone) {
            var gateRad = Math.max(24, Math.min(110, getBuildSize(build) * 0.8));
            lanceGateImpactFx.at(build.x, build.y, b.rotation(), snap.glowColor, { rad: gateRad, big: false });
        }
        var curDmg = build.health * snap.currentHpPct * 1.15 * (isCoreBuild(build) ? 0.45 : 1.0);
        if (curDmg > 0) {
            dealVoidTrueDamageToBuilding(build, curDmg, snap.sourceBuild);
        }
        if (build.dead || !build.isValid()) return;
        var bdot = applyVoidToBuilding(build, snap, fromSov ? 1.55 : 1.3, fromSov ? 0.04 : 0.02, 320, 2);
        if (bdot) {
            tryExecuteBuilding(build, bdot.execPct, snap.sourceBuild, 0);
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
    },
    hitTile: function(b, build, x, y, initialHealth, direct) {
        this.super$hitTile(b, build, x, y, initialHealth, direct);
        if (!direct || b == null || build == null || build.team === b.team || build.dead || !build.isValid()) return;
        var snap = (b.data != null && typeof b.data === "object")
            ? b.data
            : computeScalingStats(b.owner != null ? getTurretState(b.owner) : null, b.owner);
        var bdot = applyVoidToBuilding(build, snap, 0.75, 0, 180, 1);
        if (bdot) tryExecuteBuilding(build, bdot.execPct, snap.sourceBuild, 0);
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
                if (!Vars.headless && canPlayVfx("slash", 3)) {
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

            if (!direct || b == null || build == null || build.team === b.team || build.dead || !build.isValid()) return;

            var snap = (b.data != null && typeof b.data === "object")
                ? b.data
                : computeScalingStats(b.owner != null ? getTurretState(b.owner) : null, b.owner);

            var fromSov = isSovereignUnit(snap.sourceBuild);
            addHitStacks(snap.sourceBuild, 1);

            if (fromSov) {
                siphonSovereign(snap.sourceBuild, 650, 850, build.x, build.y, 0.65);
            }

            if (!Vars.headless && canPlayVfx("slash", 3)) {
                var slashRad = Math.max(20, Math.min(100, getBuildSize(build) * 0.78));
                voidSlashHitFx.at(build.x, build.y, b.rotation(), fromSov ? COL_VOID_BRIGHT : snap.glowColor, { rad: slashRad });
            }

            var bldgCurDmg = build.health * snap.currentHpPct * opts.curHpMult * (isCoreBuild(build) ? 0.35 : 0.60);
            if (bldgCurDmg > 0) {
                if (fromSov) {
                    dealVoidTrueDamageToBuilding(build, bldgCurDmg * 0.5, snap.sourceBuild);
                    if (!build.dead && build.isValid()) build.damage(bldgCurDmg * 0.5);
                } else {
                    build.damage(bldgCurDmg);
                }
            }
            if (build.dead || !build.isValid()) return;

            var bdot = applyVoidToBuilding(build, snap, opts.dotMult, opts.execBonus, opts.dotDuration, fromSov ? 2 : 1);

            if (snap.arcTargets > 0) {
                triggerVoidArc(build, b.team, snap, opts.dotMult, opts.execBonus);
            }
            if (bdot) {
                tryExecuteBuilding(build, bdot.execPct, snap.sourceBuild, 0);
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
                    var frenzyTag = s.frenzy ? " [FRENZY]" : "";
                    return "Stage " + s.tier + " " + s.tierName + frenzyTag + " | Hits: " + st.hitStacks + " | Rend: " + (s.currentHpPct * 100).toFixed(1) + "%";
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
                    return "Rot: " + (s.dotPctPerStack * 100).toFixed(1) + "%x" + s.maxDotStacks +
                        " | Finish <= " + (s.executePct * 100).toFixed(1) + "% (" + st.executes + ")";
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
dorsalReaperWeapon.reload = 28;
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
pdBullet.maxRange = 480;
pdBullet.damage = 550;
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

    // 3) Intercept up to 3 incoming enemy projectiles within 64 wu!
    var intercepted = 0;
    Groups.bullet.intersect(bx - 64, by - 64, 128, 128, cons(function(eb) {
        if (intercepted >= 3) return;
        if (eb == null || eb.team === team || !eb.type.hittable) return;
        if (Mathf.dst(bx, by, eb.x, eb.y) > 64) return;
        intercepted++;
        if (!Vars.headless) {
            sternInterceptArcFx.at(bx, by, 0, COL_VOID_BRIGHT, { x: eb.x, y: eb.y });
        }
        if (eb.damage <= 450) {
            eb.remove();
        } else {
            eb.damage -= 450;
        }
    }));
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

        // 0. 3-Bank Recessed Ancient Singularity Thrusters (Nucleoid-grade additive Fill.light manifolds + sculpted plumes + Trails!)
        if (scale > 0.01) {
            var maxSpd = Math.max(0.05, this.speed);
            var spdFrac = Mathf.clamp(unit.vel.len2() / (maxSpd * maxSpd), 0, 1);
            var spdRoot = Math.sqrt(spdFrac);
            var throttle = (0.62 + 0.38 * spdRoot) * scale * (s.frenzy ? 1.14 : 1.0);
            var alphaBoost = (0.68 + 0.32 * spdRoot) * scale;
            var backAng = unit.rotation + 180;
            var engLayer = Layer.flyingUnitLow - 0.015;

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

            // Soft additive accretion corona lighting the octagonal reactor well
            Draw.z(Layer.flyingUnit + 0.04);
            drawBloom(ex, ey, rad * 2.35, COL_ANCIENT_GOLD, 0.34, 0.0);
            drawBloom(ex, ey, rad * 1.75, activeCol, 0.24, 1.6);

            Draw.z(Layer.flyingUnit + 0.05);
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
            Drawf.light(ex, ey, rad * 2.8, COL_ANCIENT_GOLD, 0.55);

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
                return "Slain: " + st.kills + " | +" + hpK + " HP | +" + Math.round(st.armor) + " Armor";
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
                return "+" + Math.round(st.dmgBonus * 100) + "% Dmg | +" + Math.round(st.reloadBonus * 100) + "% Fire | +" + Math.round(st.speedBonus * 100) + "% Spd";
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
                return "T" + s.tier + " " + s.tierName + " | " + s.power + " Hits | Exec " + Math.round(s.executePct * 100) + "%";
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

var SOVEREIGN_SUMMON_TIME = 1000 * 60; // 1000 seconds base (60,000 ticks)
var GATE_COOLDOWN_TIME = 300;          // 5-second thermal venting / releasing phase
var GATE_MAX_RANGE = 320;              // 40-tile drop-zone link range (NH jumpGateHyper = 320f)
var GATE_SPAWN_RANGE = 96;             // 12-tile drop dispersion radius for multi-ship batches
var GATE_SPAWNER_DELAY = 210;          // 3.5-second hyperspace arrival beacon countdown
var GATE_BATCH_STAGGER = 24;           // Stagger between ships in a multi-ship drop
var GATE_MAX_BATCH = 8;                // Max ships per single queued batch

var SOVEREIGN_SUMMON_COST = [
    { item: Items.silicon,     amount: 8000 },
    { item: Items.titanium,    amount: 6500 },
    { item: Items.thorium,     amount: 6000 },
    { item: Items.plastanium,  amount: 4000 },
    { item: Items.phaseFabric, amount: 3200 },
    { item: Items.surgeAlloy,  amount: 4000 }
];

function getGateState(build) {
    if (build == null) return null;
    var k = String(build.id);
    var st = jumpGateStates[k];
    if (!st) {
        st = {
            charging: false,
            buildProgress: 0,
            totalProgress: 0,
            warmup: 0,
            cooling: false,
            releasing: false,
            cooldown: 0,
            batchCount: 1,
            buildingLoop: false,
            queue: [], // Array of { count: int, loop: bool }
            linkX: -1,
            linkY: -1,
            commandPos: null,
            smokeTimer: 0,
            sparkTimer: 0,
            queueTimer: 0
        };
        jumpGateStates[k] = st;
    }
    return st;
}

// NH JumpGate batch time formula: craftTime * sqrt(num) (e.g. x1=1000s, x2=1414s, x4=2000s)
function getGateBatchTime(count) {
    var n = Math.max(1, count || 1);
    return SOVEREIGN_SUMMON_TIME * Math.sqrt(n);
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

    Draw.z(Layer.effect + 0.03);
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

// Spawn a Hyperspace Arrival Beacon (NH Spawner.java faithful implementation, supports staggered batch drops!)
function spawnGateBeacon(gateBuild, team, tx, ty, angle, commandPos, delayTicks) {
    var beacon = {
        gate: gateBuild,
        team: team,
        x: tx,
        y: ty,
        rotation: angle,
        time: 0,
        lifetime: delayTicks || GATE_SPAWNER_DELAY,
        surviveTime: 0,
        surviveLifetime: 3000,
        drawSize: ancientSovereign.hitSize || 210,
        trailProgress: Mathf.random(360),
        seed: Math.floor(Mathf.random(99999)),
        commandPos: commandPos != null ? commandPos.cpy() : null,
        trails: Vars.headless ? null : [new Trail(30), new Trail(50), new Trail(70)]
    };
    activeGateSpawners.push(beacon);
    if (!Vars.headless) {
        gateReleaseFx.at(tx, ty, 130, COL_ANCIENT_GOLD);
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
        var canCreate = Units.canCreate(sp.team, ancientSovereign) || sp.team === Vars.state.rules.waveTeam;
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
            var spawned = ancientSovereign.create(sp.team);
            spawned.set(sp.x, sp.y);
            spawned.rotation = sp.rotation;
            if (!Vars.net.client()) {
                spawned.add();
            }
            spawned.apply(StatusEffects.slow, 120);
            if (sp.commandPos != null && spawned.isCommandable && spawned.isCommandable()) {
                try {
                    var cmdAi = new CommandAI();
                    cmdAi.commandPosition(sp.commandPos);
                    spawned.controller(cmdAi);
                } catch (cmdErr) {
                    // Safe fallback
                }
            }
            Events.fire(new UnitCreateEvent(spawned, isEntityAlive(sp.gate) ? sp.gate : null));

            if (!Vars.headless) {
                Effect.shake(26, 48, sp.x, sp.y);
                sovereignJumpInFx.at(sp.x, sp.y, sp.rotation, COL_ANCIENT_GOLD, ancientSovereign);
                playLayeredSfx(sp.x, sp.y, voidPulseSfx, 0.85, 1.35, lanceSfx, 0.9, 1.1);
                if (sp.trails != null) {
                    for (var tf = 0; tf < sp.trails.length; tf++) {
                        Fx.trailFade.at(sp.x, sp.y, 4.0, tf === 1 ? COL_VOID_BRIGHT : COL_ANCIENT_GOLD, sp.trails[tf].copy());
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
        var canCreate = Units.canCreate(sp.team, ancientSovereign) || sp.team === Vars.state.rules.waveTeam;
        var baseCol = canCreate ? COL_ANCIENT_GOLD : Tmp.c1.set(COL_ANCIENT_GOLD).lerp(Pal.ammo, Mathf.absin(t, 8, 0.45) + 0.15);

        Drawf.light(sp.x, sp.y, 340 * fout + 120, baseCol, 0.75);
        Draw.z(Layer.effect - 0.5);

        for (var r = -4; r <= 4; r++) {
            if (r === 0) continue;
            var rx = sp.x + Angles.trnsx(sp.rotation, r * 26);
            var ry = sp.y + Angles.trnsy(sp.rotation, r * 26);
            var rf = (100 - (((t - 12.5 * r) % 100) + 100) % 100) / 100;
            drawNhArrow(rx, ry, sp.rotation, 1.45 * rf, r % 2 === 0 ? COL_VOID_BRIGHT : baseCol, 0.85 * rf);
        }

        var ringR = (sp.drawSize * 0.55) * (0.28 + 0.72 * Interp.pow2Out.apply(fout));
        Draw.color(baseCol, 0.88);
        Lines.stroke(3.2 * (0.5 + 0.5 * fin));
        Lines.circle(sp.x, sp.y, ringR);
        Draw.color(COL_VOID_BRIGHT, 0.75);
        Lines.stroke(2.2);
        Lines.square(sp.x, sp.y, ringR * 0.78, t * 1.4 + sp.rotation);
        Lines.square(sp.x, sp.y, ringR * 0.56, -t * 2.0 + sp.rotation + 45);

        var coreR = 8 + Interp.pow3In.apply(fin) * 44;
        Draw.color(COL_ANCIENT_GOLD, 0.85);
        Fill.circle(sp.x, sp.y, coreR * 1.25);
        Draw.color(Color.white, 0.92);
        Fill.circle(sp.x, sp.y, coreR * 0.95);
        Draw.color(Color.black);
        Fill.circle(sp.x, sp.y, coreR * 0.78);

        if (canCreate) {
            if (sp.trails != null) {
                for (var ti = 0; ti < sp.trails.length; ti++) {
                    var tCol = ti === 1 ? COL_VOID_BRIGHT : COL_ANCIENT_GOLD;
                    sp.trails[ti].drawCap(tCol, 4.0);
                    sp.trails[ti].draw(tCol, 4.0);
                }
            }
            var secLeft = String(Math.max(1, Math.ceil((sp.lifetime - sp.time) / 60)));
            var font = (typeof Fonts !== "undefined" && Fonts.tech != null) ? Fonts.tech : Fonts.outline;
            if (font != null) {
                Draw.z(Layer.effect + 0.2);
                font.getData().setScale(0.35);
                font.setColor(Color.white);
                font.draw(secLeft, sp.x, sp.y + 4, 0, Align.center, false);
                font.getData().setScale(1.0);
            }
        } else {
            Draw.z(Layer.effect + 0.1);
            Draw.color(Pal.ammo);
            Draw.rect(Icon.warning.getRegion(), sp.x, sp.y, 24, 24);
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

function gateHasResources(build, count) {
    if (build == null) return false;
    if (Vars.state != null && Vars.state.rules != null && Vars.state.rules.infiniteResources) return true;
    var n = Math.max(1, count || 1);
    var mult = getGateCostMultiplier(build.team) * n;
    for (var i = 0; i < SOVEREIGN_SUMMON_COST.length; i++) {
        var req = SOVEREIGN_SUMMON_COST[i];
        var need = Math.ceil(req.amount * mult);
        if (getGateAvailableItem(build, req.item) < need) return false;
    }
    return true;
}

function gateConsumeResources(build, count) {
    if (build == null) return;
    if (Vars.state != null && Vars.state.rules != null && Vars.state.rules.infiniteResources) return;
    var n = Math.max(1, count || 1);
    var coreItems = getGateItemSource(build);
    var mult = getGateCostMultiplier(build.team) * n;
    for (var i = 0; i < SOVEREIGN_SUMMON_COST.length; i++) {
        var req = SOVEREIGN_SUMMON_COST[i];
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

function gateRefundResources(build, count, remainFrac) {
    if (build == null || remainFrac <= 0.01) return;
    if (Vars.state != null && Vars.state.rules != null && Vars.state.rules.infiniteResources) return;
    var n = Math.max(1, count || 1);
    var target = (build.team != null && build.team.data() != null && build.team.data().hasCore() && build.team.core() != null)
        ? build.team.core()
        : build;
    var mult = getGateCostMultiplier(build.team) * n * remainFrac;
    for (var i = 0; i < SOVEREIGN_SUMMON_COST.length; i++) {
        var req = SOVEREIGN_SUMMON_COST[i];
        var back = Math.floor(req.amount * mult);
        if (back > 0 && target.items != null) {
            var cap = target.getMaximumAccepted(req.item);
            var addAmt = Math.min(back, Math.max(0, cap - target.items.get(req.item)));
            if (addAmt > 0) target.items.add(req.item, addAmt);
        }
    }
}

function gateIsConsuming(build) {
    if (build == null) return false;
    var st = getGateState(build);
    if (!st) return false;
    return (st.charging && Units.canCreate(build.team, ancientSovereign)) || st.cooling || st.queue.length > 0;
}

function gateHasPower(build) {
    if (build == null) return false;
    if (build.power == null) return true;
    if (build.power.status >= 0.45) return true;
    // Also check if connected power graph is producing power (handles first tick after idle conditional power!)
    if (build.power.graph != null && build.power.graph.getSatisfaction() >= 0.45 &&
        (build.power.graph.getLastPowerProduced() > 0 || build.power.graph.getBatteryStored() > 60)) {
        return true;
    }
    return false;
}

function gateStatusText(build) {
    if (build == null || !build.isValid()) return "[scarlet]Offline";
    var st = getGateState(build);
    if (!st) return "Standby";
    if (st.cooling) {
        return (st.releasing ? "[#a9d8ff]Releasing: " : "[#a9d8ff]Venting: ") + Math.ceil((GATE_COOLDOWN_TIME - st.cooldown) / 60) + "s";
    }
    if (st.charging) {
        if (!gateHasPower(build)) return "[scarlet]No Power (60/t)!";
        if (!Units.canCreate(build.team, ancientSovereign)) return "[scarlet]Unit Cap Full!";
        var tot = getGateBatchTime(st.batchCount);
        var remSec = (tot - st.buildProgress) / (60 * getGateBuildSpeed(build.team));
        return "[#f2e878]Warp x" + st.batchCount + ": " + formatSecondsMMSS(remSec);
    }
    if (st.queue.length > 0) {
        var nextN = Math.max(1, st.queue[0].count || 1);
        if (!gateHasPower(build)) return "[scarlet]Queued x" + nextN + " — Need Power!";
        if (!Units.canCreate(build.team, ancientSovereign)) return "[scarlet]Queued x" + nextN + " — Unit Cap!";
        if (!gateHasResources(build, nextN)) return "[scarlet]Queued x" + nextN + " — Need Items!";
        return "[#f2e878]Starting x" + nextN + "...";
    }
    if (!gateHasPower(build)) return "[scarlet]No Power (60/t)";
    return "[stat]Standby — Ready";
}

function showGateToast(msg) {
    if (!Vars.headless && Vars.ui != null && typeof Vars.ui.showInfoFade === "function") {
        try {
            Vars.ui.showInfoFade(msg);
        } catch (err) {
            // Safe ignore
        }
    }
}

function gateTryStartNext(build) {
    if (build == null || !build.isValid()) return false;
    var st = getGateState(build);
    if (!st || st.charging || st.cooling || st.queue.length === 0) return false;
    if (!gateHasPower(build)) return false;

    var head = st.queue[0];
    if (!head) {
        st.queue.shift();
        return false;
    }
    var n = Math.max(1, Math.min(GATE_MAX_BATCH, head.count || 1));
    if (!gateHasResources(build, n) || !Units.canCreate(build.team, ancientSovereign)) {
        return false;
    }

    st.queue.shift();
    gateConsumeResources(build, n);
    st.charging = true;
    st.releasing = false;
    st.buildProgress = 1;
    st.batchCount = n;
    st.buildingLoop = !!head.loop;
    if (!Vars.headless) {
        playLayeredSfx(build.x, build.y, lanceChargeSfx, 0.70, 0.9, null, 1, 0);
    }
    return true;
}

// Authentic New Horizon Hyper Jump Gate Console — Responsive for BOTH Portrait Mobile & Landscape Desktop!
function openAncientGateConsole(build) {
    if (Vars.headless || build == null || !build.isValid()) return;
    try {
    var dialog = new BaseDialog("Ancient Hyper Jump Gate");
    dialog.addCloseButton();

    var selCount = 1;
    var selLoop = false;
    var portrait = Core.graphics != null && (Core.graphics.getWidth() < 760 || Core.graphics.getWidth() < Core.graphics.getHeight());
    var colW = portrait ? Math.min(350, Math.max(290, Core.graphics.getWidth() - 40)) : 330;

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
                            if (!gateHasPower(build)) return "[scarlet]NO POWER";
                            if (!Units.canCreate(build.team, ancientSovereign)) return "[scarlet]UNIT CAP";
                            var tot = getGateBatchTime(s2.batchCount);
                            var rem = Math.max(0, (tot - s2.buildProgress) / (60 * getGateBuildSpeed(build.team)));
                            return "Sovereign x" + s2.batchCount + (s2.buildingLoop ? " (Loop)" : "") + " - " + formatSecondsMMSS(rem);
                        }),
                        prov(function() {
                            if (!build.isValid()) return Pal.redderDust;
                            return (gateHasPower(build) && Units.canCreate(build.team, ancientSovereign)) ? COL_ANCIENT_GOLD : Pal.redderDust;
                        }),
                        floatp(function() {
                            if (!build.isValid()) return 0;
                            var s2 = getGateState(build);
                            return Mathf.clamp(s2.buildProgress / Math.max(1, getGateBatchTime(s2.batchCount)), 0, 1);
                        })
                    );
                    qList.add(activeBar).growX().height(34).padBottom(4).row();
                } else if (st.cooling) {
                    var coolBar = new Bar(
                        prov(function() {
                            if (!build.isValid()) return "";
                            var s2 = getGateState(build);
                            return (s2.releasing ? "RELEASING... " : "VENTING... ") + Math.ceil((GATE_COOLDOWN_TIME - s2.cooldown) / 60) + "s";
                        }),
                        prov(function() { return Pal.lancerLaser; }),
                        floatp(function() {
                            if (!build.isValid()) return 0;
                            var s2 = getGateState(build);
                            return Mathf.clamp(s2.cooldown / GATE_COOLDOWN_TIME, 0, 1);
                        })
                    );
                    qList.add(coolBar).growX().height(34).padBottom(4).row();
                }

                for (var qi = 0; qi < st.queue.length; qi++) {
                    (function(idx, entry) {
                        qList.table(Tex.button, cons(function(row) {
                            row.left().margin(4);
                            row.image(ancientSovereign.uiIcon).size(24).scaling(Scaling.fit).padRight(6);
                            row.add("[lightgray]Sovereign x" + entry.count + (entry.loop ? " [accent](Loop)" : "")).growX().left();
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
                    qList.add("[lightgray]Queue empty — tap Queue Summon").pad(10);
                }
            };

            rebuildQueueUI();

            // NOTE: Cell.update takes Cons<T>, NOT Runnable!
            qBox.pane(qList).growX().height(portrait ? 140 : 190).update(cons(function(sp) {
                if (!build.isValid()) return;
                var st = getGateState(build);
                var sig = (st.charging ? "1" : "0") + "|" + (st.cooling ? "1" : "0") + "|" + (st.releasing ? "1" : "0") +
                    "|" + st.batchCount + "|" + (st.buildingLoop ? "1" : "0") + "|" + st.queue.length;
                for (var i = 0; i < st.queue.length; i++) {
                    sig += "," + st.queue[i].count + ":" + (st.queue[i].loop ? 1 : 0);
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
            resBox.add("[#f2e878]Core & Gate Stock").left().padBottom(6).row();
            resBox.table(cons(function(grid) {
                for (var i = 0; i < SOVEREIGN_SUMMON_COST.length; i++) {
                    (function(req, idx) {
                        grid.table(cons(function(cell) {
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
                        if (idx % 2 === 1) grid.row();
                    })(SOVEREIGN_SUMMON_COST[i], i);
                }
            })).growX().left();
        })).width(colW);
    };

    var buildControlsSection = function(parent) {
        return parent.table(Tex.pane, cons(function(right) {
            right.top().left().margin(8);

            right.table(cons(function(hdr) {
                hdr.left();
                hdr.image(ancientSovereign.fullIcon).size(62).scaling(Scaling.fit).padRight(10);
                hdr.table(cons(function(info) {
                    info.left();
                    info.add("[#f2e878]" + ancientSovereign.localizedName).left().row();
                    info.label(prov(function() {
                        var bSec = Math.round(getGateBatchTime(selCount) / (60 * getGateBuildSpeed(build.team)));
                        return "[lightgray]Time: [accent]" + bSec + "s (" + formatSecondsMMSS(bSec) + ")";
                    })).left().padTop(3).row();
                    info.add("[lightgray]Power: [accent]60/t | [lightgray]Range: [accent]40 tiles").left().padTop(2).row();
                })).left();
            })).growX().padBottom(8).row();

            // Batch Quantity Controls (x1..x8)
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
                    selCount = Math.min(GATE_MAX_BATCH, selCount + 1);
                })).size(36).padLeft(3).padRight(8);
                batchRow.button("x1", run(function() { selCount = 1; })).size(38, 36).padRight(3);
                batchRow.button("x2", run(function() { selCount = 2; })).size(38, 36).padRight(3);
                batchRow.button("x4", run(function() { selCount = 4; })).size(38, 36);
            })).growX().padBottom(8).row();

            // Action Buttons (fit cleanly in 2x2 grid!)
            var btnW = Math.floor((colW - 28) / 2);
            right.table(cons(function(btns) {
                btns.defaults().height(46).pad(3);

                btns.button("Queue Summon", Icon.play, run(function() {
                    if (!build.isValid()) return;
                    build.configure("enqueue:" + selCount + ":" + (selLoop ? "1" : "0"));
                    if (!gateHasPower(build)) {
                        showGateToast("Queued x" + selCount + " — Connect 60 power/t to start!");
                    } else if (!gateHasResources(build, selCount)) {
                        showGateToast("Queued x" + selCount + " — Waiting for Core/Gate items!");
                    } else if (!Units.canCreate(build.team, ancientSovereign)) {
                        showGateToast("Queued x" + selCount + " — Unit cap reached!");
                    } else {
                        showGateToast("Hyper Warp Lock Engaged: Sovereign x" + selCount);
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
                        showGateToast("Drop Zone reset to Jump Gate");
                    }
                })).width(btnW);
            })).growX().row();

            right.add("[lightgray]How to aim Drop Zone: Close this menu while the gate is selected, then tap any tile within 40 tiles.").padTop(8).wrap().width(colW - 18);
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
        if (Vars.ui != null && typeof Vars.ui.showInfoFade === "function") {
            Vars.ui.showInfoFade("Gate Console Error: " + String(uiErr));
        }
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
                    if (st && st.charging && !Units.canCreate(entity.team, ancientSovereign)) return Pal.redderDust;
                    if (st && st.queue.length > 0 && !st.charging && !gateHasResources(entity, st.queue[0].count)) return Pal.redderDust;
                    return COL_ANCIENT_GOLD;
                }),
                floatp(function() {
                    var st = getGateState(entity);
                    return (st && st.charging) ? Mathf.clamp(st.buildProgress / Math.max(1, getGateBatchTime(st.batchCount)), 0, 1) : 0;
                })
            );
        }));
        this.addBar("warp-cooldown", func(function(entity) {
            return new Bar(
                prov(function() {
                    var st = getGateState(entity);
                    if (!st || !st.cooling) return "Hyper Core: Ready";
                    return (st.releasing ? "Releasing: " : "Venting: ") + Math.ceil((GATE_COOLDOWN_TIME - st.cooldown) / 60) + "s";
                }),
                prov(function() {
                    return Pal.lancerLaser;
                }),
                floatp(function() {
                    var st = getGateState(entity);
                    return (st && st.cooling) ? Mathf.clamp(st.cooldown / GATE_COOLDOWN_TIME, 0, 1) : 0;
                })
            );
        }));
    },

    setStats: function() {
        this.super$setStats();
        this.stats.add(Stat.range, GATE_MAX_RANGE / Vars.tilesize, StatUnit.blocks);
        this.stats.add(Stat.productionTime, SOVEREIGN_SUMMON_TIME / 60, StatUnit.seconds);
    },

    drawPlace: function(x, y, rotation, valid) {
        this.super$drawPlace(x, y, rotation, valid);
        Drawf.dashCircle(x * Vars.tilesize + this.offset, y * Vars.tilesize + this.offset, GATE_MAX_RANGE, Pal.placing);
    }
});

ancientJumpGate.size = 8;
ancientJumpGate.health = 80000;
ancientJumpGate.armor = 20;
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
ancientJumpGate.itemCapacity = 10000;
ancientJumpGate.clipSize = 540;
ancientJumpGate.category = Category.units;
ancientJumpGate.buildVisibility = BuildVisibility.shown;
ancientJumpGate.alwaysUnlocked = true;
ancientJumpGate.envEnabled = Env.any;
ancientJumpGate.consumePowerCond(60, boolf(function(b) {
    return gateIsConsuming(b);
}));
ancientJumpGate.requirements = ItemStack.with(
    Items.copper, 4000,
    Items.lead, 3500,
    Items.silicon, 4000,
    Items.titanium, 3200,
    Items.thorium, 2800,
    Items.plastanium, 2200,
    Items.phaseFabric, 1800,
    Items.surgeAlloy, 2400
);

// Multiplayer-safe String & Point2 config handlers (never unboxed by Rhino!)
ancientJumpGate.config(java.lang.Class.forName("java.lang.String"), new Cons2({ get: function(tile, action) {
    if (tile == null || action == null) return;
    var cmd = String(action);
    var st = getGateState(tile);
    if (!st) return;

    if (cmd === "summon") {
        // Legacy/quick single summon shortcut
        st.queue.push({ count: 1, loop: false });
        gateTryStartNext(tile);
    } else if (cmd.indexOf("enqueue:") === 0) {
        var parts = cmd.split(":");
        var cnt = Math.max(1, Math.min(GATE_MAX_BATCH, parseInt(parts[1], 10) || 1));
        var lp = parts[2] === "1";
        if (st.queue.length < 16) {
            st.queue.push({ count: cnt, loop: lp });
        }
        gateTryStartNext(tile);
    } else if (cmd === "cancel") {
        if (st.charging) {
            var tot = Math.max(1, getGateBatchTime(st.batchCount));
            var remainFrac = Mathf.clamp((tot - st.buildProgress) / tot, 0, 1);
            gateRefundResources(tile, st.batchCount, remainFrac);
            st.charging = false;
            st.releasing = false;
            st.buildProgress = 0;
            st.buildingLoop = false;
            st.cooling = true;
            st.cooldown = 0;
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

ancientJumpGate.config(java.lang.Class.forName("arc.math.geom.Point2"), new Cons2({ get: function(tile, pt) {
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

function getGateDropPos(build) {
    var st = getGateState(build);
    if (st && st.linkX >= 0 && st.linkY >= 0) {
        return Tmp.v6.set(st.linkX, st.linkY);
    }
    return Tmp.v6.set(build.x, build.y);
}

ancientJumpGate.buildType = function() {
    return extend(Building, {
        acceptItem: function(source, item) {
            for (var i = 0; i < SOVEREIGN_SUMMON_COST.length; i++) {
                if (SOVEREIGN_SUMMON_COST[i].item === item) {
                    return this.items.get(item) < this.getMaximumAccepted(item);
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
            if (Mathf.dst(this.x, this.y, x, y) <= GATE_MAX_RANGE) {
                var tx = World.toTile(x);
                var ty = World.toTile(y);
                this.configure(new Point2(tx, ty));
                return false;
            }
            return true;
        },

        onConfigureBuildTapped: function(other) {
            if (other === this) {
                openAncientGateConsole(this);
                return false;
            }
            if (other != null && Mathf.dst(this.x, this.y, other.x, other.y) <= GATE_MAX_RANGE) {
                this.configure(new Point2(other.tileX(), other.tileY()));
                return false;
            }
            return true;
        },

        buildConfiguration: function(table) {
            var self = this;
            table.button(Icon.units, Styles.cleari, run(function() {
                openAncientGateConsole(self);
            })).size(48).tooltip("Open Hyper Jump Gate Console");

            table.button(Icon.play, Styles.cleari, run(function() {
                self.configure("enqueue:1:0");
                if (!gateHasPower(self)) {
                    showGateToast("Queued x1 — Connect 60 power/t to start!");
                } else if (!gateHasResources(self, 1)) {
                    showGateToast("Queued x1 — Need items in Core or Gate!");
                } else if (!Units.canCreate(self.team, ancientSovereign)) {
                    showGateToast("Queued x1 — Unit cap reached!");
                } else {
                    showGateToast("Hyper Warp Lock Engaged: Sovereign x1");
                }
            })).size(48).tooltip("Quick-Queue x1 Ancient Sovereign");

            table.button(Icon.cancel, Styles.cleari, run(function() {
                self.configure("cancel");
                showGateToast("Summon canceled — remaining resources refunded");
            })).size(48).tooltip("Cancel Active Summon (Refund)").disabled(boolf(function(b) {
                var st = getGateState(self);
                return !st || !st.charging;
            }));
        },

        updateTile: function() {
            var st = getGateState(this);
            if (!st) return;
            var dt = this.delta();
            var powOk = gateHasPower(this);
            var activeEff = this.power != null ? Math.max(this.efficiency, this.power.status) : this.efficiency;

            // Smooth Hyper Jump Gate warmup physics (warms up immediately whenever powered so animations always shine!)
            if (powOk) {
                st.warmup = Mathf.equal(st.warmup, 1, 0.002) ? 1 : Mathf.lerpDelta(st.warmup, 1, 0.02);
            } else {
                st.warmup = Mathf.equal(st.warmup, 0, 0.002) ? 0 : Mathf.lerpDelta(st.warmup, 0, 0.03);
            }

            st.totalProgress += (activeEff + st.warmup * (st.charging ? 1.85 : 0.72)) * dt;

            // Active Hyper Warp Charge Sequence (1000s * sqrt(batchCount))
            if (!st.cooling && st.charging && powOk && Units.canCreate(this.team, ancientSovereign)) {
                var totTime = getGateBatchTime(st.batchCount);
                st.buildProgress += Math.max(0.1, activeEff) * getGateBuildSpeed(this.team) * dt * Math.max(0.25, st.warmup);

                if (!Vars.headless && st.warmup > 0.4) {
                    st.sparkTimer += dt;
                    if (st.sparkTimer >= 14) {
                        st.sparkTimer = 0;
                        gateDataSparkFx.at(this.x, this.y, 0, Mathf.chance(0.55) ? COL_ANCIENT_GOLD : COL_VOID_BRIGHT);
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
                        gateReleaseFx.at(this.x, this.y, 128, COL_ANCIENT_GOLD);
                        Effect.shake(12, 30, this.x, this.y);
                        playLayeredSfx(this.x, this.y, voidPulseSfx, 1.02, 1.05, null, 1, 0);
                    }

                    // Launch staggered Hyperspace Arrival Beacons spread around drop zone (NH spawnRange = 96 wu!)
                    for (var bi = 0; bi < count; bi++) {
                        var px = baseX;
                        var py = baseY;
                        if (count > 1) {
                            var spreadAng = heading + (bi * (360 / count)) + Mathf.range(18);
                            var spreadDst = Math.min(GATE_SPAWN_RANGE * 0.85, 36 + bi * 14);
                            px = Mathf.clamp(baseX + Angles.trnsx(spreadAng, spreadDst), 0, Vars.world.unitWidth());
                            py = Mathf.clamp(baseY + Angles.trnsy(spreadAng, spreadDst), 0, Vars.world.unitHeight());
                        }
                        spawnGateBeacon(this, this.team, px, py, heading, st.commandPos, GATE_SPAWNER_DELAY + bi * GATE_BATCH_STAGGER);
                    }

                    var wasLoop = st.buildingLoop;
                    var loopCount = count;

                    st.charging = false;
                    st.buildProgress = 0;
                    st.buildingLoop = false;
                    st.cooling = true;
                    st.releasing = true;
                    st.cooldown = 0;

                    // NH JumpGate loop behavior: re-insert looped batch at front of queue!
                    if (wasLoop) {
                        st.queue.unshift({ count: loopCount, loop: true });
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
                st.cooldown += Math.max(0.35, st.warmup) * dt;
                if (st.cooldown >= GATE_COOLDOWN_TIME) {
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
                gateTryStartNext(this);
            }
        },

        draw: function() {
            this.super$draw();
            var st = getGateState(this);
            if (!st) return;

            var warm = st.warmup;
            var totTime = Math.max(1, getGateBatchTime(st.batchCount));
            var prog = st.charging ? Mathf.clamp(st.buildProgress / totTime, 0, 1) : 0;
            var rot = st.totalProgress;
            var t = Time.time;

            if (warm > 0.02) {
                var heatReg = Core.atlas.find("scaling-turret-ancient-jump-gate-heat");
                if (heatReg != null && heatReg.found()) {
                    Draw.blend(Blending.additive);
                    var hCol = st.cooling ? Pal.lancerLaser : (st.charging ? COL_ANCIENT_GOLD : COL_VOID_BRIGHT);
                    Draw.color(hCol, warm * (st.charging ? (0.45 + 0.55 * prog) : 0.36));
                    Draw.rect(heatReg, this.x, this.y);
                    Draw.blend();
                }
            }

            if (warm <= 0.02) {
                Draw.reset();
                return;
            }

            var mainCol = st.cooling ? Pal.lancerLaser
                : (st.charging && !Units.canCreate(this.team, ancientSovereign)
                    ? Tmp.c1.set(COL_ANCIENT_GOLD).lerp(Pal.ammo, Mathf.absin(t, 8, 0.45) + 0.15)
                    : COL_ANCIENT_GOLD);

            var sizeWu = this.block.size * Vars.tilesize; // 64 wu (8x8!)
            var halfWu = sizeWu * 0.5;                    // 32 wu
            var sizeScl = this.block.size / 5.0;          // 1.6x exact NH Hyper scale!
            var circleR = sizeWu / 1.15;                  // ~55.7 wu

            Draw.z(Layer.bullet);

            // 1) Colossal Central Singularity Pit Glow + Growing Black Hole
            var pitRad = (6.0 + prog * 14.5 + Mathf.absin(t, 3.5, 1.8)) * warm;
            Draw.blend(Blending.additive);
            Tmp.c2.set(st.charging ? COL_ANCIENT_GOLD : COL_VOID_BRIGHT);
            Tmp.c2.a = (0.36 + 0.46 * prog) * warm;
            Fill.light(this.x, this.y, Lines.circleVertices(pitRad * 2.5), pitRad * 2.5, Tmp.c2, Color.clear);
            Draw.blend();
            if (st.charging) {
                Draw.color(COL_ANCIENT_GOLD, 0.92 * warm);
                Fill.circle(this.x, this.y, pitRad);
                Draw.color(Color.white, 0.95 * warm);
                Fill.circle(this.x, this.y, pitRad * 0.74);
                Draw.color(Color.black);
                Fill.circle(this.x, this.y, pitRad * 0.56);
            }

            // 2) Counter-Rotating NH Hyper Geometric Warp Squares
            Draw.color(mainCol, 0.9 * warm);
            Lines.stroke(2.0 * sizeScl * warm);
            Lines.square(this.x, this.y, sizeWu / 2.5, -rot * 0.72);
            Lines.square(this.x, this.y, halfWu, rot * 0.72);

            // 3) 4 Orbiting Directional Arrows + 4 Breathing Cardinal Lock-On Pointers (scaled 1.6x for 8x8 Hyper Gate!)
            var sin = Mathf.absin(rot, 16, 8.0 * sizeScl);
            var signSize = (0.76 + Mathf.absin(rot + 8, 8, 0.16)) * sizeScl * warm;
            for (var i = 0; i < 4; i++) {
                var baseA = i * 90;
                var orbitA = baseA + rot * 0.72;
                var ax = this.x + Angles.trnsx(orbitA, -(halfWu + 8.0 * sizeScl));
                var ay = this.y + Angles.trnsy(orbitA, -(halfWu + 8.0 * sizeScl));
                drawNhArrow(ax, ay, orbitA + 90, 0.88 * sizeScl * warm, mainCol, 0.9 * warm);

                var pDist = circleR + 10.0 * sizeScl + sin;
                var px = this.x + Angles.trnsx(baseA, -pDist);
                var py = this.y + Angles.trnsy(baseA, -pDist);
                drawNhPointer(px, py, baseA, signSize * 0.82, st.charging ? COL_VOID_BRIGHT : mainCol, 0.92 * warm);
            }

            // 4) Charging-Only NH Diagonal Inward Chevron Streams + Live Circular Progress Arc!
            if (st.charging) {
                for (var l = 0; l < 4; l++) {
                    var diagAng = 45 + 90 * l;
                    for (var c = 0; c < 4; c++) {
                        var dist = (4 - c) * 16.0 * sizeScl;
                        var f = (100 - (((rot * 1.4 - 25 * c) % 100) + 100) % 100) / 100;
                        var cx = this.x + Angles.trnsx(diagAng, -dist);
                        var cy = this.y + Angles.trnsy(diagAng, -dist);
                        drawNhArrow(cx, cy, diagAng, 0.88 * sizeScl * f * warm, c % 2 === 0 ? COL_ANCIENT_GOLD : COL_VOID_BRIGHT, 0.88 * f * warm);
                    }
                }
                drawCirclePercent(this.x, this.y, circleR, prog, 90, mainCol, 3.4 * warm);
            } else if (st.cooling) {
                var coolProg = 1.0 - Mathf.clamp(st.cooldown / GATE_COOLDOWN_TIME, 0, 1);
                drawCirclePercent(this.x, this.y, circleR, coolProg, 90, Pal.lancerLaser, 3.0 * warm);
            }

            Drawf.light(this.x, this.y, sizeWu * 4.0 * warm, mainCol, 0.9);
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
            return 2;
        },

        write: function(write) {
            this.super$write(write);
            var st = getGateState(this);
            write.bool(st.charging);
            write.f(st.buildProgress);
            write.f(st.warmup);
            write.bool(st.cooling);
            write.bool(st.releasing);
            write.f(st.cooldown);
            write.i(st.batchCount);
            write.bool(st.buildingLoop);
            write.i(st.queue.length);
            for (var i = 0; i < st.queue.length; i++) {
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
            if (revision >= 2) {
                st.charging = read.bool();
                st.buildProgress = read.f();
                st.warmup = read.f();
                st.cooling = read.bool();
                st.releasing = read.bool();
                st.cooldown = read.f();
                st.batchCount = Math.max(1, read.i());
                st.buildingLoop = read.bool();
                st.queue.length = 0;
                var qLen = read.i();
                for (var i = 0; i < qLen; i++) {
                    st.queue.push({ count: Math.max(1, read.i()), loop: read.bool() });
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
                st.buildProgress = read.f();
                st.warmup = read.f();
                st.cooling = read.bool();
                st.releasing = false;
                st.cooldown = read.f();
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
        }
    });
};

