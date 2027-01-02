// Apex Reaper v2.25.4 - Balanced Endgame Scaling Turret, Ancient Sovereign & Hyper Ancient Jump Gate Mod (Mindustry v7 & v8)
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
var lanceChargeSfx = loadModSound("sovereign-lance-charge", ["ancient-lance-charge", "lasercharge", "lasercharge2", "chargeCorvus", "chargeLancer"]);
var lanceSfx       = loadModSound("sovereign-lance-fire",   ["ancient-lance-fire", "shootForeshadow", "railgun", "shootSmite", "shootLancer", "laser"]);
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

// 7 Curated CC0 Ancient Beacon Sound Effects (Derelict & Powered ambient loops + spatial one-shots)
var beaconDerelictLoopSfx  = loadModSound("beacon-derelict-loop",  ["loopHum", "hum", "wind"]);
var beaconDerelictSparkSfx = loadModSound("beacon-derelict-spark", ["spark", "shock", "shootArc"]);
var beaconDerelictPulseSfx = loadModSound("beacon-derelict-pulse", ["explosionDull", "dullExplosion", "hum"]);
var beaconPoweredLoopSfx   = loadModSound("beacon-powered-loop",   ["loopFlux", "loopHum", "flux", "hum"]);
var beaconPoweredPingSfx   = loadModSound("beacon-powered-ping",   ["message", "respawn", "lasercharge"]);
var beaconPoweredArcSfx    = loadModSound("beacon-powered-arc",    ["spark", "shock", "shootArc"]);
var beaconAwakenSfx        = loadModSound("beacon-awaken",         ["lasercharge", "respawn", "corexplode"]);

// 5 Curated CC0 Ancient Sovereign Soundscape & Secret Awakening Event SFX
var sovereignGravHumSfx      = loadModSound("sovereign-grav-hum",      ["loopHum", "hum"]);
var sovereignLanceChargeSfx  = lanceChargeSfx;
var sovereignLanceFireSfx    = lanceSfx;
var sovereignRogueAlarmSfx   = loadModSound("sovereign-rogue-alarm",   ["corexplode", "lasercharge", "warning"]);
var sovereignSalvageChimeSfx = loadModSound("sovereign-salvage-chime", ["respawn", "message", "lasercharge"]);

// Tracks hostile Rogue Corrupted Sovereign defense-test bosses spawned by Secret Awakening Events
var rogueSovereignMap = {};
function isRogueSovereign(unit) {
    return unit != null && !!rogueSovereignMap[String(unit.id)];
}

function playBeaconSfx(sfx, x, y, pitch, vol, maxDist) {
    if (Vars.headless || sfx == null || sfx === Sounds.none) return;
    if (Vars.state != null && Vars.state.isPaused()) return;
    if (Core.camera != null && Core.camera.position != null && maxDist > 0) {
        if (Mathf.dst(Core.camera.position.x, Core.camera.position.y, x, y) > maxDist) return;
    }
    try {
        sfx.at(x, y, pitch || 1.0, vol || 0.3);
    } catch (err) {
        // Safe ignore
    }
}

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

var SOVEREIGN_BASE_HP = 750000;
var SOVEREIGN_BASE_ARMOR = 160;
var SOVEREIGN_BASE_SHIELD = 320000;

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

var reaperVoidTickEffect = voidTickEffect;
var reaperVoidPulseEffect = voidPulseEffect;

// Dedicated Apex Reaper turret Execute VFX (void-magenta / crimson hex implosion — distinct from Sovereign's Ancient Gold celestial execute)
var reaperExecuteEffect = new Effect(38, 260, cons(function(e) {
    var fin = e.fin();
    var fout = e.fout();
    var finOut = e.fin(Interp.pow2Out);
    var rad = Math.max(22, Math.min(72, (e.rotation > 8 ? e.rotation * 1.15 : 28)));
    Draw.z(Layer.effect);
    Draw.color(COL_CRIMSON, COL_VOID_BRIGHT, fin);
    Lines.stroke(3.6 * fout);
    Lines.circle(e.x, e.y, 4 + finOut * rad * 1.35);
    Draw.color(COL_VOID_BRIGHT, Color.white, fout * 0.5);
    Lines.stroke(2.2 * fout);
    Lines.poly(e.x, e.y, 6, rad * (1.25 - finOut * 0.65), finOut * 90);
    Draw.color(Color.black, fout * 0.75);
    Fill.circle(e.x, e.y, rad * 0.28 * fout);
    Draw.color(Color.white, COL_CRIMSON, fin);
    Angles.randLenVectors(e.id, 10, 4 + finOut * rad * 1.45, new Floatc2({
        get: function(x, y) {
            Lines.stroke(2.0 * fout);
            Lines.lineAngle(e.x + x, e.y + y, Mathf.angle(x, y), 3 + fout * 10);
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
            if (isSovereignUnit(sourceBuild)) {
                executeEffect.at(bx, by, bSize);
                Effect.shake(Math.min(10, 5 + bSize * 0.06), 18, bx, by);
            } else {
                reaperExecuteEffect.at(bx, by, bSize);
                Effect.shake(Math.min(5, 2.5 + bSize * 0.03), 10, bx, by);
            }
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
            if (isSovereignUnit(sourceBuild)) {
                executeEffect.at(ux, uy, uSize);
                Effect.shake(Math.min(18, 9 + uSize * 0.06), 30, ux, uy);
            } else {
                reaperExecuteEffect.at(ux, uy, uSize);
                Effect.shake(Math.min(7, 3.5 + uSize * 0.03), 14, ux, uy);
            }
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
                var dotFromSov = isSovereignUnit(dot.sourceBuild);
                (dotFromSov ? voidTickEffect : reaperVoidTickEffect).at(unit.x + Tmp.v1.x, unit.y + Tmp.v1.y);
            }
            dot.pulseTimer = (dot.pulseTimer || 0) + dt;
            var pulseInterval = Math.max(16, 36 - dot.stacks * 2);
            if (dot.pulseTimer >= pulseInterval) {
                dot.pulseTimer = 0;
                (isSovereignUnit(dot.sourceBuild) ? voidPulseEffect : reaperVoidPulseEffect).at(unit.x, unit.y, unit.type.hitSize);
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
            var bFromSov = isSovereignUnit(bdot2.sourceBuild);
            if (Mathf.chanceDelta(0.18 + bdot2.stacks * 0.03)) {
                Tmp.v1.rnd(Mathf.range(bSz * 0.55));
                (bFromSov ? voidTickEffect : reaperVoidTickEffect).at(bld.x + Tmp.v1.x, bld.y + Tmp.v1.y);
            }
            bdot2.pulseTimer = (bdot2.pulseTimer || 0) + dt;
            var bPulseInt = Math.max(20, 40 - bdot2.stacks * 2);
            if (bdot2.pulseTimer >= bPulseInt) {
                bdot2.pulseTimer = 0;
                (bFromSov ? voidPulseEffect : reaperVoidPulseEffect).at(bld.x, bld.y, bSz);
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

                // Special On-Hit Animation (Sovereign only): Void Dimension-Slash tearing right across the struck enemy!
                if (fromSov && !Vars.headless && canPlayVfx("slash", 3)) {
                    var slashRad = Math.max(22, Math.min(125, (unit.hitSize || 20) * 0.68));
                    voidSlashHitFx.at(unit.x, unit.y, b != null ? b.rotation() : 0, COL_VOID_BRIGHT, { rad: slashRad });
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

            if (fromSov && !Vars.headless && canPlayVfx("slash", 3)) {
                var slashRad = Math.max(20, Math.min(100, getBuildSize(build) * 0.78));
                voidSlashHitFx.at(build.x, build.y, b.rotation(), COL_VOID_BRIGHT, { rad: slashRad });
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
                    var dRot = unit.rotation - st.lastSovRot;
                    while (dRot > 180) dRot -= 360;
                    while (dRot < -180) dRot += 360;
                    st.sovAngVel = Mathf.lerp(st.sovAngVel || 0, dRot, 0.28);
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

// --- 3. Ancient Sovereign Autonomous Escort Bay (Relativistic Hyperjump Deployment — 2 Wardens + 2 Relic Menders!) ---
var sovereignEscortTimers = {};
var pendingEscortJumps = [];
var _escortJumpSeq = 1;
Events.on(ResetEvent, cons(function() {
    sovereignEscortTimers = {};
    pendingEscortJumps = [];
    menderShieldPulse._next = {};
}));

function countPendingEscortJumps(carrier, uType) {
    var cnt = 0;
    for (var i = 0; i < pendingEscortJumps.length; i++) {
        var jp = pendingEscortJumps[i];
        if (jp && jp.carrier === carrier && jp.unitType === uType) cnt++;
    }
    return cnt;
}

function queueEscortHyperjump(carrier, uType, offX, offY, col) {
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
        time: 0,
        duration: 72, // 1.2s subspace slip-corridor + relativistic ghost streak-in!
        seed: (_escortJumpSeq++) * 37
    };
    pendingEscortJumps.push(jp);
    if (!Vars.headless) {
        var pitch = (uType === relicMender) ? 1.62 : 1.44;
        playBeaconSfx(sovereignLanceChargeSfx, tx, ty, pitch, 0.24, 640);
    }
}

Events.run(Trigger.update, function() {
    if (!Vars.state.isPlaying() || pendingEscortJumps.length === 0) return;
    var dt = Time.delta;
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
    if (Vars.headless || !Vars.state.isPlaying() || pendingEscortJumps.length === 0) return;
    for (var i = 0; i < pendingEscortJumps.length; i++) {
        var jp = pendingEscortJumps[i];
        if (!jp) continue;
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
            rec = { wardenTimer: 60 * 14, menderTimer: 60 * 8 };
            sovereignEscortTimers[k] = rec;
        }
        var dt = Time.delta;
        rec.wardenTimer -= dt;
        rec.menderTimer -= dt;

        if (rec.wardenTimer <= 0) {
            rec.wardenTimer = 60 * 36;
            if (Units.canCreate(unit.team, ancientWarden)) {
                var nearW = countPendingEscortJumps(unit, ancientWarden);
                Units.nearby(unit.team, unit.x, unit.y, 480, cons(function(u) {
                    if (u != null && !u.dead && u.type === ancientWarden) nearW++;
                }));
                if (nearW < 2) {
                    var side = nearW % 2 === 0 ? -1 : 1;
                    queueEscortHyperjump(unit, ancientWarden, side * 112, -52, COL_ANCIENT_GOLD);
                }
            }
        }

        if (rec.menderTimer <= 0) {
            rec.menderTimer = 60 * 26;
            if (Units.canCreate(unit.team, relicMender)) {
                var nearM = countPendingEscortJumps(unit, relicMender);
                Units.nearby(unit.team, unit.x, unit.y, 380, cons(function(u) {
                    if (u != null && !u.dead && u.type === relicMender) nearM++;
                }));
                if (nearM < 2) {
                    var mSide = nearM % 2 === 0 ? -1 : 1;
                    queueEscortHyperjump(unit, relicMender, mSide * 64, -150, COL_MENDER_MINT);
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

// ============================================================================
// ANCIENT SOVEREIGN — 3-CHANNEL HYBRID VOID D.O.T. + DESPONDENCY COUNTER
// Replaces the older appended Create-counter override.
// ============================================================================

SOVEREIGN_BASE_HP = 750000;
SOVEREIGN_BASE_ARMOR = 160;
SOVEREIGN_BASE_SHIELD = 320000;

ancientSovereign.health = SOVEREIGN_BASE_HP;
ancientSovereign.armor = SOVEREIGN_BASE_ARMOR;
ancientSovereign.range = 760;
ancientSovereign.speed = 0.38;
ancientSovereign.rotateSpeed = 0.38;

ancientShield.max = SOVEREIGN_BASE_SHIELD;
ancientShield.regen = 220;
ancientShield.cooldown = 60 * 7;

dorsalReaperWeapon.reload = 26;
shipReaperBullet.damage = 1150;
shipReaperBulletVisual.damage = 1150;
solarLanceBullet.damage = 2800;
solarLanceBullet.lifetime = 54;
prowSpinalBullet.damage = 4800;
prowSpinalBullet.lifetime = 54;
ionDisruptorBeam.damage = 950;
ionDisruptorBeam.length = 740;
chronoSwarmMissile.damage = 650;
chronoSwarmMissile.splashDamage = 320;
chronoSwarmMissile.homingRange = 720;
chronoSwarmMissile.lifetime = 95;
sovereignSlashHitterBullet.damage = 6200;
sovereignSlashHitterBullet.splashDamage = 2200;

aegisPrismPD.reload = 4.0;
pdBullet.damage = 1800;
pdBullet.maxRange = 380;
sternDisruptorWeapon.reload = 38;

var sovereignAntiRegen = {};
var sovereignGuardState = {};
var sovereignExecStrikes = {};
var reflectedClassCache = {};
var sovereignHarmfulStatuses = [];
var sovereignLastCombat = {};
var inVoidDotCall = false;
var desSpearUnitFieldCache = {};

Events.on(ResetEvent, cons(function() {
    clearMap(sovereignAntiRegen);
    clearMap(sovereignGuardState);
    clearMap(sovereignExecStrikes);
    clearMap(sovereignLastCombat);
}));

Events.on(UnitDestroyEvent, cons(function(ev) {
    if (ev != null && ev.unit != null) {
        var uid = String(ev.unit.id);
        delete sovereignAntiRegen[uid];
        delete sovereignGuardState[uid];
        delete sovereignExecStrikes[uid];
        delete sovereignLastCombat[uid];
    }
}));

function stripColorSafe(str) {
    var s = String(str || "");
    if (typeof Strings !== "undefined" && typeof Strings.stripColors === "function") {
        return String(Strings.stripColors(s));
    }
    return s;
}

function isXiaoChenUnit(unit) {
    if (unit == null || unit.type == null) return false;
    var loc = stripColorSafe(unit.type.localizedName).toLowerCase();
    var raw = stripColorSafe(unit.type.name).toLowerCase();
    return loc.indexOf("消沉") !== -1 || raw.indexOf("消沉") !== -1 ||
        loc.indexOf("xiaochen") !== -1 || raw.indexOf("xiaochen") !== -1;
}

function isModdedBossUnit(unit) {
    if (unit == null || unit.type == null) return false;
    if (isXiaoChenUnit(unit)) return true;
    var isModded = false;
    try { isModded = unit.type.minfo != null && unit.type.minfo.mod != null; } catch (e) {}
    return (unit.maxHealth || 0) >= 80000 || (isModded && (unit.type.health || 0) >= 20000);
}

function rebuildGodslayerImmunities() {
    sovereignHarmfulStatuses.length = 0;
    if (ancientSovereign == null || ancientSovereign.immunities == null) return;
    Vars.content.statusEffects().each(cons(function(st) {
        if (st == null || st === StatusEffects.overclock || st === StatusEffects.overdrive) return;
        var isModStatus = st.minfo != null && st.minfo.mod != null;
        var harmful = st.disarm || st.damage > 0 ||
            (st.healthMultiplier * st.reloadMultiplier * st.buildSpeedMultiplier * st.speedMultiplier < 1.0);
        var neutralModDebuff = isModStatus && st.healthMultiplier <= 1.0 && st.speedMultiplier <= 1.0 &&
            st.reloadMultiplier <= 1.0 && st.damageMultiplier <= 1.0;
        if (harmful || neutralModDebuff) {
            ancientSovereign.immunities.add(st);
            sovereignHarmfulStatuses.push(st);
        }
    }));
}
rebuildGodslayerImmunities();
Events.on(ContentInitEvent, cons(function() { rebuildGodslayerImmunities(); }));

// Reflection scanner for custom boss HP/shield/invulnerability fields.
function getModdedDefenseFields(obj) {
    if (obj == null) return null;
    var clsName;
    try { clsName = String(obj.getClass().getName()); } catch (e) { return null; }
    if (Object.prototype.hasOwnProperty.call(reflectedClassCache, clsName)) return reflectedClassCache[clsName];
    var entry = { hpFields: [], shieldFields: [], invulnFields: [] };
    try {
        var Modifier = java.lang.reflect.Modifier;
        var cls = obj.getClass();
        while (cls != null) {
            var cname = String(cls.getName());
            if (cname.indexOf("mindustry.gen.") === 0 || cname.indexOf("mindustry.entities.abilities.") === 0 || cname.indexOf("java.") === 0) break;
            var fields = cls.getDeclaredFields();
            for (var i = 0; i < fields.length; i++) {
                var f = fields[i];
                var mods = f.getModifiers();
                if (Modifier.isStatic(mods) || Modifier.isFinal(mods)) continue;
                var tName = String(f.getType().getName());
                var fName = String(f.getName()).toLowerCase();
                var isNum = tName === "float" || tName === "double" || tName === "int";
                var isBool = tName === "boolean";
                if (!isNum && !isBool) continue;
                var skip = fName.indexOf("max") !== -1 || fName.indexOf("base") !== -1 ||
                    fName.indexOf("init") !== -1 || fName.indexOf("mult") !== -1 ||
                    fName.indexOf("ratio") !== -1 || fName.indexOf("scale") !== -1 ||
                    fName.indexOf("color") !== -1 || fName.indexOf("alpha") !== -1 ||
                    fName.indexOf("radius") !== -1 || fName.indexOf("width") !== -1 ||
                    fName.indexOf("regen") !== -1 || fName.indexOf("angle") !== -1;
                var inv = fName.indexOf("invinc") !== -1 || fName.indexOf("invuln") !== -1 ||
                    fName.indexOf("immun") !== -1 || fName.indexOf("god") !== -1 ||
                    fName.indexOf("unhittable") !== -1 || fName.indexOf("nodamage") !== -1;
                var hp = !skip && isNum && (fName.indexOf("health") !== -1 || fName.indexOf("hp") !== -1 ||
                    fName.indexOf("life") !== -1 || fName.indexOf("vital") !== -1 || fName.indexOf("blood") !== -1);
                var shield = !skip && isNum && (fName.indexOf("shield") !== -1 || fName.indexOf("barrier") !== -1 ||
                    fName.indexOf("aegis") !== -1 || fName.indexOf("absorb") !== -1);
                if (inv || hp || shield) {
                    try {
                        f.setAccessible(true);
                        var meta = { field: f, type: tName };
                        if (inv) entry.invulnFields.push(meta);
                        else if (hp) entry.hpFields.push(meta);
                        else if (shield) entry.shieldFields.push(meta);
                    } catch (accessErr) {}
                }
            }
            cls = cls.getSuperclass();
        }
    } catch (scanErr) {}
    reflectedClassCache[clsName] = entry;
    return entry;
}

function readReflectedNumber(obj, meta) {
    try {
        if (meta.type === "float") return meta.field.getFloat(obj);
        if (meta.type === "double") return meta.field.getDouble(obj);
        if (meta.type === "int") return meta.field.getInt(obj);
    } catch (e) {}
    return NaN;
}

function erodeReflectedObject(obj, dmgAmount, hpFracCut, shieldFracCut, forceZero) {
    if (obj == null) return;
    var entry = getModdedDefenseFields(obj);
    if (entry == null) return;
    for (var i = 0; i < entry.invulnFields.length; i++) {
        var iv = entry.invulnFields[i];
        try {
            if (iv.type === "boolean") iv.field.setBoolean(obj, false);
            else if (iv.type === "float") iv.field.setFloat(obj, 0);
            else if (iv.type === "double") iv.field.setDouble(obj, 0);
            else if (iv.type === "int") iv.field.setInt(obj, 0);
        } catch (e1) {}
    }
    for (var j = 0; j < entry.hpFields.length; j++) {
        var hf = entry.hpFields[j];
        try {
            var cur = readReflectedNumber(obj, hf);
            if (cur > 0 && isFinite(cur)) {
                var cut = forceZero ? cur : Math.max(dmgAmount, cur * hpFracCut);
                var next = Math.max(0, cur - cut);
                if (hf.type === "float") hf.field.setFloat(obj, next);
                else if (hf.type === "double") hf.field.setDouble(obj, next);
                else if (hf.type === "int") hf.field.setInt(obj, Math.floor(next));
            }
        } catch (e2) {}
    }
    for (var k = 0; k < entry.shieldFields.length; k++) {
        var sf = entry.shieldFields[k];
        try {
            var scur = readReflectedNumber(obj, sf);
            if (scur > 0 && isFinite(scur)) {
                var scut = forceZero ? scur : Math.max(dmgAmount * 1.5, scur * shieldFracCut);
                var snext = Math.max(0, scur - scut);
                if (sf.type === "float") sf.field.setFloat(obj, snext);
                else if (sf.type === "double") sf.field.setDouble(obj, snext);
                else if (sf.type === "int") sf.field.setInt(obj, Math.floor(snext));
            }
        } catch (e3) {}
    }
}

function reflectedHpValue(unit) {
    var entry = getModdedDefenseFields(unit);
    if (entry == null || entry.hpFields.length === 0) return unit != null ? unit.health : 0;
    var lowest = Number.POSITIVE_INFINITY;
    for (var i = 0; i < entry.hpFields.length; i++) {
        var v = readReflectedNumber(unit, entry.hpFields[i]);
        if (v >= 0 && isFinite(v) && v < lowest) lowest = v;
    }
    return lowest === Number.POSITIVE_INFINITY ? unit.health : Math.min(unit.health, lowest);
}

function erodeDespondencyProtectedHp(unit, dmgAmount, hpFracCut, forceZero) {
    if (unit == null) return;
    try {
        var cname = String(unit.getClass().getName());
        if (cname.indexOf("flame.unit.DespondencyUnit") === -1) return;
        var cls = unit.getClass();
        while (cls != null) {
            try {
                var f = cls.getDeclaredField("trueHealth");
                f.setAccessible(true);
                var cur = f.getFloat(unit);
                if (cur > 0 && isFinite(cur)) {
                    var cut = forceZero ? cur : Math.max(dmgAmount, cur * hpFracCut);
                    f.setFloat(unit, Math.max(0, cur - cut));
                }
                return;
            } catch (inner) { cls = cls.getSuperclass(); }
        }
    } catch (e) {}
}

function erodeCustomBossInternals(unit, dmgAmount, hpFracCut, shieldFracCut, forceZero) {
    if (unit == null) return;
    erodeReflectedObject(unit, dmgAmount, hpFracCut, shieldFracCut, forceZero);
    erodeDespondencyProtectedHp(unit, dmgAmount, hpFracCut, forceZero);
    try {
        if (unit.abilities != null) {
            for (var i = 0; i < unit.abilities.length; i++) {
                var ab = unit.abilities[i];
                if (ab == null) continue;
                erodeReflectedObject(ab, dmgAmount, hpFracCut, shieldFracCut, forceZero);
                if (typeof ab.data === "number" && ab.data > 0) {
                    var cut = forceZero ? ab.data : Math.max(dmgAmount * 1.5, ab.data * shieldFracCut);
                    ab.data = Math.max(0, ab.data - cut);
                }
            }
        }
    } catch (abErr) {}
}

function stripBossDefenses(unit) {
    if (unit == null || unit.dead) return;
    try {
        if (StatusEffects.invincible != null && unit.hasEffect(StatusEffects.invincible)) unit.unapply(StatusEffects.invincible);
    } catch (e) {}
    try { if (unit.type != null && unit.type.killable === false) unit.type.killable = true; } catch (e2) {}
}

function lockEnemyRatchet(unit, newHp, newShield, isHardTarget) {
    if (unit == null || unit.dead) return null;
    var key = String(unit.id);
    var rec = sovereignAntiRegen[key];
    var hp = newHp != null ? newHp : reflectedHpValue(unit);
    var sh = newShield != null ? newShield : Math.max(0, unit.shield || 0);
    if (!rec) {
        rec = { unit: unit, minHp: hp, minShield: sh,
            hardLock: !!isHardTarget || isXiaoChenUnit(unit) || isModdedBossUnit(unit), expires: Time.time + 480 };
        sovereignAntiRegen[key] = rec;
    } else {
        rec.unit = unit;
        rec.minHp = Math.min(rec.minHp, hp);
        rec.minShield = Math.min(rec.minShield, sh);
        if (isHardTarget || isXiaoChenUnit(unit) || isModdedBossUnit(unit)) rec.hardLock = true;
        rec.expires = Time.time + 480;
    }
    return rec;
}

function bypassDespondencyExcludeDelay(unit) {
    if (unit == null) return;
    try {
        var cls = unit.getClass().getClassLoader().loadClass("flame.unit.empathy.EmpathyDamage");
        var f = cls.getDeclaredField("excludeTime");
        f.setAccessible(true);
        var times = f.get(null);
        // DespondencyUnit.remove() otherwise refuses removal for 30 seconds and restores trueHealth.
        times.put(unit.id, Math.floor(Time.millis() / 1000) - 120);
    } catch (e) {}
}

function forceAnnihilateUnit(unit) {
    if (unit == null) return;
    var key = String(unit.id);
    sovereignExecStrikes[key] = (sovereignExecStrikes[key] || 0) + 1;
    stripBossDefenses(unit);
    erodeCustomBossInternals(unit, 1e12, 1.0, 1.0, true);
    // Expire FlameOut's 30-second exclusion timer BEFORE kill/remove: DespondencyUnit.remove()
    // otherwise restores trueHealth and refuses removal during that protection window.
    bypassDespondencyExcludeDelay(unit);
    try { unit.shield = 0; } catch (e0) {}
    try { unit.health = 0; } catch (e1) {}
    try { unit.damagePierce(Math.max(1e9, (unit.maxHealth || 1000) * 10)); } catch (e2) {}
    try { unit.kill(); } catch (e3) {}
    try { unit.destroy(); } catch (e4) {}
    try { unit.dead = true; } catch (e5) {}
    // Call remove even if kill() has already set dead=true.
    try { unit.remove(); } catch (e6) {}
    try { Groups.unit.remove(unit); } catch (e7) {}
    try { Groups.all.remove(unit); } catch (e8) {}
}

// Despondency's sword is a custom DrawEntity (not a Bullet), so bullet interception cannot stop it.
// Read DesSpearEntity.unit reflectively and remove every spear whose target is this Sovereign.
function getDesSpearTargetField(obj) {
    if (obj == null) return null;
    var name;
    try { name = String(obj.getClass().getName()); } catch (e) { return null; }
    if (Object.prototype.hasOwnProperty.call(desSpearUnitFieldCache, name)) return desSpearUnitFieldCache[name];
    var field = null;
    try {
        var cls = obj.getClass();
        while (cls != null) {
            try {
                field = cls.getDeclaredField("unit");
                field.setAccessible(true);
                break;
            } catch (inner) { cls = cls.getSuperclass(); }
        }
    } catch (e2) { field = null; }
    desSpearUnitFieldCache[name] = field;
    return field;
}

function purgeDespondencySpearsFor(sov) {
    if (sov == null || Groups.all == null) return 0;
    var doomed = [];
    Groups.all.each(cons(function(ent) {
        if (ent == null) return;
        var cname;
        try { cname = String(ent.getClass().getName()); } catch (e) { return; }
        if (cname.indexOf("flame.entities.DesSpearEntity") === -1) return;
        var field = getDesSpearTargetField(ent);
        if (field == null) return;
        try {
            var target = field.get(ent);
            if (target != null && (target === sov || target.id === sov.id)) doomed.push(ent);
        } catch (e2) {}
    }));
    for (var i = 0; i < doomed.length; i++) {
        try { doomed[i].remove(); } catch (e3) {}
    }
    return doomed.length;
}

function releaseSovereignWeapons(sov) {
    if (sov == null || sov.mounts == null) return;
    // Despondency's spear sets mount.shoot=false and pushes reload to full while pinning.
    // Reset only mounts that were pushed to their full reload value by the spear.
    for (var i = 0; i < sov.mounts.length; i++) {
        var m = sov.mounts[i];
        if (m == null || m.weapon == null) continue;
        if (m.reload >= m.weapon.reload * 0.98) m.reload = 0;
    }
}

// Uncap Sovereign's current-HP damage channel.
var _hybridOrigCapBossCurrentHpDamage = capBossCurrentHpDamage;
capBossCurrentHpDamage = function(unit, rawDmg, sourceBuild) {
    if (isSovereignUnit(sourceBuild)) return rawDmg;
    return _hybridOrigCapBossCurrentHpDamage(unit, rawDmg, sourceBuild);
};

// Three channels: Mindustry damage pipeline, direct HP/shield subtraction, and reflected custom HP fields.
var _hybridOrigDealVoidTrueDamage = dealVoidTrueDamage;
dealVoidTrueDamage = function(unit, amount, sourceBuild) {
    if (!isSovereignUnit(sourceBuild)) return _hybridOrigDealVoidTrueDamage(unit, amount, sourceBuild);
    if (inVoidDotCall || unit == null || unit.dead || amount <= 0) return;
    inVoidDotCall = true;
    try {
        markSovereignVictim(unit, sourceBuild);
        stripBossDefenses(unit);
        unit.hitTime = 1.0;
        var xiao = isXiaoChenUnit(unit);
        var maxHp = Math.max(1, unit.maxHealth || (unit.type != null ? unit.type.health : 1000));
        var frac = Mathf.clamp(amount / maxHp, 0.0005, 0.35);

        var hpBefore = unit.health;
        try { unit.damagePierce(amount); }
        catch (pipeErr) { try { unit.damage(amount); } catch (pipeErr2) {} }
        var dealtByPipe = Math.max(0, hpBefore - unit.health);

        if (unit.shield > 0) {
            var shShred = Math.max(amount * 1.25, unit.shield * (xiao ? 0.12 : 0.08));
            unit.shield = Math.max(0, unit.shield - shShred);
            unit.shieldAlpha = 1.0;
        }
        var targetHpDrop = unit.shield > 0 ? amount * (xiao ? 0.75 : 0.55) : amount;
        var extraDirect = Math.max(0, targetHpDrop - dealtByPipe);
        var nextHp = Math.max(0, unit.health - extraDirect);
        var rec = lockEnemyRatchet(unit, nextHp, unit.shield, xiao || isModdedBossUnit(unit));
        unit.health = rec != null ? Math.max(0, rec.minHp) : nextHp;

        erodeCustomBossInternals(unit, amount, frac, Math.max(frac * 1.6, 0.04), false);
        var effectiveHp = reflectedHpValue(unit);
        if (effectiveHp <= 0 || unit.health <= 0) forceAnnihilateUnit(unit);
        checkSovereignKillSteal(unit, sourceBuild);
    } finally {
        inVoidDotCall = false;
    }
};

var _hybridOrigTryExecuteUnit = tryExecuteUnit;
tryExecuteUnit = function(unit, execPct, sourceBuild, chainDepth) {
    if (!isSovereignUnit(sourceBuild)) return _hybridOrigTryExecuteUnit(unit, execPct, sourceBuild, chainDepth);
    if (unit == null || unit.dead || unit.maxHealth <= 0) return false;
    var minExec = isXiaoChenUnit(unit) ? 0.12 : 0.12;
    var effectiveExec = Math.min(0.24, Math.max(minExec, execPct));
    if (reflectedHpValue(unit) <= unit.maxHealth * effectiveExec) {
        var ux = unit.x, uy = unit.y, uSize = unit.hitSize || 24;
        var depth = chainDepth || 0, uid = unit.id;
        if (!Vars.headless) {
            executeEffect.at(ux, uy, uSize);
            Effect.shake(Math.min(18, 9 + uSize * 0.06), 30, ux, uy);
            executeSfx.at(ux, uy, Mathf.random(0.94, 1.08), depth > 0 ? 0.75 : 1.0);
        }
        delete unitDots[String(uid)];
        var ownerTeam = null, snap = null;
        if (isEntityAlive(sourceBuild)) {
            ownerTeam = sourceBuild.team;
            var st = getTurretState(sourceBuild);
            if (st) {
                st.executes += 1;
                addHitStacks(sourceBuild, 3);
                siphonSovereign(sourceBuild, sourceBuild.maxHealth * 0.025, SOVEREIGN_BASE_SHIELD * 0.035, ux, uy, 1.0);
                snap = computeScalingStats(st, sourceBuild);
                if (snap.tier >= 3) st.frenzyTimer = 180;
            }
        }
        stealStatsFromVictim(unit, sourceBuild);
        if (depth === 0 && ownerTeam != null) spawnSovereignCleaveZone(sourceBuild, ownerTeam, ux, uy, 220, 34, true, uid);
        lockEnemyRatchet(unit, 0, 0, true);
        forceAnnihilateUnit(unit);
        triggerExecuteNova(ux, uy, uid, false, ownerTeam, snap, sourceBuild, depth);
        return true;
    }
    return false;
};

siphonSovereign = function(sourceBuild, hullHeal, shieldHeal, fromX, fromY, chance) {
    if (!isSovereignUnit(sourceBuild) || !isEntityAlive(sourceBuild)) return;
    var st = getStolenStats(sourceBuild);
    var shieldCap = SOVEREIGN_BASE_SHIELD + (st ? st.shield : 0);
    var scaledHull = Math.max(hullHeal, sourceBuild.maxHealth * 0.0035);
    var scaledShield = Math.max(shieldHeal, shieldCap * 0.005);
    if (scaledHull > 0 && sourceBuild.health < sourceBuild.maxHealth) {
        sourceBuild.health = Math.min(sourceBuild.maxHealth, sourceBuild.health + scaledHull);
        var gs = sovereignGuardState[String(sourceBuild.id)];
        if (gs) gs.trueHp = Math.min(sourceBuild.maxHealth, Math.max(gs.trueHp, sourceBuild.health));
    }
    if (scaledShield > 0) sourceBuild.shield = Math.min(shieldCap, sourceBuild.shield + scaledShield);
    if (!Vars.headless && fromX != null && fromY != null && Mathf.chance(chance != null ? chance : 0.65) && canPlayVfx("siphon", 6)) {
        var rot = sourceBuild.rotation - 90;
        var coreX = sourceBuild.x + Angles.trnsx(rot, 0, -40.25);
        var coreY = sourceBuild.y + Angles.trnsy(rot, 0, -40.25);
        voidSiphonBeamFx.at(fromX, fromY, 0, COL_VOID_BRIGHT, { x: coreX, y: coreY });
    }
};

// Global anti-regen ratchet, boss scan, and balanced hybrid Void DoT.
Events.run(Trigger.update, function() {
    if (!Vars.state.isPlaying()) return;
    var dt = Time.delta;
    if (dt <= 0) return;

    var expire = [];
    for (var key in sovereignAntiRegen) {
        if (!Object.prototype.hasOwnProperty.call(sovereignAntiRegen, key)) continue;
        var rec = sovereignAntiRegen[key];
        if (!rec || !isEntityAlive(rec.unit) || Time.time > rec.expires) { expire.push(key); continue; }
        var u = rec.unit;
        if (rec.hardLock) stripBossDefenses(u);
        var curHp = reflectedHpValue(u);
        var leak = rec.hardLock ? 0.0 : 0.05;
        if (curHp > rec.minHp) {
            var healed = curHp - rec.minHp;
            var next = rec.minHp + healed * leak;
            u.health = Math.min(u.health, next);
            if (rec.hardLock) erodeCustomBossInternals(u, healed, 0.01, 0.02, false);
        }
        rec.minHp = Math.min(rec.minHp, reflectedHpValue(u));
        var curSh = Math.max(0, u.shield || 0);
        if (curSh > rec.minShield) u.shield = rec.minShield + (curSh - rec.minShield) * leak;
        rec.minShield = Math.min(rec.minShield, Math.max(0, u.shield || 0));
        if (rec.minHp <= 0 || reflectedHpValue(u) <= 0) {
            forceAnnihilateUnit(u);
            if (!isEntityAlive(u)) expire.push(key);
        }
    }
    for (var i = 0; i < expire.length; i++) delete sovereignAntiRegen[expire[i]];

    var liveSovs = [];
    Groups.unit.each(cons(function(u) { if (isSovereignUnit(u) && isEntityAlive(u)) liveSovs.push(u); }));
    for (var si = 0; si < liveSovs.length; si++) {
        var sov = liveSovs[si];
        var sk = String(sov.id);
        var gs = sovereignGuardState[sk];
        if (!gs) continue;

        // Hard counter to Despondency's pinning sword: it is a DrawEntity, not a bullet.
        var purgedSpears = purgeDespondencySpearsFor(sov);
        if (purgedSpears > 0) releaseSovereignWeapons(sov);

        gs.dominionCleaveCd = (gs.dominionCleaveCd || 0) - dt;
        var st = getTurretState(sov);
        var snap = computeScalingStats(st, sov);
        var lockedTarget = null;
        var bestDist = 820;

        Groups.unit.each(cons(function(e) {
            if (e == null || e.dead || e.team === sov.team || !isEntityAlive(e)) return;
            var dist = Mathf.dst(sov.x, sov.y, e.x, e.y);
            if (dist > 820 || !isModdedBossUnit(e)) return;
            if (isCreateDespondency(e) || lockedTarget == null || (!isCreateDespondency(lockedTarget) && dist < bestDist)) {
                lockedTarget = e;
                bestDist = dist;
            }
            applyVoidStacks(e, snap, 1.2, 0.03, 280, 1);
            var eCheat = getEndCheatState(e);
            var eMax = eCheat != null ? readEndTrueMaxHealth(eCheat, e) : Math.max(1, e.maxHealth || (e.type != null ? e.type.health : 1000));
            var pct = isCreateDespondency(e) ? 0.035 : (eCheat != null ? 0.022 : 0.016);
            var stolenDominion = getStolenStats(sov);
            var statScale = 1.0 + Math.min(0.65, (stolenDominion ? stolenDominion.dmgBonus : 0) * 0.25);
            dealVoidTrueDamage(e, eMax * pct * statScale * (dt / 60), sov);
            if (!e.dead) tryExecuteUnit(e, Math.min(0.24, snap.executePct + 0.03), sov, 0);
        }));

        if (lockedTarget != null && isEntityAlive(lockedTarget) && gs.dominionCleaveCd <= 0) {
            gs.dominionCleaveCd = 240;
            var lx = lockedTarget.x, ly = lockedTarget.y;
            var ang = Angles.angle(sov.x, sov.y, lx, ly);
            if (!Vars.headless) worldCleaverStrikeFx.at(lx, ly, ang + 38, COL_APEX_GOLD, {
                len: Math.max(240, (lockedTarget.hitSize || 40) * 4.5), flash: true
            });
            var lockedCheat = getEndCheatState(lockedTarget);
            var lockedMaxHp = lockedCheat != null ? readEndTrueMaxHealth(lockedCheat, lockedTarget) : Math.max(1, lockedTarget.maxHealth);
            var lockedStolen = getStolenStats(sov);
            var lockedScale = 1.0 + Math.min(0.65, (lockedStolen ? lockedStolen.dmgBonus : 0) * 0.25);
            var burstPct = isCreateDespondency(lockedTarget) ? 0.03 : 0.015;
            dealVoidTrueDamage(lockedTarget, Math.max(4000, lockedMaxHp * burstPct * lockedScale), sov);
            siphonSovereign(sov, sov.maxHealth * 0.008, SOVEREIGN_BASE_SHIELD * 0.012, lx, ly, 1.0);
            addHitStacks(sov, 3);
            if (!lockedTarget.dead) tryExecuteUnit(lockedTarget, Math.min(0.24, snap.executePct + 0.03), sov, 0);
        }
    }
});

triggerSternDisruptPulse = function(b) {
    if (b == null || b.team == null) return;
    var bx = b.x, by = b.y, team = b.team;
    var fromSov = isSovereignUnit(b.owner);
    var snap = fromSov ? computeScalingStats(getTurretState(b.owner), b.owner) : null;
    Units.nearbyEnemies(team, bx, by, 105, cons(function(u) {
        if (u == null || u.dead) return;
        u.apply(sovereignDisruptStatus, 240);
        stripBossDefenses(u);
        if (fromSov && snap) {
            applyVoidStacks(u, snap, 1.0, 0.015, 220, 1);
            dealVoidTrueDamage(u, Math.max(1200, u.maxHealth * 0.008), b.owner);
        }
    }));
    var toIntercept = [];
    Groups.bullet.intersect(bx - 110, by - 110, 220, 220, cons(function(eb) {
        if (toIntercept.length >= 6 || eb == null || !eb.isAdded() || eb.type == null || !eb.type.absorbable || !eb.type.hittable || eb.team === team) return;
        if (Mathf.dst(bx, by, eb.x, eb.y) > 110) return;
        toIntercept.push(eb);
    }));
    for (var ti = 0; ti < toIntercept.length; ti++) {
        var eb = toIntercept[ti];
        if (!eb.isAdded() || eb.type == null) continue;
        if (!Vars.headless && ti < 3) sternInterceptArcFx.at(bx, by, 0, COL_VOID_BRIGHT, { x: eb.x, y: eb.y });
        eb.absorb();
    }
};

// Balanced endgame stat-assimilation ceilings (strong snowball, finite cap).
stealStatsFromVictim = function(victim, explicitSovereign) {
    if (victim == null || !(victim instanceof Unit)) return false;
    var vid = String(victim.id);
    if (stolenVictims[vid]) return false;
    var rec = lastSovereignHit[vid];
    delete lastSovereignHit[vid];
    var sov = isSovereignUnit(explicitSovereign) ? explicitSovereign : null;
    if (sov == null && rec != null && isSovereignUnit(rec.sov) && (Time.time - rec.time) <= 600) sov = rec.sov;
    if (!isEntityAlive(sov) || victim.team === sov.team || victim.id === sov.id) return false;
    var st = getStolenStats(sov);
    if (!st) return false;
    stolenVictims[vid] = true;

    var vMaxHp = Math.max(1, victim.maxHealth || (victim.type != null ? victim.type.health : 100));
    var vArmor = Math.max(0, victim.armor || (victim.type != null ? victim.type.armor : 0));
    var vShield = Math.max(0, victim.shield || 0);
    var gainHp = 0, gainArmor = 0, gainShield = 0, gainDmg = 0, gainReload = 0, gainSpeed = 0;
    var bonusStacks = 0, isPctBoss = false;

    if (vMaxHp < 450) {
        gainHp = 350; gainArmor = 0.2; gainShield = 180; gainDmg = 0.002; gainReload = 0.0012; gainSpeed = 0.0005;
    } else if (vMaxHp < 1500) {
        gainHp = 850; gainArmor = 0.45; gainShield = 420; gainDmg = 0.004; gainReload = 0.0022; gainSpeed = 0.001;
    } else if (vMaxHp < 4000) {
        gainHp = 1800; gainArmor = 0.9; gainShield = 900; gainDmg = 0.008; gainReload = 0.004; gainSpeed = 0.0015;
    } else if (vMaxHp < 50000) {
        isPctBoss = true; gainHp = vMaxHp * 0.04; gainArmor = Math.max(2, vArmor * 0.06);
        gainShield = Math.max(vMaxHp * 0.025, vShield * 0.06); gainDmg = 0.025; gainReload = 0.015; gainSpeed = 0.004; bonusStacks = 6;
    } else if (vMaxHp < 500000) {
        isPctBoss = true; gainHp = vMaxHp * 0.05; gainArmor = Math.max(4, vArmor * 0.07);
        gainShield = Math.max(vMaxHp * 0.03, vShield * 0.07); gainDmg = 0.05; gainReload = 0.025; gainSpeed = 0.008; bonusStacks = 12;
    } else {
        isPctBoss = true; gainHp = vMaxHp * 0.07; gainArmor = Math.max(10, vArmor * 0.09);
        gainShield = Math.max(vMaxHp * 0.04, vShield * 0.09); gainDmg = 0.10; gainReload = 0.045; gainSpeed = 0.015; bonusStacks = 24;
    }

    st.kills += 1;
    if (isPctBoss) st.bossKills += 1;
    st.hp = Math.min(1250000, st.hp + gainHp);
    st.armor = Math.min(180, st.armor + gainArmor);
    st.shield = Math.min(480000, st.shield + gainShield);
    st.dmgBonus = Math.min(1.50, st.dmgBonus + gainDmg);
    st.reloadBonus = Math.min(0.85, st.reloadBonus + gainReload);
    st.speedBonus = Math.min(0.35, st.speedBonus + gainSpeed);

    sov.maxHealth = SOVEREIGN_BASE_HP + st.hp;
    sov.health = Math.min(sov.maxHealth, sov.health + gainHp);
    var gs = sovereignGuardState[String(sov.id)];
    if (gs) gs.trueHp = Math.min(sov.maxHealth, Math.max(gs.trueHp + gainHp, sov.health));
    sov.armor = SOVEREIGN_BASE_ARMOR + st.armor;
    sov.shield = Math.min(SOVEREIGN_BASE_SHIELD + st.shield, sov.shield + gainShield);
    if (bonusStacks > 0) addHitStacks(sov, bonusStacks);

    if (!Vars.headless) {
        var rot = sov.rotation - 90;
        var coreX = sov.x + Angles.trnsx(rot, 0, -40.25);
        var coreY = sov.y + Angles.trnsy(rot, 0, -40.25);
        statStealSoulFx.at(victim.x, victim.y, 0, isPctBoss ? COL_APEX_GOLD : COL_VOID_BRIGHT, { x: coreX, y: coreY, boss: isPctBoss });
        if (isPctBoss || st.kills % 5 === 0) statStealCrownFx.at(coreX, coreY, 0, isPctBoss ? COL_APEX_GOLD : COL_VOID_BRIGHT, { boss: isPctBoss });
        if (isPctBoss) {
            Effect.shake(7, 20, coreX, coreY);
            voidPulseSfx.at(coreX, coreY, 1.15, 0.85);
        }
    }
    return true;
};

ancientSovereign.constructor = prov(function() {
    return extend(UnitEntity, {
        update: function() {
            var k = String(this.id);
            if (isRogueSovereign(this)) {
                var rRec = rogueSovereignMap[k];
                if (rRec && rRec.maxHp > 0 && this.maxHealth !== rRec.maxHp) {
                    this.maxHealth = rRec.maxHp;
                    if (this.health > this.maxHealth) this.health = this.maxHealth;
                }
                this.damageMultiplier = 0.36;
                this.reloadMultiplier = 0.65;
                this.speedMultiplier = 0.86;
                this.super$update();
                return;
            }
            var stolen = getStolenStats(this);
            var targetMaxHp = SOVEREIGN_BASE_HP + (stolen ? stolen.hp : 0);
            if (isNaN(this.maxHealth) || !isFinite(this.maxHealth) || this.maxHealth < targetMaxHp) this.maxHealth = targetMaxHp;

            var gs = sovereignGuardState[k];
            if (!gs) {
                var initHp = (isNaN(this.health) || !isFinite(this.health) || this.health <= 0) ? this.maxHealth : this.health;
                gs = {
                    trueHp: initHp,
                    allowRemove: false,
                    interceptCd: 0,
                    dominionCleaveCd: 30,
                    // Cache base multipliers once; do not compound bonuses every update tick.
                    baseDamageMultiplier: (isNaN(this.damageMultiplier) || !isFinite(this.damageMultiplier)) ? 1.0 : this.damageMultiplier,
                    baseReloadMultiplier: (isNaN(this.reloadMultiplier) || !isFinite(this.reloadMultiplier)) ? 1.0 : this.reloadMultiplier,
                    baseSpeedMultiplier: (isNaN(this.speedMultiplier) || !isFinite(this.speedMultiplier)) ? 1.0 : this.speedMultiplier
                };
                sovereignGuardState[k] = gs;
            }

            var aegisCap = Math.max(60000, this.maxHealth * 0.08);
            var perHitCap = Math.max(12000, this.maxHealth * 0.025);
            var a = sovereignAegis[k];
            if (a == null) a = aegisCap;
            a = Math.min(aegisCap, a + (aegisCap / 60) * Time.delta);
            sovereignAegis[k] = a;

            var reconcileTrueHp = function(self) {
                if (isNaN(self.health) || !isFinite(self.health)) self.health = Math.max(1, gs.trueHp);
                if (self.health < gs.trueHp) {
                    var bypass = gs.trueHp - self.health;
                    var rem = sovereignAegis[k] != null ? sovereignAegis[k] : 0;
                    var allowed = Math.min(rem, Math.min(bypass, perHitCap));
                    sovereignAegis[k] = Math.max(0, rem - allowed);
                    gs.trueHp = Math.max(0, gs.trueHp - allowed);
                    self.health = gs.trueHp;
                    sovereignLastCombat[k] = Time.time;
                } else if (self.health > gs.trueHp) {
                    gs.trueHp = Math.min(self.maxHealth, self.health);
                }
                gs.trueHp = Math.min(self.maxHealth, Math.max(0, gs.trueHp));
                if (gs.trueHp > 0 && self.dead) self.dead = false;
            };

            for (var si = 0; si < sovereignHarmfulStatuses.length; si++) {
                var hst = sovereignHarmfulStatuses[si];
                if (hst != null && this.hasEffect(hst)) this.unapply(hst);
            }

            purgeDespondencySpearsFor(this);
            reconcileTrueHp(this);
            this.super$update();
            purgeDespondencySpearsFor(this);
            reconcileTrueHp(this);

            // Smooth thruster trails.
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

            // Apply stolen stats using cached base multipliers (no per-tick exponential growth).
            var shieldCap = SOVEREIGN_BASE_SHIELD + (stolen ? stolen.shield : 0);
            if (stolen) {
                this.maxHealth = SOVEREIGN_BASE_HP + stolen.hp;
                this.armor = SOVEREIGN_BASE_ARMOR + stolen.armor;
                this.damageMultiplier = gs.baseDamageMultiplier * (1.0 + stolen.dmgBonus);
                this.reloadMultiplier = gs.baseReloadMultiplier * (1.0 + stolen.reloadBonus);
                this.speedMultiplier = gs.baseSpeedMultiplier * (1.0 + stolen.speedBonus);
            }
            if (!this.dead && gs.trueHp > 0) {
                var outOfCombat = (Time.time - (sovereignLastCombat[k] || -999)) > 240;
                if (this.health < this.maxHealth) {
                    var regenRate = outOfCombat ? 0.0035 : 0.0015;
                    var regen = this.maxHealth * regenRate * (Time.delta / 60);
                    gs.trueHp = Math.min(this.maxHealth, gs.trueHp + regen);
                    this.health = gs.trueHp;
                }
                if (isNaN(this.shield) || !isFinite(this.shield) || this.shield < 0) this.shield = 0;
                if (outOfCombat && this.shield < shieldCap) {
                    this.shield = Math.min(shieldCap, this.shield + shieldCap * 0.006 * (Time.delta / 60));
                }
            }

            // Close-in 190 wu CIWS bullet vaporizer (moderate cadence so heavy barrages can still breach).
            gs.interceptCd = (gs.interceptCd || 0) - Time.delta;
            if (gs.interceptCd <= 0 && !this.dead) {
                gs.interceptCd = 18;
                var sx0 = this.x;
                var sy0 = this.y;
                var myTeam0 = this.team;
                var toZap = [];
                Groups.bullet.intersect(sx0 - 190, sy0 - 190, 380, 380, cons(function(eb) {
                    if (toZap.length >= 5 || eb == null || !eb.isAdded() || eb.type == null || !eb.type.absorbable || !eb.type.hittable || eb.team === myTeam0) return;
                    if (Mathf.dst(sx0, sy0, eb.x, eb.y) > 190) return;
                    toZap.push(eb);
                }));
                for (var zi = 0; zi < toZap.length; zi++) {
                    var eb = toZap[zi];
                    if (!eb.isAdded() || eb.type == null) continue;
                    if (!Vars.headless && zi < 2) sternInterceptArcFx.at(sx0, sy0, 0, COL_ANCIENT_GOLD, { x: eb.x, y: eb.y });
                    eb.absorb();
                }
            }

            // Signature Void Singularity shockwave pulse.
            var ps = sovereignPulse[k];
            if (!ps) {
                ps = { cd: 90, charging: 0 };
                sovereignPulse[k] = ps;
            }
            if (ps.charging > 0) {
                ps.charging -= Time.delta;
                if (ps.charging <= 0) {
                    ps.charging = 0;
                    ps.cd = 480;
                    var rot = this.rotation - 90;
                    var sx = this.x + Angles.trnsx(rot, 0, -151.9);
                    var sy = this.y + Angles.trnsy(rot, 0, -151.9);
                    var pulseRad = 560;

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
                    Groups.unit.each(cons(function(other) {
                        if (other != null && !other.dead && other.team !== selfUnit.team && other.id !== selfUnit.id &&
                            Mathf.dst(sx, sy, other.x, other.y) <= pulseRad) caught.push(other);
                    }));
                    for (var i = 0; i < caught.length; i++) {
                        var v = caught[i];
                        if (v.dead) continue;
                        markSovereignVictim(v, this);
                        stripBossDefenses(v);
                        var vCheat = getEndCheatState(v);
                        if (v.shield > 0 && vCheat == null) {
                            var sh = Math.max(6000 * dmgScale, v.shield * 0.15);
                            v.shield = Math.max(0, v.shield - sh);
                            v.shieldAlpha = 1.0;
                        }
                        var vMaxAuth = vCheat != null ? readEndTrueMaxHealth(vCheat, v) : Math.max(1, v.maxHealth);
                        var pctTrue = Math.max(4500 * dmgScale, vMaxAuth * (isCreateDespondency(v) ? 0.04 : 0.055));
                        dealVoidTrueDamage(v, pctTrue, this);
                        checkSovereignKillSteal(v, this);
                        if (!v.dead) {
                            var ang = Angles.angle(sx, sy, v.x, v.y);
                            v.impulse(Angles.trnsx(ang, 420), Angles.trnsy(ang, 420));
                            var vdot = applyVoidStacks(v, snap, 1.4, 0.03, 300, 3);
                            if (vdot) tryExecuteUnit(v, vdot.execPct, this, 0);
                        }
                    }

                    var caughtBuilds = [];
                    if (Vars.indexer != null) {
                        var myTeam = this.team;
                        Vars.indexer.eachBlock(null, sx, sy, pulseRad, boolf(function(bl) {
                            return bl != null && bl.team !== myTeam && !bl.dead && bl.isValid() && bl.maxHealth >= 300;
                        }), cons(function(bl) {
                            if (caughtBuilds.length < 8) caughtBuilds.push(bl);
                        }));
                    }
                    for (var bi = 0; bi < caughtBuilds.length; bi++) {
                        var bv = caughtBuilds[bi];
                        if (bv.dead || !bv.isValid()) continue;
                        var bMult = isCoreBuild(bv) ? 0.35 : 1.0;
                        dealVoidTrueDamageToBuilding(bv, 2800 * dmgScale * bMult, this);
                        if (!bv.dead && bv.isValid()) applyVoidToBuilding(bv, snap, 1.2, 0.03, 240, 2);
                    }

                    var totalCaught = caught.length + caughtBuilds.length;
                    if (totalCaught > 0) {
                        addHitStacks(this, Math.min(6, totalCaught * 2));
                        siphonSovereign(this, this.maxHealth * 0.012, shieldCap * 0.02);
                    }
                }
            } else {
                ps.cd = Math.max(0, ps.cd - Time.delta);
                if (ps.cd <= 0 && !this.dead) {
                    var foundEnemy = false;
                    var selfU = this;
                    Groups.unit.each(cons(function(other) {
                        if (!foundEnemy && other != null && !other.dead && other.team !== selfU.team && other.id !== selfU.id &&
                            Mathf.dst(selfU.x, selfU.y, other.x, other.y) <= 560) foundEnemy = true;
                    }));
                    if (foundEnemy) {
                        ps.charging = 28;
                        var r2 = this.rotation - 90;
                        var ex = this.x + Angles.trnsx(r2, 0, -151.9);
                        var ey = this.y + Angles.trnsy(r2, 0, -151.9);
                        if (!Vars.headless) {
                            voidPulseChargeFx.at(ex, ey);
                            playLayeredSfx(ex, ey, lanceChargeSfx, 0.78, 0.9, null, 1, 0);
                        }
                    } else {
                        ps.cd = 15;
                    }
                }
            }
        },

        rawDamage: function(amount) {
            if (isNaN(amount) || !isFinite(amount) || amount <= 0) return;
            if (isRogueSovereign(this)) {
                this.super$rawDamage(amount);
                return;
            }
            var k = String(this.id);
            var gs = sovereignGuardState[k];
            var aegisCap = Math.max(60000, this.maxHealth * 0.08);
            var perHitCap = Math.max(12000, this.maxHealth * 0.025);
            var a = sovereignAegis[k];
            if (a == null) a = aegisCap;
            var capped = Math.min(amount, perHitCap);
            var allowed = Math.min(a, capped);
            sovereignAegis[k] = Math.max(0, a - allowed);
            if (allowed > 0) {
                sovereignLastCombat[k] = Time.time;
                if (gs) gs.trueHp = Math.max(0, gs.trueHp - allowed);
                this.super$rawDamage(allowed);
            }
        },

        kill: function() {
            if (isRogueSovereign(this)) {
                this.elevation = 0;
                this.super$kill();
                return;
            }
            var k = String(this.id);
            var gs = sovereignGuardState[k];
                // v2.24.8: Despondency's final blow leaves health below zero
                if (gs && this.health < 0 && isBeingExecuted(this)) {
                    gs.trueHp = 0;
                    gs.allowRemove = true;
                }
            if (Vars.state != null && Vars.state.isPlaying() && gs && gs.trueHp > 0) {
                this.rawDamage(this.maxHealth * 0.025);
                this.health = Math.max(1, gs.trueHp);
                this.dead = false;
                return;
            }
            if (gs) gs.allowRemove = true;
            this.elevation = 0;
            this.super$kill();
        },

        destroy: function() {
            if (isRogueSovereign(this)) {
                this.super$destroy();
                return;
            }
            var k = String(this.id);
            var gs = sovereignGuardState[k];
            if (Vars.state != null && Vars.state.isPlaying() && gs && gs.trueHp > 0) {
                this.rawDamage(this.maxHealth * 0.025);
                this.health = Math.max(1, gs.trueHp);
                this.dead = false;
                return;
            }
            if (gs) gs.allowRemove = true;
            this.super$destroy();
        },

        remove: function() {
            if (isRogueSovereign(this)) {
                this.super$remove();
                return;
            }
            var k = String(this.id);
            var gs = sovereignGuardState[k];
            if (Vars.state != null && Vars.state.isPlaying() && !this.dead && gs && gs.trueHp > 0 && !gs.allowRemove) {
                this.health = Math.max(1, gs.trueHp);
                this.dead = false;
                return;
            }
            this.super$remove();
        }
    });
});

// End of Create-mod / God-Slayer override.


// ============================================================================
// v2.24.4 — CREATE ENDCHEAT GODSLAYER BRIDGE
// Uses Create's supported EndCheatState API. No writes to its private trueHealth
// field and no attempt to bypass its native revive/death lifecycle.
// ============================================================================
var CREATE_END_CHEAT_CLASS_NAME = "zzw.content.units.anticheat.EndCheatState";
var CREATE_DESPONDENCY_CLASS_NAME = "zzw.content.units.flame.unit.DespondencyUnit";
var createEndCheatFieldCache = {};
var createEndCheatMethodCache = {};
var sovereignEndRatchet = {};

function classHierarchyContainsName(cls, targetName) {
    var cur = cls;
    while (cur != null) {
        var name;
        try { name = String(cur.getName()); } catch (e) { break; }
        if (name === targetName) return true;
        if (name === "java.lang.Object") break;
        try { cur = cur.getSuperclass(); } catch (e2) { break; }
    }
    return false;
}

function isCreateDespondency(unit) {
    if (unit == null) return false;
    try {
        if (classHierarchyContainsName(unit.getClass(), CREATE_DESPONDENCY_CLASS_NAME)) return true;
    } catch (e) {}
    return isXiaoChenUnit(unit);
}

function getCreateEndCheatField(cls) {
    if (cls == null) return null;
    var clsName;
    try { clsName = String(cls.getName()); } catch (e) { return null; }
    if (Object.prototype.hasOwnProperty.call(createEndCheatFieldCache, clsName)) {
        return createEndCheatFieldCache[clsName] || null;
    }
    var found = null;
    var cur = cls;
    while (cur != null) {
        var name;
        try { name = String(cur.getName()); } catch (e2) { break; }
        if (name.indexOf("mindustry.gen.") === 0 || name.indexOf("java.") === 0) break;
        try {
            var field = cur.getDeclaredField("cheat");
            if (field != null && String(field.getType().getName()) === CREATE_END_CHEAT_CLASS_NAME) {
                field.setAccessible(true);
                found = field;
                break;
            }
        } catch (noField) {}
        try { cur = cur.getSuperclass(); } catch (e3) { break; }
    }
    createEndCheatFieldCache[clsName] = found || false;
    return found;
}

function getEndCheatState(unit) {
    if (unit == null) return null;
    try {
        var field = getCreateEndCheatField(unit.getClass());
        return field != null ? field.get(unit) : null;
    } catch (e) {
        return null;
    }
}

function getCreateEndCheatMethod(cheat, methodName, parameterTypes) {
    if (cheat == null) return null;
    var key = String(cheat.getClass().getName()) + "#" + methodName;
    if (Object.prototype.hasOwnProperty.call(createEndCheatMethodCache, key)) {
        return createEndCheatMethodCache[key] || null;
    }
    var method = null;
    try {
        method = parameterTypes && parameterTypes.length
            ? cheat.getClass().getMethod(methodName, parameterTypes)
            : cheat.getClass().getMethod(methodName);
        if (method != null) method.setAccessible(true);
    } catch (e) {}
    createEndCheatMethodCache[key] = method || false;
    return method;
}

function invokeEndCheatSubtract(cheat, unit, amount) {
    if (cheat == null || unit == null || !(amount > 0) || !isFinite(amount)) return false;
    try {
        cheat.subtract(unit, amount);
        return true;
    } catch (directError) {
        try {
            var method = getCreateEndCheatMethod(cheat, "subtract", [Unit, java.lang.Float.TYPE]);
            if (method != null) {
                method.invoke(cheat, [unit, new java.lang.Float(amount)]);
                return true;
            }
        } catch (reflectError) {}
    }
    return false;
}

function readEndTrueHealth(cheat, unit) {
    if (cheat != null) {
        try {
            var value = Number(cheat.trueHealth());
            if (isFinite(value)) return value;
        } catch (directError) {
            try {
                var method = getCreateEndCheatMethod(cheat, "trueHealth", null);
                if (method != null) {
                    var reflected = Number(method.invoke(cheat));
                    if (isFinite(reflected)) return reflected;
                }
            } catch (reflectError) {}
        }
    }
    return unit != null ? unit.health : 0;
}

function readEndTrueMaxHealth(cheat, unit) {
    if (cheat != null) {
        try {
            var value = Number(cheat.trueMaxHealth());
            if (isFinite(value) && value > 0) return value;
        } catch (directError) {
            try {
                var method = getCreateEndCheatMethod(cheat, "trueMaxHealth", null);
                if (method != null) {
                    var reflected = Number(method.invoke(cheat));
                    if (isFinite(reflected) && reflected > 0) return reflected;
                }
            } catch (reflectError) {}
        }
    }
    return Math.max(1, unit != null && unit.maxHealth > 0 ? unit.maxHealth :
        (unit != null && unit.type != null ? unit.type.health : 1000));
}

function readEndRevivesUsed(cheat) {
    if (cheat == null) return 0;
    try { return Number(cheat.revivesUsed()) || 0; } catch (directError) {
        try {
            var method = getCreateEndCheatMethod(cheat, "revivesUsed", null);
            return method != null ? (Number(method.invoke(cheat)) || 0) : 0;
        } catch (reflectError) {}
    }
    return 0;
}

function readEndReviveLimit(cheat, unit) {
    if (cheat == null || unit == null) return 0;
    try { return Number(cheat.reviveLimit(unit)) || 0; } catch (directError) {
        try {
            var method = getCreateEndCheatMethod(cheat, "reviveLimit", [Unit]);
            return method != null ? (Number(method.invoke(cheat, [unit])) || 0) : 0;
        } catch (reflectError) {}
    }
    return 0;
}

function updateEndCheatRatchet(unit, cheat) {
    if (unit == null || cheat == null) return null;
    var key = String(unit.id);
    var trueHp = readEndTrueHealth(cheat, unit);
    var revives = readEndRevivesUsed(cheat);
    var shield = Math.max(0, unit.shield || 0);
    var rec = sovereignEndRatchet[key];
    if (!rec) {
        rec = {
            unit: unit,
            cheat: cheat,
            minTrueHp: trueHp,
            minShield: shield,
            lastRevivesUsed: revives,
            execPending: false,
            expires: Time.time + 480
        };
        sovereignEndRatchet[key] = rec;
    } else {
        rec.unit = unit;
        rec.cheat = cheat;
        if (revives > rec.lastRevivesUsed) {
            // A native EndCheatState revive is legitimate; reset the anti-regen baseline.
            rec.lastRevivesUsed = revives;
            rec.minTrueHp = trueHp;
            rec.minShield = shield;
            rec.execPending = false;
        } else {
            rec.minTrueHp = Math.min(rec.minTrueHp, trueHp);
            rec.minShield = Math.min(rec.minShield, shield);
        }
        rec.expires = Time.time + 480;
    }
    return rec;
}

Events.on(ResetEvent, cons(function() {
    clearMap(sovereignEndRatchet);
}));

Events.on(UnitDestroyEvent, cons(function(ev) {
    if (ev != null && ev.unit != null) delete sovereignEndRatchet[String(ev.unit.id)];
}));

// EndCheatState stores authoritative HP outside Unit.health. Damage must use its
// public subtract() API or the visible health bar will be restored from its ledger.
var _v2244PreviousDealVoidTrueDamage = dealVoidTrueDamage;
dealVoidTrueDamage = function(unit, amount, sourceBuild) {
    if (!isSovereignUnit(sourceBuild)) {
        return _v2244PreviousDealVoidTrueDamage(unit, amount, sourceBuild);
    }
    if (unit == null || unit.dead || !(amount > 0) || !isFinite(amount)) return;

    var cheat = getEndCheatState(unit);
    if (cheat == null) {
        return _v2244PreviousDealVoidTrueDamage(unit, amount, sourceBuild);
    }
    if (inVoidDotCall) return;

    markSovereignVictim(unit, sourceBuild);
    if (!invokeEndCheatSubtract(cheat, unit, amount)) {
        // Fall back to the existing general damage handler if API access fails.
        return _v2244PreviousDealVoidTrueDamage(unit, amount, sourceBuild);
    }

    // EndCheatState.subtract() only erodes true HP; shield is handled separately.
    if (unit.shield > 0) {
        var shieldCut = Math.max(amount * 0.5, unit.shield * 0.08);
        unit.shield = Math.max(0, unit.shield - shieldCut);
        unit.shieldAlpha = 1.0;
    }
    unit.hitTime = 1.0;
    updateEndCheatRatchet(unit, cheat);
};

// Treat EndCheatState holders as high-priority modded bosses for Dominion targeting.
var _v2244PreviousIsModdedBossUnit = isModdedBossUnit;
isModdedBossUnit = function(unit) {
    if (getEndCheatState(unit) != null) return true;
    return _v2244PreviousIsModdedBossUnit(unit);
};

// The Create spear is a DrawEntity (not a bullet). Purge only spears whose private
// target field points at this Sovereign; never affect spears targeting other units.
function restoreSovereignFromDesSpear(unit) {
    if (unit == null || !isEntityAlive(unit)) return;
    try {
        if (!isFinite(unit.vel.x)) unit.vel.x = 0;
        if (!isFinite(unit.vel.y)) unit.vel.y = 0;
        if (!isFinite(unit.rotation)) unit.rotation = 90;
        if (unit.mounts != null) {
            for (var i = 0; i < unit.mounts.length; i++) {
                var mount = unit.mounts[i];
                if (mount == null || mount.weapon == null) continue;
                if (!isFinite(mount.reload) || mount.reload > mount.weapon.reload) {
                    mount.reload = mount.weapon.reload * 0.5;
                } else if (mount.reload >= mount.weapon.reload * 0.85) {
                    mount.reload = mount.weapon.reload * 0.45;
                }
            }
        }
    } catch (e) {}
}

purgeDespondencySpearsFor = function(sov) {
    if (sov == null || Groups.all == null) return 0;
    var n = Groups.all.size();
    if (n <= 0) return 0;
    var hasBulletCls = (typeof Bullet !== "undefined");
    var hasEffectCls = (typeof EffectState !== "undefined");
    var hasUnitCls = (typeof Unit !== "undefined");
    var hasBuildCls = (typeof Building !== "undefined");
    var doomed = null;
    for (var idx = 0; idx < n; idx++) {
        var ent = Groups.all.index(idx);
        if (ent == null) continue;
        if ((hasBulletCls && (ent instanceof Bullet)) ||
            (hasEffectCls && (ent instanceof EffectState)) ||
            (hasUnitCls && (ent instanceof Unit)) ||
            (hasBuildCls && (ent instanceof Building))) continue;
        var className;
        try { className = String(ent.getClass().getName()); } catch (e) { continue; }
        if (className !== "zzw.content.units.flame.entities.DesSpearEntity" &&
            className.indexOf("flame.entities.DesSpearEntity") === -1) continue;
        var field = getDesSpearTargetField(ent);
        if (field == null) continue;
        try {
            var target = field.get(ent);
            if (target != null && target.id === sov.id) {
                if (doomed == null) doomed = [];
                doomed.push({ spear: ent, collided: !!ent.collided });
            }
        } catch (e2) {}
    }
    if (doomed == null) return 0;
    var hadCollision = false;
    for (var i = 0; i < doomed.length; i++) {
        var spear = doomed[i].spear;
        if (doomed[i].collided) hadCollision = true;
        try {
            spear.collided = false;
            spear.main = false;
            spear.remove();
        } catch (e3) {}
    }
    if (hadCollision) restoreSovereignFromDesSpear(sov);
    return doomed.length;
};

// EndCheat-aware execution respects the unit's native reviveLimit. Despondency has
// reviveLimit=0, so its next EndGroundUnit.update() takes the real-death path.
var _v2244PreviousTryExecuteUnit = tryExecuteUnit;
tryExecuteUnit = function(unit, execPct, sourceBuild, chainDepth) {
    if (!isSovereignUnit(sourceBuild)) {
        return _v2244PreviousTryExecuteUnit(unit, execPct, sourceBuild, chainDepth);
    }
    if (unit == null || unit.dead) return false;
    var cheat = getEndCheatState(unit);
    if (cheat == null) {
        return _v2244PreviousTryExecuteUnit(unit, execPct, sourceBuild, chainDepth);
    }

    var currentTrueHp = readEndTrueHealth(cheat, unit);
    var maxTrueHp = readEndTrueMaxHealth(cheat, unit);
    if (!(currentTrueHp > 0) || !(maxTrueHp > 0)) return false;

    var effectiveExec = Math.min(0.24, Math.max(0.12, execPct));
    if (currentTrueHp > maxTrueHp * effectiveExec) return false;

    var x = unit.x, y = unit.y, size = unit.hitSize || 24;
    var depth = chainDepth || 0, uid = unit.id;
    if (!Vars.headless) {
        executeEffect.at(x, y, size);
        Effect.shake(Math.min(18, 9 + size * 0.06), 30, x, y);
        executeSfx.at(x, y, Mathf.random(0.94, 1.08), depth > 0 ? 0.75 : 1.0);
    }
    delete unitDots[String(uid)];

    var ownerTeam = null, snap = null;
    if (isEntityAlive(sourceBuild)) {
        ownerTeam = sourceBuild.team;
        var state = getTurretState(sourceBuild);
        if (state) {
            state.executes += 1;
            addHitStacks(sourceBuild, 3);
            siphonSovereign(sourceBuild, sourceBuild.maxHealth * 0.025,
                SOVEREIGN_BASE_SHIELD * 0.035, x, y, 1.0);
            snap = computeScalingStats(state, sourceBuild);
            if (snap.tier >= 3) state.frenzyTimer = 180;
        }
    }

    // Register stat-steal before true HP reaches zero and the native unit update removes it.
    stealStatsFromVictim(unit, sourceBuild);

    unit.shield = 0;
    if (!invokeEndCheatSubtract(cheat, unit, currentTrueHp + 1.0)) return false;

    var rec = updateEndCheatRatchet(unit, cheat);
    if (rec) {
        rec.minTrueHp = 0;
        rec.minShield = 0;
        rec.execPending = true;
    }

    var used = readEndRevivesUsed(cheat);
    var limit = readEndReviveLimit(cheat, unit);
    if (used >= limit) {
        if (depth === 0 && ownerTeam != null) {
            spawnSovereignCleaveZone(sourceBuild, ownerTeam, x, y, 240, 34, true, uid);
        }
        triggerExecuteNova(x, y, uid, false, ownerTeam, snap, sourceBuild, depth);
    }
    return true;
};

// EndCheat anti-regen ratchet: preserve native revives, reject only HP/shield gains
// that happen without a corresponding increase to EndCheatState.revivesUsed().
Events.run(Trigger.update, function() {
    if (!Vars.state.isPlaying()) return;
    var expired = [];
    for (var key in sovereignEndRatchet) {
        if (!Object.prototype.hasOwnProperty.call(sovereignEndRatchet, key)) continue;
        var rec = sovereignEndRatchet[key];
        if (rec == null || !isEntityAlive(rec.unit) || rec.cheat == null || Time.time > rec.expires) {
            expired.push(key);
            continue;
        }
        var unit = rec.unit, cheat = rec.cheat;
        var currentHp = readEndTrueHealth(cheat, unit);
        var currentRevives = readEndRevivesUsed(cheat);
        if (currentRevives > rec.lastRevivesUsed) {
            rec.lastRevivesUsed = currentRevives;
            rec.minTrueHp = currentHp;
            rec.minShield = Math.max(0, unit.shield || 0);
            rec.execPending = false;
        } else {
            if (currentHp > rec.minTrueHp + 0.5) {
                invokeEndCheatSubtract(cheat, unit, currentHp - rec.minTrueHp);
            } else {
                rec.minTrueHp = Math.min(rec.minTrueHp, currentHp);
            }
            var currentShield = Math.max(0, unit.shield || 0);
            if (currentShield > rec.minShield) {
                unit.shield = rec.minShield;
            } else {
                rec.minShield = currentShield;
            }
        }
        rec.expires = Time.time + 480;
    }
    for (var i = 0; i < expired.length; i++) delete sovereignEndRatchet[expired[i]];
});

// End of v2.24.4 Create EndCheat bridge.


// ============================================================================
// v2.24.5 — CREATE DESPONDENCY AUTHORITATIVE GODSLAYER FIX
// - Identify EndGroundUnit even if reflective access to its `cheat` field fails.
// - Prefer EndCheatState.subtract(), then settle() immediately.
// - Fall back to EndHealthLedger.get/put and invoke native kill/revive handling.
// - Never route EndGroundUnit targets into ordinary Unit.health-only erosion.
// - Despondency receives stronger Dominion pressure and a higher execute threshold.
// Mindustry v160.7 / Android Rhino ES5.
// ============================================================================

var v245CreateCheatFieldCache = {};
var v245CreateLedgerApi = null;
var v245CreateLedgerClass = null;
var v245CreateSettleMethodCache = {};

function v245LoadCreateClass(name, unit){
    try{
        if(unit != null){
            var cl = unit.getClass().getClassLoader();
            if(cl != null) return cl.loadClass(name);
        }
    }catch(e1){}
    try{
        if(Vars.mods != null && typeof Vars.mods.mainLoader === "function"){
            var ml = Vars.mods.mainLoader();
            if(ml != null) return ml.loadClass(name);
        }
    }catch(e2){}
    try{
        return java.lang.Class.forName(name);
    }catch(e3){}
    return null;
}

function isCreateEndGroundUnit(unit){
    if(unit == null) return false;
    try{
        return classHierarchyContainsName(
            unit.getClass(),
            "zzw.content.units.entities.EndGroundUnit"
        );
    }catch(e){
        return false;
    }
}

function isCreateDespondency(unit){
    if(unit == null) return false;
    try{
        if(classHierarchyContainsName(
            unit.getClass(),
            "zzw.content.units.flame.unit.DespondencyUnit"
        )) return true;
    }catch(e){}
    return isXiaoChenUnit(unit);
}

function getCreateEndCheatFieldV245(unit){
    if(unit == null) return null;
    var cls = unit.getClass();
    var clsName = String(cls.getName());
    if(Object.prototype.hasOwnProperty.call(v245CreateCheatFieldCache, clsName)){
        return v245CreateCheatFieldCache[clsName] || null;
    }

    var found = null;
    var cur = cls;
    while(cur != null){
        var name = "";
        try{ name = String(cur.getName()); }catch(e1){ break; }
        if(name.indexOf("mindustry.gen.") === 0 || name.indexOf("java.") === 0) break;
        try{
            var field = cur.getDeclaredField("cheat");
            if(field != null &&
                String(field.getType().getName()) === "zzw.content.units.anticheat.EndCheatState"){
                field.setAccessible(true);
                found = field;
                break;
            }
        }catch(noField){}
        try{ cur = cur.getSuperclass(); }catch(e2){ break; }
    }

    v245CreateCheatFieldCache[clsName] = found || false;
    return found;
}

// Replace the earlier bridge with a class-hierarchy-aware accessor.
getEndCheatState = function(unit){
    if(unit == null) return null;
    try{
        var f = getCreateEndCheatFieldV245(unit);
        return f != null ? f.get(unit) : null;
    }catch(e){
        return null;
    }
};

function v245GetLedgerApi(unit){
    if(v245CreateLedgerApi != null) return v245CreateLedgerApi;

    var ledger = v245LoadCreateClass(
        "zzw.content.units.anticheat.EndHealthLedger",
        unit
    );
    if(ledger == null) return null;

    try{
        v245CreateLedgerClass = ledger;
        v245CreateLedgerApi = {
            get: ledger.getMethod("get", [Unit, java.lang.Float.TYPE]),
            put: ledger.getMethod("put", [Unit, java.lang.Float.TYPE])
        };
        return v245CreateLedgerApi;
    }catch(e){
        v245CreateLedgerApi = null;
        return null;
    }
}

function v245ReadLedgerHealth(unit, fallback){
    var api = v245GetLedgerApi(unit);
    if(api == null || unit == null) return fallback;
    try{
        var value = Number(api.get.invoke(null, [
            unit,
            new java.lang.Float(fallback)
        ]));
        return isFinite(value) ? value : fallback;
    }catch(e){
        return fallback;
    }
}

function v245WriteLedgerHealth(unit, value){
    var api = v245GetLedgerApi(unit);
    if(api == null || unit == null || !isFinite(value)) return false;
    try{
        api.put.invoke(null, [
            unit,
            new java.lang.Float(value)
        ]);
        return true;
    }catch(e){
        return false;
    }
}

function v245SettleEndCheat(cheat, unit){
    if(cheat == null || unit == null) return -1;
    var result = -1;

    try{
        result = Number(cheat.settle(unit));
    }catch(directError){
        try{
            var key = String(cheat.getClass().getName()) + "#settle";
            var method = v245CreateSettleMethodCache[key];
            if(method === undefined){
                method = cheat.getClass().getMethod("settle", [Unit]);
                method.setAccessible(true);
                v245CreateSettleMethodCache[key] = method;
            }
            result = Number(method.invoke(cheat, [unit]));
        }catch(reflectError){
            result = -1;
        }
    }

    // EndCheatState.FATAL = 2. Calling the native EndGroundUnit.kill()
    // preserves Create's own denyDeath/reviveLimit decision.
    if(result === 2){
        try{
            if(unit.isAdded()) unit.kill();
        }catch(killError){}
    }
    return result;
}

// Authoritative subtraction API. A successful subtract is followed by settle(),
// so zero trueHealth is processed now instead of waiting for a later unit update.
invokeEndCheatSubtract = function(cheat, unit, amount){
    if(cheat == null || unit == null || !(amount > 0) || !isFinite(amount)) return false;

    var applied = false;
    try{
        cheat.subtract(unit, amount);
        applied = true;
    }catch(directError){
        try{
            var method = getCreateEndCheatMethod(
                cheat,
                "subtract",
                [Unit, java.lang.Float.TYPE]
            );
            if(method != null){
                method.invoke(cheat, [
                    unit,
                    new java.lang.Float(amount)
                ]);
                applied = true;
            }
        }catch(reflectError){}
    }

    if(applied) v245SettleEndCheat(cheat, unit);
    return applied;
};

readEndTrueHealth = function(cheat, unit){
    if(cheat != null){
        try{
            var value = Number(cheat.trueHealth());
            if(isFinite(value)) return value;
        }catch(directError){
            try{
                var method = getCreateEndCheatMethod(cheat, "trueHealth", null);
                if(method != null){
                    var reflected = Number(method.invoke(cheat));
                    if(isFinite(reflected)) return reflected;
                }
            }catch(reflectError){}
        }
    }
    return unit != null ? v245ReadLedgerHealth(unit, unit.health) : 0;
};

readEndTrueMaxHealth = function(cheat, unit){
    if(cheat != null){
        try{
            var value = Number(cheat.trueMaxHealth());
            if(isFinite(value) && value > 0) return value;
        }catch(directError){
            try{
                var method = getCreateEndCheatMethod(cheat, "trueMaxHealth", null);
                if(method != null){
                    var reflected = Number(method.invoke(cheat));
                    if(isFinite(reflected) && reflected > 0) return reflected;
                }
            }catch(reflectError){}
        }
    }
    return Math.max(1, unit != null && unit.maxHealth > 0 ?
        unit.maxHealth : (unit != null && unit.type != null ? unit.type.health : 1000));
};

// Final safety net for cases where the `cheat` field is hidden by Android reflection.
// EndGroundUnit.update()/kill() reads this ledger, so this remains authoritative.
function v245ApplyCreateEndDamage(unit, cheat, amount){
    if(unit == null || !(amount > 0) || !isFinite(amount)) return false;

    if(cheat != null && invokeEndCheatSubtract(cheat, unit, amount)){
        return true;
    }

    var fallback = cheat != null ? readEndTrueHealth(cheat, unit) : unit.health;
    var current = v245ReadLedgerHealth(unit, fallback);
    if(!isFinite(current) || current < 0) return false;

    var next = Math.max(0, current - amount);
    if(!v245WriteLedgerHealth(unit, next)) return false;

    try{ unit.health = Math.min(Math.max(0, unit.health), next); }catch(e1){}

    if(cheat != null){
        v245SettleEndCheat(cheat, unit);
    }else if(next <= 0){
        // EndGroundUnit.kill() asks its own EndCheatState to read the ledger,
        // then performs the unit's native reviveLimit/death handling.
        try{ if(unit.isAdded()) unit.kill(); }catch(e2){}
    }
    return true;
}

// Explicitly qualify Create EndGroundUnit bosses, even if `cheat` reflection fails.
var v245PreviousIsModdedBossUnit = isModdedBossUnit;
isModdedBossUnit = function(unit){
    if(isCreateEndGroundUnit(unit)) return true;
    return v245PreviousIsModdedBossUnit(unit);
};

// Hard route for all EndGroundUnit targets. Never send these through the normal
// visible-health handler, which can be overwritten from EndHealthLedger.
var v245PreviousDealVoidTrueDamage = dealVoidTrueDamage;
var v245CreateEndDamageDispatch = false;
dealVoidTrueDamage = function(unit, amount, sourceBuild){
    if(!isSovereignUnit(sourceBuild)){
        return v245PreviousDealVoidTrueDamage(unit, amount, sourceBuild);
    }
    if(unit == null || unit.dead || !(amount > 0) || !isFinite(amount)) return;

    var cheat = getEndCheatState(unit);
    if(cheat == null && !isCreateEndGroundUnit(unit)){
        return v245PreviousDealVoidTrueDamage(unit, amount, sourceBuild);
    }
    if(v245CreateEndDamageDispatch) return;

    v245CreateEndDamageDispatch = true;
    try{
        markSovereignVictim(unit, sourceBuild);

        // Drain shield as a separate layer, but apply the full Void amount to
        // authoritative trueHealth. This is intentionally a Godslayer bypass.
        if(unit.shield > 0){
            var shieldCut = Math.max(amount * 0.75, unit.shield * 0.10);
            unit.shield = Math.max(0, unit.shield - shieldCut);
            unit.shieldAlpha = 1.0;
        }

        var applied = v245ApplyCreateEndDamage(unit, cheat, amount);
        if(!applied){
            // No fake success and no ordinary-health fallback for ledger targets.
            return;
        }

        unit.hitTime = 1.0;
        if(cheat != null) updateEndCheatRatchet(unit, cheat);
        checkSovereignKillSteal(unit, sourceBuild);
    }finally{
        v245CreateEndDamageDispatch = false;
    }
};

// More decisive Despondency counter: 18% authoritative HP/sec plus an 8% burst
// cleave every 1.6s. Execute threshold raised to 62%; EndCheat reviveLimit remains
// fully respected (Despondency is registered with reviveLimit = 0).


// ============================================================================
// v2.24.6: Despondency execution lockout, Ancient Sovereign only
// Checked against Create source: DespondencyAI.mainTarget()/endDeathFailed() are public,
// WeaponMount.target/shoot are public, and clearing the target makes
// EndDespondencyWeapon.update() reset its own stage and spears.
// ============================================================================
var DESPONDENCY_AI_CLASS = "zzw.content.units.flame.unit.DespondencyAI";
var DESPONDENCY_MOUNT_CLASS = "zzw.content.units.flame.unit.weapons.EndDespondencyWeapon$DespondencyMount";
var despondencyLockoutError = false;

// Balance knobs (v2.25.0)
var EXECUTION_GRACE = 60 * 60;   // ticks before Despondency may execute a Sovereign
var VOID_KILL_SECONDS = 150;     // Void damage alone needs this long per Sovereign
var OTHER_KILL_SECONDS = 60;     // same, for every other strong Create unit
var STRONG_HEALTH = 20000;       // weaker units are not throttled
var executionClock = {};

function isStrongCreateUnit(u) {
    if (u == null || u.type == null || u.type.minfo == null || u.type.minfo.mod == null) return false;
    return String(u.type.minfo.mod.name) === "create" && u.maxHealth >= STRONG_HEALTH;
}
var voidBudget = {};
Events.on(ResetEvent, cons(function() { executionClock = {}; voidBudget = {}; }));

function getUnitController(u) {
    if (u == null) return null;
    try {
        return typeof u.controller === "function" ? u.controller() : u.controller;
    } catch (e) {
        return null;
    }
}

function isBeingExecuted(sov) {
    var found = false;
    try {
        Groups.unit.each(cons(function(u) {
            if (found || !isCreateDespondency(u)) return;
            var ai = getUnitController(u);
            if (found || ai == null || String(ai.getClass().getName()) !== DESPONDENCY_AI_CLASS) return;
            var mounts = u.mounts;
            if (mounts == null) return;
            for (var i = 0; i < mounts.length; i++) {
                var m = mounts[i];
                if (m != null && String(m.getClass().getName()) === DESPONDENCY_MOUNT_CLASS &&
                    m.stage > 0 && m.target != null && m.target.id === sov.id) found = true;
            }
        }));
    } catch (e) {}
    return found;
}

// Cap Sovereign's Void damage to Despondency (all sources share one budget)
var uncappedDealVoidTrueDamage = dealVoidTrueDamage;
dealVoidTrueDamage = function(unit, amount, sourceBuild) {
    if (unit != null && amount > 0 && isSovereignUnit(sourceBuild) && (isCreateDespondency(unit) || isStrongCreateUnit(unit))) {
        var perSecond = readEndTrueMaxHealth(getEndCheatState(unit), unit) / (isCreateDespondency(unit) ? VOID_KILL_SECONDS : OTHER_KILL_SECONDS);
        var key = sourceBuild.id + ":" + unit.id;
        var b = voidBudget[key];
        if (!b) b = voidBudget[key] = { left: perSecond, time: Time.time };
        b.left = Math.min(perSecond, b.left + perSecond * (Time.time - b.time) / 60);
        b.time = Time.time;
        amount = Math.min(amount, b.left);
        if (amount <= 0) return;
        b.left -= amount;
    }
    return uncappedDealVoidTrueDamage(unit, amount, sourceBuild);
};

// Despondency can only be executed once it is nearly dead
var DESPONDENCY_EXECUTE_AT = 0.10;
var uncappedTryExecuteUnit = tryExecuteUnit;
tryExecuteUnit = function(unit, execPct, sourceBuild, chainDepth) {
    if (isSovereignUnit(sourceBuild) && !isCreateDespondency(unit) && isStrongCreateUnit(unit)) {
        var c = getEndCheatState(unit);
        if (readEndTrueHealth(c, unit) > readEndTrueMaxHealth(c, unit) * DESPONDENCY_EXECUTE_AT) return false;
    }
    if (!isSovereignUnit(sourceBuild) || !isCreateDespondency(unit)) {
        return uncappedTryExecuteUnit(unit, execPct, sourceBuild, chainDepth);
    }
    if (unit.dead) return false;
    var cheat = getEndCheatState(unit);
    var hp = readEndTrueHealth(cheat, unit);
    if (!(hp > 0) || hp > readEndTrueMaxHealth(cheat, unit) * DESPONDENCY_EXECUTE_AT) return false;
    unit.shield = 0;
    if (!v245ApplyCreateEndDamage(unit, cheat, hp + 1)) return false;
    checkSovereignKillSteal(unit, sourceBuild);
    if (!Vars.headless) {
        executeEffect.at(unit.x, unit.y, unit.hitSize);
        executeSfx.at(unit.x, unit.y);
    }
    return true;
};

function cancelDespondencyExecution(unit) {
    if (!isCreateDespondency(unit)) return false;
    var ai = getUnitController(unit);
    if (ai == null || String(ai.getClass().getName()) !== DESPONDENCY_AI_CLASS) return false;
    var mounts = unit.mounts;
    if (mounts == null) return false;
    for (var i = 0; i < mounts.length; i++) {
        var mount = mounts[i];
        if (mount == null || String(mount.getClass().getName()) !== DESPONDENCY_MOUNT_CLASS) continue;
        var onMount = isSovereignUnit(mount.target) ? mount.target : null;
        var onAi = (typeof ai.mainTarget === "function" && isSovereignUnit(ai.mainTarget())) ? ai.mainTarget() : null;
        var sov = onMount != null ? onMount : onAi;
        if (sov == null) return false;
        var key = String(sov.id);
        if (executionClock[key] === undefined) executionClock[key] = Time.time;
        if (Time.time - executionClock[key] >= EXECUTION_GRACE) return false; // grace over
        ai.endDeathFailed();
        mount.target = null;
        mount.shoot = false;
        purgeDespondencySpearsFor(sov);
        return true;
    }
    return false;
}

Events.run(Trigger.update, function() {
    if (!Vars.state.isPlaying() || Vars.net.client()) return;
    var un = Groups.unit.size();
    for (var ui = 0; ui < un; ui++) {
        var u = Groups.unit.index(ui);
        if (u == null || u.dead) continue;
        try {
            cancelDespondencyExecution(u);
        } catch (e) {
            if (!despondencyLockoutError) {
                despondencyLockoutError = true;
                Log.err("Despondency lockout failed: " + e);
            }
        }
    }
});

// ============================================================================
// v2.24.7: remove dead Create End units
// EndGroundUnit.update() returns early at zero health, so a dead flying unit
// never reaches the step that removes it (and its hit flash never fades).
// ============================================================================
var END_GROUND_CLASS = "zzw.content.units.entities.EndGroundUnit";
var endCorpseError = false;
var _v2256EndCorpseTick = 0;

function isStuckEndCorpse(unit) {
    if (unit == null || !unit.dead) return false;
    var cls = unit.getClass();
    while (cls != null) {
        if (String(cls.getName()) === END_GROUND_CLASS) {
            var th = typeof unit.trueHealth === "function" ? unit.trueHealth() : readEndTrueHealth(getEndCheatState(unit), unit);
            return th <= 0;
        }
        cls = cls.getSuperclass();
    }
    return false;
}

Events.run(Trigger.update, function() {
    if (!Vars.state.isPlaying() || Vars.net.client()) return;
    _v2256EndCorpseTick++;
    if (_v2256EndCorpseTick < 12) return;
    _v2256EndCorpseTick = 0;
    var corpses = null; // collect first: never remove while iterating the group
    try {
        var un = Groups.unit.size();
        for (var ui = 0; ui < un; ui++) {
            var u = Groups.unit.index(ui);
            if (u != null && u.dead && isStuckEndCorpse(u)) {
                if (corpses == null) corpses = [];
                corpses.push(u);
            }
        }
        if (corpses != null) {
            for (var i = 0; i < corpses.length; i++) Call.unitDestroy(corpses[i].id);
        }
    } catch (e) {
        if (!endCorpseError) {
            endCorpseError = true;
            Log.err("End corpse cleanup failed: " + e);
        }
    }
});

// ============================================================================
// v2.24.12: open the gate console straight from a tap
// The button strip does not appear for some players, so do not depend on it.
// "commandable" is switched off in case command selection is swallowing the tap.
// ============================================================================
ancientJumpGate.commandable = false;

Events.on(TapEvent, cons(function(ev) {
    if (Vars.headless || ev.player !== Vars.player || ev.tile == null) return;
    if (typeof warpArmed !== "undefined" && warpArmed) return;
    var build = ev.tile.build;
    if (build == null || build.block !== ancientJumpGate || build.team !== Vars.player.team()) return;
    try {
        openAncientGateConsole(build);
    } catch (e) {
        var msg = "Gate console failed: " + e + " (line " + e.lineNumber + ")";
        Log.err(msg);
        Vars.ui.showInfo(msg);
    }
}));

// ============================================================================
// v2.25.1: Ancient Celestial VFX Toolkit & Sovereign visual overhaul
// Every drawing call is guarded: an error switches these effects off, never crashes.
// ============================================================================
var SOVEREIGN_FX_STRENGTH = 1.0; // 0 turns the extra effects off
var sovereignFxBroken = false;

function safeFx(draw) {
    if (sovereignFxBroken || SOVEREIGN_FX_STRENGTH <= 0) return;
    try {
        draw();
    } catch (e) {
        sovereignFxBroken = true;
        Log.err("Sovereign extra effects switched off: " + e);
    }
    Draw.blend();
    Draw.reset();
}

// Crisp additive 4-point celestial star flare
function starFlare(x, y, rad, thick, rot, color, alpha, z) {
    var a = Mathf.clamp(alpha * SOVEREIGN_FX_STRENGTH);
    if (a <= 0.01 || rad <= 0.5) return;
    Draw.z(z != null ? z : Layer.effect);
    Draw.blend(Blending.additive);
    Draw.color(color, a * 0.85);
    for (var i = 0; i < 4; i++) {
        var ang = rot + i * 90;
        Drawf.tri(x, y, thick, rad, ang);
    }
    Draw.color(color, a * 0.45);
    for (var j = 0; j < 4; j++) {
        var dAng = rot + 45 + j * 90;
        Drawf.tri(x, y, thick * 0.55, rad * 0.48, dAng);
    }
    Draw.color(Color.white, a);
    for (var k = 0; k < 4; k++) {
        Drawf.tri(x, y, thick * 0.42, rad * 0.62, rot + k * 90);
    }
    Fill.circle(x, y, thick * 0.45);
    Draw.blend();
}

// Segmented geometric celestial tech-ring (clean broken arcs instead of flat circles)
function drawArcRing(x, y, rad, arcs, spanDeg, rot, stroke, color, alpha, z) {
    var a = Mathf.clamp(alpha);
    if (a <= 0.01 || rad <= 0.5 || stroke <= 0.1) return;
    Draw.z(z != null ? z : Layer.effect);
    Draw.color(color, a);
    Lines.stroke(stroke);
    var step = 360 / arcs;
    var segs = Math.max(4, Math.min(10, Math.ceil(spanDeg / 10)));
    for (var i = 0; i < arcs; i++) {
        var start = rot + i * step;
        var px = x + Mathf.cosDeg(start) * rad;
        var py = y + Mathf.sinDeg(start) * rad;
        for (var s = 1; s <= segs; s++) {
            var ang = start + spanDeg * (s / segs);
            var nx = x + Mathf.cosDeg(ang) * rad;
            var ny = y + Mathf.sinDeg(ang) * rad;
            Lines.line(px, py, nx, ny);
            px = nx;
            py = ny;
        }
    }
}

// Faceted diamond spark / shrapnel shard
function drawDiamondSpark(x, y, w, len, ang, color, alpha) {
    Draw.color(color, alpha);
    Drawf.tri(x, y, w, len, ang);
    Drawf.tri(x, y, w, len * 0.38, ang + 180);
}

function impactBurst(size, color) {
    return new Effect(28, size * 8, cons(function(e) {
        safeFx(function() {
            var fin = e.fin(), fout = e.fout();
            var grow = Interp.pow3Out.apply(fin);
            gateBloom(e.x, e.y, size * (0.7 + 1.15 * grow), color, fout * fout * 0.72 * SOVEREIGN_FX_STRENGTH);
            starFlare(e.x, e.y, size * (1.55 * fout + 0.25), size * 0.22 * fout, (e.id % 90) + fin * 22, color, fout * 0.9);
            Draw.z(Layer.effect);
            Draw.color(Color.white, color, fin);
            Lines.stroke(3.2 * fout);
            Lines.circle(e.x, e.y, size * 1.45 * grow);
            Lines.stroke(1.4 * fout);
            Lines.circle(e.x, e.y, size * 0.9 * Interp.pow2Out.apply(fin));
            for (var i = 0; i < 6; i++) {
                var ang = i * 60 + (e.id * 17) % 60;
                var d = size * (0.4 + 1.55 * grow);
                var sx = e.x + Angles.trnsx(ang, d), sy = e.y + Angles.trnsy(ang, d);
                drawDiamondSpark(sx, sy, size * 0.12 * fout, size * 0.45 * fout, ang, i % 2 === 0 ? Color.white : color, fout);
            }
        });
    }));
}

// Bigger impacts and longer trails on the ship's own projectiles
[
    [shipReaperBullet, 18, COL_VOID_BRIGHT, 3],
    [solarLanceBullet, 34, COL_ANCIENT_GOLD, 0],
    [prowSpinalBullet, 54, COL_ANCIENT_GOLD, 5],
    [chronoSwarmMissile, 24, COL_VOID_BRIGHT, 3],
    [sovereignSlashHitterBullet, 40, COL_ANCIENT_GOLD, 0]
].forEach(function(row) {
    var bullet = row[0];
    try {
        bullet.hitEffect = new MultiEffect(bullet.hitEffect, impactBurst(row[1], row[2]));
        if (row[3] > 0) {
            bullet.trailColor = row[2];
            bullet.trailWidth = Math.max(bullet.trailWidth, row[3]);
            bullet.trailLength = Math.max(bullet.trailLength, 14);
        }
    } catch (e) {
        Log.err("Sovereign impact effect skipped: " + e);
    }
});

// Refined Celestial Halo around the Sovereign's dorsal reactor + crisp star-flare muzzle flashes
Events.run(Trigger.draw, function() {
    safeFx(function() {
        Groups.unit.each(cons(function(u) {
            if (!isSovereignUnit(u) || u.dead) return;
            var t = Time.time;
            var rot = u.rotation - 90;
            var cx = u.x + Angles.trnsx(rot, 0, -40.25);
            var cy = u.y + Angles.trnsy(rot, 0, -40.25);
            var pulse = Mathf.absin(t, 12, 1);

            // Subtle ambient void-gold aura sitting under the hull edge
            gateBloom(cx, cy, 118 + pulse * 14, COL_VOID_BRIGHT, 0.14 * SOVEREIGN_FX_STRENGTH, Layer.flyingUnit - 0.02);

            // Dual counter-rotating segmented celestial tech-rings centered on the dorsal Reaper core
            var outerR = 76 + pulse * 3;
            var innerR = 54 - pulse * 2;
            drawArcRing(cx, cy, outerR, 4, 52, t * 0.55, 2.2, COL_ANCIENT_GOLD, 0.52, Layer.flyingUnit + 0.07);
            drawArcRing(cx, cy, innerR, 3, 70, -t * 0.85, 1.5, COL_VOID_BRIGHT, 0.45, Layer.flyingUnit + 0.07);

            // 4 diamond energy motes riding the outer celestial ring
            Draw.z(Layer.flyingUnit + 0.08);
            Draw.blend(Blending.additive);
            for (var i = 0; i < 4; i++) {
                var ang = t * 0.55 + i * 90 + 26;
                var mx = cx + Angles.trnsx(ang, outerR);
                var my = cy + Angles.trnsy(ang, outerR);
                drawDiamondSpark(mx, my, 3.2, 10.5, ang + 90, COL_ANCIENT_GOLD, 0.82);
                Draw.color(Color.white, 0.9);
                Fill.circle(mx, my, 2.0);
            }
            Draw.blend();

            // Crisp additive 4-point star-flare muzzle flashes whenever weapons fire
            var mounts = u.mounts;
            for (var m = 0; m < mounts.length; m++) {
                var mount = mounts[m];
                if (mount.heat <= 0.18) continue;
                var w = mount.weapon;
                var wx = u.x + Angles.trnsx(rot, w.x, w.y);
                var wy = u.y + Angles.trnsy(rot, w.x, w.y);
                var h = mount.heat;
                gateBloom(wx, wy, 12 + 22 * h, COL_ANCIENT_GOLD, h * 0.55 * SOVEREIGN_FX_STRENGTH);
                starFlare(wx, wy, 14 + 24 * h, 2.6 + 3.2 * h, u.rotation + mount.rotation, COL_ANCIENT_GOLD, h * 0.85);
            }
        }));
    });
});

// ============================================================================
// v2.28.1: TRUE 3D GARGANTUA SINGULARITY ENGINE ON THE ANCIENT SOVEREIGN
// - Dynamic 3D gyroscopic precession inside the Sovereign's open octagonal aft bay
// - 5-band 3D perspective relativistic accretion disk with Doppler beaming
//   (hot white-gold approaching side -> amber-violet receding side; front/back occluded!)
// - Iconic Interstellar-style upper & lower Einstein gravitational lensing arches
// - Pitch-black Event Horizon sphere + razor-sharp white-gold double photon ring
// - Translucent 3D spin-axis relativistic polar plasma jets + twisting 3D helices
// - Dual counter-precessing 3D Pre-Serpulo magnetic containment rings & 3D infall comets
// ============================================================================
var singularityBroken = false;
var COL_EVENT_HORIZON = Color.valueOf("040208");
var SINGULARITY_DISK_BANDS = [
    [1.14, 0.17, 0.96],
    [1.42, 0.21, 0.84],
    [1.76, 0.21, 0.64],
    [2.12, 0.17, 0.44],
    [2.46, 0.11, 0.26]
];
var SINGULARITY_ARCH_LAYERS = [
    [1.06, 0.24, 0.72],
    [1.16, 0.14, 0.94],
    [1.28, 0.09, 0.46]
];

function drawSingularity3DDisk(x, y, rad, t, pitch, yaw, roll, cam, frontOnly, isCorrupt, tierColor) {
    var segs = 28;
    var step = (Math.PI * 2) / segs;
    var bands = SINGULARITY_DISK_BANDS;
    var hotCol = isCorrupt ? COL_CRIMSON : COL_ANCIENT_GOLD;
    var coolCol = isCorrupt ? COL_VOID_BRIGHT : COL_ANCIENT_ORANGE;

    for (var b = 0; b < bands.length; b++) {
        var r = rad * bands[b][0];
        var wm = bands[b][1];
        var am = bands[b][2];
        var prevSx = 0, prevSy = 0, prevZ = 0, prevP = 1;

        for (var i = 0; i <= segs; i++) {
            var a = i * step;
            var pt = v3ProjectPoint(x, y, Math.cos(a) * r, Math.sin(a) * r, 0, pitch, yaw, roll, cam, 0);
            var sx = pt.sx, sy = pt.sy, pz = pt.z, pp = pt.p;
            if (i > 0) {
                var zMid = (prevZ + pz) * 0.5;
                if ((zMid >= 0) === frontOnly) {
                    var pm = (prevP + pp) * 0.5;
                    // Relativistic Doppler beaming: approaching edge glows blinding white-gold!
                    var dop = 0.56 - 0.44 * Math.cos(a);
                    var streak = 0.74 + 0.26 * Math.sin(a * 5.0 - t * (0.14 - b * 0.02) + b * 1.4);
                    if (b === 0) {
                        Draw.color(hotCol, Color.white, dop);
                    } else if (b === 4) {
                        Draw.color(COL_VOID_DARK, tierColor || COL_VOID_BRIGHT, dop);
                    } else {
                        Draw.color(coolCol, hotCol, dop);
                    }
                    Draw.alpha(Mathf.clamp(am * (0.42 + 0.78 * dop) * streak * (frontOnly ? 1.0 : 0.72), 0, 1));
                    Lines.stroke(rad * wm * pm * (0.68 + 0.48 * dop));
                    Lines.line(prevSx, prevSy, sx, sy);
                    if (b === 0 && frontOnly && dop > 0.52) {
                        Draw.color(Color.white, (dop - 0.52) * 1.75 * streak);
                        Lines.stroke(rad * 0.065 * pm);
                        Lines.line(prevSx, prevSy, sx, sy);
                    }
                }
            }
            prevSx = sx; prevSy = sy; prevZ = pz; prevP = pp;
        }
    }
}

function drawSingularity3DPolarJet(x, y, rad, core, t, pitch, yaw, roll, cam, sign, isCorrupt, tierColor) {
    var jetLen = rad * (2.65 + Mathf.absin(t, 4.5, 0.45));
    var p0 = v3ProjectPoint(x, y, 0, 0, sign * core * 0.96, pitch, yaw, roll, cam, 0);
    var x0 = p0.sx, y0 = p0.sy, z0 = p0.z;
    var p1 = v3ProjectPoint(x, y, 0, 0, sign * (core * 0.96 + jetLen), pitch, yaw, roll, cam, 0);
    var x1 = p1.sx, y1 = p1.sy;

    var jAng = Angles.angle(x0, y0, x1, y1);
    var jDst = Mathf.dst(x0, y0, x1, y1);
    if (jDst < 2) return;
    var depthFade = (z0 >= 0) ? 1.0 : 0.65;
    var hotCol = isCorrupt ? COL_CRIMSON : COL_ANCIENT_GOLD;

    // Soft translucent relativistic beam plumes emerging cleanly from the north/south poles
    Draw.color(tierColor || COL_VOID_BRIGHT, 0.24 * depthFade);
    Drawf.tri(x0, y0, rad * 0.46, jDst * 1.08, jAng);
    Draw.color(hotCol, 0.34 * depthFade);
    Drawf.tri(x0, y0, rad * 0.24, jDst * 0.92, jAng);
    Draw.color(Color.white, 0.56 * depthFade);
    Drawf.tri(x0, y0, rad * 0.10, jDst * 0.72, jAng);

    // 3D twisting plasma helix wrapping around the jet axis
    var prevX = 0, prevY = 0;
    for (var i = 0; i <= 14; i++) {
        var u = i / 14.0;
        var rh = rad * (0.28 * (1.0 - 0.58 * u));
        var ha = u * 3.4 * Math.PI + t * 0.11 * sign;
        var pt = v3ProjectPoint(x, y, Math.cos(ha) * rh, Math.sin(ha) * rh, sign * (core * 0.98 + u * jetLen * 0.92), pitch, yaw, roll, cam, 0);
        if (i > 0) {
            var env = Math.sin(u * Math.PI);
            Draw.color(Color.white, tierColor || COL_VOID_BRIGHT, u);
            Draw.alpha(env * 0.68 * depthFade);
            Lines.stroke(rad * 0.062 * (1.0 - 0.45 * u) * pt.p);
            Lines.line(prevX, prevY, pt.sx, pt.sy);
        }
        prevX = pt.sx; prevY = pt.sy;
    }
}

function drawSingularity(x, y, rad, t, tierColor) {
    if (singularityBroken || rad <= 0.5) return;
    try {
        var isCorrupt = (tierColor === COL_CRIMSON || tierColor === COL_LOCKON);
        var hotCol = isCorrupt ? COL_CRIMSON : COL_ANCIENT_GOLD;
        var coolCol = isCorrupt ? COL_VOID_BRIGHT : COL_ANCIENT_ORANGE;
        var core = rad * 0.84;
        var cam = Math.max(150, rad * 7.2);

        // Majestic slow 3D gyroscopic precession so the black hole visibly breathes in 3D!
        var pitch = 1.24 + 0.09 * Math.sin(t * 0.014);
        var roll  = -0.26 + 0.11 * Math.cos(t * 0.011);
        var yaw   = 0.14 * Math.sin(t * 0.009);
        var cRoll = Math.cos(roll), sRoll = Math.sin(roll);

        // 1) Soft volumetric outer spacetime bloom
        Draw.z(Layer.flyingUnit + 0.04);
        gateBloom(x, y, rad * 3.1, hotCol, 0.26, Layer.flyingUnit + 0.04);
        gateBloom(x, y, rad * 2.1, tierColor || COL_VOID_BRIGHT, 0.22, Layer.flyingUnit + 0.04);

        // 2) BACK PASS (occluded cleanly behind the black Event Horizon sphere!)
        Draw.z(Layer.flyingUnit + 0.05);
        Draw.blend(Blending.additive);
        drawSingularity3DPolarJet(x, y, rad, core, t, pitch, yaw, roll, cam, -1, isCorrupt, tierColor);

        // Back halves of dual counter-precessing 3D Pre-Serpulo magnetic containment rings
        if (typeof draw3DRing === "function") {
            draw3DRing(x, y, rad * 2.55, 24, pitch - 0.44, yaw + t * 0.018, roll + 0.42, cam, 0, rad * 0.062, hotCol, COL_VOID_DARK, 0.68, 4, -1);
            draw3DRing(x, y, rad * 2.12, 22, pitch + 0.36, -yaw - t * 0.022, roll - 0.52, cam, 0, rad * 0.048, tierColor || COL_VOID_BRIGHT, COL_VOID_DARK, 0.58, 3, -1);
        }

        // Far half of 5-band 3D relativistic Doppler-beamed accretion disk
        drawSingularity3DDisk(x, y, rad, t, pitch, yaw, roll, cam, false, isCorrupt, tierColor);

        // 3) Iconic Interstellar Gargantua Upper & Lower Einstein Gravitational Lensing Arches
        var archLayers = SINGULARITY_ARCH_LAYERS;
        for (var ai = 0; ai < 2; ai++) {
            var aSign = (ai === 0) ? 1 : -1;
            var aScaleY = (aSign > 0) ? 1.03 : 0.91;
            var aAlphaM = (aSign > 0) ? 1.0 : 0.70;
            for (var li = 0; li < archLayers.length; li++) {
                var rOff = archLayers[li][0];
                var lwm = archLayers[li][1];
                var lAl = archLayers[li][2];
                var apx = 0, apy = 0;
                for (var s = 0; s <= 22; s++) {
                    var u = s / 22.0;
                    var ang = u * Math.PI;
                    var env = Math.sin(ang);
                    var dop = 0.55 - 0.45 * Math.cos(ang);
                    var lx = Math.cos(ang) * core * (rOff + 0.34 * (1.0 - env));
                    var ly = aSign * env * core * rOff * aScaleY;
                    var sx = x + lx * cRoll - ly * sRoll;
                    var sy = y + lx * sRoll + ly * cRoll;
                    if (s > 0 && env > 0.04) {
                        Draw.color(coolCol, li === 1 ? Color.white : hotCol, 0.35 + 0.65 * dop);
                        Draw.alpha(Mathf.clamp(lAl * env * (0.55 + 0.45 * dop) * aAlphaM, 0, 1));
                        Lines.stroke(rad * lwm * (0.45 + 0.62 * env));
                        Lines.line(apx, apy, sx, sy);
                    }
                    apx = sx; apy = sy;
                }
            }
        }
        Draw.blend();

        // 4) Pitch-Black 3D Event Horizon Sphere + Razor-Sharp Double Photon Ring
        Draw.z(Layer.flyingUnit + 0.055);
        Draw.color(COL_EVENT_HORIZON);
        Fill.circle(x, y, core);
        Draw.blend(Blending.additive);
        Draw.color(hotCol, 0.76);
        Lines.stroke(rad * 0.105);
        Lines.circle(x, y, core * 1.03);
        Draw.color(Color.white, 0.96);
        Lines.stroke(rad * 0.046);
        Lines.circle(x, y, core * 1.005);

        // 5) FRONT PASS (sweeps blazingly IN FRONT of the black Event Horizon sphere!)
        Draw.z(Layer.flyingUnit + 0.062);
        drawSingularity3DDisk(x, y, rad, t, pitch, yaw, roll, cam, true, isCorrupt, tierColor);

        // Front halves of dual counter-precessing 3D Pre-Serpulo magnetic containment rings
        if (typeof draw3DRing === "function") {
            draw3DRing(x, y, rad * 2.55, 24, pitch - 0.44, yaw + t * 0.018, roll + 0.42, cam, 0, rad * 0.062, hotCol, COL_VOID_DARK, 0.88, 4, 1);
            draw3DRing(x, y, rad * 2.12, 22, pitch + 0.36, -yaw - t * 0.022, roll - 0.52, cam, 0, rad * 0.048, tierColor || COL_VOID_BRIGHT, COL_VOID_DARK, 0.78, 3, 1);
        }

        // Front polar relativistic jet + twisting 3D plasma helix
        drawSingularity3DPolarJet(x, y, rad, core, t, pitch, yaw, roll, cam, 1, isCorrupt, tierColor);

        // 6) 14 True 3D Spiral-Infall Matter Comets orbiting & diving into the horizon
        for (var ci = 0; ci < 14; ci++) {
            var life = ((t / 95.0 + ci * 0.618) % 1.0);
            var pr = rad * (2.65 - 1.72 * life);
            var pa = ci * 2.39996 + life * life * 9.8;
            var pzOff = Math.sin(pa * 2.0 + ci) * rad * 0.14 * (1.0 - life);
            var pNow = v3ProjectPoint(x, y, Math.cos(pa) * pr, Math.sin(pa) * pr, pzOff, pitch, yaw, roll, cam, 0);
            var sxNow = pNow.sx, syNow = pNow.sy, zNow = pNow.z, pScale = pNow.p;
            // Occlude back-side comets behind the event horizon sphere
            if (zNow < 0 && Mathf.dst(x, y, sxNow, syNow) < core * 1.02) continue;
            var pNext = v3ProjectPoint(x, y, Math.cos(pa + 0.14) * (pr * 0.985), Math.sin(pa + 0.14) * (pr * 0.985), pzOff, pitch, yaw, roll, cam, 0);
            var tang = Angles.angle(sxNow, syNow, pNext.sx, pNext.sy);
            var cAlpha = Mathf.clamp(life * 3.2, 0, 1) * (zNow >= 0 ? 0.94 : 0.48);
            var cCol = (ci % 3 === 0) ? (tierColor || COL_VOID_BRIGHT) : hotCol;
            drawDiamondSpark(sxNow, syNow, rad * (0.082 - 0.036 * life) * pScale, rad * (0.28 - 0.11 * life) * pScale, tang, cCol, cAlpha);
        }
        Draw.blend();

        Drawf.light(x, y, rad * 3.6, hotCol, 0.64);
    } catch (e) {
        singularityBroken = true;
        Log.err("Singularity effect switched off: " + e);
    }
    Draw.blend();
    Draw.reset();
}

// ============================================================================
// v2.24.18 / v2.25.1: charged prow cannon and tactical warp jump
// Values to tune are below. Errors switch a feature off instead of crashing.
// ============================================================================
var CANNON_RANGE = 760;
var CANNON_COOLDOWN = 26 * 60;
var CANNON_CHARGE = 150;          // ticks of visible charging
var CANNON_UNIT_DAMAGE = 14000;   // once per beam; goes through normal/EndCheat damage rules
var CANNON_BUILD_DAMAGE = 6000;
var CANNON_NOSE = 230;            // muzzle distance ahead of the ship centre
var WARP_COOLDOWN = 24 * 60;
var WARP_MAX_RANGE = 960;         // 120 tiles max tactical warp range

var cannonState = {};
var cannonBroken = false;
var warpArmed = false, warpReadyAt = 0, warpBroken = false, warpLastTapTime = -999;
Events.on(ResetEvent, cons(function() { cannonState = {}; warpArmed = false; warpReadyAt = 0; warpLastTapTime = -999; }));

var cannonBeamFx = new Effect(46, 4000, cons(function(e) {
    if (e.data == null) return;
    var fin = e.fin(), fout = e.fout(), x2 = e.data.x2, y2 = e.data.y2;
    var ang = Angles.angle(e.x, e.y, x2, y2);
    var pulse = 1 + 0.14 * Mathf.sin(Time.time * 1.8);
    Draw.z(Layer.effect);
    Draw.blend(Blending.additive);
    Draw.color(COL_VOID_BRIGHT, 0.42 * fout);
    Lines.stroke(72 * fout * pulse);
    Lines.line(e.x, e.y, x2, y2);
    Draw.color(COL_ANCIENT_GOLD, 0.78 * fout);
    Lines.stroke(38 * fout * pulse);
    Lines.line(e.x, e.y, x2, y2);
    Draw.color(Color.white, fout);
    Lines.stroke(14 * fout);
    Lines.line(e.x, e.y, x2, y2);
    // Razor spearhead tip + muzzle backblast flare
    Draw.color(COL_ANCIENT_GOLD, fout);
    Drawf.tri(x2, y2, 48 * fout, 110, ang);
    Draw.color(Color.white, fout);
    Drawf.tri(x2, y2, 20 * fout, 80, ang);
    Draw.blend();
    gateBloom(e.x, e.y, 175 * fout + 40, COL_ANCIENT_GOLD, fout * 0.95);
    gateBloom(x2, y2, 140 * fout + 35, COL_VOID_BRIGHT, fout * 0.95);
    starFlare(e.x, e.y, 140 * fout, 18 * fout, ang, COL_ANCIENT_GOLD, fout);
    starFlare(x2, y2, 125 * fout, 16 * fout, ang + 45, COL_VOID_BRIGHT, fout);
    Draw.reset();
}));

var warpRiftFx = new Effect(60, 1200, cons(function(e) {
    var fin = e.fin(), fout = e.fout();
    var grow = Interp.pow3Out.apply(fin);
    var open = Mathf.sin(Math.min(1, fin * 1.25) * Mathf.PI);
    gateBloom(e.x, e.y, 110 + 160 * grow, COL_VOID_BRIGHT, fout * 0.9);
    Draw.z(Layer.effect);
    // Spatial void tear slit (pitch-black rift opening then snapping shut)
    Draw.color(Color.black, 0.92 * fout);
    Drawf.tri(e.x, e.y, 38 * open, 130 * (0.4 + 0.6 * open), e.rotation);
    Drawf.tri(e.x, e.y, 38 * open, 130 * (0.4 + 0.6 * open), e.rotation + 180);
    // Blazing rift rim & star flare
    Draw.blend(Blending.additive);
    Draw.color(COL_VOID_BRIGHT, 0.9 * fout);
    Lines.stroke(6 * fout);
    Lines.circle(e.x, e.y, 22 + 165 * grow);
    Draw.color(Color.white, fout);
    Drawf.tri(e.x, e.y, 14 * open, 155 * (0.4 + 0.6 * open), e.rotation);
    Drawf.tri(e.x, e.y, 14 * open, 155 * (0.4 + 0.6 * open), e.rotation + 180);
    Draw.blend();
    // Counter-rotating segmented hexagonal warp gates
    drawArcRing(e.x, e.y, 52 + 88 * grow, 6, 36, e.rotation + fin * 150, 4.2 * fout, COL_ANCIENT_GOLD, fout);
    drawArcRing(e.x, e.y, 36 + 64 * grow, 3, 72, e.rotation - fin * 190, 2.8 * fout, COL_VOID_BRIGHT, fout);
    starFlare(e.x, e.y, 165 * fout, 16 * fout, e.rotation, COL_VOID_BRIGHT, fout);
    for (var i = 0; i < 10; i++) {
        var a = i * 36 + fin * 85;
        var d = 40 + 160 * grow;
        drawDiamondSpark(e.x + Angles.trnsx(a, d), e.y + Angles.trnsy(a, d), 5.5 * fout, 24 * fout, a, i % 2 === 0 ? COL_ANCIENT_GOLD : COL_VOID_BRIGHT, fout);
    }
    Draw.reset();
}));

// Hyperspace slipstream corridor bridging warp origin -> destination
var warpSlipstreamFx = new Effect(44, 4000, cons(function(e) {
    if (e.data == null) return;
    var fin = e.fin(), fout = e.fout();
    var x2 = e.data.x2, y2 = e.data.y2;
    var ang = Angles.angle(e.x, e.y, x2, y2);
    var dist = Mathf.dst(e.x, e.y, x2, y2);
    if (dist < 4) return;
    Draw.z(Layer.effect);
    Draw.blend(Blending.additive);
    Draw.color(COL_VOID_BRIGHT, 0.55 * fout);
    Lines.stroke(42 * fout * fout);
    Lines.line(e.x, e.y, x2, y2);
    Draw.color(COL_ANCIENT_GOLD, 0.75 * fout);
    Lines.stroke(16 * fout * fout);
    Lines.line(e.x, e.y, x2, y2);
    Draw.color(Color.white, fout);
    Lines.stroke(5 * fout);
    Lines.line(e.x, e.y, x2, y2);
    // Stretched hyperspace speed-streaks racing down the slipstream
    var streakCount = Math.min(14, Math.max(5, Math.floor(dist / 65)));
    for (var i = 0; i < streakCount; i++) {
        var prog = ((i / streakCount) + fin * 1.45) % 1.0;
        var side = ((i * 37 % 11) - 5) * 9.5 * fout;
        var sx = Mathf.lerp(e.x, x2, prog) + Angles.trnsx(ang + 90, side);
        var sy = Mathf.lerp(e.y, y2, prog) + Angles.trnsy(ang + 90, side);
        drawDiamondSpark(sx, sy, 4.5 * fout, 38 * fout, ang, i % 2 === 0 ? Color.white : COL_ANCIENT_GOLD, fout * 0.9);
    }
    Draw.blend();
    if (typeof grandBolt === "function" && fin < 0.75) {
        grandBolt(e.x, e.y, x2, y2, e.id + Math.floor(Time.time / 3) * 7, 44 * fout, 5 * fout, COL_VOID_BRIGHT);
    }
    Draw.reset();
}));

function segmentDistance(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1;
    var k = Mathf.clamp(((px - x1) * dx + (py - y1) * dy) / Math.max(1, dx * dx + dy * dy));
    return Mathf.dst(px, py, x1 + dx * k, y1 + dy * k);
}

function getCannonMuzzle(u, out) {
    var mx = u.x + Angles.trnsx(u.rotation, CANNON_NOSE);
    var my = u.y + Angles.trnsy(u.rotation, CANNON_NOSE);
    out.x = mx;
    out.y = my;
    return out;
}

function nearestEnemy(u, range) {
    var best = null, bestDst = range;
    Groups.unit.each(cons(function(o) {
        if (o.dead || o.team === u.team) return;
        var d = Mathf.dst(u.x, u.y, o.x, o.y);
        if (d < bestDst) { best = o; bestDst = d; }
    }));
    if (best != null) return best;
    if (Vars.indexer != null) {
        var bestBuild = null, bestBuildDst = range;
        Vars.indexer.eachBlock(null, u.x, u.y, range, boolf(function(b) {
            return b != null && !b.dead && b.isValid() && b.team !== u.team;
        }), cons(function(b) {
            var d = Mathf.dst(u.x, u.y, b.x, b.y);
            if (d < bestBuildDst) { bestBuild = b; bestBuildDst = d; }
        }));
        return bestBuild;
    }
    return null;
}

function fireCannon(u, angle) {
    var x1 = u.x + Angles.trnsx(u.rotation, CANNON_NOSE), y1 = u.y + Angles.trnsy(u.rotation, CANNON_NOSE);
    var x2 = x1 + Angles.trnsx(angle, CANNON_RANGE), y2 = y1 + Angles.trnsy(angle, CANNON_RANGE);
    var hit = [];
    Groups.unit.each(cons(function(o) {
        if (!o.dead && o.team !== u.team && segmentDistance(o.x, o.y, x1, y1, x2, y2) <= 34 + o.hitSize / 2) hit.push(o);
    }));
    for (var i = 0; i < hit.length; i++) {
        var victim = hit[i];
        markSovereignVictim(victim, u);
        if (getEndCheatState(victim) != null || isCreateEndGroundUnit(victim) || isFlameEmpathy(victim)) {
            dealVoidTrueDamage(victim, CANNON_UNIT_DAMAGE, u);
        } else {
            victim.damage(CANNON_UNIT_DAMAGE);
            checkSovereignKillSteal(victim, u);
        }
    }

    var seen = {};
    var steps = Math.ceil(CANNON_RANGE / 8);
    for (var s = 0; s <= steps; s++) {
        var b = Vars.world.buildWorld(Mathf.lerp(x1, x2, s / steps), Mathf.lerp(y1, y2, s / steps));
        if (b == null || b.team === u.team || seen[b.id]) continue;
        seen[b.id] = true;
        b.damage(CANNON_BUILD_DAMAGE);
    }
    cannonBeamFx.at(x1, y1, angle, COL_ANCIENT_GOLD, { x2: x2, y2: y2 });
    if (!Vars.headless) {
        Effect.shake(14, 45, x1, y1);
        voidPulseSfx.at(x1, y1, 0.7, 1.0);
    }
}

Events.run(Trigger.update, function() {
    if (cannonBroken || !Vars.state.isPlaying() || Vars.net.client()) return;
    try {
        var ships = [];
        Groups.unit.each(cons(function(u) { if (isSovereignUnit(u) && !u.dead) ships.push(u); }));
        for (var i = 0; i < ships.length; i++) {
            var u = ships[i], key = String(u.id);
            var c = cannonState[key];
            if (!c) c = cannonState[key] = { cd: 5 * 60, charge: 0, angle: u.rotation };
            var mx = u.x + Angles.trnsx(u.rotation, CANNON_NOSE);
            var my = u.y + Angles.trnsy(u.rotation, CANNON_NOSE);
            if (c.charge > 0) {
                c.charge -= Time.delta;
                // track the target from the real prow muzzle, then hold aim for the last half second
                var t = c.charge > 30 ? nearestEnemy(u, CANNON_RANGE + CANNON_NOSE) : null;
                if (t != null) c.angle = Angles.angle(mx, my, t.x, t.y);
                if (c.charge <= 0) { c.cd = CANNON_COOLDOWN; fireCannon(u, c.angle); }
            } else {
                c.cd -= Time.delta;
                var target = c.cd <= 0 ? nearestEnemy(u, CANNON_RANGE + CANNON_NOSE) : null;
                if (target != null) {
                    c.charge = CANNON_CHARGE;
                    c.angle = Angles.angle(mx, my, target.x, target.y);
                    if (!Vars.headless) lanceChargeSfx.at(mx, my, 0.6, 1.0);
                }
            }
        }
    } catch (e) {
        cannonBroken = true;
        Log.err("Prow cannon switched off: " + e);
    }
});

// Converging prism aperture, bow-prong plasma arcs, laser sightline & rising star flare
Events.run(Trigger.draw, function() {
    if (cannonBroken) return;
    try {
        Groups.unit.each(cons(function(u) {
            var c = cannonState[String(u.id)];
            if (!c || c.charge <= 0 || u.dead || !isSovereignUnit(u)) return;
            var p = Mathf.clamp(1 - c.charge / CANNON_CHARGE);
            var p2 = p * p;
            var rot = u.rotation - 90;
            var x = u.x + Angles.trnsx(u.rotation, CANNON_NOSE), y = u.y + Angles.trnsy(u.rotation, CANNON_NOSE);
            var endX = x + Angles.trnsx(c.angle, CANNON_RANGE), endY = y + Angles.trnsy(c.angle, CANNON_RANGE);

            gateBloom(x, y, 36 + 108 * p, COL_ANCIENT_GOLD, 0.28 + 0.68 * p);
            Draw.z(Layer.effect);

            // Intensifying laser sightline (double beam narrowing into lock-on)
            Draw.blend(Blending.additive);
            Draw.color(COL_ANCIENT_GOLD, 0.14 + 0.42 * p2);
            Lines.stroke(6 * (1 - p * 0.65) + 1.5);
            Lines.line(x, y, endX, endY);
            Draw.color(Color.white, 0.20 + 0.65 * p2);
            Lines.stroke(1 + 2.2 * p2);
            Lines.line(x, y, endX, endY);
            Draw.blend();

            // Contracting 3-blade prism aperture & segmented focusing ring
            var apRad = 84 * (1 - p * 0.72) + 16;
            drawArcRing(x, y, apRad, 3, 64, Time.time * (2.5 + 4 * p), 2.2 + 2.4 * p, COL_ANCIENT_GOLD, 0.35 + 0.65 * p);
            drawArcRing(x, y, apRad * 0.62, 6, 30, -Time.time * (3.5 + 5 * p), 1.6 + 1.4 * p, COL_VOID_BRIGHT, 0.3 + 0.6 * p);
            Draw.color(Color.white, COL_ANCIENT_GOLD, 1 - p);
            for (var b = 0; b < 3; b++) {
                var ba = Time.time * (2.5 + 4 * p) + b * 120;
                Drawf.tri(x + Angles.trnsx(ba, apRad + 10), y + Angles.trnsy(ba, apRad + 10), 7 + 5 * p, 22 + 12 * p, ba + 180);
            }

            // Twin lightning arcs feeding from bow prongs into the prow muzzle
            if (typeof grandBolt === "function" && p > 0.15) {
                var pL_x = u.x + Angles.trnsx(rot, -34, 175), pL_y = u.y + Angles.trnsy(rot, -34, 175);
                var pR_x = u.x + Angles.trnsx(rot, 34, 175), pR_y = u.y + Angles.trnsy(rot, 34, 175);
                var bSeed = Math.floor(Time.time / 3) * 13 + u.id;
                grandBolt(pL_x, pL_y, x, y, bSeed, 14, 2.5 + 3 * p, COL_ANCIENT_GOLD);
                grandBolt(pR_x, pR_y, x, y, bSeed + 7, 14, 2.5 + 3 * p, COL_VOID_BRIGHT);
            }

            // Inward-rushing energy sparks
            for (var i = 0; i < 10; i++) {
                var a = i * 36 + Time.time * 3.2;
                var d = 115 * (1 - ((Time.time / 34 + i * 0.37) % 1));
                drawDiamondSpark(x + Angles.trnsx(a, d), y + Angles.trnsy(a, d), 2.5 + 2.5 * p, 10 + 14 * p, a + 180, i % 2 === 0 ? Color.white : COL_ANCIENT_GOLD, 0.5 + 0.5 * p);
            }

            // Rising core orb + star flare
            starFlare(x, y, 22 + 78 * p2, 4 + 12 * p2, c.angle, COL_ANCIENT_GOLD, 0.4 + 0.6 * p);
            Draw.color(Color.white);
            Fill.circle(x, y, 5 + 17 * p2);
            Draw.reset();
        }));
    } catch (e) {
        cannonBroken = true;
        Log.err("Prow cannon switched off: " + e);
    }
});

function myNearestSovereign(x, y) {
    // Prefer a Sovereign currently selected in Command mode if any
    try {
        if (Vars.control != null && Vars.control.input != null && Vars.control.input.selectedUnits != null) {
            var sel = Vars.control.input.selectedUnits;
            var bestSel = null, bestSelDst = Number.MAX_VALUE;
            for (var i = 0; i < sel.size; i++) {
                var su = sel.get(i);
                if (!isSovereignUnit(su) || su.dead || su.team !== Vars.player.team()) continue;
                var sd = Mathf.dst(x, y, su.x, su.y);
                if (sd < bestSelDst) { bestSel = su; bestSelDst = sd; }
            }
            if (bestSel != null) return bestSel;
        }
    } catch (e) {}
    var best = null, bestDst = Number.MAX_VALUE;
    Groups.unit.each(cons(function(u) {
        if (!isSovereignUnit(u) || u.dead || u.team !== Vars.player.team()) return;
        var d = Mathf.dst(x, y, u.x, u.y);
        if (d < bestDst) { best = u; bestDst = d; }
    }));
    return best;
}

function warpTo(x, y) {
    var u = myNearestSovereign(x, y);
    if (u == null) return false;
    var ox = u.x, oy = u.y;
    var tx = x, ty = y;
    var dist = Mathf.dst(ox, oy, tx, ty);
    if (dist > WARP_MAX_RANGE && dist > 0.01) {
        var ang = Angles.angle(ox, oy, tx, ty);
        tx = ox + Angles.trnsx(ang, WARP_MAX_RANGE);
        ty = oy + Angles.trnsy(ang, WARP_MAX_RANGE);
    }
    tx = Math.max(0, Math.min(tx, Vars.world.unitWidth()));
    ty = Math.max(0, Math.min(ty, Vars.world.unitHeight()));
    var jumpAng = Mathf.dst(ox, oy, tx, ty) > 2 ? Angles.angle(ox, oy, tx, ty) : u.rotation;
    warpRiftFx.at(ox, oy, jumpAng);
    warpSlipstreamFx.at(ox, oy, jumpAng, COL_VOID_BRIGHT, { x2: tx, y2: ty });
    u.set(tx, ty);
    u.vel.setZero();
    try {
        // drop the old move order so it does not fly straight back
        var ai = getUnitController(u);
        if (ai != null && typeof ai.clearCommands === "function") ai.clearCommands();
    } catch (e) {}
    warpRiftFx.at(tx, ty, jumpAng);
    Effect.shake(10, 28, tx, ty);
    voidPulseSfx.at(tx, ty, 1.5, 0.8);
    warpReadyAt = Time.time + WARP_COOLDOWN;
    return true;
}

// Draw tactical warp range ring while armed
Events.run(Trigger.draw, function() {
    if (warpBroken || !warpArmed || Vars.headless) return;
    try {
        var u = myNearestSovereign(Core.camera.position.x, Core.camera.position.y);
        if (u != null) {
            Draw.z(Layer.overlayUI);
            Drawf.dashCircle(u.x, u.y, WARP_MAX_RANGE, COL_VOID_BRIGHT);
            drawArcRing(u.x, u.y, WARP_MAX_RANGE * 0.985, 8, 22, Time.time * 0.4, 2.5, COL_ANCIENT_GOLD, 0.65, Layer.overlayUI);
            Draw.reset();
        }
    } catch (e) {}
});

// v2.24.22 / v2.25.1: TapEvent handles mobile touchscreens cleanly (zero UI/drag false triggers),
// while desktop also listens for a clean non-UI mouse click when !Vars.mobile.
Events.on(TapEvent, cons(function(ev) {
    if (warpBroken || !warpArmed || Vars.headless) return;
    if (ev == null || ev.player !== Vars.player || ev.tile == null) return;
    try {
        warpArmed = false;
        warpLastTapTime = Time.time;
        if (warpTo(ev.tile.worldx(), ev.tile.worldy())) {
            Vars.ui.showInfoToast("Warped!", 1.5);
        }
    } catch (e) {
        warpBroken = true;
        Log.err("Warp jump switched off: " + e);
    }
}));

Events.run(Trigger.update, function() {
    if (warpBroken || !warpArmed || Vars.headless || Vars.mobile) return;
    try {
        if (Core.input.justTouched() && Core.scene.hit(Core.input.mouseX(), Core.input.mouseY(), true) == null) {
            warpArmed = false;
            warpLastTapTime = Time.time;
            if (warpTo(Core.input.mouseWorldX(), Core.input.mouseWorldY())) {
                Vars.ui.showInfoToast("Warped!", 1.5);
            }
        }
    } catch (e) {
        warpBroken = true;
        Log.err("Warp jump switched off: " + e);
    }
});

Events.on(ClientLoadEvent, cons(function() {
    try {
        Vars.ui.hudGroup.fill(cons(function(t) {
            t.left().marginLeft(6);
            var btn = t.button("Warp", run(function() {
                if (Vars.net.client()) { Vars.ui.showInfoToast("Only the host can warp", 3); return; }
                var wait = Math.ceil((warpReadyAt - Time.time) / 60);
                if (wait > 0) { Vars.ui.showInfoToast("Warp ready in " + wait + "s", 2); return; }
                warpArmed = !warpArmed;
                Vars.ui.showInfoToast(warpArmed ? "Tap anywhere on the map to warp" : "Warp cancelled", 2);
            })).size(104, 52).get();
            btn.update(run(function() {
                var wait = Math.ceil((warpReadyAt - Time.time) / 60);
                var txt = wait > 0 ? "[lightgray]Warp " + wait + "s" : (warpArmed ? "[#f2e878]Tap Map" : "Warp");
                if (String(btn.getText()) !== txt) btn.setText(txt);
            }));
            t.visibility = boolp(function() {
                return Vars.state.isGame() && Vars.ui.hudfrag.shown && myNearestSovereign(0, 0) != null;
            });
        }));
    } catch (e) {
        Log.err("Warp button not added: " + e);
    }
}));

// ============================================================================
// v2.24.19: new execute and Void Corrosion visuals (damage is unchanged)
// Call sites read these variables at runtime, so reassigning them is enough.
// ============================================================================
function guardedFx(render) {
    var broken = false;
    return cons(function(e) {
        if (broken) return;
        try {
            render(e);
        } catch (err) {
            broken = true;
            Log.err("Void effect switched off: " + err);
        }
        Draw.reset();
    });
}

var IMPACT_SCALE = 1.0; // size of the execute and corrosion effects
var IMPACT_SHAKE = 1.0; // 0 turns the execute screen shake off
var executeShaken = {};
Events.on(ResetEvent, cons(function() { executeShaken = {}; }));

// ============================================================================
// v2.27.0 TRUE 3D PERSPECTIVE VFX ENGINE — 3D EXECUTE & 3D VOID CORROSION DoT
// ============================================================================
// Zero-allocation Rhino ES5 3D projection helpers: Euler 3D rotation, perspective
// foreshortening, back-to-front depth sorting, directional facet lighting,
// ground-shadow elevation cues, and front/back core occlusion.
var _v3Px = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
var _v3Py = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
var _v3Pz = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
var _v3Pp = [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1];
var _v3Rx = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
var _v3Ry = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
var _v3Rz = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
var _v3Out = { sx: 0, sy: 0, z: 0, p: 1, rx: 0, ry: 0, rz: 0 };

var _v3OctVerts = [
    [ 0,  0,  1.25], // 0: top apex
    [ 0,  0, -1.25], // 1: bottom apex
    [ 1,  0,  0   ], // 2: +X
    [ 0,  1,  0   ], // 3: +Y
    [-1,  0,  0   ], // 4: -X
    [ 0, -1,  0   ]  // 5: -Y
];
var _v3OctFaces = [
    [0, 2, 3], [0, 3, 4], [0, 4, 5], [0, 5, 2],
    [1, 3, 2], [1, 4, 3], [1, 5, 4], [1, 2, 5]
];
var _v3OctEdges = [
    [0,2],[0,3],[0,4],[0,5],
    [1,2],[1,3],[1,4],[1,5],
    [2,3],[3,4],[4,5],[5,2]
];

var _v3CubeVerts = [
    [-1,-1,-1],[ 1,-1,-1],[ 1, 1,-1],[-1, 1,-1],
    [-1,-1, 1],[ 1,-1, 1],[ 1, 1, 1],[-1, 1, 1]
];
var _v3CubeEdges = [
    [0,1],[1,2],[2,3],[3,0],
    [4,5],[5,6],[6,7],[7,4],
    [0,4],[1,5],[2,6],[3,7]
];
var _v3CubeFaces = [
    [0,1,2,3],[4,7,6,5],[0,4,5,1],[2,6,7,3],[1,5,6,2],[0,3,7,4]
];

function v3ProjectPoint(cx, cy, x, y, z, rx, ry, rz, camDist, elevY) {
    var cz = Math.cos(rz), sz = Math.sin(rz);
    var x1 = x * cz - y * sz;
    var y1 = x * sz + y * cz;
    var z1 = z;

    var cy2 = Math.cos(ry), sy2 = Math.sin(ry);
    var x2 = x1 * cy2 + z1 * sy2;
    var y2 = y1;
    var z2 = -x1 * sy2 + z1 * cy2;

    var cx3 = Math.cos(-rx), sx3 = Math.sin(-rx);
    var x3 = x2;
    var y3 = y2 * cx3 - z2 * sx3;
    var z3 = y2 * sx3 + z2 * cx3;

    var cd = Math.max(80, camDist || 320);
    var p = cd / Math.max(36, cd - z3);
    _v3Out.rx = x3;
    _v3Out.ry = y3;
    _v3Out.rz = z3;
    _v3Out.z = z3;
    _v3Out.p = p;
    _v3Out.sx = cx + x3 * p;
    _v3Out.sy = cy + elevY + y3 * p;
    return _v3Out;
}

// True 3D perspective tilted ring with split back/front pass (passMode: -1 back only, 1 front only, 0 both)
function draw3DRing(cx, cy, radius, segs, rx, ry, rz, camDist, elevY, strokeW, frontCol, backCol, alpha, dashMod, passMode) {
    if (radius <= 0.5 || alpha <= 0.01) return;
    var n = segs || 22;
    var step = (Math.PI * 2) / n;
    var pm = passMode || 0;
    var dMod = dashMod || 0;

    var prevSx = 0, prevSy = 0, prevZ = 0, prevP = 1;
    for (var pass = 0; pass < 2; pass++) {
        if (pass === 0 && pm === 1) continue;
        if (pass === 1 && pm === -1) continue;
        var isFrontPass = (pass === 1);

        for (var i = 0; i <= n; i++) {
            var a = i * step;
            var pt = v3ProjectPoint(cx, cy, Math.cos(a) * radius, Math.sin(a) * radius, 0, rx, ry, rz, camDist, elevY);
            var sx = pt.sx, sy = pt.sy, pz = pt.z, pp = pt.p;
            if (i > 0) {
                var zMid = (prevZ + pz) * 0.5;
                var segFront = (zMid >= 0);
                if (segFront === isFrontPass) {
                    if (dMod <= 1 || ((i % dMod) !== 0)) {
                        var pMid = (prevP + pp) * 0.5;
                        var depthK = Mathf.clamp(0.5 + (zMid / Math.max(1, radius)) * 0.5, 0, 1);
                        if (isFrontPass) {
                            Draw.color(frontCol, alpha * (0.68 + 0.32 * depthK));
                            Lines.stroke(strokeW * pMid * (0.90 + 0.25 * depthK));
                            Lines.line(prevSx, prevSy, sx, sy);
                            Draw.color(Color.white, alpha * (0.45 + 0.45 * depthK));
                            Lines.stroke(strokeW * pMid * 0.34);
                            Lines.line(prevSx, prevSy, sx, sy);
                        } else {
                            Draw.color(backCol || frontCol, alpha * (0.24 + 0.28 * depthK));
                            Lines.stroke(strokeW * pMid * (0.58 + 0.20 * depthK));
                            Lines.line(prevSx, prevSy, sx, sy);
                        }
                    }
                }
            }
            prevSx = sx; prevSy = sy; prevZ = pz; prevP = pp;
        }
    }
}

// Translucent, depth-lit 3D Octahedron crystal (with dark/glow facets, wireframe edges & glowing vertex stars)
function draw3DOctahedron(cx, cy, radius, rx, ry, rz, camDist, elevY, strokeW, frontCol, backCol, alpha, faceAlpha, drawNodes) {
    if (radius <= 0.5 || alpha <= 0.01) return;
    for (var i = 0; i < 6; i++) {
        var v = _v3OctVerts[i];
        var pt = v3ProjectPoint(cx, cy, v[0] * radius, v[1] * radius, v[2] * radius, rx, ry, rz, camDist, elevY);
        _v3Px[i] = pt.sx; _v3Py[i] = pt.sy; _v3Pz[i] = pt.z; _v3Pp[i] = pt.p;
        _v3Rx[i] = pt.rx; _v3Ry[i] = pt.ry; _v3Rz[i] = pt.rz;
    }

    // 1) Translucent crystalline faces (back faces dimmer, front faces directionally lit!)
    if (faceAlpha > 0.01) {
        for (var fpass = 0; fpass < 2; fpass++) {
            for (var fi = 0; fi < 8; fi++) {
                var f = _v3OctFaces[fi];
                var a = f[0], b = f[1], c = f[2];
                // 3D face normal via cross product
                var ux = _v3Rx[b] - _v3Rx[a], uy = _v3Ry[b] - _v3Ry[a], uz = _v3Rz[b] - _v3Rz[a];
                var vx = _v3Rx[c] - _v3Rx[a], vy = _v3Ry[c] - _v3Ry[a], vz = _v3Rz[c] - _v3Rz[a];
                var nx = uy * vz - uz * vy;
                var ny = uz * vx - ux * vz;
                var nz = ux * vy - uy * vx;
                var isFront = (nz >= 0);
                if ((fpass === 1) !== isFront) continue;
                var nLen = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
                // Directional light from upper-left-front (-0.38, 0.52, 0.76)
                var light = Mathf.clamp(((-0.38 * nx + 0.52 * ny + 0.76 * nz) / nLen) * 0.5 + 0.5, 0, 1);
                if (isFront) {
                    Tmp.c1.set(backCol || frontCol).lerp(frontCol, 0.45 + 0.55 * light);
                    if (light > 0.78) Tmp.c1.lerp(Color.white, (light - 0.78) * 1.6);
                    Draw.color(Tmp.c1, faceAlpha * alpha * (0.45 + 0.55 * light));
                } else {
                    Draw.color(backCol || frontCol, faceAlpha * alpha * 0.24);
                }
                Fill.tri(_v3Px[a], _v3Py[a], _v3Px[b], _v3Py[b], _v3Px[c], _v3Py[c]);
            }
        }
    }

    // 2) Depth-sorted wireframe edges (back dim, front crisp + white highlight)
    for (var epass = 0; epass < 2; epass++) {
        var frontPass = (epass === 1);
        for (var ei = 0; ei < 12; ei++) {
            var e = _v3OctEdges[ei];
            var i0 = e[0], i1 = e[1];
            var zm = (_v3Pz[i0] + _v3Pz[i1]) * 0.5;
            if ((zm >= 0) !== frontPass) continue;
            var pm = (_v3Pp[i0] + _v3Pp[i1]) * 0.5;
            if (frontPass) {
                Draw.color(frontCol, alpha * 0.92);
                Lines.stroke(strokeW * pm);
                Lines.line(_v3Px[i0], _v3Py[i0], _v3Px[i1], _v3Py[i1]);
                Draw.color(Color.white, alpha * 0.65);
                Lines.stroke(strokeW * pm * 0.34);
                Lines.line(_v3Px[i0], _v3Py[i0], _v3Px[i1], _v3Py[i1]);
            } else {
                Draw.color(backCol || frontCol, alpha * 0.36);
                Lines.stroke(strokeW * pm * 0.62);
                Lines.line(_v3Px[i0], _v3Py[i0], _v3Px[i1], _v3Py[i1]);
            }
        }
    }

    // 3) Luminous perspective-scaled vertex nodes
    if (drawNodes) {
        for (var ni = 0; ni < 6; ni++) {
            var nf = (_v3Pz[ni] >= 0);
            var nr = Math.max(0.8, strokeW * (nf ? 1.15 : 0.7) * _v3Pp[ni]);
            Draw.color(nf ? Color.white : frontCol, alpha * (nf ? 0.92 : 0.42));
            Fill.circle(_v3Px[ni], _v3Py[ni], nr);
        }
    }
}

// Translucent 3D Hyper-Cube / Tesseract Containment Cage
function draw3DCubeCage(cx, cy, radius, rx, ry, rz, camDist, elevY, strokeW, frontCol, backCol, alpha, faceAlpha) {
    if (radius <= 0.5 || alpha <= 0.01) return;
    var r = radius * 0.62;
    for (var i = 0; i < 8; i++) {
        var v = _v3CubeVerts[i];
        var pt = v3ProjectPoint(cx, cy, v[0] * r, v[1] * r, v[2] * r, rx, ry, rz, camDist, elevY);
        _v3Px[i] = pt.sx; _v3Py[i] = pt.sy; _v3Pz[i] = pt.z; _v3Pp[i] = pt.p;
        _v3Rx[i] = pt.rx; _v3Ry[i] = pt.ry; _v3Rz[i] = pt.rz;
    }

    if (faceAlpha > 0.01) {
        for (var fi = 0; fi < 6; fi++) {
            var f = _v3CubeFaces[fi];
            var a = f[0], b = f[1], c = f[2], d = f[3];
            var zm = (_v3Pz[a] + _v3Pz[b] + _v3Pz[c] + _v3Pz[d]) * 0.25;
            var front = (zm >= 0);
            Draw.color(front ? frontCol : (backCol || frontCol), faceAlpha * alpha * (front ? 0.26 : 0.11));
            Fill.quad(_v3Px[a], _v3Py[a], _v3Px[b], _v3Py[b], _v3Px[c], _v3Py[c], _v3Px[d], _v3Py[d]);
        }
    }

    for (var pass = 0; pass < 2; pass++) {
        var isF = (pass === 1);
        for (var ei = 0; ei < 12; ei++) {
            var e = _v3CubeEdges[ei];
            var i0 = e[0], i1 = e[1];
            var zm2 = (_v3Pz[i0] + _v3Pz[i1]) * 0.5;
            if ((zm2 >= 0) !== isF) continue;
            var pm = (_v3Pp[i0] + _v3Pp[i1]) * 0.5;
            if (isF) {
                Draw.color(frontCol, alpha * 0.88);
                Lines.stroke(strokeW * pm);
                Lines.line(_v3Px[i0], _v3Py[i0], _v3Px[i1], _v3Py[i1]);
                Draw.color(Color.white, alpha * 0.55);
                Lines.stroke(strokeW * pm * 0.30);
                Lines.line(_v3Px[i0], _v3Py[i0], _v3Px[i1], _v3Py[i1]);
            } else {
                Draw.color(backCol || frontCol, alpha * 0.32);
                Lines.stroke(strokeW * pm * 0.58);
                Lines.line(_v3Px[i0], _v3Py[i0], _v3Px[i1], _v3Py[i1]);
            }
        }
    }
    for (var ni = 0; ni < 8; ni++) {
        var nf = (_v3Pz[ni] >= 0);
        Draw.color(nf ? Color.white : frontCol, alpha * (nf ? 0.85 : 0.35));
        Fill.circle(_v3Px[ni], _v3Py[ni], Math.max(0.8, strokeW * (nf ? 1.0 : 0.65) * _v3Pp[ni]));
    }
}

// Rising 3D Helical Energy Ribbon wrapping upward around a vertical axis (front bright, back dimmed)
function draw3DHelix(cx, cy, radBot, radTop, height, turns, phase, segs, strokeW, frontCol, backCol, alpha) {
    if (alpha <= 0.01 || height <= 1) return;
    var n = segs || 24;
    var prevX = 0, prevY = 0, prevZ = 0;
    for (var pass = 0; pass < 2; pass++) {
        var isF = (pass === 1);
        for (var i = 0; i <= n; i++) {
            var u = i / n;
            var ang = phase + u * turns * Math.PI * 2;
            var r = Mathf.lerp(radBot, radTop, u);
            var sx = cx + Math.cos(ang) * r;
            var pz = Math.sin(ang); // -1 back (upper), +1 front (lower)
            var sy = cy + u * height - pz * r * 0.34;
            if (i > 0) {
                var zm = (prevZ + pz) * 0.5;
                if ((zm >= 0) === isF) {
                    var env = Math.sin(u * Math.PI);
                    if (isF) {
                        Draw.color(frontCol, alpha * env * (0.65 + 0.35 * zm));
                        Lines.stroke(strokeW * (0.6 + 0.5 * env));
                        Lines.line(prevX, prevY, sx, sy);
                        Draw.color(Color.white, alpha * env * 0.65);
                        Lines.stroke(strokeW * 0.28 * env);
                        Lines.line(prevX, prevY, sx, sy);
                    } else {
                        Draw.color(backCol || frontCol, alpha * env * 0.28);
                        Lines.stroke(strokeW * 0.55 * env);
                        Lines.line(prevX, prevY, sx, sy);
                    }
                }
            }
            prevX = sx; prevY = sy; prevZ = pz;
        }
    }
}

// Compact tumbling 3D diamond crystal shard (4-facet lit bipyramid!)
function draw3DCrystalShard(sx, sy, len, wid, rx, ry, rz, frontCol, backCol, alpha) {
    if (len <= 0.4 || alpha <= 0.01) return;
    var cam = 180;
    var pTop = v3ProjectPoint(sx, sy, 0, len, 0, rx, ry, rz, cam, 0);
    var tx = pTop.sx, ty = pTop.sy;
    var pBot = v3ProjectPoint(sx, sy, 0, -len * 0.72, 0, rx, ry, rz, cam, 0);
    var bx = pBot.sx, by = pBot.sy;
    var pL = v3ProjectPoint(sx, sy, -wid, 0, wid * 0.35, rx, ry, rz, cam, 0);
    var lx = pL.sx, ly = pL.sy;
    var pR = v3ProjectPoint(sx, sy, wid, 0, -wid * 0.35, rx, ry, rz, cam, 0);
    var rxp = pR.sx, ryp = pR.sy;
    var pM = v3ProjectPoint(sx, sy, 0, len * 0.08, wid * 0.9, rx, ry, rz, cam, 0);
    var mx = pM.sx, my = pM.sy;

    // Shaded left & right crystal facets
    Draw.color(backCol || frontCol, alpha * 0.80);
    Fill.tri(tx, ty, lx, ly, mx, my);
    Fill.tri(bx, by, mx, my, rxp, ryp);
    Draw.color(frontCol, alpha * 0.95);
    Fill.tri(tx, ty, mx, my, rxp, ryp);
    Fill.tri(bx, by, lx, ly, mx, my);
    // Specular white ridge along front crest
    Draw.color(Color.white, alpha * 0.88);
    Lines.stroke(Math.max(0.7, wid * 0.22));
    Lines.line(tx, ty, mx, my);
}

// ============================================================================
// 1) ANCIENT SOVEREIGN 3D DIMENSIONAL COLLAPSE EXECUTE (Gold + Violet + Void)
// ============================================================================
executeEffect = new Effect(120, 2800, guardedFx(function(e) {
    var fin = e.fin();
    var size = Math.max(84, Math.min(300, (e.rotation > 10 ? e.rotation : 52) * 2.05)) * IMPACT_SCALE;
    var cam = Math.max(260, size * 3.4);
    var elev = size * 0.14;
    var seedAng = (e.id % 360) * 0.017453;

    // Subtle grounded gravity shadow disc beneath the 3D construct (anchors 3D depth!)
    Draw.z(Layer.effect - 0.14);
    var shFade = fin < 0.26 ? (fin / 0.26) : (1.0 - (fin - 0.26) / 0.74);
    Draw.color(Color.valueOf("07040e"), 0.44 * shFade);
    Fill.poly(e.x, e.y - size * 0.08, 24, size * (fin < 0.26 ? (1.35 - 0.65 * (fin / 0.26)) : (1.65 * Interp.pow2Out.apply((fin - 0.26) / 0.74))), 0);

    if (fin < 0.26) {
        // ACT 1: 3D Singularity Containment — Nested Tesseract Cage + Octahedron + 3D Armillary Rings Crushing Inward!
        var k = fin / 0.26;
        var ease = Interp.pow2In.apply(k);
        var shrink = 1.0 - 0.72 * ease;
        var spin = k * 3.4 + seedAng;

        gateBloom(e.x, e.y + elev, size * (2.1 - 1.2 * k), COL_VOID_BRIGHT, 0.26 + 0.58 * k);

        // Back halves of 3 interlocking 3D gyroscopic armillary rings
        Draw.z(Layer.effect - 0.02);
        Draw.blend(Blending.additive);
        draw3DRing(e.x, e.y, size * 1.95 * shrink + 12, 24, 1.05, spin * 0.85, spin * 0.4, cam, elev, 2.2 + 3.2 * k, COL_VOID_BRIGHT, COL_VOID_DARK, 0.86, 4, -1);
        draw3DRing(e.x, e.y, size * 1.48 * shrink + 9,  22, 0.72, -spin * 1.25, 0.6 + spin * 0.5, cam, elev, 2.0 + 2.8 * k, COL_ANCIENT_GOLD, COL_ANCIENT_MID, 0.90, 0, -1);
        draw3DRing(e.x, e.y, size * 1.08 * shrink + 6,  20, 1.25, spin * 1.65, -spin * 0.9, cam, elev, 1.6 + 2.4 * k, Color.white, COL_VOID_MID, 0.78, 3, -1);

        // Outer 3D Hyper-Cube Cage + Inner Counter-Rotating 3D Gold Crystal Octahedron crushing inward
        draw3DCubeCage(e.x, e.y, size * 1.65 * shrink + 14, 0.68 + spin * 0.55, spin * 1.1, spin * 0.35, cam, elev, 1.8 + 1.8 * k, COL_VOID_BRIGHT, COL_VOID_DARK, 0.88, 0.28);
        draw3DOctahedron(e.x, e.y, size * 1.05 * shrink + 8, -0.55 - spin * 0.9, -spin * 1.45, spin * 0.5, cam, elev, 1.6 + 2.0 * k, COL_ANCIENT_GOLD, COL_VOID_MID, 0.94, 0.34, true);

        // 12 inward-rushing 3D spherical light shards converging on the event horizon
        for (var i = 0; i < 12; i++) {
            var theta = i * 0.5236 + spin * 1.1;
            var phi = ((i % 3) - 1) * 0.58 + Math.sin(spin + i) * 0.2;
            var rDist = size * (2.25 * (1.0 - ease) + 0.14);
            var sx3 = Math.cos(theta) * Math.cos(phi) * rDist;
            var sy3 = Math.sin(theta) * Math.cos(phi) * rDist;
            var sz3 = Math.sin(phi) * rDist;
            var sp = v3ProjectPoint(e.x, e.y, sx3, sy3, sz3, 0.95, 0, 0, cam, elev);
            var toCoreAng = Angles.angle(sp.sx, sp.sy, e.x, e.y + elev);
            drawDiamondSpark(sp.sx, sp.sy, size * 0.065 * k * sp.p, size * 0.38 * k * sp.p, toCoreAng, i % 2 === 0 ? COL_ANCIENT_GOLD : COL_VOID_BRIGHT, (sp.z >= 0 ? 0.95 : 0.45) * k);
        }
        Draw.blend();

        // Forming pitch-black 3D singularity sphere at exact center
        Draw.z(Layer.effect + 0.04);
        Draw.color(Color.black);
        Fill.circle(e.x, e.y + elev, size * 0.48 * ease);
        Draw.color(COL_ANCIENT_GOLD, 0.85 * ease);
        Lines.stroke(2.4 * ease);
        Lines.circle(e.x, e.y + elev, size * 0.51 * ease);

        // Front halves of the 3 interlocking 3D armillary rings sweeping IN FRONT of the black sphere!
        Draw.z(Layer.effect + 0.08);
        Draw.blend(Blending.additive);
        draw3DRing(e.x, e.y, size * 1.95 * shrink + 12, 24, 1.05, spin * 0.85, spin * 0.4, cam, elev, 2.2 + 3.2 * k, COL_VOID_BRIGHT, COL_VOID_DARK, 0.92, 4, 1);
        draw3DRing(e.x, e.y, size * 1.48 * shrink + 9,  22, 0.72, -spin * 1.25, 0.6 + spin * 0.5, cam, elev, 2.0 + 2.8 * k, COL_ANCIENT_GOLD, COL_ANCIENT_MID, 0.96, 0, 1);
        draw3DRing(e.x, e.y, size * 1.08 * shrink + 6,  20, 1.25, spin * 1.65, -spin * 0.9, cam, elev, 1.6 + 2.4 * k, Color.white, COL_VOID_MID, 0.86, 3, 1);
        starFlare(e.x, e.y + elev, size * 1.05 * ease, size * 0.13 * ease, k * 95, COL_ANCIENT_GOLD, ease);
        Draw.blend();
        return;
    }

    // ACT 2: 3D Dimensional Rupture — Orthogonal 3D Shockwaves, Rising Double Helix, Relativistic Accretion Black Hole & 3D Tumbling Crystal Shards!
    var p = (fin - 0.26) / 0.74;
    var q = 1.0 - p;
    var grow = Interp.pow3Out.apply(p);
    var grow2 = Interp.pow2Out.apply(p);
    var spin2 = p * 2.8 + seedAng;

    if (!executeShaken[e.id]) {
        executeShaken[e.id] = true;
        Effect.shake(22 * IMPACT_SHAKE, 50, e.x, e.y);
    }

    // Crisp opening emergence flash + golden-white lens streak
    if (p < 0.13) {
        var fl = 1.0 - p / 0.13;
        gateBloom(e.x, e.y + elev, size * (2.5 + 1.5 * (1.0 - fl)), Color.white, fl * 0.95);
        starFlare(e.x, e.y + elev, size * 3.6 * fl, size * 0.34 * fl, (e.id % 45), Color.white, fl);
    }

    gateBloom(e.x, e.y + elev, size * (1.4 + 2.0 * p), COL_ANCIENT_GOLD, q * q * 0.88);
    gateBloom(e.x, e.y + elev, size * (1.1 + 1.6 * p), COL_VOID_BRIGHT, q * q * 0.55);

    // 1) Back-plane 3D equatorial & orthogonal meridian shockwaves + back half of relativistic accretion disk
    Draw.z(Layer.effect - 0.01);
    Draw.blend(Blending.additive);
    var coreRad = size * 0.52 * q * q;
    draw3DRing(e.x, e.y, size * 3.25 * grow, 28, 1.06, 0.12, spin2 * 0.35, cam, elev, 9.5 * q, COL_VOID_BRIGHT, COL_VOID_DARK, q * 0.92, 0, -1);
    draw3DRing(e.x, e.y, size * 2.55 * grow2, 24, 0.98, 0.38, -spin2 * 0.65, cam, elev, 5.2 * q, COL_ANCIENT_GOLD, COL_ANCIENT_MID, q * 0.88, 4, -1);
    // Vertical tilted meridian 3D shockwave ring (creates unmistakable 3D spherical blast volume!)
    draw3DRing(e.x, e.y, size * 2.25 * grow, 24, 0.25, 1.18 + spin2 * 0.35, 0.55, cam, elev, 4.6 * q, Color.white, COL_VOID_MID, q * 0.76, 0, -1);
    // Relativistic accretion disk BACK arc (passes cleanly behind the pitch-black singularity sphere!)
    if (coreRad > 2) {
        draw3DRing(e.x, e.y, coreRad * 2.45 + size * 0.35 * q, 24, 1.12, 0.18, spin2 * 1.4, cam, elev, 4.2 * q, COL_ANCIENT_GOLD, COL_ANCIENT_ORANGE, q * 0.92, 0, -1);
    }

    // 2) Rising 3D Twin Energy Double-Helix Pillar surging skyward out of the rupture
    var pillarH = size * (1.2 + 1.45 * grow2);
    draw3DHelix(e.x, e.y + elev * 0.4, size * 0.22 * q, size * 0.68 * q, pillarH, 1.85, spin2 * 2.4, 22, 3.6 * q, COL_ANCIENT_GOLD, COL_VOID_DARK, q * 0.85);
    draw3DHelix(e.x, e.y + elev * 0.4, size * 0.22 * q, size * 0.68 * q, pillarH, 1.85, spin2 * 2.4 + Math.PI, 22, 3.2 * q, COL_VOID_BRIGHT, COL_VOID_DARK, q * 0.80);

    // 3) Expanding shattered 3D Octahedron echo wireframe
    draw3DOctahedron(e.x, e.y, size * (0.45 + 1.85 * grow), 0.7 + spin2 * 0.8, spin2 * 1.25, -spin2 * 0.5, cam, elev + size * 0.25 * grow2, 2.4 * q, COL_ANCIENT_GOLD, COL_VOID_BRIGHT, q * 0.72, 0.12 * q, false);
    Draw.blend();

    // 4) Central Pitch-Black 3D Singularity Event Horizon Sphere (occludes back arcs!)
    Draw.z(Layer.effect + 0.03);
    if (coreRad > 1) {
        Draw.color(Color.black, 0.98);
        Fill.circle(e.x, e.y + elev, coreRad);
        Draw.color(COL_ANCIENT_GOLD, q * 0.92);
        Lines.stroke(2.4 * q);
        Lines.circle(e.x, e.y + elev, coreRad * 1.06);
        Draw.color(Color.white, q * 0.85);
        Lines.stroke(1.0 * q);
        Lines.circle(e.x, e.y + elev, coreRad * 1.02);
    }

    // 5) Twin 3D Angled Dimensional Cross-Slashes + Front Arcs of 3D Shockwaves & Relativistic Accretion Disk
    Draw.z(Layer.effect + 0.07);
    Draw.blend(Blending.additive);
    var reach = size * 2.95 * Interp.pow3Out.apply(Math.min(1, p * 3.1));
    for (var c = 0; c < 2; c++) {
        var cut = (e.id % 35) + 22 + c * 96;
        Draw.color(COL_VOID_BRIGHT, q * 0.70);
        Drawf.tri(e.x, e.y + elev, size * 0.36 * q, reach * 1.06, cut);
        Drawf.tri(e.x, e.y + elev, size * 0.36 * q, reach * 1.06, cut + 180);
        Draw.color(COL_ANCIENT_GOLD, q * 0.95);
        Drawf.tri(e.x, e.y + elev, size * 0.22 * q, reach, cut);
        Drawf.tri(e.x, e.y + elev, size * 0.22 * q, reach, cut + 180);
        Draw.color(Color.white, q * 0.95);
        Drawf.tri(e.x, e.y + elev, size * 0.09 * q, reach * 0.90, cut);
        Drawf.tri(e.x, e.y + elev, size * 0.09 * q, reach * 0.90, cut + 180);
    }

    // Front halves of 3D shockwave rings & accretion disk sweeping brightly IN FRONT of the black hole!
    draw3DRing(e.x, e.y, size * 3.25 * grow, 28, 1.06, 0.12, spin2 * 0.35, cam, elev, 9.5 * q, COL_VOID_BRIGHT, COL_VOID_DARK, q * 0.95, 0, 1);
    draw3DRing(e.x, e.y, size * 2.55 * grow2, 24, 0.98, 0.38, -spin2 * 0.65, cam, elev, 5.2 * q, COL_ANCIENT_GOLD, COL_ANCIENT_MID, q * 0.94, 4, 1);
    draw3DRing(e.x, e.y, size * 2.25 * grow, 24, 0.25, 1.18 + spin2 * 0.35, 0.55, cam, elev, 4.6 * q, Color.white, COL_VOID_MID, q * 0.84, 0, 1);
    if (coreRad > 2) {
        draw3DRing(e.x, e.y, coreRad * 2.45 + size * 0.35 * q, 24, 1.12, 0.18, spin2 * 1.4, cam, elev, 4.6 * q, COL_ANCIENT_GOLD, COL_ANCIENT_ORANGE, q * 0.98, 0, 1);
    }

    // 6) 14 Tumbling 3D Faceted Crystal Shards erupting in 3D spherical parabolic arcs!
    for (var s = 0; s < 14; s++) {
        var hAng = s * 0.4488 + ((e.id * 11 + s * 37) % 20) * 0.02;
        var vElev = (((s * 5) % 7) - 2) * 0.26; // some soar high, some skim low!
        var spdMul = 1.05 + ((s * 7) % 5) * 0.28;
        var rOut = size * spdMul * grow;
        var sx3 = Math.cos(hAng) * Math.cos(vElev) * rOut;
        var sy3 = Math.sin(hAng) * Math.cos(vElev) * rOut;
        var sz3 = Math.sin(vElev) * rOut + size * 0.48 * Math.sin(p * Math.PI);
        var pt = v3ProjectPoint(e.x, e.y, sx3, sy3, sz3, 0.92, 0, 0, cam, elev);
        var shLen = size * (0.14 + (s % 3) * 0.045) * q * pt.p;
        var shWid = shLen * 0.42;
        var depthA = (pt.z >= 0 ? 0.96 : 0.56) * q;
        var fCol = (s % 2 === 0) ? COL_ANCIENT_GOLD : COL_VOID_BRIGHT;
        var bCol = (s % 2 === 0) ? COL_ANCIENT_ORANGE : COL_VOID_DARK;
        draw3DCrystalShard(pt.sx, pt.sy, shLen, shWid, spin2 * 2.2 + s, spin2 * 1.7 + s * 0.6, hAng, fCol, bCol, depthA);
    }
    Draw.blend();
}));

// ============================================================================
// 2) APEX REAPER 3D HYPER-PRISM EXECUTE (Crimson + Electric Violet + Obsidian)
// ============================================================================
reaperExecuteEffect = new Effect(54, 360, guardedFx(function(e) {
    var fin = e.fin();
    var rad = Math.max(24, Math.min(82, (e.rotation > 8 ? e.rotation * 1.25 : 32))) * IMPACT_SCALE;
    var cam = Math.max(180, rad * 4.0);
    var elev = rad * 0.16;
    var seedAng = (e.id % 360) * 0.017453;

    // Grounded dark shadow anchor
    Draw.z(Layer.effect - 0.10);
    Draw.color(Color.valueOf("090310"), 0.42 * (1.0 - fin));
    Fill.poly(e.x, e.y - rad * 0.08, 16, rad * (fin < 0.28 ? (1.15 - 0.45 * (fin / 0.28)) : (1.35 * Interp.pow2Out.apply((fin - 0.28) / 0.72))), 0);

    if (fin < 0.28) {
        // Phase 1: 3D Crimson-Violet Octahedron Prison snapping shut around the target
        var k = fin / 0.28;
        var ease = Interp.pow2In.apply(k);
        var shrink = 1.0 - 0.68 * ease;
        var sp = k * 3.2 + seedAng;

        gateBloom(e.x, e.y + elev, rad * (1.6 - 0.8 * k), COL_CRIMSON, 0.25 + 0.55 * k);
        Draw.z(Layer.effect);
        Draw.blend(Blending.additive);
        draw3DRing(e.x, e.y, rad * 1.55 * shrink + 4, 20, 1.05, sp, sp * 0.4, cam, elev, 2.0 + 1.8 * k, COL_CRIMSON, COL_VOID_DARK, 0.90, 0, 0);
        draw3DRing(e.x, e.y, rad * 1.15 * shrink + 3, 18, 0.65, -sp * 1.35, 0.7, cam, elev, 1.6 + 1.4 * k, COL_VOID_BRIGHT, COL_VOID_DARK, 0.85, 3, 0);
        draw3DOctahedron(e.x, e.y, rad * 1.20 * shrink + 4, 0.55 + sp * 0.9, sp * 1.3, 0.3, cam, elev, 1.7 + 1.2 * k, COL_CRIMSON, COL_VOID_MID, 0.94, 0.36, true);
        Draw.blend();

        Draw.color(Color.black, 0.92 * ease);
        Fill.circle(e.x, e.y + elev, rad * 0.32 * ease);
        return;
    }

    // Phase 2: 3D Prism Shatter — Orthogonal 3D Shockwave Rings + Rising Crimson Spire + 8 Tumbling 3D Crystal Shards
    var p = (fin - 0.28) / 0.72;
    var q = 1.0 - p;
    var grow = Interp.pow3Out.apply(p);
    var sp2 = p * 2.6 + seedAng;

    gateBloom(e.x, e.y + elev, rad * (1.1 + 1.4 * p), COL_CRIMSON, q * q * 0.78);
    Draw.z(Layer.effect);
    Draw.blend(Blending.additive);

    // Orthogonal 3D shockwave disks (tilted horizontal + steep vertical meridian)
    draw3DRing(e.x, e.y, rad * 1.85 * grow + 4, 22, 1.04, 0.15, sp2 * 0.5, cam, elev, 4.2 * q, COL_CRIMSON, COL_VOID_DARK, q * 0.94, 0, 0);
    draw3DRing(e.x, e.y, rad * 1.45 * grow + 3, 20, 0.32, 1.15 + sp2 * 0.4, 0.4, cam, elev, 2.8 * q, COL_VOID_BRIGHT, COL_VOID_DARK, q * 0.84, 3, 0);

    // Rising compact 3D crimson-violet helix spike
    draw3DHelix(e.x, e.y + elev * 0.3, rad * 0.18 * q, rad * 0.45 * q, rad * (0.9 + 1.0 * grow), 1.35, sp2 * 2.6, 16, 2.2 * q, COL_CRIMSON, COL_VOID_DARK, q * 0.82);

    // 8 tumbling 3D crimson/violet shards bursting outward in 3D
    for (var s = 0; s < 8; s++) {
        var hAng = s * 0.7854 + ((e.id * 7 + s * 23) % 16) * 0.03;
        var vEl = ((s % 3) - 1) * 0.38;
        var rOut = rad * (1.05 + (s % 3) * 0.25) * grow;
        var pt = v3ProjectPoint(e.x, e.y, Math.cos(hAng) * Math.cos(vEl) * rOut, Math.sin(hAng) * Math.cos(vEl) * rOut, Math.sin(vEl) * rOut + rad * 0.35 * Math.sin(p * Math.PI), 0.92, 0, 0, cam, elev);
        var shL = rad * 0.22 * q * pt.p;
        draw3DCrystalShard(pt.sx, pt.sy, shL, shL * 0.42, sp2 * 2.4 + s, sp2 * 1.9 + s, hAng, s % 2 === 0 ? COL_CRIMSON : COL_VOID_BRIGHT, COL_VOID_DARK, q * (pt.z >= 0 ? 0.95 : 0.55));
    }
    Draw.blend();

    // Collapsing obsidian void core
    Draw.color(Color.black, 0.92 * q);
    Fill.circle(e.x, e.y + elev, rad * 0.30 * q * q);
    Draw.color(Color.white, q * 0.85);
    Lines.stroke(1.4 * q);
    Lines.circle(e.x, e.y + elev, rad * 0.33 * q * q);
}));

// ============================================================================
// 3) 3D VOID CORROSION DoT EFFECTS (Apply, Tumbling 3D Embers, 3D Helix Pulse)
// ============================================================================
voidApplyEffect = new Effect(26, 120, guardedFx(function(e) {
    var fin = e.fin(), fout = e.fout();
    var r = 6 + 18 * Interp.pow2Out.apply(fout);
    Draw.z(Layer.effect);
    Draw.blend(Blending.additive);
    draw3DOctahedron(e.x, e.y, r, 0.72 + fin * 1.8, fin * 2.6, 0.2, 180, 4 * fin, 1.8 * fout, COL_VOID_BRIGHT, COL_CRIMSON, fout * 0.92, 0.28 * fout, true);
    draw3DRing(e.x, e.y, r * 1.35, 18, 1.05, fin * 1.2, 0, 180, 4 * fin, 1.8 * fout, COL_CRIMSON, COL_VOID_DARK, fout * 0.88, 0, 0);
    Draw.blend();
}));
voidCorrosion.applyEffect = voidApplyEffect;

// Sovereign 3D DoT Tick: tumbling 3D gold-violet crystal ember spiraling upward in 3D space
voidTickEffect = new Effect(36, guardedFx(function(e) {
    var fin = e.fin(), fout = e.fout();
    var phase = (e.id % 19) * 0.35 + fin * 4.8;
    var orbitR = (3.5 + 4.5 * fin) * IMPACT_SCALE;
    var sx = e.x + Math.cos(phase) * orbitR;
    var sy = e.y + 30 * Interp.pow2Out.apply(fin) + Math.sin(phase) * orbitR * 0.35;
    var depthScl = 0.82 + 0.28 * Math.sin(phase);
    Draw.z(Layer.effect);
    Draw.blend(Blending.additive);
    draw3DCrystalShard(sx, sy, 6.2 * fout * depthScl * IMPACT_SCALE, 2.8 * fout * depthScl * IMPACT_SCALE, fin * 5.2 + e.id, fin * 4.1, 0.2, fin < 0.42 ? COL_ANCIENT_GOLD : COL_VOID_BRIGHT, COL_VOID_DARK, fout * 0.92);
    Draw.color(Color.white, fout * fout * 0.85);
    Fill.circle(sx, sy, 1.6 * fout * depthScl * IMPACT_SCALE);
    Draw.blend();
}));

// Apex Reaper 3D DoT Tick: tumbling 3D crimson-violet crystal shard spiraling upward
reaperVoidTickEffect = new Effect(32, guardedFx(function(e) {
    var fin = e.fin(), fout = e.fout();
    var phase = (e.id % 17) * 0.4 + fin * 5.0;
    var orbitR = (3.0 + 4.0 * fin) * IMPACT_SCALE;
    var sx = e.x + Math.cos(phase) * orbitR;
    var sy = e.y + 24 * Interp.pow2Out.apply(fin) + Math.sin(phase) * orbitR * 0.35;
    var depthScl = 0.82 + 0.26 * Math.sin(phase);
    Draw.z(Layer.effect);
    Draw.blend(Blending.additive);
    draw3DCrystalShard(sx, sy, 5.2 * fout * depthScl * IMPACT_SCALE, 2.4 * fout * depthScl * IMPACT_SCALE, fin * 5.4 + e.id, fin * 3.8, 0.15, fin < 0.45 ? COL_CRIMSON : COL_VOID_BRIGHT, COL_VOID_DARK, fout * 0.90);
    Draw.blend();
}));

// Sovereign 3D DoT Pulse: tilted 3D harmonic ring + rising 3D spiral ribbon + counter-tilted lock ring
voidPulseEffect = new Effect(36, 900, guardedFx(function(e) {
    var fin = e.fin(), fout = e.fout();
    var grow = Interp.pow2Out.apply(fin);
    var rad = Math.max(24, Math.min(180, (e.rotation > 8 ? e.rotation : 24) * 1.15)) * IMPACT_SCALE;
    var cam = Math.max(200, rad * 3.6);
    var alpha = Math.min(1, fin * 3.8) * fout;
    var elev = rad * (0.08 + 0.32 * grow);
    var spin = (e.id % 60) * 0.1 + fin * 2.2;

    gateBloom(e.x, e.y + elev * 0.5, rad * 1.35, COL_VOID_BRIGHT, alpha * 0.30);
    Draw.z(Layer.effect);
    Draw.blend(Blending.additive);
    // Ascending tilted 3D harmonic wave ring (front bright, back deep violet)
    draw3DRing(e.x, e.y, rad * (0.72 + 0.78 * grow), 22, 1.08, 0.14 * Math.sin(spin), spin, cam, elev, 2.8 * fout + 0.8, COL_VOID_BRIGHT, COL_VOID_DARK, alpha * 0.90, 0, 0);
    // Counter-tilted golden inner 3D gyro ring contracting onto the victim
    draw3DRing(e.x, e.y, rad * (1.25 - 0.48 * grow), 20, 0.86, -0.45, -spin * 1.4, cam, elev * 0.6, 2.0 * fout + 0.6, COL_ANCIENT_GOLD, COL_ANCIENT_MID, alpha * 0.85, 3, 0);
    // Crisp rising 3D spiral energy filament
    draw3DHelix(e.x, e.y, rad * 0.65, rad * (0.85 + 0.30 * grow), rad * (0.55 + 0.75 * grow), 1.15, spin * 1.9, 16, 1.9 * fout + 0.4, COL_ANCIENT_GOLD, COL_VOID_DARK, alpha * 0.75);
    Draw.blend();
}));

// Apex Reaper 3D DoT Pulse: sleek crimson-violet 3D ascending gyro ring & spiral filament
reaperVoidPulseEffect = new Effect(32, 320, guardedFx(function(e) {
    var fin = e.fin(), fout = e.fout();
    var grow = Interp.pow2Out.apply(fin);
    var rad = Math.max(14, Math.min(96, (e.rotation > 8 ? e.rotation : 18) * 0.95)) * IMPACT_SCALE;
    var cam = Math.max(170, rad * 3.8);
    var alpha = Math.min(1, fin * 4.0) * fout;
    var elev = rad * (0.06 + 0.28 * grow);
    var spin = (e.id % 60) * 0.1 + fin * 2.4;

    Draw.z(Layer.effect);
    Draw.blend(Blending.additive);
    draw3DRing(e.x, e.y, rad * (0.68 + 0.72 * grow), 20, 1.08, 0.12, spin, cam, elev, 2.4 * fout + 0.6, COL_CRIMSON, COL_VOID_DARK, alpha * 0.88, 0, 0);
    draw3DRing(e.x, e.y, rad * (1.15 - 0.42 * grow), 18, 0.82, -0.38, -spin * 1.4, cam, elev * 0.5, 1.7 * fout + 0.5, COL_VOID_BRIGHT, COL_VOID_DARK, alpha * 0.82, 3, 0);
    draw3DHelix(e.x, e.y, rad * 0.58, rad * (0.78 + 0.25 * grow), rad * (0.45 + 0.65 * grow), 1.05, spin * 2.0, 14, 1.5 * fout + 0.35, COL_CRIMSON, COL_VOID_DARK, alpha * 0.72);
    Draw.blend();
}));

// ============================================================================
// 4) CONTINUOUS 3D VOID CORROSION DoT AURA ON UNITS, BOSSES & BUILDINGS
// ============================================================================
drawVoidCorrosionAt = function(tx, ty, size, hp, maxHp, dot, isBuild) {
    var stacks = dot ? dot.stacks : 1;
    var execPct = dot ? dot.execPct : 0.08;
    var isSov = (dot != null && isSovereignUnit(dot.sourceBuild));
    if (!isBuild && maxHp > 200000) {
        var sDmg = isSov ? getStolenStats(dot.sourceBuild).dmgBonus : 0;
        execPct = Math.min(execPct, Math.min(0.24, 0.16 + sDmg * 0.08));
    } else if (isBuild) {
        execPct = Math.min(execPct, 0.30);
    }

    var t = Time.time;
    var hitRad = Math.max(7, size * 0.64);
    var cam = Math.max(180, hitRad * 4.2);
    var intensity = Mathf.clamp(0.50 + stacks * 0.07, 0.50, 1.0);
    var hpFrac = maxHp > 0 ? (hp / maxHp) : 1;
    var nearExec = hpFrac <= Math.min(0.95, execPct * 1.9);

    var accentCol = nearExec ? COL_LOCKON : (isSov ? COL_ANCIENT_GOLD : COL_CRIMSON);
    var primaryCol = nearExec ? COL_CRIMSON : COL_VOID_BRIGHT;
    var spin = t * (0.032 + stacks * 0.005);
    var hoverElev = hitRad * 0.16 + Math.sin(t * 0.07) * 1.8;

    // 1) Subtle grounded shadow ring anchoring the 3D hover height
    Draw.z(Layer.effect - 0.06);
    Draw.color(Color.valueOf("090412"), 0.28 * intensity);
    Fill.poly(tx, ty - hitRad * 0.06, 16, hitRad * 0.72, 0);

    // 2) Back half of primary tilted 3D Armillary Orbit Ring (passes behind target!)
    var ringRad = hitRad + 4.2 + Math.sin(t * 0.11) * 1.1;
    Draw.z(Layer.effect - 0.03);
    Draw.blend(Blending.additive);
    draw3DRing(tx, ty, ringRad, 22, 1.06, 0.22 * Math.sin(spin * 0.7), spin, cam, hoverElev * 0.45, 1.2 + Math.min(1.6, stacks * 0.16), primaryCol, COL_VOID_DARK, intensity * 0.85, 0, -1);

    // 3) 3D Orbiting Crystalline Shards (back half drawn behind, front half drawn in front!)
    var shardCount = Math.min(6, Math.max(2, stacks));
    var orbitR = ringRad + 2.5;
    for (var pass = 0; pass < 2; pass++) {
        var frontPass = (pass === 1);
        Draw.z(frontPass ? (Layer.effect + 0.05) : (Layer.effect - 0.02));
        for (var i = 0; i < shardCount; i++) {
            var a = -spin * 1.45 + i * ((Math.PI * 2) / shardCount);
            var pt = v3ProjectPoint(tx, ty, Math.cos(a) * orbitR, Math.sin(a) * orbitR, Math.sin(a * 2 + t * 0.08) * hitRad * 0.22, 1.06, 0.22 * Math.sin(spin * 0.7), spin * 0.3, cam, hoverElev * 0.55);
            if ((pt.z >= 0) !== frontPass) continue;
            var shLen = Math.min(11.5, (3.8 + hitRad * 0.09)) * pt.p;
            var shWid = shLen * 0.42;
            var col = (i % 2 === 0) ? accentCol : primaryCol;
            draw3DCrystalShard(pt.sx, pt.sy, shLen, shWid, spin * 2.1 + i, spin * 1.5, a, col, COL_VOID_DARK, (frontPass ? 0.94 : 0.46) * intensity);
        }
    }

    // 4) Hovering Translucent 3D Void Octahedron Crown (appears at >= 2 stacks; scales smoothly!)
    if (stacks >= 2) {
        Draw.z(Layer.effect + 0.03);
        var octRad = Math.min(hitRad * 0.58, 7.5 + stacks * 1.45 + hitRad * 0.16);
        var crownElev = hitRad * 0.48 + Math.sin(t * 0.09) * 2.2;
        draw3DOctahedron(tx, ty, octRad, 0.65 + Math.sin(t * 0.04) * 0.22, spin * 1.35, 0.18, cam, crownElev, 1.05 + Math.min(0.9, stacks * 0.08), accentCol, COL_VOID_DARK, 0.82 * intensity, 0.24 * intensity, true);
    }

    // 5) Front half of primary tilted 3D Armillary Ring sweeping brightly across the front!
    Draw.z(Layer.effect + 0.06);
    draw3DRing(tx, ty, ringRad, 22, 1.06, 0.22 * Math.sin(spin * 0.7), spin, cam, hoverElev * 0.45, 1.2 + Math.min(1.6, stacks * 0.16), primaryCol, COL_VOID_DARK, intensity * 0.92, 0, 1);

    // 6) Execute-Ready 3D Dual Gyroscopic Lock-On Prism (unmistakable 3D crimson-gold kill reticle!)
    if (nearExec) {
        var pulse = 0.55 + 0.45 * Math.sin(t * 0.30);
        var lockRad = hitRad + 6.8 - pulse * 2.2;
        Draw.z(Layer.effect + 0.08);
        draw3DRing(tx, ty, lockRad, 22, 0.92, 0.52, t * 0.055, cam, hoverElev * 0.6, 1.7 + pulse * 0.8, COL_LOCKON, COL_VOID_DARK, 0.88 + pulse * 0.12, 3, 0);
        draw3DRing(tx, ty, lockRad * 0.88, 20, 0.92, -0.52, -t * 0.065, cam, hoverElev * 0.6, 1.4 + pulse * 0.6, isSov ? COL_ANCIENT_GOLD : COL_VOID_BRIGHT, COL_VOID_DARK, 0.82 + pulse * 0.14, 3, 0);

        // Pulsing 3D Execute-Ready Lock Diamond hovering high above the target
        var reticleY = hitRad * 0.78 + pulse * 2.6;
        draw3DOctahedron(tx, ty, Math.min(14, 5.5 + hitRad * 0.18) * (0.9 + 0.18 * pulse), 0.45, t * 0.08, 0, cam, reticleY, 1.45, COL_LOCKON, COL_CRIMSON, 0.95, 0.38, true);
    }

    Draw.blend();
    Draw.reset();
};

// ============================================================================
// v2.25.1: upgraded grandeur layer - tapered additive lightning, star flares,
// Mach beam rings, diamond spark showers, and 3-phase death supernova
// ============================================================================
var GRANDEUR = 1.0; // scales the added layer; 0 hides it

// Tapered additive lightning between two points with glowing core
function grandBolt(x1, y1, x2, y2, seed, jag, width, color) {
    var ang = Angles.angle(x1, y1, x2, y2) + 90;
    var px = x1, py = y1;
    Draw.blend(Blending.additive);
    for (var i = 1; i <= 7; i++) {
        var k = i / 7;
        var taper = 1.0 - k * 0.45;
        var off = i === 7 ? 0 : (((Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453) % 1)) * jag * (1 - Math.abs(k - 0.5));
        var nx = x1 + (x2 - x1) * k + Angles.trnsx(ang, off);
        var ny = y1 + (y2 - y1) * k + Angles.trnsy(ang, off);
        Draw.color(color, 0.75);
        Lines.stroke(width * 1.45 * taper);
        Lines.line(px, py, nx, ny);
        Draw.color(Color.white, 0.95);
        Lines.stroke(width * 0.42 * taper);
        Lines.line(px, py, nx, ny);
        px = nx;
        py = ny;
    }
    Draw.blend();
}

function grandRays(x, y, radius, count, spin, alpha, color) {
    Draw.blend(Blending.additive);
    for (var i = 0; i < count; i++) {
        var a = spin + i * 360 / count;
        var even = (i % 2 === 0);
        var len = radius * (even ? 1.0 : 0.58);
        Draw.color(even ? color : Color.white, alpha * (even ? 0.85 : 0.55));
        Drawf.tri(x, y, radius * (even ? 0.065 : 0.032), len, a);
    }
    Draw.blend();
}

// Upgraded radial blast: additive bloom, star-flare, rays, double shockwave, segmented ring, tapered lightning & diamond sparks
function grandBlast(x, y, radius, fin, id, color) {
    var fout = 1 - fin, grow = Interp.pow3Out.apply(fin);
    gateBloom(x, y, radius * (0.55 + 0.65 * grow), color, fout * fout * 0.92);
    starFlare(x, y, radius * 1.15 * fout, radius * 0.12 * fout, (id % 90) + fin * 28, color, fout * 0.95);
    Draw.z(Layer.effect);
    grandRays(x, y, radius * 1.18 * grow, 16, id % 90 + fin * 36, fout, color);
    Draw.blend(Blending.additive);
    Draw.color(Color.white, color, fin);
    Lines.stroke(20 * fout);
    Lines.circle(x, y, radius * grow);
    Lines.stroke(7 * fout);
    Lines.circle(x, y, radius * 0.68 * Interp.pow2Out.apply(fin));
    Draw.blend();
    drawArcRing(x, y, radius * 0.88 * grow, 6, 34, (id % 60) - fin * 75, 5.5 * fout, Color.white, fout * 0.85);
    // Outward-blasting diamond spark shower
    Draw.blend(Blending.additive);
    for (var s = 0; s < 12; s++) {
        var sa = s * 30 + (id * 19 + s * 17) % 24;
        var sd = radius * (0.35 + 0.85 * grow) * (0.75 + (s % 3) * 0.18);
        drawDiamondSpark(x + Angles.trnsx(sa, sd), y + Angles.trnsy(sa, sd), radius * 0.032 * fout, radius * 0.16 * fout, sa, s % 2 === 0 ? Color.white : color, fout);
    }
    Draw.blend();
    if (fin < 0.62) {
        for (var i = 0; i < 6; i++) {
            var a = i * 60 + id % 60;
            grandBolt(x, y, x + Angles.trnsx(a, radius * grow), y + Angles.trnsy(a, radius * grow),
                      id + i + Math.floor(Time.time / 4) * 11, radius * 0.16, 6 * fout, color);
        }
    }
}

function withGrandeur(base, life, clip, render) {
    if (GRANDEUR <= 0) return base;
    try {
        return new MultiEffect(base, new Effect(life, clip, guardedFx(render)));
    } catch (e) {
        Log.err("Grandeur layer skipped: " + e);
        return base;
    }
}

// Singularity pulse and void nova (e.rotation is the blast radius)
voidSingularityShockwaveFx = withGrandeur(voidSingularityShockwaveFx, 70, 2400, function(e) {
    grandBlast(e.x, e.y, e.rotation * GRANDEUR, e.fin(), e.id, COL_VOID_BRIGHT);
});
voidNovaEffect = withGrandeur(voidNovaEffect, 55, 1200, function(e) {
    grandBlast(e.x, e.y, Math.max(140, e.rotation * 2) * GRANDEUR, e.fin(), e.id, COL_ANCIENT_GOLD);
});
voidPulseChargeFx = withGrandeur(voidPulseChargeFx, 30, 600, function(e) {
    var fin = e.fin();
    Draw.z(Layer.effect);
    drawArcRing(e.x, e.y, 180 * GRANDEUR * (1 - fin) + 22, 4, 55, fin * 150, 3.5 * fin, COL_VOID_BRIGHT, fin);
    for (var i = 0; i < 7; i++) {
        var a = i * 51.4 + fin * 60;
        var d = 190 * GRANDEUR * (1 - fin) + 25;
        grandBolt(e.x + Angles.trnsx(a, d), e.y + Angles.trnsy(a, d), e.x, e.y,
                  e.id + i + Math.floor(Time.time / 3) * 7, 22, 4 * fin, COL_VOID_BRIGHT);
    }
});

// Prow cannon: twin additive spirals, dual arcing bolts, sliding Mach shock-rings, and terminal blast
cannonBeamFx = withGrandeur(cannonBeamFx, 60, 4000, function(e) {
    if (e.data == null) return;
    var fin = e.fin(), fout = e.fout();
    var ang = Angles.angle(e.x, e.y, e.data.x2, e.data.y2);
    var length = Mathf.dst(e.x, e.y, e.data.x2, e.data.y2);
    Draw.z(Layer.effect);
    Draw.blend(Blending.additive);
    for (var side = -1; side <= 1; side += 2) {
        var px = e.x, py = e.y;
        for (var i = 1; i <= 32; i++) {
            var d = length * i / 32;
            var off = Mathf.sinDeg(i * 55 - Time.time * 20 + side * 90) * side * 48 * fout * GRANDEUR;
            var nx = e.x + Angles.trnsx(ang, d) + Angles.trnsx(ang + 90, off);
            var ny = e.y + Angles.trnsy(ang, d) + Angles.trnsy(ang + 90, off);
            Draw.color(side > 0 ? COL_VOID_BRIGHT : COL_ANCIENT_GOLD, fout * 0.9);
            Lines.stroke(5.5 * fout);
            Lines.line(px, py, nx, ny);
            px = nx;
            py = ny;
        }
    }
    // 5 sliding Mach shock-rings racing down the beam shaft
    for (var r = 0; r < 5; r++) {
        var rp = ((r * 0.2) + fin * 1.15) % 1.0;
        var rx = e.x + Angles.trnsx(ang, length * rp);
        var ry = e.y + Angles.trnsy(ang, length * rp);
        var rRad = (24 + 46 * (1 - rp * 0.5)) * fout * GRANDEUR;
        Draw.color(Color.white, COL_ANCIENT_GOLD, rp);
        Lines.stroke(6.5 * fout);
        Lines.lineAngleCenter(rx, ry, ang + 90, rRad * 2);
        Draw.color(COL_VOID_BRIGHT, fout * 0.7);
        Lines.stroke(3 * fout);
        Lines.circle(rx, ry, rRad * 0.55);
    }
    Draw.blend();
    grandBolt(e.x, e.y, e.data.x2, e.data.y2, Math.floor(Time.time / 3) * 5, 86 * GRANDEUR, 6 * fout, COL_ANCIENT_GOLD);
    grandBolt(e.x, e.y, e.data.x2, e.data.y2, Math.floor(Time.time / 3) * 5 + 19, 64 * GRANDEUR, 4 * fout, COL_VOID_BRIGHT);
    grandBlast(e.data.x2, e.data.y2, 230 * GRANDEUR, fin, e.id, COL_ANCIENT_GOLD);
});

// Warp: celestial pillar of light + radial rift blast
warpRiftFx = withGrandeur(warpRiftFx, 55, 1100, function(e) {
    var fin = e.fin(), fout = e.fout();
    Draw.z(Layer.effect);
    Draw.blend(Blending.additive);
    Draw.color(COL_VOID_BRIGHT, 0.85 * fout);
    Drawf.tri(e.x, e.y, 76 * fout * GRANDEUR, 440 * GRANDEUR, 90);
    Drawf.tri(e.x, e.y, 76 * fout * GRANDEUR, 440 * GRANDEUR, 270);
    Draw.color(COL_ANCIENT_GOLD, 0.7 * fout);
    Drawf.tri(e.x, e.y, 44 * fout * GRANDEUR, 400 * GRANDEUR, 90);
    Drawf.tri(e.x, e.y, 44 * fout * GRANDEUR, 400 * GRANDEUR, 270);
    Draw.color(Color.white, fout);
    Drawf.tri(e.x, e.y, 20 * fout * GRANDEUR, 370 * GRANDEUR, 90);
    Drawf.tri(e.x, e.y, 20 * fout * GRANDEUR, 370 * GRANDEUR, 270);
    Draw.blend();
    grandBlast(e.x, e.y, 310 * GRANDEUR, fin, e.id, COL_VOID_BRIGHT);
});

// Arrival through the Jump Gate: celestial descent pillar + rotating gate rings + golden grandBlast
sovereignJumpInFx = withGrandeur(sovereignJumpInFx, 95, 5000, function(e) {
    var fin = e.fin(), fout = e.fout();
    var grow = Interp.pow3Out.apply(fin);
    Draw.z(Layer.effect);
    Draw.blend(Blending.additive);
    Draw.color(COL_ANCIENT_GOLD, 0.8 * fout);
    Drawf.tri(e.x, e.y, 120 * fout * GRANDEUR, 820 * GRANDEUR, 90);
    Drawf.tri(e.x, e.y, 120 * fout * GRANDEUR, 820 * GRANDEUR, 270);
    Draw.color(Color.white, fout);
    Drawf.tri(e.x, e.y, 42 * fout * GRANDEUR, 720 * GRANDEUR, 90);
    Drawf.tri(e.x, e.y, 42 * fout * GRANDEUR, 720 * GRANDEUR, 270);
    Draw.blend();
    drawArcRing(e.x, e.y, 420 * GRANDEUR * grow, 8, 28, fin * 90, 9 * fout, COL_ANCIENT_GOLD, fout);
    drawArcRing(e.x, e.y, 280 * GRANDEUR * grow, 4, 58, -fin * 120, 6 * fout, COL_VOID_BRIGHT, fout);
    grandRays(e.x, e.y, 920 * GRANDEUR * grow, 24, fin * 30, fout * 0.85, COL_ANCIENT_GOLD);
    grandBlast(e.x, e.y, 640 * GRANDEUR, fin, e.id, COL_ANCIENT_GOLD);
});

// Emergency hyperspace escape grandeur layer (complements sovereignEscapeJumpFx — no death explosion!)
var sovereignEscapeGrandeurFx = new Effect(95, 5000, guardedFx(function(e) {
    var fin = e.fin(), fout = e.fout();
    var rot = e.rotation;
    var grow = Interp.pow3Out.apply(fin);
    var slipDist = 1150 * GRANDEUR;
    var ux = Angles.trnsx(rot, 1), uy = Angles.trnsy(rot, 1);

    // 1) Emergency warp-gate aperture opening ahead of the retreating ship
    var gateX = e.x + ux * 180, gateY = e.y + uy * 180;
    gateBloom(e.x, e.y, 210 * GRANDEUR * fout, COL_VOID_BRIGHT, fout * 0.72);
    gateBloom(gateX, gateY, (160 + 200 * grow) * GRANDEUR, COL_ANCIENT_GOLD, fout * fout * 0.88);
    drawArcRing(gateX, gateY, (90 + 230 * grow) * GRANDEUR, 6, 36, rot + fin * 140, 7.5 * fout, COL_ANCIENT_GOLD, fout);
    drawArcRing(gateX, gateY, (60 + 165 * grow) * GRANDEUR, 3, 72, rot - fin * 180, 5.0 * fout, COL_VOID_BRIGHT, fout);

    // 2) Directional hyperspace departure corridor & slipstream wake shooting off-screen
    var endX = e.x + ux * slipDist, endY = e.y + uy * slipDist;
    Draw.z(Layer.effect);
    Draw.blend(Blending.additive);
    Draw.color(COL_VOID_BRIGHT, 0.55 * fout);
    Lines.stroke(86 * fout * fout * GRANDEUR);
    Lines.line(e.x, e.y, endX, endY);
    Draw.color(COL_ANCIENT_GOLD, 0.82 * fout);
    Lines.stroke(34 * fout * fout * GRANDEUR);
    Lines.line(e.x, e.y, endX, endY);
    Draw.color(Color.white, fout);
    Lines.stroke(11 * fout * GRANDEUR);
    Lines.line(e.x, e.y, endX, endY);

    // 3) 4 expanding Mach warp-rings left behind along the escape vector
    for (var r = 0; r < 4; r++) {
        var rd = (140 + r * 220) * GRANDEUR;
        var rx = e.x + ux * rd, ry = e.y + uy * rd;
        var rRad = (42 + r * 18 + 90 * grow) * GRANDEUR;
        Draw.color(r % 2 === 0 ? COL_ANCIENT_GOLD : COL_VOID_BRIGHT, fout * 0.82);
        Lines.stroke(5.5 * fout);
        Lines.lineAngleCenter(rx, ry, rot + 90, rRad * 1.9);
    }

    // 4) Stretched hyperspace star-streaks racing down the escape corridor
    for (var i = 0; i < 14; i++) {
        var prog = ((i / 14) + fin * 1.55) % 1.0;
        var side = ((i * 43 % 13) - 6) * 18 * fout * GRANDEUR;
        var sx = Mathf.lerp(e.x, endX, prog) + Angles.trnsx(rot + 90, side);
        var sy = Mathf.lerp(e.y, endY, prog) + Angles.trnsy(rot + 90, side);
        drawDiamondSpark(sx, sy, 6 * fout * GRANDEUR, 54 * fout * GRANDEUR, rot, i % 2 === 0 ? Color.white : COL_ANCIENT_GOLD, fout * 0.9);
    }
    Draw.blend();

    // 5) Star-flare flash + spatial lightning snap as the rift seals shut behind it
    starFlare(gateX, gateY, 340 * fout * GRANDEUR, 28 * fout * GRANDEUR, rot, COL_ANCIENT_GOLD, fout);
    if (fin < 0.65) {
        grandBolt(e.x, e.y, endX, endY, e.id + Math.floor(Time.time / 3) * 9, 64 * fout * GRANDEUR, 6 * fout, COL_VOID_BRIGHT);
    }
    Draw.color(Color.black, 0.85 * fout);
    Drawf.tri(gateX, gateY, 34 * fout * GRANDEUR, 160 * fout * GRANDEUR, rot + 90);
    Drawf.tri(gateX, gateY, 34 * fout * GRANDEUR, 160 * fout * GRANDEUR, rot - 90);
}));

Events.on(UnitDestroyEvent, cons(function(ev) {
    if (Vars.headless || GRANDEUR <= 0 || ev.unit == null || !isSovereignUnit(ev.unit) || isRogueSovereign(ev.unit)) return;
    sovereignEscapeGrandeurFx.at(ev.unit.x, ev.unit.y, ev.unit.rotation);
}));

// ============================================================================
// v2.25.3: FlameOut Empathy (flame.unit.empathy.EmpathyUnit) Duel & Counter Bridge
// - Registers live Sovereigns in EmpathyDamage.exclude so Empathy's attacks route
//   through normal damagePierce (respecting Shield + Aegis cap) instead of silent
//   Groups.all removal / Float.NaN corruption.
// - Reads & erodes Empathy's authoritative health (both EmpathyUnit$1 captured
//   float[13] array and EmpathyUnit.trueHealth) cleanly across Desktop & Android D8.
// - Paces the duel (EMPATHY_KILL_SECONDS = 90 per Sovereign, 10% execute) and sets
//   EmpathyHolder.time > 3600 on lethal finish so Empathy plays its authentic
//   EmpathyDeath animation instead of cloning via unit.duplicate().
// ============================================================================
var FLAME_EMPATHY_CLASS = "flame.unit.empathy.EmpathyUnit";
var FLAME_EMPATHY_DAMAGE_CLASS = "flame.unit.empathy.EmpathyDamage";
var EMPATHY_KILL_SECONDS = 90;   // Void damage alone takes ~81s to reach 10% execute per Sovereign
var EMPATHY_EXECUTE_AT = 0.10;   // Execute Empathy cleanly once at <= 10% authoritative HP

var empathyClassCache = {};
var empathyFieldCache = {};
var empathyDamageApi = null;
var empathyDamageApiTried = false;
var empathyVoidBudget = {};
var empathyRatchet = {};

Events.on(ResetEvent, cons(function() {
    empathyVoidBudget = {};
    empathyRatchet = {};
}));

Events.on(UnitDestroyEvent, cons(function(ev) {
    if (ev != null && ev.unit != null) {
        var uid = String(ev.unit.id);
        delete empathyRatchet[uid];
        // Clean up our Sovereign's exclude entry if it escaped/died
        if (isSovereignUnit(ev.unit)) {
            unprotectSovereignFromEmpathy(ev.unit);
        }
    }
}));

function isFlameEmpathy(unit) {
    if (unit == null) return false;
    try {
        var cls = unit.getClass();
        var name = String(cls.getName());
        if (Object.prototype.hasOwnProperty.call(empathyClassCache, name)) {
            return empathyClassCache[name];
        }
        var res = classHierarchyContainsName(cls, FLAME_EMPATHY_CLASS);
        empathyClassCache[name] = res;
        return res;
    } catch (e) {
        return false;
    }
}

function getEmpathyDamageApi(hintUnit) {
    if (empathyDamageApi != null) return empathyDamageApi;
    if (empathyDamageApiTried) return null;
    empathyDamageApiTried = true;
    try {
        var cls = v245LoadCreateClass(FLAME_EMPATHY_DAMAGE_CLASS, hintUnit);
        if (cls == null) return null;
        var api = { cls: cls };
        var names = ["exclude", "excludeSeq", "excludeTime", "damageMap", "damages", "empathyMap", "units"];
        for (var i = 0; i < names.length; i++) {
            try {
                var f = cls.getDeclaredField(names[i]);
                f.setAccessible(true);
                api[names[i]] = f.get(null);
            } catch (fe) {
                api[names[i]] = null;
            }
        }
        try {
            var stf = cls.getDeclaredField("scanTimer");
            stf.setAccessible(true);
            api.scanTimerField = stf;
        } catch (fe2) {
            api.scanTimerField = null;
        }
        empathyDamageApi = api;
        return api;
    } catch (e) {
        return null;
    }
}

function getEmpathyUnitFields(unit) {
    if (unit == null) return null;
    var cls = unit.getClass();
    var cname = String(cls.getName());
    if (Object.prototype.hasOwnProperty.call(empathyFieldCache, cname)) {
        return empathyFieldCache[cname];
    }
    var info = { arrayField: null, decoyArrField: null, trueHealthField: null, trueMaxHealthField: null, decoyField: null, invField: null };
    try {
        // Scan concrete class (e.g. EmpathyUnit$1) for captured float[13] and boolean[1] arrays
        var cur = cls;
        while (cur != null) {
            var n = String(cur.getName());
            if (n.indexOf("mindustry.gen.") === 0 || n.indexOf("java.") === 0) break;
            var fields = cur.getDeclaredFields();
            for (var i = 0; i < fields.length; i++) {
                var f = fields[i];
                var tn = String(f.getType().getName());
                var fn = String(f.getName());
                if (tn === "[F" && info.arrayField == null) {
                    try {
                        f.setAccessible(true);
                        var arr = f.get(unit);
                        if (arr != null && java.lang.reflect.Array.getLength(arr) >= 13) {
                            info.arrayField = f;
                        }
                    } catch (e1) {}
                } else if (tn === "[Z" && info.decoyArrField == null) {
                    try {
                        f.setAccessible(true);
                        var barr = f.get(unit);
                        if (barr != null && java.lang.reflect.Array.getLength(barr) >= 1) {
                            info.decoyArrField = f;
                        }
                    } catch (e2) {}
                } else if (fn === "trueHealth" && info.trueHealthField == null) {
                    try { f.setAccessible(true); info.trueHealthField = f; } catch (e3) {}
                } else if (fn === "trueMaxHealth" && info.trueMaxHealthField == null) {
                    try { f.setAccessible(true); info.trueMaxHealthField = f; } catch (e4) {}
                } else if (fn === "decoy" && info.decoyField == null) {
                    try { f.setAccessible(true); info.decoyField = f; } catch (e5) {}
                } else if (fn === "invFrames" && info.invField == null) {
                    try { f.setAccessible(true); info.invField = f; } catch (e6) {}
                }
            }
            cur = cur.getSuperclass();
        }
    } catch (e) {}
    empathyFieldCache[cname] = info;
    return info;
}

function isEmpathyDecoy(unit) {
    var info = getEmpathyUnitFields(unit);
    if (info == null) return false;
    try {
        if (info.decoyArrField != null) {
            var barr = info.decoyArrField.get(unit);
            if (barr != null) return !!java.lang.reflect.Array.getBoolean(barr, 0);
        }
        if (info.decoyField != null) return !!info.decoyField.getBoolean(unit);
    } catch (e) {}
    return false;
}

function readEmpathyHealth(unit) {
    var info = getEmpathyUnitFields(unit);
    var res = { hp: unit.health, max: Math.max(1, unit.maxHealth || 100) };
    if (info == null) return res;
    try {
        if (info.arrayField != null) {
            var arr = info.arrayField.get(unit);
            if (arr != null) {
                var h = Number(java.lang.reflect.Array.getFloat(arr, 0));
                var m = Number(java.lang.reflect.Array.getFloat(arr, 1));
                if (isFinite(h)) res.hp = h;
                if (isFinite(m) && m > 0) res.max = m;
                return res;
            }
        }
        if (info.trueHealthField != null) {
            var th = Number(info.trueHealthField.getFloat(unit));
            if (isFinite(th)) res.hp = th;
        }
        if (info.trueMaxHealthField != null) {
            var tm = Number(info.trueMaxHealthField.getFloat(unit));
            if (isFinite(tm) && tm > 0) res.max = tm;
        }
    } catch (e) {}
    return res;
}

function writeEmpathyHealth(unit, newHp) {
    var info = getEmpathyUnitFields(unit);
    if (info == null || !isFinite(newHp)) return false;
    var val = Math.max(0, newHp);
    var wrote = false;
    try {
        if (info.arrayField != null) {
            var arr = info.arrayField.get(unit);
            if (arr != null) {
                java.lang.reflect.Array.setFloat(arr, 0, val);
                java.lang.reflect.Array.setFloat(arr, 12, 0); // clear iinvFrme
                wrote = true;
            }
        }
        if (info.trueHealthField != null) {
            info.trueHealthField.setFloat(unit, val);
            wrote = true;
        }
        if (info.invField != null) {
            info.invField.setFloat(unit, 0);
        }
        unit.health = val;
        unit.hitTime = 1.0;
    } catch (e) {}
    return wrote;
}

// Allow Empathy's official EmpathyDeath animation to run on lethal finish instead of cloning via duplicate()
function finishEmpathyCleanly(unit, sourceBuild) {
    if (unit == null) return false;
    var decoy = isEmpathyDecoy(unit);
    writeEmpathyHealth(unit, 0);
    if (!decoy) {
        var api = getEmpathyDamageApi(unit);
        if (api != null && api.empathyMap != null) {
            try {
                var holder = api.empathyMap.get(unit.id);
                if (holder != null) {
                    var tf = holder.getClass().getDeclaredField("time");
                    tf.setAccessible(true);
                    var curT = Number(tf.getFloat(holder));
                    if (!isFinite(curT) || curT <= 3605) {
                        tf.setFloat(holder, 3700); // satisfies eh.time > 60f * 60f in removeEmpathy()
                    }
                }
            } catch (e) {}
        }
    }
    stealStatsFromVictim(unit, sourceBuild);
    try { unit.remove(); } catch (e2) {}
    return true;
}

// Keep Sovereign in EmpathyDamage.exclude while alive so Empathy deals real damagePierce instead of silent Groups.all deletion
function protectSovereignFromEmpathy(sov, empathyHint) {
    if (sov == null || sov.dead) return;
    var api = getEmpathyDamageApi(empathyHint);
    if (api == null) return;
    try {
        if (api.exclude != null && !api.exclude.contains(sov.id)) {
            api.exclude.add(sov.id);
            if (api.excludeSeq != null) api.excludeSeq.add(sov);
            if (api.excludeTime != null) api.excludeTime.put(sov.id, Math.floor(Time.millis() / 1000));
        }
        if (api.damageMap != null && api.damageMap.containsKey(sov.id)) {
            var ad = api.damageMap.remove(sov.id);
            if (ad != null && api.damages != null) api.damages.remove(ad);
        }
        // Guard against any leaked NaN position/vel/reload corruption
        if (!isFinite(sov.vel.x)) sov.vel.x = 0;
        if (!isFinite(sov.vel.y)) sov.vel.y = 0;
        if (!isFinite(sov.rotation)) sov.rotation = 90;
        if (sov.mounts != null) {
            for (var i = 0; i < sov.mounts.length; i++) {
                var m = sov.mounts[i];
                if (m != null && !isFinite(m.reload)) m.reload = 0;
            }
        }
    } catch (e) {}
}

function unprotectSovereignFromEmpathy(sov) {
    if (sov == null || empathyDamageApi == null) return;
    try {
        if (empathyDamageApi.exclude != null) empathyDamageApi.exclude.remove(sov.id);
        if (empathyDamageApi.excludeSeq != null) empathyDamageApi.excludeSeq.remove(sov);
        if (empathyDamageApi.excludeTime != null) empathyDamageApi.excludeTime.remove(sov.id);
    } catch (e) {}
}

// Qualify FlameOut Empathy as a modded boss so Dominion targeting & Void Corrosion lock onto it
var _v2253PrevIsModdedBossUnit = isModdedBossUnit;
isModdedBossUnit = function(unit) {
    if (isFlameEmpathy(unit)) return true;
    return _v2253PrevIsModdedBossUnit(unit);
};

// Never let generic forceAnnihilateUnit call unit.remove() early on Empathy (that would trigger unit.duplicate())
var _v2253PrevForceAnnihilateUnit = forceAnnihilateUnit;
forceAnnihilateUnit = function(unit) {
    if (isFlameEmpathy(unit)) {
        var cur = readEmpathyHealth(unit);
        if (cur.hp <= 0) finishEmpathyCleanly(unit, null);
        return;
    }
    return _v2253PrevForceAnnihilateUnit(unit);
};

// Route Sovereign Void damage cleanly to Empathy's real health with balanced boss-duel pacing
var _v2253PrevDealVoidTrueDamage = dealVoidTrueDamage;
dealVoidTrueDamage = function(unit, amount, sourceBuild) {
    if (unit != null && amount > 0 && isSovereignUnit(sourceBuild) && isFlameEmpathy(unit)) {
        if (unit.dead) return;
        markSovereignVictim(unit, sourceBuild);
        var cur = readEmpathyHealth(unit);
        if (!(cur.hp > 0)) {
            finishEmpathyCleanly(unit, sourceBuild);
            return;
        }
        var decoy = isEmpathyDecoy(unit);
        var scaledDmg = amount;
        if (!decoy) {
            // Normalize Sovereign damage into Empathy's HP scale and pace with EMPATHY_KILL_SECONDS
            var perSecond = cur.max / EMPATHY_KILL_SECONDS;
            var key = sourceBuild.id + ":" + unit.id;
            var b = empathyVoidBudget[key];
            if (!b) b = empathyVoidBudget[key] = { left: perSecond, time: Time.time };
            b.left = Math.min(perSecond, b.left + perSecond * (Time.time - b.time) / 60);
            b.time = Time.time;
            // Convert raw Sovereign hit damage into a proportional bite of Empathy's max HP
            var desired = Math.min(perSecond, Math.max(cur.max * 0.004, (amount / 20000) * (cur.max * 0.012)));
            scaledDmg = Math.min(desired, b.left);
            if (scaledDmg <= 0) return;
            b.left -= scaledDmg;
        } else {
            scaledDmg = Math.max(cur.max * 0.25, amount);
        }
        var nextHp = Math.max(0, cur.hp - scaledDmg);
        writeEmpathyHealth(unit, nextHp);
        var rKey = String(unit.id);
        empathyRatchet[rKey] = { unit: unit, minHp: nextHp, expires: Time.time + 360 };
        if (nextHp <= 0) {
            finishEmpathyCleanly(unit, sourceBuild);
        }
        return;
    }
    return _v2253PrevDealVoidTrueDamage(unit, amount, sourceBuild);
};

// Execute FlameOut Empathy cleanly once it drops to <= 10% real HP
var _v2253PrevTryExecuteUnit = tryExecuteUnit;
tryExecuteUnit = function(unit, execPct, sourceBuild, chainDepth) {
    if (unit != null && isSovereignUnit(sourceBuild) && isFlameEmpathy(unit)) {
        if (unit.dead) return false;
        var cur = readEmpathyHealth(unit);
        var thresh = isEmpathyDecoy(unit) ? 0.35 : EMPATHY_EXECUTE_AT;
        if (!(cur.hp > 0) || cur.hp > cur.max * thresh) return false;
        if (!Vars.headless) {
            executeEffect.at(unit.x, unit.y, Math.max(60, unit.hitSize || 40));
            executeSfx.at(unit.x, unit.y);
        }
        delete empathyRatchet[String(unit.id)];
        finishEmpathyCleanly(unit, sourceBuild);
        return true;
    }
    return _v2253PrevTryExecuteUnit(unit, execPct, sourceBuild, chainDepth);
};

// Keep live Sovereigns protected from EmpathyDamage.annihilate and clamp Empathy parry-healing
var _v2256EmpathyActive = false;
var _v2256EmpathyScanTick = 0;
Events.run(Trigger.update, function() {
    if (!Vars.state.isPlaying() || Vars.net.client()) return;
    _v2256EmpathyScanTick++;
    if (_v2256EmpathyScanTick >= 8) {
        _v2256EmpathyScanTick = 0;
        var activeEmpathy = null;
        var liveSovs = null;
        var un = Groups.unit.size();
        for (var ui = 0; ui < un; ui++) {
            var u = Groups.unit.index(ui);
            if (u == null || u.dead) continue;
            if (activeEmpathy == null && isFlameEmpathy(u)) {
                activeEmpathy = u;
            } else if (isSovereignUnit(u)) {
                if (liveSovs == null) liveSovs = [];
                liveSovs.push(u);
            }
        }
        _v2256EmpathyActive = (activeEmpathy != null);
        if (activeEmpathy != null && liveSovs != null) {
            for (var i = 0; i < liveSovs.length; i++) {
                var gs = sovereignGuardState[String(liveSovs[i].id)];
                if (!gs || gs.trueHp > 0) {
                    protectSovereignFromEmpathy(liveSovs[i], activeEmpathy);
                }
            }
        }
    }
    var exp = null;
    for (var k in empathyRatchet) {
        if (!Object.prototype.hasOwnProperty.call(empathyRatchet, k)) continue;
        var rec = empathyRatchet[k];
        if (!rec || rec.unit == null || rec.unit.dead || !rec.unit.isAdded() || Time.time > rec.expires) {
            if (exp == null) exp = [];
            exp.push(k);
            continue;
        }
        var cur = readEmpathyHealth(rec.unit);
        if (cur.hp > rec.minHp + 0.001) {
            writeEmpathyHealth(rec.unit, rec.minHp);
        } else {
            rec.minHp = Math.min(rec.minHp, cur.hp);
        }
    }
    if (exp != null) {
        for (var j = 0; j < exp.length; j++) delete empathyRatchet[exp[j]];
    }
});

// ============================================================================
// v2.25.6 MINDUSTRY v8 GROUPS.ALL SANITIZER & FLAMEOUT PERFORMANCE OPTIMIZER
// ============================================================================
// - Runs after FlameOut's Trigger.update and immediately before Logic.updateEntities().
// - Zero-allocation backward indexed loop with O(1) Groups.all.removeIndex().
// - Removes the heavy per-frame Groups.bullet.each() scan from v2.25.5.
// - Stretches FlameOut's v7-era EmpathyDamage.scanTimer (15t -> 90t) on v8 so
//   FlameOut stops dumping 1/3 of Groups.draw into Groups.all 4 times/second.
// - Caps runaway EffectState particle storms (>260 -> 220) during Empathy fights
//   to keep Android GPU fill-rate and Groups.draw scans smooth.
var _v2255SanitizerRegistered = false;
function registerV8GroupsAllSanitizer() {
    if (_v2255SanitizerRegistered) return;
    _v2255SanitizerRegistered = true;
    var isV8Groups = (typeof Groups.effect !== "undefined" && Groups.effect != null);
    var hasBulletCls = (typeof Bullet !== "undefined");
    var hasEffectCls = (typeof EffectState !== "undefined");
    var hasUnitCls = (typeof Unit !== "undefined");
    var hasBuildCls = (typeof Building !== "undefined");

    Events.run(Trigger.update, function() {
        if (!Vars.state.isPlaying() || !isV8Groups) return;

        // 1. O(1) backward swap-remove of misplaced v8 entities from Groups.all
        if (Groups.all != null) {
            for (var i = Groups.all.size() - 1; i >= 0; i--) {
                var e = Groups.all.index(i);
                if (e == null) continue;
                var strip = false;
                if (hasBulletCls && (e instanceof Bullet)) {
                    strip = true;
                } else if (hasEffectCls && (e instanceof EffectState)) {
                    strip = true;
                } else if (hasBuildCls && (e instanceof Building)) {
                    strip = true;
                } else if (hasUnitCls && (e instanceof Unit) && !isFlameEmpathy(e)) {
                    // Keep EmpathyUnit in Groups.all if FlameOut added it so EmpathyDamage
                    // does not treat it as deleted and call unit.duplicate().
                    strip = true;
                }
                if (strip) {
                    try { Groups.all.removeIndex(e, i); } catch (err) {
                        try { Groups.all.remove(e); } catch (err2) {}
                    }
                }
            }
        }

        // 2. Throttle FlameOut's v7-era Groups.draw -> Groups.all scan (15t -> 90t)
        if (_v2256EmpathyActive && empathyDamageApi != null && empathyDamageApi.scanTimerField != null) {
            try {
                var st = empathyDamageApi.scanTimerField.getFloat(null);
                if (st > 13 && st <= 16) {
                    empathyDamageApi.scanTimerField.setFloat(null, 90);
                }
            } catch (err3) {}
        }

        // 3. Cap EffectState particle storms during FlameOut Empathy fights (Android GPU/draw relief)
        if (_v2256EmpathyActive && Groups.effect != null) {
            var efSize = Groups.effect.size();
            if (efSize > 260) {
                var toTrim = efSize - 220;
                for (var k = efSize - 1; k >= 0 && toTrim > 0; k--) {
                    var ef = Groups.effect.index(k);
                    if (ef != null && ef.time > ef.lifetime * 0.45) {
                        try { ef.remove(); } catch (err4) {}
                        toTrim--;
                    }
                }
            }
        }
    });
}
Events.on(ClientLoadEvent, cons(function() { registerV8GroupsAllSanitizer(); }));
Events.on(ServerLoadEvent, cons(function() { registerV8GroupsAllSanitizer(); }));
Events.on(WorldLoadEvent, cons(function() { registerV8GroupsAllSanitizer(); }));

// ============================================================================
// v2.25.20 NEW HORIZON (MIDANTHA) COMPATIBILITY — TECH TREE, RECIPES & SPAWNS
// ============================================================================
var _v22520NhCompatInit = false;
var _v22520MidanthaPlanet = null;
var _v22520RingWorldPlanet = null;
var _v22520BeaconMidanthaBuild = null;
var _v22520SovereignMidanthaSummon = null;
var _v22520WardenMidanthaSummon = null;
var _v22520MenderMidanthaSummon = null;
var _v22520ReaperVanillaBuild = null;
var _v22520ReaperMidanthaBuild = null;
var _v22520ActiveMode = "vanilla";

function findNHItem(shortName, fallbackItem) {
    try {
        var it = Vars.content.item("new-horizon-" + shortName);
        if (it != null) return it;
        var it2 = Vars.content.item(shortName);
        if (it2 != null) return it2;
    } catch (e) {}
    return fallbackItem;
}

function findTechNodeByContent(rootNode, targetContent) {
    if (rootNode == null || targetContent == null) return null;
    if (rootNode.content === targetContent) return rootNode;
    if (rootNode.children != null) {
        for (var i = 0; i < rootNode.children.size; i++) {
            var found = findTechNodeByContent(rootNode.children.get(i), targetContent);
            if (found != null) return found;
        }
    }
    return null;
}

function addContentToAllPlanets(contentObj) {
    if (contentObj == null) return;
    try {
        Vars.content.planets().each(cons(function(p) {
            if (p == null) return;
            if (contentObj.shownPlanets != null) contentObj.shownPlanets.add(p);
            if (contentObj.databaseTabs != null) contentObj.databaseTabs.add(p);
        }));
    } catch (e) {}
}

function attachMidanthaTechNode(planet, parentNode, contentObj, reqStacks) {
    if (planet == null || parentNode == null || contentObj == null) return null;
    var existing = findTechNodeByContent(planet.techTree, contentObj);
    if (existing != null) return existing;
    try {
        var node = new TechTree.TechNode(parentNode, contentObj, reqStacks != null ? reqStacks : ItemStack.empty);
        node.planet = planet;
        if (typeof node.addPlanet === "function") node.addPlanet(planet);
        return node;
    } catch (err) {
        Log.err("[Apex Reaper] Failed to attach Midantha TechNode for " + contentObj.name + ": " + err);
        return null;
    }
}

function initNewHorizonMidanthaSupport() {
    if (_v22520NhCompatInit) return;
    if (Vars.content == null) return;
    _v22520NhCompatInit = true;

    // Ensure all Apex Reaper content is visible on every planet (Serpulo, Erekir, Midantha, etc.)
    addContentToAllPlanets(ancientJumpGate);
    addContentToAllPlanets(ancientSovereign);
    addContentToAllPlanets(ancientWarden);
    addContentToAllPlanets(relicMender);
    addContentToAllPlanets(apexReaper);
    if (typeof ancientDock !== "undefined") addContentToAllPlanets(ancientDock);

    _v22520ReaperVanillaBuild = apexReaper.requirements;
    _v22520ReaperMidanthaBuild = ItemStack.with(
        Items.titanium, 70,
        Items.tungsten != null ? Items.tungsten : Items.graphite, 60,
        Items.silicon, 50
    );

    // Detect New Horizon's Midantha & Ring World planets
    try {
        _v22520MidanthaPlanet = Vars.content.planet("new-horizon-midantha");
        _v22520RingWorldPlanet = Vars.content.planet("new-horizon-ring-world");
        if (_v22520MidanthaPlanet == null) {
            Vars.content.planets().each(cons(function(p) {
                if (p != null && p.name != null && String(p.name).toLowerCase().indexOf("midantha") >= 0) {
                    _v22520MidanthaPlanet = p;
                }
            }));
        }
    } catch (ep) {}

    if (_v22520MidanthaPlanet == null) return;

    // Resolve authentic Midantha / New Horizon endgame items (safe vanilla fallbacks if an item was renamed)
    var nhPress   = findNHItem("presstanium",      Items.titanium);
    var nhSteel   = findNHItem("multiple-steel",   Items.tungsten != null ? Items.tungsten : Items.thorium);
    var nhSenior  = findNHItem("processor-senior", Items.silicon);
    var nhIray    = findNHItem("irayrond-panel",   Items.plastanium);
    var nhZeta    = findNHItem("zeta",             Items.phaseFabric);
    var nhSeton   = findNHItem("seton-alloy",      Items.surgeAlloy);
    var nhNodex   = findNHItem("nodex-plate",      Items.surgeAlloy);

    // Midantha Ancient Beacon Build Recipe (tier above New Horizon's Hyper Jump Gate)
    _v22520BeaconMidanthaBuild = ItemStack.with(
        nhPress,  2400,
        nhSteel,  1600,
        nhSenior, 1200,
        nhIray,   800,
        nhZeta,   1800,
        nhSeton,  600
    );

    // Midantha Ancient Sovereign & Escort Recall Recipes (for the Ancient Beacon console on Midantha)
    _v22520SovereignMidanthaSummon = [
        { item: nhPress,  amount: 4500 },
        { item: nhSteel,  amount: 3200 },
        { item: nhSenior, amount: 2400 },
        { item: nhIray,   amount: 1600 },
        { item: nhZeta,   amount: 3600 },
        { item: nhNodex,  amount: 900 }
    ];
    _v22520WardenMidanthaSummon = [
        { item: nhPress,  amount: 220 },
        { item: nhSteel,  amount: 140 },
        { item: nhSenior, amount: 90 },
        { item: nhZeta,   amount: 160 }
    ];
    _v22520MenderMidanthaSummon = [
        { item: nhPress,  amount: 140 },
        { item: nhSenior, amount: 60 },
        { item: nhIray,   amount: 45 },
        { item: nhZeta,   amount: 100 }
    ];

    // Also allow Midantha New Horizon items as Apex Reaper turret ammo
    try {
        if (nhPress !== Items.titanium)  apexReaper.ammoTypes.put(nhPress,  titaniumBullet);
        if (nhSteel !== Items.thorium)   apexReaper.ammoTypes.put(nhSteel,  thoriumBullet);
        if (nhZeta  !== Items.phaseFabric) apexReaper.ammoTypes.put(nhZeta, phaseBullet);
        if (nhIray  !== Items.plastanium) apexReaper.ammoTypes.put(nhIray,  phaseBullet);
        if (nhSeton !== Items.surgeAlloy) apexReaper.ammoTypes.put(nhSeton, surgeBullet);
        if (nhNodex !== Items.surgeAlloy) apexReaper.ammoTypes.put(nhNodex, surgeBullet);
    } catch (amErr) {}

    // Attach Ancient Beacon, Sovereign, Escorts & Apex Reaper directly to Midantha's Tech Tree!
    try {
        var root = _v22520MidanthaPlanet.techTree;
        if (root != null) {
            var jumpParent = null;
            var gateCandidates = [
                "new-horizon-hyper-jump-gate",
                "new-horizon-standard-jump-gate",
                "new-horizon-primary-jump-gate",
                "new-horizon-basic-jump-gate"
            ];
            for (var gi = 0; gi < gateCandidates.length && jumpParent == null; gi++) {
                var blk = Vars.content.block(gateCandidates[gi]);
                if (blk != null) jumpParent = findTechNodeByContent(root, blk);
            }
            if (jumpParent == null) jumpParent = root;

            var beaconNode = attachMidanthaTechNode(_v22520MidanthaPlanet, jumpParent, ancientJumpGate, _v22520BeaconMidanthaBuild);
            if (beaconNode != null) {
                attachMidanthaTechNode(_v22520MidanthaPlanet, beaconNode, ancientSovereign, ItemStack.empty);
                attachMidanthaTechNode(_v22520MidanthaPlanet, beaconNode, ancientWarden, ItemStack.empty);
                attachMidanthaTechNode(_v22520MidanthaPlanet, beaconNode, relicMender, ItemStack.empty);
            }
            attachMidanthaTechNode(_v22520MidanthaPlanet, root, apexReaper, _v22520ReaperMidanthaBuild);
            Log.info("[Apex Reaper] Registered Ancient Beacon, Sovereign, Escorts & Apex Reaper on New Horizon Midantha tech tree.");
        }
    } catch (ttErr) {
        Log.err("[Apex Reaper] Midantha tech tree hook error: " + ttErr);
    }
}

function isMidanthaWorld() {
    if (_v22520MidanthaPlanet == null) return false;
    try {
        if (Vars.state != null && Vars.state.rules != null) {
            var r = Vars.state.rules;
            if (r.planet === _v22520MidanthaPlanet || (_v22520RingWorldPlanet != null && r.planet === _v22520RingWorldPlanet)) return true;
            if (r.planet != null && r.planet.name != null) {
                var pn = String(r.planet.name).toLowerCase();
                if (pn.indexOf("midantha") >= 0 || pn.indexOf("ring-world") >= 0) return true;
            }
            if (r.sector != null && r.sector.planet != null) {
                if (r.sector.planet === _v22520MidanthaPlanet || (_v22520RingWorldPlanet != null && r.sector.planet === _v22520RingWorldPlanet)) return true;
            }
        }
        // Fallback for custom Midantha maps: check if any active core is a New Horizon Midantha core
        if (Vars.state != null && Vars.state.teams != null && Vars.state.teams.present != null) {
            var teams = Vars.state.teams.present;
            for (var ti = 0; ti < teams.size; ti++) {
                var td = teams.get(ti);
                if (td == null || td.cores == null) continue;
                for (var cj = 0; cj < td.cores.size; cj++) {
                    var c = td.cores.get(cj);
                    if (c != null && c.block != null && c.block.name != null && String(c.block.name).indexOf("new-horizon-") === 0) {
                        return true;
                    }
                }
            }
        }
    } catch (e) {}
    return false;
}

function refreshBlockStats(blk) {
    if (blk == null) return;
    try {
        if (blk.stats != null && typeof blk.stats.toMap === "function") {
            blk.stats.toMap().clear();
        }
        if (typeof blk.setStats === "function") blk.setStats();
    } catch (e) {}
}

function applyPlanetRecipesForCurrentWorld() {
    initNewHorizonMidanthaSupport();
    var onMidantha = isMidanthaWorld();
    var wantMode = (onMidantha && _v22520BeaconMidanthaBuild != null) ? "midantha" : "vanilla";

    if (wantMode !== _v22520ActiveMode) {
        _v22520ActiveMode = wantMode;
        if (wantMode === "midantha") {
            ancientJumpGate.requirements = _v22520BeaconMidanthaBuild;
            SOVEREIGN_SUMMON_COST = _v22520SovereignMidanthaSummon;
            if (_v22520WardenMidanthaSummon != null) BEACON_ROSTER.warden.cost = _v22520WardenMidanthaSummon;
            if (_v22520MenderMidanthaSummon != null) BEACON_ROSTER.mender.cost = _v22520MenderMidanthaSummon;
            if (_v22520ReaperMidanthaBuild != null) apexReaper.requirements = _v22520ReaperMidanthaBuild;
            Log.info("[Apex Reaper] Activated New Horizon Midantha build & fleet recall recipes.");
        } else {
            ancientJumpGate.requirements = BEACON_BUILD_COST_VANILLA;
            SOVEREIGN_SUMMON_COST = SOVEREIGN_SUMMON_COST_VANILLA;
            BEACON_ROSTER.warden.cost = WARDEN_SUMMON_COST_VANILLA;
            BEACON_ROSTER.mender.cost = MENDER_SUMMON_COST_VANILLA;
            if (_v22520ReaperVanillaBuild != null) apexReaper.requirements = _v22520ReaperVanillaBuild;
        }
        refreshBlockStats(ancientJumpGate);
        refreshBlockStats(apexReaper);
    }

    // Ensure Midantha campaign sector banlists never hide or block the Ancient Beacon or Apex Reaper
    if (onMidantha && Vars.state != null && Vars.state.rules != null && Vars.state.rules.bannedBlocks != null) {
        try {
            Vars.state.rules.bannedBlocks.remove(ancientJumpGate);
            Vars.state.rules.bannedBlocks.remove(apexReaper);
        } catch (ubErr) {}
    }
}

Events.on(ContentInitEvent, cons(function() { initNewHorizonMidanthaSupport(); }));
Events.on(ClientLoadEvent, cons(function() { initNewHorizonMidanthaSupport(); }));
Events.on(ServerLoadEvent, cons(function() { initNewHorizonMidanthaSupport(); }));

// ============================================================================
// v2.25.11 WORLD-WIDE DERELICT ANCIENT BEACON SPAWNER (0.1 / 10% CHANCE)
// ============================================================================
// Fits the lore of a vanished Type IV dynasty whose dormant recall beacons still
// lie scattered across forgotten worlds (Serpulo, Erekir, Midantha, and custom maps).
// Rolls once on fresh map/sector load (never duplicates on save reload or editor).
var DERELICT_BEACON_SPAWN_CHANCE = 0.1;

function canPlaceDerelictBeaconAt(tx, ty, cores, spawns, minCoreDist, minSpawnDist) {
    var w = Vars.world.width();
    var h = Vars.world.height();
    if (tx < 6 || ty < 6 || tx > w - 7 || ty > h - 7) return false;
    for (var ci = 0; ci < cores.length; ci++) {
        if (Mathf.dst(tx, ty, cores[ci].x, cores[ci].y) < minCoreDist) return false;
    }
    for (var si = 0; si < spawns.length; si++) {
        if (Mathf.dst(tx, ty, spawns[si].x, spawns[si].y) < minSpawnDist) return false;
    }
    // 8x8 block footprint spans [-3..4] in Mindustry — check all 64 tiles directly
    // (avoids campaign bannedBlocks / planet rules rejecting wild Team.derelict ruins on Midantha!)
    for (var dy = -3; dy <= 4; dy++) {
        for (var dx = -3; dx <= 4; dx++) {
            var t = Vars.world.tile(tx + dx, ty + dy);
            if (t == null || t.solid() || t.build != null) return false;
            if (t.block() != Blocks.air) return false;
            var fl = t.floor();
            if (fl == null || fl.isDeep() || !fl.placeableOn) return false;
        }
    }
    return true;
}

function trySpawnDerelictBeacon(force) {
    if (Vars.net.client() || Vars.state.isEditor() || !Vars.state.isPlaying()) return false;
    if (!force && Vars.state.tick > 90) return false;
    if (Vars.world == null || Vars.world.width() < 24 || Vars.world.height() < 24) return false;

    // Skip if a Derelict Ancient Beacon already exists on this map
    var bn = Groups.build.size();
    for (var bi = 0; bi < bn; bi++) {
        var b = Groups.build.index(bi);
        if (b != null && b.block === ancientJumpGate && b.team === Team.derelict) return false;
    }

    if (!force && !Mathf.chance(DERELICT_BEACON_SPAWN_CHANCE)) return false;

    var cores = [];
    try {
        var teams = Vars.state.teams.present;
        for (var ti = 0; ti < teams.size; ti++) {
            var td = teams.get(ti);
            if (td == null || td.cores == null) continue;
            for (var cj = 0; cj < td.cores.size; cj++) {
                var c = td.cores.get(cj);
                if (c != null) cores.push({ x: c.tileX(), y: c.tileY() });
            }
        }
    } catch (ec) {}

    var spawns = [];
    try {
        if (Vars.spawner != null) {
            var sp = Vars.spawner.getSpawns();
            for (var sj = 0; sj < sp.size; sj++) {
                var stTile = sp.get(sj);
                if (stTile != null) spawns.push({ x: stTile.x, y: stTile.y });
            }
        }
    } catch (es) {}

    var w = Vars.world.width();
    var h = Vars.world.height();
    var minDim = Math.min(w, h);
    var normalCoreDist = minDim < 80 ? 14 : 22;
    var normalSpawnDist = minDim < 80 ? 10 : 14;

    // Two-pass search (550 normal + 350 relaxed spacing for dense Midantha/oceanic sectors)
    var passes = [
        { attempts: 550, coreDist: normalCoreDist, spawnDist: normalSpawnDist },
        { attempts: 350, coreDist: 12, spawnDist: 9 }
    ];
    for (var pi = 0; pi < passes.length; pi++) {
        var pass = passes[pi];
        for (var attempt = 0; attempt < pass.attempts; attempt++) {
            var tx = Math.floor(Mathf.random(6, w - 7));
            var ty = Math.floor(Mathf.random(6, h - 7));
            if (!canPlaceDerelictBeaconAt(tx, ty, cores, spawns, pass.coreDist, pass.spawnDist)) continue;
            var centerTile = Vars.world.tile(tx, ty);
            if (centerTile == null) continue;
            centerTile.setNet(ancientJumpGate, Team.derelict, 0);
            if (centerTile.build != null) {
                centerTile.build.health = centerTile.build.maxHealth * 0.72;
                var gs = getGateState(centerTile.build);
                if (gs) {
                    gs.warmup = 0;
                    gs.charging = false;
                }
            }
            Log.info("[Apex Reaper] Derelict Ancient Beacon spawned at (" + tx + ", " + ty + ")" + (isMidanthaWorld() ? " [Midantha]" : ""));
            return true;
        }
    }
    return false;
}

// ============================================================================
// v2.28.0 SECRET BEACON AWAKENING EVENTS & ROGUE CORRUPTED SOVEREIGN BOSS
// ============================================================================
var pendingRogueDrops = [];

function resetRogueAwakeningState() {
    rogueSovereignMap = {};
    pendingRogueDrops.length = 0;
}

function getPreSerpuloSalvageTable() {
    if (isMidanthaWorld() && _v22520BeaconMidanthaBuild != null) {
        var nhPress  = findNHItem("presstanium",      Items.titanium);
        var nhSteel  = findNHItem("multiple-steel",   Items.tungsten != null ? Items.tungsten : Items.thorium);
        var nhSenior = findNHItem("processor-senior", Items.silicon);
        var nhIray   = findNHItem("irayrond-panel",   Items.plastanium);
        var nhZeta   = findNHItem("zeta",             Items.phaseFabric);
        var nhSeton  = findNHItem("seton-alloy",      Items.surgeAlloy);
        return [
            { item: nhPress,  amount: 700 },
            { item: nhSteel,  amount: 450 },
            { item: nhSenior, amount: 350 },
            { item: nhIray,   amount: 250 },
            { item: nhZeta,   amount: 550 },
            { item: nhSeton,  amount: 200 }
        ];
    }
    return [
        { item: Items.silicon,     amount: 1200 },
        { item: Items.titanium,    amount: 900 },
        { item: Items.thorium,     amount: 700 },
        { item: Items.plastanium,  amount: 500 },
        { item: Items.phaseFabric, amount: 450 },
        { item: Items.surgeAlloy,  amount: 400 }
    ];
}

function grantPreSerpuloSalvage(team, mult, fxX, fxY) {
    if (team == null) return "";
    var core = (team.data() != null && team.data().hasCore()) ? team.core() : null;
    var list = getPreSerpuloSalvageTable();
    var m = Math.max(1, mult || 1);
    var summary = [];
    for (var i = 0; i < list.length; i++) {
        var it = list[i].item;
        var amt = Math.round(list[i].amount * m);
        if (it == null || amt <= 0) continue;
        if (core != null && core.items != null) {
            var cap = core.storageCapacity != null ? core.storageCapacity : 999999;
            var canAdd = Math.max(0, Math.min(amt, cap - core.items.get(it)));
            if (canAdd > 0) core.items.add(it, canAdd);
        }
        if (i < 3) summary.push("+" + amt + " " + it.localizedName);
    }
    if (!Vars.headless && fxX != null && fxY != null) {
        gateReleaseFx.at(fxX, fxY, 96, COL_ANCIENT_GOLD);
        try { sovereignSalvageChimeSfx.at(fxX, fxY, 1.0, 0.72); } catch (chErr) {}
    }
    return summary.join(", ");
}

function showArchivalBanner(header, sub, accentCol, durationSec) {
    if (Vars.headless) return;
    derelictDiscovery.bannerHeader = header;
    derelictDiscovery.bannerSub = sub;
    derelictDiscovery.bannerAccent = accentCol || COL_ANCIENT_GOLD;
    derelictDiscovery.bannerDuration = durationSec || 7.5;
    derelictDiscovery.bannerTimer = derelictDiscovery.bannerDuration;
}

function triggerSecretBeaconAwakening(b, awakener) {
    if (b == null || awakener == null) return;
    var isPlayerTeam = (Vars.player != null && Vars.player.team() === awakener);
    var roll = Mathf.random();

    if (roll < 0.50) {
        // Outcome 1 (50%): Pre-Serpulo Stasis Salvage Vault unseals!
        var sumTxt = grantPreSerpuloSalvage(awakener, 1.0, b.x, b.y);
        if (!Vars.headless && isPlayerTeam) {
            showArchivalBanner(
                "// PRE-SERPULO STASIS VAULT UNSEALED",
                "Rare salvage transferred to Core (" + sumTxt + ", & more).",
                COL_ANCIENT_GOLD,
                7.8
            );
        }
        Log.info("[Apex Reaper] Secret Awakening Event: Pre-Serpulo Salvage Vault granted to team " + awakener);
    } else if (roll < 0.75) {
        // Outcome 2 (25%): Dormant Escort Reserve (2 Ancient Wardens + 1 Relic Mender)
        if (!Vars.headless) {
            try { sovereignSalvageChimeSfx.at(b.x, b.y, 1.06, 0.68); } catch (sErr) {}
        }
        spawnGateBeacon(b, awakener, b.x - 42, b.y + 34, 90, null, 65, "warden");
        spawnGateBeacon(b, awakener, b.x + 42, b.y + 34, 90, null, 80, "warden");
        spawnGateBeacon(b, awakener, b.x,      b.y - 44, 90, null, 55, "mender");
        if (!Vars.headless && isPlayerTeam) {
            showArchivalBanner(
                "// DORMANT ESCORT RESERVE ACTIVATED",
                "2 Ancient Wardens & 1 Relic Mender emerged from buried hangars under your command.",
                COL_MENDER_MINT,
                7.8
            );
        }
        Log.info("[Apex Reaper] Secret Awakening Event: Dormant Escort Reserve warped for team " + awakener);
    } else {
        // Outcome 3 (25%): Hostile Rogue Corrupted Sovereign Defense Test!
        var hostileTeam = (Vars.state != null && Vars.state.rules != null && Vars.state.rules.waveTeam != null && Vars.state.rules.waveTeam !== awakener)
            ? Vars.state.rules.waveTeam
            : (awakener === Team.crux ? Team.sharded : Team.crux);
        pendingRogueDrops.push({
            x: b.x,
            y: b.y,
            hostileTeam: hostileTeam,
            awakener: awakener,
            time: 0,
            duration: 300 // 5.0s ominous crimson 3D rift warning
        });
        if (!Vars.headless) {
            Effect.shake(14, 42, b.x, b.y);
            try { sovereignRogueAlarmSfx.at(b.x, b.y, 0.94, 0.85); } catch (alErr) {}
            if (isPlayerTeam) {
                showArchivalBanner(
                    "// ANOMALY ALERT  •  DEFENSE PROTOCOL OVERRIDE",
                    "Rogue Corrupted Sovereign inbound! Defeat it to claim 2x Pre-Serpulo Salvage & rescued escorts.",
                    COL_CRIMSON,
                    8.5
                );
            }
        }
        Log.info("[Apex Reaper] Secret Awakening Event: Rogue Corrupted Sovereign defense test initiated at (" + b.tileX() + ", " + b.tileY() + ")");
    }
}

function findActiveRogueSovereign() {
    for (var rk in rogueSovereignMap) {
        if (!Object.prototype.hasOwnProperty.call(rogueSovereignMap, rk)) continue;
        var rec = rogueSovereignMap[rk];
        if (rec && rec.unit != null && !rec.unit.dead && rec.unit.isAdded()) {
            return rec;
        }
    }
    return null;
}

// Tick pending Rogue Corrupted Sovereign crimson 3D rift drops
Events.run(Trigger.update, function() {
    if (!Vars.state.isPlaying() || Vars.net.client() || pendingRogueDrops.length === 0) return;
    var dt = Time.delta;
    for (var i = pendingRogueDrops.length - 1; i >= 0; i--) {
        var pd = pendingRogueDrops[i];
        pd.time += dt;
        if (pd.time >= pd.duration) {
            pendingRogueDrops.splice(i, 1);
            var rogue = ancientSovereign.create(pd.hostileTeam);
            rogue.set(pd.x, pd.y);
            rogue.rotation = 90;
            rogue.maxHealth = 95000;
            rogue.health = 95000;
            rogue.shield = 16000;
            rogue.armor = 16;
            rogue.damageMultiplier = 0.36;
            rogue.reloadMultiplier = 0.65;
            rogue.speedMultiplier = 0.86;
            // Register in rogueSovereignMap BEFORE add() so UnitCreateEvent skips friendly cutscene & constructor applies boss stats!
            rogueSovereignMap[String(rogue.id)] = {
                unit: rogue,
                awakener: pd.awakener,
                maxHp: 95000,
                maxShield: 16000
            };
            rogue.add();
            if (!Vars.headless) {
                Effect.shake(26, 52, pd.x, pd.y);
                if (typeof reaperExecuteEffect !== "undefined") reaperExecuteEffect.at(pd.x, pd.y, 125);
                gateReleaseFx.at(pd.x, pd.y, 150, COL_CRIMSON);
                playLayeredSfx(pd.x, pd.y, voidPulseSfx, 0.72, 1.25, lanceSfx, 0.82, 1.0);
            }
            Log.info("[Apex Reaper] Rogue Corrupted Sovereign emerged (id=" + rogue.id + ", hp=95000)");
        }
    }
});

// Draw ominous crimson 3D subspace rift over pending Rogue Corrupted Sovereign drop zones
Events.run(Trigger.draw, function() {
    if (Vars.headless || !Vars.state.isPlaying() || pendingRogueDrops.length === 0) return;
    var t = Time.time;
    for (var i = 0; i < pendingRogueDrops.length; i++) {
        var pd = pendingRogueDrops[i];
        var fin = Mathf.clamp(pd.time / pd.duration, 0, 1);
        var ease = Interp.pow2In.apply(fin);
        var rad = 42 + 125 * (1.0 - 0.55 * ease);
        gateBloom(pd.x, pd.y, 90 + 160 * ease, COL_CRIMSON, 0.32 + 0.52 * ease);
        Draw.z(Layer.effect + 0.06);
        Draw.blend(Blending.additive);
        if (typeof draw3DRing === "function") {
            draw3DRing(pd.x, pd.y, rad * 1.45, 24, 1.05, fin * 2.4, t * 0.04, 340, 16, 3.0 + 3.2 * ease, COL_CRIMSON, COL_VOID_DARK, 0.92, 4, 0);
            draw3DRing(pd.x, pd.y, rad * 1.05, 22, 0.65, -fin * 3.2, -t * 0.05, 340, 16, 2.4 + 2.6 * ease, COL_LOCKON, COL_VOID_DARK, 0.88, 0, 0);
        }
        if (typeof draw3DOctahedron === "function") {
            draw3DOctahedron(pd.x, pd.y, 26 + 52 * ease, 0.6 + fin * 2.0, t * 0.06, 0.2, 340, 26 + 18 * ease, 2.2, COL_CRIMSON, COL_VOID_DARK, 0.94, 0.32, true);
        }
        Draw.blend();
        Draw.color(Color.black, 0.94 * ease);
        Fill.circle(pd.x, pd.y + 16, 10 + 44 * ease);
        Draw.reset();
    }
});

// Victory reward when a Rogue Corrupted Sovereign defense-test boss is defeated!
Events.on(UnitDestroyEvent, cons(function(ev) {
    if (ev == null || ev.unit == null) return;
    var k = String(ev.unit.id);
    var rec = rogueSovereignMap[k];
    if (!rec) return;
    delete rogueSovereignMap[k];

    var u = ev.unit;
    if (!Vars.headless) {
        Effect.shake(30, 56, u.x, u.y);
        executeEffect.at(u.x, u.y, 130);
        playLayeredSfx(u.x, u.y, executeSfx, 0.85, 1.25, voidPulseSfx, 0.9, 1.0);
    }
    if (!Vars.net.client() && rec.awakener != null) {
        var sumTxt = grantPreSerpuloSalvage(rec.awakener, 2.0, u.x, u.y);
        // Rescued Pre-Serpulo escort pair joins the victor!
        spawnGateBeacon(null, rec.awakener, u.x - 40, u.y, 90, null, 60, "warden");
        spawnGateBeacon(null, rec.awakener, u.x + 40, u.y, 90, null, 50, "mender");
        if (!Vars.headless && Vars.player != null && Vars.player.team() === rec.awakener) {
            showArchivalBanner(
                "// CORRUPTED GUARDIAN NEUTRALIZED",
                "2x Pre-Serpulo Salvage (" + sumTxt + ", & more) + rescued Warden & Mender transferred!",
                COL_ANCIENT_GOLD,
                8.5
            );
        }
        Log.info("[Apex Reaper] Rogue Corrupted Sovereign defeated — 2x salvage & escorts awarded to team " + rec.awakener);
    }
}));

// Power-proximity awakening for dormant Team.derelict Ancient Beacons
// (Runs in Trigger.update because Mindustry skips Building.updateTile on Team.derelict)
var _v22511DerelictTick = 0;
Events.run(Trigger.update, function() {
    if (!Vars.state.isPlaying() || Vars.net.client()) return;
    _v22511DerelictTick++;
    if (_v22511DerelictTick < 30) return;
    _v22511DerelictTick = 0;

    var bn = Groups.build.size();
    for (var bi = 0; bi < bn; bi++) {
        var b = Groups.build.index(bi);
        if (b == null || b.block !== ancientJumpGate || b.team !== Team.derelict || !b.isValid()) continue;
        var tx0 = b.tileX(), ty0 = b.tileY();
        var awakener = null;
        for (var dy = -7; dy <= 8 && awakener == null; dy++) {
            for (var dx = -7; dx <= 8; dx++) {
                if (dx >= -3 && dx <= 4 && dy >= -3 && dy <= 4) continue;
                var nt = Vars.world.tile(tx0 + dx, ty0 + dy);
                if (nt == null || nt.build == null) continue;
                var nb = nt.build;
                if (nb.team !== Team.derelict && nb.power != null) {
                    var g = nb.power.graph;
                    var hasLive = (g != null && (g.getPowerProduced() >= 30 || g.getLastPowerProduced() >= 30 || g.getBatteryStored() >= 15000));
                    if (hasLive) {
                        awakener = nb.team;
                        break;
                    }
                }
            }
        }
        if (awakener != null) {
            b.changeTeam(awakener);
            b.health = b.maxHealth;
            if (!Vars.headless) {
                beaconAwakenFx.at(b.x, b.y);
                try { beaconAwakenSfx.at(b.x, b.y, 1.0, 0.85); } catch (awErr) {}
                if (Vars.player != null && Vars.player.team() === awakener) {
                    showGateToast("Ancient Beacon awakened! Connect 120 power/t to open the Fleet Console.");
                }
            }
            Log.info("[Apex Reaper] Derelict Ancient Beacon at (" + tx0 + ", " + ty0 + ") awakened by team " + awakener);
            triggerSecretBeaconAwakening(b, awakener);
        }
    }
});

// ============================================================================
// v2.26.0 DERELICT BEACON DISCOVERY EVENT (ARCHIVAL INTERCEPT & EDGE RADAR)
// ============================================================================
var derelictDiscovery = {
    announced: false,
    cachedBeacon: null,
    nextScanFrame: 0,
    bannerTimer: 0,
    bannerDuration: 7.5,
    bannerHeader: "",
    bannerSub: "",
    bannerAccent: COL_ANCIENT_GOLD
};
var _v2260DerelictHudAdded = false;

function resetDerelictDiscovery() {
    derelictDiscovery.announced = false;
    derelictDiscovery.cachedBeacon = null;
    derelictDiscovery.nextScanFrame = 0;
    derelictDiscovery.bannerTimer = 0;
    derelictDiscovery.bannerHeader = "";
    derelictDiscovery.bannerSub = "";
    derelictDiscovery.bannerAccent = COL_ANCIENT_GOLD;
    resetRogueAwakeningState();
}

function compassBearingLabel(dx, dy) {
    var ang = ((Angles.angle(dx, dy) % 360) + 360) % 360;
    var dirs = ["E", "NE", "N", "NW", "W", "SW", "S", "SE"];
    var idx = Math.floor(((ang + 22.5) % 360) / 45);
    return dirs[idx] || "N";
}

function findNearestDerelictBeacon(refX, refY) {
    if (Groups.build == null) return null;
    var best = null;
    var bestDst2 = 1e18;
    var bn = Groups.build.size();
    for (var bi = 0; bi < bn; bi++) {
        var b = Groups.build.index(bi);
        if (b == null || !b.isValid() || b.block !== ancientJumpGate || b.team !== Team.derelict) continue;
        var dx = b.x - refX;
        var dy = b.y - refY;
        var d2 = dx * dx + dy * dy;
        if (d2 < bestDst2) {
            bestDst2 = d2;
            best = b;
        }
    }
    return best;
}

function triggerDerelictDiscoveryIntercept() {
    if (Vars.headless || derelictDiscovery.announced) return;
    if (!Vars.state.isPlaying() || Vars.state.isEditor()) return;

    var rx = (Core.camera != null && Core.camera.position != null) ? Core.camera.position.x : 0;
    var ry = (Core.camera != null && Core.camera.position != null) ? Core.camera.position.y : 0;
    if (Vars.player != null && Vars.player.core() != null) {
        rx = Vars.player.core().x;
        ry = Vars.player.core().y;
    }
    var beacon = findNearestDerelictBeacon(rx, ry);
    if (beacon == null) return;

    derelictDiscovery.announced = true;
    derelictDiscovery.cachedBeacon = beacon;
    var distTiles = Math.max(1, Math.round(Mathf.dst(rx, ry, beacon.x, beacon.y) / Vars.tilesize));
    var dir = compassBearingLabel(beacon.x - rx, beacon.y - ry);
    showArchivalBanner(
        "// SIGNAL INTERCEPT  •  UNIDENTIFIED PRE-SERPULO CARRIER (" + distTiles + "t " + dir + ")",
        "Dormant Ancient Beacon detected in sector. Route >=1,800/s power nearby to awaken.",
        COL_ANCIENT_GOLD,
        7.5
    );

    try {
        if (beaconPoweredPingSfx !== Sounds.none && Core.camera != null && Core.camera.position != null) {
            beaconPoweredPingSfx.at(Core.camera.position.x, Core.camera.position.y, 0.78, 0.28);
        }
    } catch (pingErr) {}
}

Events.on(ResetEvent, cons(function() { resetDerelictDiscovery(); }));

Events.on(WorldLoadEvent, cons(function() {
    resetDerelictDiscovery();
    try { applyPlanetRecipesForCurrentWorld(); } catch (err0) {}
    Time.run(2, run(function() {
        try {
            applyPlanetRecipesForCurrentWorld();
            trySpawnDerelictBeacon(false);
        } catch (err) {
            Log.err("Derelict Ancient Beacon / Midantha init error: " + err);
        }
    }));
    Time.run(145, run(function() {
        try {
            triggerDerelictDiscoveryIntercept();
        } catch (discErr) {}
    }));
}));

Events.on(ClientLoadEvent, cons(function() {
    if (Vars.headless || _v2260DerelictHudAdded || Vars.ui == null || Vars.ui.hudGroup == null) return;
    _v2260DerelictHudAdded = true;
    try {
        var radarElem = extend(Element, {
            draw: function() {
                if (!Vars.state.isPlaying() || Vars.state.isEditor()) return;
                if (typeof sovereignCutscene !== "undefined" && sovereignCutscene.active) return;
                if (Vars.ui != null && Vars.ui.hudfrag != null && !Vars.ui.hudfrag.shown) return;
                if (Core.camera == null || Core.camera.position == null) return;

                var dt = Core.graphics.getDeltaTime();
                var w = Core.graphics.getWidth();
                var h = Core.graphics.getHeight();
                var t = Time.time;
                var compact = w < 760;

                // 1) Refresh cached dormant Derelict Beacon every ~0.5s (30 ticks)
                var b = derelictDiscovery.cachedBeacon;
                if (b != null && (!b.isValid() || b.block !== ancientJumpGate || b.team !== Team.derelict)) {
                    b = null;
                    derelictDiscovery.cachedBeacon = null;
                }
                if (t >= derelictDiscovery.nextScanFrame) {
                    derelictDiscovery.nextScanFrame = t + 30;
                    b = findNearestDerelictBeacon(Core.camera.position.x, Core.camera.position.y);
                    derelictDiscovery.cachedBeacon = b;
                    if (b != null && !derelictDiscovery.announced && Vars.state.tick > 150) {
                        triggerDerelictDiscoveryIntercept();
                    }
                }

                // 1b) Live Top-Center Boss Health Bar while a Rogue Corrupted Sovereign is active!
                var rogueRec = findActiveRogueSovereign();
                if (rogueRec != null && rogueRec.unit != null) {
                    var ru = rogueRec.unit;
                    var hpPct = Mathf.clamp(ru.health / Math.max(1, ru.maxHealth), 0, 1);
                    var shPct = Mathf.clamp(ru.shield / Math.max(1, rogueRec.maxShield || 16000), 0, 1);
                    var bossW = Math.min(w - 48, compact ? 320 : 480);
                    var bossH = 14;
                    var bossX = w * 0.5;
                    var bossY = h - (compact ? 64 : 72);

                    Draw.color(Color.valueOf("0c0710"), 0.84);
                    Fill.rect(bossX, bossY, bossW + 10, bossH + 22);
                    Draw.color(COL_CRIMSON, 0.85);
                    Lines.stroke(1.4);
                    Lines.rect(bossX - bossW * 0.5 - 5, bossY - bossH * 0.5 - 6, bossW + 10, bossH + 22);
                    // HP bar background + Crimson HP fill + Gold Shield overlay strip
                    Draw.color(Color.valueOf("221118"), 0.95);
                    Fill.rect(bossX, bossY - 4, bossW, bossH);
                    if (hpPct > 0.001) {
                        Draw.color(COL_CRIMSON, 0.95);
                        Fill.rect(bossX - bossW * 0.5 + bossW * hpPct * 0.5, bossY - 4, bossW * hpPct, bossH);
                    }
                    if (shPct > 0.001) {
                        Draw.color(COL_ANCIENT_GOLD, 0.90);
                        Fill.rect(bossX - bossW * 0.5 + bossW * shPct * 0.5, bossY - 4 + bossH * 0.35, bossW * shPct, 3.2);
                    }
                    var bossFont = Fonts.outline;
                    if (bossFont != null) {
                        try {
                            var bsx = bossFont.getData().scaleX;
                            var bsy = bossFont.getData().scaleY;
                            bossFont.getData().setScale(compact ? 0.68 : 0.78);
                            bossFont.setColor(COL_CRIMSON.r, COL_CRIMSON.g, COL_CRIMSON.b, 0.96);
                            bossFont.draw("CORRUPTED PRE-SERPULO GUARDIAN  •  " + Math.ceil(ru.health) + " HP", bossX, bossY + 14, 0, Align.center, false);
                            bossFont.getData().setScale(bsx, bsy);
                            bossFont.setColor(Color.white);
                        } catch (bErr) {}
                    }
                    Draw.reset();
                }

                // 2) Brief fading Archival Radio Intercept / Awakening Banner (top-center, non-blocking)
                if (derelictDiscovery.bannerTimer > 0) {
                    if (!Vars.state.isPaused()) {
                        derelictDiscovery.bannerTimer = Math.max(0, derelictDiscovery.bannerTimer - dt);
                    }
                    var elapsed = derelictDiscovery.bannerDuration - derelictDiscovery.bannerTimer;
                    var fadeIn = Mathf.clamp(elapsed / 0.55, 0, 1);
                    var fadeOut = Mathf.clamp(derelictDiscovery.bannerTimer / 1.15, 0, 1);
                    var ba = Math.min(fadeIn, fadeOut);
                    if (ba > 0.01) {
                        var accent = derelictDiscovery.bannerAccent || COL_ANCIENT_GOLD;
                        var bw = Math.min(w - 36, compact ? 420 : 610);
                        var bh = compact ? 48 : 54;
                        var bx = w * 0.5;
                        var by = h - (rogueRec != null ? (compact ? 124 : 138) : (compact ? 94 : 108));

                        Draw.color(Color.valueOf("0c0e14"), 0.80 * ba);
                        Fill.rect(bx, by, bw, bh);
                        Draw.color(accent, 0.76 * ba);
                        Lines.stroke(1.5);
                        Lines.line(bx - bw * 0.5, by + bh * 0.5, bx + bw * 0.5, by + bh * 0.5);
                        Lines.line(bx - bw * 0.5, by - bh * 0.5, bx + bw * 0.5, by - bh * 0.5);
                        Draw.color(accent, 0.92 * ba);
                        Fill.rect(bx - bw * 0.5 + 2.5, by, 4, bh);
                        Fill.rect(bx + bw * 0.5 - 2.5, by, 4, bh);

                        var bFont = Fonts.outline;
                        if (bFont != null) {
                            try {
                                var prevSclX = bFont.getData().scaleX;
                                var prevSclY = bFont.getData().scaleY;
                                bFont.getData().setScale(compact ? 0.74 : 0.88);
                                bFont.setColor(accent.r, accent.g, accent.b, 0.96 * ba);
                                bFont.draw(derelictDiscovery.bannerHeader, bx, by + (compact ? 14 : 16), 0, Align.center, false);
                                bFont.getData().setScale(compact ? 0.66 : 0.78);
                                bFont.setColor(0.86, 0.88, 0.92, 0.90 * ba);
                                bFont.draw(derelictDiscovery.bannerSub, bx, by - (compact ? 4 : 5), 0, Align.center, false);
                                bFont.getData().setScale(prevSclX, prevSclY);
                                bFont.setColor(Color.white);
                            } catch (bfErr) {}
                        }
                        Draw.reset();
                    }
                }

                // 3) Subtle Off-Screen Directional Radar Indicator pointing to nearest dormant Derelict Beacon
                if (b == null) return;
                Tmp.v1.set(b.x, b.y);
                Core.camera.project(Tmp.v1);
                var sx = Tmp.v1.x;
                var sy = Tmp.v1.y;

                // Hide cleanly once the dormant Beacon is actually visible inside the camera viewport
                var viewMargin = 26;
                if (sx >= viewMargin && sx <= w - viewMargin && sy >= viewMargin && sy <= h - viewMargin) {
                    return;
                }

                var cx = w * 0.5;
                var cy = h * 0.5;
                var dx = sx - cx;
                var dy = sy - cy;
                var len = Math.sqrt(dx * dx + dy * dy);
                if (len < 1) return;
                var ux = dx / len;
                var uy = dy / len;

                var padX = Math.max(46, w * 0.055);
                var padY = Math.max(76, h * 0.11);
                var maxX = Math.max(24, cx - padX);
                var maxY = Math.max(24, cy - padY);
                var scaleT = 1e9;
                if (Math.abs(ux) > 0.0001) scaleT = Math.min(scaleT, maxX / Math.abs(ux));
                if (Math.abs(uy) > 0.0001) scaleT = Math.min(scaleT, maxY / Math.abs(uy));

                var ix = cx + ux * scaleT;
                var iy = cy + uy * scaleT;
                var ang = Angles.angle(ux, uy);
                var pulse = 0.62 + 0.38 * Math.sin(t * 0.085);
                var distTiles = Math.max(1, Math.round(Mathf.dst(Core.camera.position.x, Core.camera.position.y, b.x, b.y) / Vars.tilesize));

                // Subtle pulsing dark backing disc + golden diamond + outward pointing chevron arrow
                Draw.color(Color.valueOf("0c0e14"), 0.58);
                Fill.circle(ix, iy, 13.5);
                Draw.color(COL_ANCIENT_GOLD, 0.42 * pulse);
                Lines.stroke(1.4);
                Lines.poly(ix, iy, 8, 14.5 + 2.2 * pulse, 22.5 + t * 0.6);
                Draw.color(COL_ANCIENT_ORANGE, 0.85 * pulse);
                Lines.stroke(1.6);
                Lines.poly(ix, iy, 4, 7.5, 45);
                Draw.color(COL_ANCIENT_GOLD, 0.92 * pulse);
                Fill.poly(ix, iy, 4, 3.6, 45);

                // Directional pointer arrow on the outer side of the reticle
                var ax = ix + ux * 17.5;
                var ay = iy + uy * 17.5;
                Draw.color(COL_ANCIENT_GOLD, 0.92 * pulse);
                Drawf.tri(ax, ay, 7.5, 10.5, ang);
                Draw.color(Color.white, 0.85 * pulse);
                Drawf.tri(ax, ay, 3.4, 5.5, ang);

                // Compact tile distance label tucked inward from the edge
                var rFont = Fonts.outline;
                if (rFont != null) {
                    try {
                        var pSX = rFont.getData().scaleX;
                        var pSY = rFont.getData().scaleY;
                        rFont.getData().setScale(0.70);
                        rFont.setColor(COL_ANCIENT_GOLD.r, COL_ANCIENT_GOLD.g, COL_ANCIENT_GOLD.b, 0.88);
                        var lx = ix - ux * 24;
                        var ly = iy - uy * 18 + 4;
                        rFont.draw("RELIC " + distTiles + "t", lx, ly, 0, Align.center, false);
                        rFont.getData().setScale(pSX, pSY);
                        rFont.setColor(Color.white);
                    } catch (rfErr) {}
                }
                Draw.reset();
            }
        });
        radarElem.touchable = Touchable.disabled;
        radarElem.setFillParent(true);
        Vars.ui.hudGroup.addChild(radarElem);
    } catch (dhErr) {
        Log.err("[Apex Reaper] Derelict radar HUD error: " + dhErr);
    }
}));

// ============================================================================
// v2.25.15 CINEMATIC ANCIENT SOVEREIGN ARRIVAL CUTSCENE
// ============================================================================
// Syncs with the Ancient Beacon's 3.5s subspace drop & music/sovereign-arrival.ogg:
// - 4-Act Cinematic Sequence (~12.2s Beacon / ~8.6s direct spawn, synced to sovereign-arrival.ogg)
// - Dynamic camera pan + zoom-in tension + dramatic pull-back reveal + smooth restore on exit/Skip
// - Multi-stage world-space subspace sky-rift: shadow dome, spatial fracture lightning, 3 rotating
//   lock-on rings, 4 converging energy pillars, 24 inward shards, blazing abyssal tear, triple
//   emergence shockwaves, horizontal anamorphic lens flare, and lingering starlight afterglow
// - Widescreen cinema letterbox with double pale-gold trim, corner targeting brackets, top live
//   archival telemetry + signal bar, ornamental golden title emblem, multi-beat captions & Skip
var sovereignCutscene = {
    active: false,
    x: 0,
    y: 0,
    unit: null,
    t: 0,
    impactAt: 6.0,
    duration: 12.2,
    impactFired: false,
    midPulseFired: false,
    preRumbleFired: false,
    afterShockFired: false,
    origScale: -1,
    lastTriggerMs: -99999
};

function stopSovereignCutscene() {
    if (sovereignCutscene.active && sovereignCutscene.origScale > 0 && !Vars.headless && Vars.renderer != null) {
        try {
            Vars.renderer.setScale(sovereignCutscene.origScale);
        } catch (scErr) {
            // Safe ignore
        }
    }
    sovereignCutscene.active = false;
    sovereignCutscene.unit = null;
    sovereignCutscene.origScale = -1;
}

function startSovereignArrivalCutscene(x, y, unit, impactDelaySec) {
    if (Vars.headless || !Vars.state.isPlaying()) return;
    var now = Time.millis();
    // If already running for an inbound Beacon drop, attach the emerged Sovereign unit
    if (sovereignCutscene.active) {
        if (unit != null && sovereignCutscene.unit == null) {
            sovereignCutscene.unit = unit;
            sovereignCutscene.x = unit.x;
            sovereignCutscene.y = unit.y;
        }
        return;
    }
    if (now - sovereignCutscene.lastTriggerMs < 24000) return;
    sovereignCutscene.lastTriggerMs = now;
    var imp = Math.max(2.0, Math.min(7.5, impactDelaySec != null ? impactDelaySec : 6.0));
    sovereignCutscene.active = true;
    sovereignCutscene.x = x;
    sovereignCutscene.y = y;
    sovereignCutscene.unit = unit || null;
    sovereignCutscene.t = 0;
    sovereignCutscene.impactAt = imp;
    sovereignCutscene.duration = imp + 6.2;
    sovereignCutscene.impactFired = false;
    sovereignCutscene.midPulseFired = false;
    sovereignCutscene.preRumbleFired = false;
    sovereignCutscene.afterShockFired = false;
    sovereignCutscene.origScale = -1;
    try {
        if (Vars.renderer != null && typeof Vars.renderer.getScale === "function") {
            sovereignCutscene.origScale = Vars.renderer.getScale();
        }
    } catch (scErr) {
        sovereignCutscene.origScale = -1;
    }
    // Opening low charge hum cue
    try {
        playLayeredSfx(x, y, lanceChargeSfx, 0.58, 0.85, null, 1, 0);
    } catch (sfxErr) {
        // Safe ignore
    }
}

Events.on(ResetEvent, cons(function() { stopSovereignCutscene(); }));
Events.on(WorldLoadEvent, cons(function() { stopSovereignCutscene(); }));

// Advance cutscene clock, fire multi-stage audio/shake beats & drive smooth camera pan + zoom choreography
Events.run(Trigger.preDraw, function() {
    if (Vars.headless || !sovereignCutscene.active) return;
    if (!Vars.state.isPlaying()) {
        stopSovereignCutscene();
        return;
    }
    var dt = Core.graphics.getDeltaTime();
    if (!Vars.state.isPaused()) {
        sovereignCutscene.t += dt;
    }
    var cs = sovereignCutscene;
    var t = cs.t;
    var imp = cs.impactAt;
    var dur = cs.duration;

    if (cs.unit != null) {
        if (!cs.unit.dead && cs.unit.isAdded()) {
            cs.x = cs.unit.x;
            cs.y = cs.unit.y;
        } else {
            cs.unit = null;
        }
    }

    // Staged dramatic rumble & audio beats synced to the rift buildup and emergence
    if (!cs.midPulseFired && t >= imp * 0.48) {
        cs.midPulseFired = true;
        Effect.shake(6.5, 24, cs.x, cs.y);
        try { playLayeredSfx(cs.x, cs.y, lanceChargeSfx, 0.72, 0.92, null, 1, 0); } catch (e1) {}
    }
    if (!cs.preRumbleFired && t >= imp * 0.82) {
        cs.preRumbleFired = true;
        Effect.shake(12, 30, cs.x, cs.y);
    }
    if (!cs.impactFired && t >= imp) {
        cs.impactFired = true;
        Effect.shake(32, 58, cs.x, cs.y);
        try { playLayeredSfx(cs.x, cs.y, voidPulseSfx, 0.78, 1.25, lanceSfx, 0.82, 1.0); } catch (e2) {}
    }
    if (!cs.afterShockFired && t >= imp + 0.55) {
        cs.afterShockFired = true;
        Effect.shake(14, 34, cs.x, cs.y);
    }

    // Smooth camera pan (subtle stern-to-bow majestic drift after emergence, smooth release in final 1.4s)
    var remain = dur - t;
    if (remain > 0.85 && Core.camera != null && Core.camera.position != null) {
        var releaseFade = Mathf.clamp((remain - 0.85) / 0.9, 0, 1);
        var aimX = cs.x;
        var aimY = cs.y;
        if (t > imp && cs.unit != null) {
            var postFrac = Mathf.clamp((t - imp) / Math.max(0.5, dur - imp - 1.2), 0, 1);
            var sweepOffset = Mathf.lerp(-36, 22, Interp.pow2Out.apply(postFrac));
            var uRot = cs.unit.rotation - 90;
            aimX = cs.x + Angles.trnsx(uRot, 0, sweepOffset);
            aimY = cs.y + Angles.trnsy(uRot, 0, sweepOffset);
        }
        var lerpAmt = Math.min(0.18, dt * (t < imp ? 3.8 : 2.8)) * releaseFade;
        Core.camera.position.x = Mathf.lerp(Core.camera.position.x, aimX, lerpAmt);
        Core.camera.position.y = Mathf.lerp(Core.camera.position.y, aimY, lerpAmt);
    }

    // Dynamic camera zoom choreography: subtle zoom-in tension -> dramatic wide reveal pull-back -> smooth restore!
    if (cs.origScale > 0 && Vars.renderer != null && typeof Vars.renderer.setScale === "function") {
        try {
            var minS = typeof Vars.renderer.minScale === "function" ? Vars.renderer.minScale() : 1.0;
            var maxS = typeof Vars.renderer.maxScale === "function" ? Vars.renderer.maxScale() : 8.0;
            var curS = Vars.renderer.getScale();
            var targetS = cs.origScale;
            if (t < imp) {
                var zoomInP = Interp.pow2InOut.apply(Mathf.clamp(t / imp, 0, 1));
                targetS = Mathf.clamp(cs.origScale * (1.0 + 0.14 * zoomInP), minS, maxS);
            } else if (remain > 1.45) {
                // Pull back smoothly so the colossal 26x26-tile Ancient Sovereign fills the widescreen frame!
                targetS = Mathf.clamp(cs.origScale * 0.66, minS, maxS);
            } else {
                // Smoothly restore player's original zoom during final 1.45s
                targetS = cs.origScale;
            }
            Vars.renderer.setScale(Mathf.lerp(curS, targetS, Math.min(0.18, dt * 2.8)));
        } catch (zoomErr) {
            // Safe ignore
        }
    }

    if (cs.t >= cs.duration) {
        stopSovereignCutscene();
    }
});

// World-space multi-stage subspace sky-rift, spatial fracture lightning, triple emergence shockwaves & starlight afterglow
Events.run(Trigger.draw, function() {
    if (Vars.headless || !sovereignCutscene.active || !Vars.state.isPlaying()) return;
    var cs = sovereignCutscene;
    var t = cs.t;
    var imp = cs.impactAt;
    var postMax = 3.4;
    if (t > imp + postMax) return;

    var x = cs.x;
    var y = cs.y;
    var pre = Mathf.clamp(t / imp, 0, 1);
    var post = t > imp ? Mathf.clamp((t - imp) / postMax, 0, 1) : 0;
    var postFast = t > imp ? Mathf.clamp((t - imp) / 1.35, 0, 1) : 0;
    var riftFade = 1.0 - postFast;
    var afterFade = 1.0 - post;
    var ease = Interp.pow2In.apply(pre);
    var ease3 = Interp.pow3In.apply(pre);

    // 1) Darkened atmospheric anomaly shadow dome + golden sky-bloom over the arrival zone
    Draw.z(Layer.effect + 0.16);
    if (riftFade > 0.01) {
        Draw.color(Color.valueOf("090612"), (0.28 + 0.36 * pre) * riftFade);
        Fill.circle(x, y, 220 + 210 * pre);
    }
    gateBloom(x, y, 90 + 280 * ease + 180 * postFast, COL_ANCIENT_GOLD, (0.24 + 0.64 * ease) * riftFade, Layer.effect + 0.22);
    if (post > 0) {
        gateBloom(x, y, 160 + 260 * Interp.pow2Out.apply(post), COL_VOID_BRIGHT, afterFade * afterFade * 0.42, Layer.effect + 0.21);
    }

    Draw.z(Layer.effect + 0.25);

    // 2) Pre-emergence & flash stage: 3 counter-rotating lock-on rings, 4 converging energy pillars, fracture lightning & blazing sky-rift
    if (riftFade > 0.01) {
        var riftLen = (64 + 460 * ease) * (1.0 - postFast * 0.38);
        var riftW = (4.5 + 48 * ease * ease) * riftFade;

        Draw.blend(Blending.additive);

        // 3 tightening concentric geometric lock-on rings
        var ringR = (290 * (1.0 - 0.68 * ease) + 24) * (1.0 + postFast * 1.1);
        Draw.color(COL_ANCIENT_GOLD, (0.42 + 0.50 * pre) * riftFade);
        Lines.stroke((2.0 + 3.4 * ease) * riftFade);
        Lines.poly(x, y, 8, ringR, 22.5 + t * 24);

        Draw.color(COL_VOID_BRIGHT, (0.36 + 0.48 * pre) * riftFade);
        Lines.stroke((1.6 + 2.4 * ease) * riftFade);
        Lines.poly(x, y, 4, ringR * 0.72, -t * 42 + 45);

        Draw.color(Color.white, (0.25 + 0.55 * ease) * riftFade);
        Lines.stroke((1.1 + 1.8 * ease) * riftFade);
        Lines.circle(x, y, ringR * 0.48);

        // 4 cardinal orbital beacon pillars converging smoothly toward the center
        for (var p = 0; p < 4; p++) {
            var pAng = p * 90 + 45 + t * 14;
            var pDist = (260 * (1.0 - 0.78 * ease) + 26) * (1.0 + postFast * 1.3);
            var px = x + Angles.trnsx(pAng, pDist);
            var py = y + Angles.trnsy(pAng, pDist);
            Draw.color(COL_ANCIENT_GOLD, (0.45 + 0.50 * pre) * riftFade);
            Drawf.tri(px, py, (4.5 + 5.0 * ease) * riftFade, (26 + 32 * ease) * riftFade, pAng + 180);
            Draw.color(Color.white, (0.55 + 0.40 * pre) * riftFade);
            Drawf.tri(px, py, (2.0 + 2.2 * ease) * riftFade, (14 + 18 * ease) * riftFade, pAng + 180);
        }

        // Spatial fracture lightning arcs tearing across the anomaly sky (escalates after 25% buildup!)
        if (pre > 0.25) {
            var boltIntensity = Mathf.clamp((pre - 0.25) / 0.75, 0, 1) * riftFade;
            var boltCount = pre > 0.65 ? 6 : 3;
            var bSeedBase = Math.floor(t * 14) * 37;
            for (var bi = 0; bi < boltCount; bi++) {
                var bAng = bi * (360 / boltCount) + ((bSeedBase + bi * 53) % 40) - 20;
                var bOuter = 95 + 165 * (1.0 - 0.35 * ease) + ((bi * 29) % 45);
                var bx1 = x + Angles.trnsx(bAng, 16 + 24 * ease);
                var by1 = y + Angles.trnsy(bAng, 16 + 24 * ease);
                var bx2 = x + Angles.trnsx(bAng, bOuter);
                var by2 = y + Angles.trnsy(bAng, bOuter);
                drawBeaconPylonArc(bx1, by1, bx2, by2, bSeedBase + bi * 97, bi % 2 === 0 ? COL_ANCIENT_GOLD : COL_VOID_BRIGHT, boltIntensity * 0.78, (1.5 + 1.8 * ease) * riftFade);
            }
            Draw.blend(Blending.additive);
        }

        // 24 high-speed inward-sucking gravitational light shards rushing into the rift
        for (var i = 0; i < 24; i++) {
            var ang = i * 15 + t * (28 + 32 * ease);
            var phase = ((t * (1.45 + 0.8 * ease) + i * 0.17) % 1.0);
            var dist = (310 - 285 * Interp.pow2In.apply(phase)) * (0.48 + 0.52 * pre);
            var sx = x + Angles.trnsx(ang, dist);
            var sy = y + Angles.trnsy(ang, dist);
            var sa = Math.sin(phase * 3.14159) * riftFade * (0.40 + 0.60 * pre);
            Draw.color(i % 3 === 0 ? COL_VOID_BRIGHT : (i % 2 === 0 ? COL_ANCIENT_GOLD : Color.white), sa);
            Lines.stroke((1.3 + 2.0 * ease) * riftFade);
            Lines.lineAngle(sx, sy, ang + 180, 16 + 38 * phase);
        }

        // Blazing towering vertical golden-white subspace sky-rift tear (520 wu tall!)
        Draw.color(COL_VOID_BRIGHT, 0.55 * riftFade);
        Drawf.tri(x, y, riftW * 2.5, riftLen * 1.08, 90);
        Drawf.tri(x, y, riftW * 2.5, riftLen * 1.08, 270);
        Draw.color(COL_ANCIENT_GOLD, 0.90 * riftFade);
        Drawf.tri(x, y, riftW * 1.85, riftLen, 90);
        Drawf.tri(x, y, riftW * 1.85, riftLen, 270);
        Draw.color(Color.white, 0.96 * riftFade);
        Drawf.tri(x, y, riftW * 0.88, riftLen * 0.88, 90);
        Drawf.tri(x, y, riftW * 0.88, riftLen * 0.88, 270);
        Draw.blend();

        // Pitch-black abyssal void core tearing open right before the Sovereign emerges
        Draw.color(Color.black, 0.96 * riftFade * (0.35 + 0.65 * ease3));
        Drawf.tri(x, y, riftW * 0.56, riftLen * 0.68, 90);
        Drawf.tri(x, y, riftW * 0.56, riftLen * 0.68, 270);
    }

    // 3) Post-Emergence Cataclysm: Anamorphic Lens Flare, Triple Expanding Shockwaves, Outward Plasma Rays & Lingering Starlight!
    if (post > 0) {
        var fl1 = 1.0 - postFast;
        var wave1 = Interp.pow3Out.apply(Mathf.clamp((t - imp) / 1.1, 0, 1));
        var wave2 = Interp.pow2Out.apply(Mathf.clamp((t - imp) / 1.8, 0, 1));
        var wave3 = Interp.pow2Out.apply(Mathf.clamp((t - imp - 0.18) / 2.2, 0, 1));

        Draw.z(Layer.effect + 0.28);
        Draw.blend(Blending.additive);

        // Colossal horizontal anamorphic lens flare streaking across the screen
        if (fl1 > 0.01) {
            var flareLen = 120 + 680 * Interp.pow2Out.apply(postFast);
            Draw.color(COL_ANCIENT_GOLD, fl1 * fl1 * 0.85);
            Drawf.tri(x, y, 36 * fl1, flareLen, 0);
            Drawf.tri(x, y, 36 * fl1, flareLen, 180);
            Draw.color(Color.white, fl1 * fl1 * 0.98);
            Drawf.tri(x, y, 16 * fl1, flareLen * 0.92, 0);
            Drawf.tri(x, y, 16 * fl1, flareLen * 0.92, 180);
        }

        // Triple expanding emergence shockwaves (White core blast, Ancient Gold octagon, Violet subspace echo)
        if (wave1 < 1) {
            var w1Out = 1.0 - wave1;
            Draw.color(Color.white, w1Out * w1Out * 0.95);
            Lines.stroke(11.0 * w1Out);
            Lines.circle(x, y, 32 + 440 * wave1);
        }
        if (wave2 < 1) {
            var w2Out = 1.0 - wave2;
            Draw.color(COL_ANCIENT_GOLD, w2Out * 0.88);
            Lines.stroke(6.5 * w2Out);
            Lines.poly(x, y, 8, 42 + 520 * wave2, 22.5 + wave2 * 45);
        }
        if (t > imp + 0.18 && wave3 < 1) {
            var w3Out = 1.0 - wave3;
            Draw.color(COL_VOID_BRIGHT, w3Out * 0.72);
            Lines.stroke(4.2 * w3Out);
            Lines.circle(x, y, 24 + 580 * wave3);
        }

        // 20 radial emergence plasma rays blasting outward from the newly arrived flagship
        if (fl1 > 0.02) {
            for (var ri = 0; ri < 20; ri++) {
                var rAng = ri * 18 + (ri % 2) * 7;
                var rDist = 45 + (240 + (ri % 3) * 90) * Interp.pow2Out.apply(postFast);
                var rx = x + Angles.trnsx(rAng, rDist);
                var ry = y + Angles.trnsy(rAng, rDist);
                Draw.color(ri % 2 === 0 ? COL_ANCIENT_GOLD : Color.white, fl1 * 0.88);
                Lines.stroke(2.4 * fl1);
                Lines.lineAngle(rx, ry, rAng, 22 + 54 * fl1);
            }
        }

        // Lingering golden starlight embers drifting serenely around the flagship for 3.4s post-emergence
        for (var si = 0; si < 18; si++) {
            var sAng = si * 20 + t * 8;
            var sRad = 65 + (si % 5) * 48 + post * 75;
            var spx = x + Angles.trnsx(sAng, sRad);
            var spy = y + Angles.trnsy(sAng, sRad) + post * (36 + (si % 4) * 14);
            var tw = 0.5 + 0.5 * Math.sin(t * 7.5 + si * 2.1);
            var sa2 = afterFade * afterFade * (0.45 + 0.55 * tw);
            Draw.color(si % 3 === 0 ? COL_VOID_BRIGHT : COL_ANCIENT_GOLD, sa2);
            Fill.poly(spx, spy, 4, (2.0 + 2.2 * tw) * afterFade, sAng + 45);
            Draw.color(Color.white, sa2 * 0.9);
            Fill.circle(spx, spy, 1.1 * afterFade);
        }

        Draw.blend();
    }

    Drawf.light(x, y, 420 * afterFade, COL_ANCIENT_GOLD, 0.95);
    Draw.reset();
});

// Screen-space widescreen cinema bars, targeting brackets, top live telemetry strip, ornamental boss title card & Skip button
var _v22515CutsceneUiAdded = false;
Events.on(ClientLoadEvent, cons(function() {
    if (Vars.headless || _v22515CutsceneUiAdded || Vars.ui == null || Vars.ui.hudGroup == null) return;
    _v22515CutsceneUiAdded = true;
    try {
        // 1) Non-blocking visual backdrop (widescreen letterbox, double gold trim, brackets, vignette, impact flash, ornamental divider & signal bar)
        var backdrop = extend(Element, {
            draw: function() {
                if (!sovereignCutscene.active || !Vars.state.isPlaying()) return;
                var cs = sovereignCutscene;
                var t = cs.t;
                var imp = cs.impactAt;
                var dur = cs.duration;
                var w = Core.graphics.getWidth();
                var h = Core.graphics.getHeight();
                var compact = w < 760;

                var barIn = Interp.pow2Out.apply(Mathf.clamp(t / 0.70, 0, 1));
                var barOut = Interp.pow2Out.apply(Mathf.clamp((dur - t) / 1.15, 0, 1));
                var barProg = Math.min(barIn, barOut);
                var barH = Math.max(54, h * (compact ? 0.115 : 0.125)) * barProg;

                // Subtle moody atmospheric frame dim during rift buildup, clearing crisply on reveal
                var dim = (t < imp ? (0.14 + 0.22 * (t / imp)) : 0.10 * barOut) * barProg;
                if (dim > 0.005) {
                    Draw.color(Color.black, dim);
                    Fill.rect(w * 0.5, h * 0.5, w, h);
                }

                // Top & bottom widescreen cinema letterbox bars
                Draw.color(Color.black, 0.97 * barProg);
                Fill.rect(w * 0.5, h - barH * 0.5, w, barH);
                Fill.rect(w * 0.5, barH * 0.5, w, barH);

                // Double pale-gold cinema trim lines along both bars
                Draw.color(COL_ANCIENT_GOLD, 0.72 * barProg);
                Lines.stroke(2.0);
                Lines.line(0, h - barH, w, h - barH);
                Lines.line(0, barH, w, barH);
                Draw.color(COL_ANCIENT_GOLD, 0.26 * barProg);
                Lines.stroke(1.0);
                Lines.line(0, h - barH + 5, w, h - barH + 5);
                Lines.line(0, barH - 5, w, barH - 5);

                // Crisp ancient-gold cinema viewport corner L-brackets
                var m = compact ? 18 : 34;
                var bLen = compact ? 22 : 34;
                var topY = h - barH - m;
                var botY = barH + m;
                Draw.color(COL_ANCIENT_GOLD, 0.52 * barProg);
                Lines.stroke(1.8);
                // Top-left & Top-right
                Lines.line(m, topY, m + bLen, topY);
                Lines.line(m, topY, m, topY - bLen);
                Lines.line(w - m, topY, w - m - bLen, topY);
                Lines.line(w - m, topY, w - m, topY - bLen);
                // Bottom-left & Bottom-right
                Lines.line(m, botY, m + bLen, botY);
                Lines.line(m, botY, m, botY + bLen);
                Lines.line(w - m, botY, w - m - bLen, botY);
                Lines.line(w - m, botY, w - m, botY + bLen);

                // Top letterbox live buildup signal bar (fills to 100% right at emergence!)
                var sigW = Math.min(w * 0.42, 260);
                var sigY = h - barH + 14;
                var sigFill = t < imp ? Interp.pow2In.apply(Mathf.clamp(t / imp, 0, 1)) : 1.0;
                Draw.color(COL_ANCIENT_GOLD, 0.22 * barProg);
                Lines.stroke(2.0);
                Lines.line(w * 0.5 - sigW * 0.5, sigY, w * 0.5 + sigW * 0.5, sigY);
                Draw.color(t >= imp ? Color.white : COL_ANCIENT_GOLD, 0.85 * barProg);
                Lines.stroke(2.4);
                Lines.line(w * 0.5 - sigW * 0.5 * sigFill, sigY, w * 0.5 + sigW * 0.5 * sigFill, sigY);

                // Grand ornamental golden divider + rotating diamond emblem above the Boss Title Card after emergence
                if (t >= imp + 0.14) {
                    var titleIn = Interp.pow3Out.apply(Mathf.clamp((t - (imp + 0.14)) / 0.72, 0, 1));
                    var titleOut = Mathf.clamp((dur - t) / 0.95, 0, 1);
                    var ta = Math.min(titleIn, titleOut);
                    var lineHalf = Math.min(w * 0.36, 280) * titleIn;
                    var ly = barH + Math.max(compact ? 72 : 84, h * 0.115);

                    Draw.blend(Blending.additive);
                    Draw.color(COL_ANCIENT_GOLD, 0.88 * ta);
                    Lines.stroke(2.2);
                    Lines.line(w * 0.5 - lineHalf, ly, w * 0.5 - 14 * titleIn, ly);
                    Lines.line(w * 0.5 + 14 * titleIn, ly, w * 0.5 + lineHalf, ly);
                    // Secondary delicate flanking wing hairlines
                    Draw.color(COL_ANCIENT_GOLD, 0.42 * ta);
                    Lines.stroke(1.1);
                    Lines.line(w * 0.5 - lineHalf * 0.72, ly - 5, w * 0.5 - 18 * titleIn, ly - 5);
                    Lines.line(w * 0.5 + 18 * titleIn, ly - 5, w * 0.5 + lineHalf * 0.72, ly - 5);
                    // Endpoint chevron diamonds
                    if (lineHalf > 30) {
                        Fill.poly(w * 0.5 - lineHalf, ly, 4, 3.2 * ta, 45);
                        Fill.poly(w * 0.5 + lineHalf, ly, 4, 3.2 * ta, 45);
                    }
                    // Center rotating golden diamond emblem
                    Draw.color(COL_ANCIENT_GOLD, 0.92 * ta);
                    Lines.stroke(1.8);
                    Lines.poly(w * 0.5, ly, 4, 9.5 * ta, 45 + (t - imp) * 32);
                    Draw.color(Color.white, 0.96 * ta);
                    Fill.poly(w * 0.5, ly, 4, 4.6 * ta, 45);
                    Draw.blend();
                }

                // Crisp white-gold emergence impact flash + screen-space horizontal anamorphic streak!
                if (t >= imp && t < imp + 0.62) {
                    var fl = 1.0 - (t - imp) / 0.62;
                    Draw.blend(Blending.additive);
                    Draw.color(COL_ANCIENT_GOLD, fl * fl * 0.48);
                    Fill.rect(w * 0.5, h * 0.5, w, h);
                    Draw.color(Color.white, fl * fl * fl * 0.46);
                    Fill.rect(w * 0.5, h * 0.5, w, h);
                    // Screen-wide horizontal lens-flare streak at emergence
                    Draw.color(Color.white, fl * fl * 0.85);
                    Fill.rect(w * 0.5, h * 0.5, w, Math.max(4, h * 0.032) * fl * fl);
                    Draw.color(COL_ANCIENT_GOLD, fl * 0.65);
                    Fill.rect(w * 0.5, h * 0.5, w, Math.max(10, h * 0.085) * fl);
                    Draw.blend();
                }

                Draw.reset();
            }
        });
        backdrop.touchable = Touchable.disabled;
        backdrop.setFillParent(true);
        Vars.ui.hudGroup.addChild(backdrop);

        // 2) Top letterbox archival telemetry header
        Vars.ui.hudGroup.fill(cons(function(topWrap) {
            topWrap.touchable = Touchable.disabled;
            topWrap.visibility = boolp(function() {
                return sovereignCutscene.active && Vars.state.isPlaying();
            });
            topWrap.top();
            var topLbl = topWrap.add("").padTop(18).get();
            topLbl.setAlignment(Align.center);
            topWrap.update(run(function() {
                if (!sovereignCutscene.active) return;
                var cs = sovereignCutscene;
                var t = cs.t;
                var imp = cs.impactAt;
                var dur = cs.duration;
                var compact = Core.graphics.getWidth() < 760;
                var fadeA = Math.min(Mathf.clamp(t / 0.55, 0, 1), Mathf.clamp((dur - t) / 0.85, 0, 1));
                topLbl.setFontScale(compact ? 0.78 : 0.92);
                if (t < imp * 0.45) {
                    topLbl.setText("[#d89f6b]SIGNAL INTERCEPT  //  SUBSPACE CARRIER LOCK");
                } else if (t < imp * 0.82) {
                    topLbl.setText("[#f2e878]GRAVITATIONAL SHEAR  //  REALSPACE APERTURE EXPANDING");
                } else if (t < imp) {
                    topLbl.setText("[#ffffff]THRESHOLD BREACH  //  EMERGENCE IMMINENT");
                } else if (t < imp + 2.6) {
                    topLbl.setText("[#f2e878]HULL MASS CONFIRMED  //  PRE-SERPULO ZERO-CLASS");
                } else {
                    topLbl.setText("[lightgray]TRANSIT COMPLETE  //  BEACON HANDSHAKE CLOSED");
                }
                topLbl.color.a = fadeA * 0.9;
            }));
        }));

        // 3) Bottom cinematic multi-beat subtitles & grand Boss Reveal Title Card
        Vars.ui.hudGroup.fill(cons(function(overlay) {
            overlay.touchable = Touchable.disabled;
            overlay.visibility = boolp(function() {
                return sovereignCutscene.active && Vars.state.isPlaying();
            });
            overlay.bottom();

            var titleLbl = overlay.add("").padBottom(6).get();
            titleLbl.setAlignment(Align.center);
            overlay.row();
            var subLbl = overlay.add("").padBottom(4).get();
            subLbl.setAlignment(Align.center);
            overlay.row();
            var tagLbl = overlay.add("").padBottom(18).get();
            tagLbl.setAlignment(Align.center);

            overlay.update(run(function() {
                if (!sovereignCutscene.active) return;
                var cs = sovereignCutscene;
                var t = cs.t;
                var imp = cs.impactAt;
                var dur = cs.duration;
                var compact = Core.graphics.getWidth() < 760;

                if (t < imp) {
                    var seg1End = imp * 0.36;
                    var seg2End = imp * 0.74;
                    var beatA = 0;
                    var beatText = "";
                    if (t < seg1End) {
                        beatA = Math.min(Mathf.clamp(t / 0.45, 0, 1), Mathf.clamp((seg1End - t) / 0.32, 0, 1));
                        beatText = "[#d89f6b]// DEEP-SPACE CARRIER DETECTED  —  REALSPACE FRACTURE FORMING";
                    } else if (t < seg2End) {
                        beatA = Math.min(Mathf.clamp((t - seg1End) / 0.35, 0, 1), Mathf.clamp((seg2End - t) / 0.32, 0, 1));
                        beatText = "[#f2e878]THE BEACON HAS BEEN ANSWERED";
                    } else {
                        beatA = Math.min(Mathf.clamp((t - seg2End) / 0.25, 0, 1), Mathf.clamp((imp - t) / 0.18, 0, 1));
                        beatText = "[#ffffff]BRACE  —  DIMENSIONAL EMERGENCE IMMINENT";
                    }
                    titleLbl.setText("");
                    titleLbl.color.a = 0;
                    subLbl.setFontScale(compact ? 0.90 : 1.12);
                    subLbl.setText(beatText);
                    subLbl.color.a = beatA;
                    tagLbl.setText("");
                    tagLbl.color.a = 0;
                } else {
                    var tIn = Mathf.clamp((t - (imp + 0.18)) / 0.60, 0, 1);
                    var tOut = Mathf.clamp((dur - t) / 0.95, 0, 1);
                    var a = Math.min(tIn, tOut);
                    var tagIn = Mathf.clamp((t - (imp + 1.25)) / 0.65, 0, 1);
                    titleLbl.setFontScale(compact ? 1.55 : 2.10);
                    titleLbl.setText("[#f2e878]ANCIENT SOVEREIGN");
                    titleLbl.color.a = a;
                    subLbl.setFontScale(compact ? 0.86 : 1.04);
                    subLbl.setText("[lightgray]PRE-SERPULO REMNANT  //  UNCREWED FLAGSHIP");
                    subLbl.color.a = a * 0.94;
                    tagLbl.setFontScale(compact ? 0.72 : 0.86);
                    tagLbl.setText("[#d89f6b]ARCHIVE DESIGNATION: ZERO-CLASS  •  ORIGIN: UNKNOWN");
                    tagLbl.color.a = Math.min(tagIn, tOut) * 0.84;
                }
            }));
        }));

        // 4) Unobtrusive top-right Skip button (only clickable during cutscene)
        Vars.ui.hudGroup.fill(cons(function(skipWrap) {
            skipWrap.top().right().margin(14);
            skipWrap.visibility = boolp(function() {
                return sovereignCutscene.active && Vars.state.isPlaying();
            });
            skipWrap.button("Skip", Styles.cleart, run(function() {
                stopSovereignCutscene();
            })).size(84, 38);
        }));
    } catch (csErr) {
        Log.err("Sovereign cutscene UI error: " + csErr);
    }
}));





