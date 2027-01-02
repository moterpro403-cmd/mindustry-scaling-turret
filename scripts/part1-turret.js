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

