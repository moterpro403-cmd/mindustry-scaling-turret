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
            var warpHudBtn = t.button("Warp", run(function() {
                if (Vars.net.client()) { Vars.ui.showInfoToast("Only the host can warp", 3); return; }
                var wait = Math.ceil((warpReadyAt - Time.time) / 60);
                if (wait > 0) { Vars.ui.showInfoToast("Warp ready in " + wait + "s", 2); return; }
                warpArmed = !warpArmed;
                Vars.ui.showInfoToast(warpArmed ? "Tap anywhere on the map to warp" : "Warp cancelled", 2);
            })).size(104, 52).get();
            warpHudBtn.update(run(function() {
                var wait = Math.ceil((warpReadyAt - Time.time) / 60);
                var txt = wait > 0 ? "[lightgray]Warp " + wait + "s" : (warpArmed ? "[#f2e878]Tap Map" : "Warp");
                if (warpHudBtn != null && typeof warpHudBtn.getText === "function" && String(warpHudBtn.getText()) !== txt) {
                    warpHudBtn.setText(txt);
                }
            }));
            t.visibility = boolp(function() {
                return Vars.state.isGame() && Vars.ui.hudfrag.shown && myNearestSovereign(0, 0) != null;
            });
        }));
    } catch (e) {
        Log.err("Warp button not added: " + e);
    }
}));

