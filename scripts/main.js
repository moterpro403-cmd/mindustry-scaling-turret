// Apex Reaper - Scaling Turret Mod for Mindustry (v7 & v8 compatible)
// Mechanics:
//  1. Permanently scales with every hit landed AND every material fed into it.
//  2. Direct hits deal % Current Health damage (mitigated by armor, plus flat base damage).
//  3. Applies stacking Void Corrosion DoT dealing % Max Health TRUE damage/s (ignores armor).
//  4. Low-Health Execute instantly kills enemies below the scaling execute threshold
//     on either direct hits or DoT ticks, awarding bonus Hit Stacks.

const pickSound = (names) => {
    for (let i = 0; i < names.length; i++) {
        if (Sounds[names[i]] != null) return Sounds[names[i]];
    }
    return Sounds.none;
};

const shootSfx = pickSound(["shootSpectre", "shootBig", "shootDuo", "shoot"]);
const executeSfx = pickSound(["explosionCore", "explosionbig", "explosion", "plasmaboom", "bang"]);

// --- Per-entity JS state stores (avoids Rhino JavaAdapter custom-field errors) ---
const turretStates = Object.create(null);
const unitDots = Object.create(null);

function getTurretState(build) {
    if (build == null) return null;
    const key = String(build.id);
    let st = turretStates[key];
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
Events.on(ResetEvent, cons(() => {
    for (const k in turretStates) delete turretStates[k];
    for (const k in unitDots) delete unitDots[k];
}));

Events.on(UnitDestroyEvent, cons(ev => {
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
    const hits = st ? st.hitStacks : 0;
    const mats = st ? st.materialPower : 0;
    const phase = st ? st.phaseBonus : 0;
    const surge = st ? st.surgeBonus : 0;

    // Combined scaling power: both hitting enemies and feeding materials scale the turret
    const power = hits + mats * 0.5;
    const root = Math.sqrt(Math.max(0, power));

    // 1. Direct Hit: % of target CURRENT health (4.5% base -> up to 35%)
    const currentHpPct = Math.min(0.35, 0.045 + root * 0.0085);

    // 2. DoT: % of target MAX health per second per stack as TRUE damage (1.5% -> up to 7.5%/s per stack)
    const dotPctPerStack = Math.min(0.075, 0.015 + root * 0.0018 + surge * 0.00035);
    const maxDotStacks = Math.min(10, 5 + Math.floor(root / 10) + Math.floor(surge / 25));

    // 3. Low-Health Execute threshold: % of target MAX health (10% base -> up to 32%)
    const executePct = Math.min(0.32, 0.10 + root * 0.0045 + phase * 0.0005);

    // 4. Reload speed multiplier: 1.0x -> up to 3.2x
    const reloadMult = Math.min(3.2, 1.0 + root * 0.085);

    // Visual evolution color ramp
    let glowColor = Color.valueOf("38bdf8"); // cyan (Mk. I)
    if (power >= 400) glowColor = Color.valueOf("ff3b5c");      // crimson apex
    else if (power >= 150) glowColor = Color.valueOf("c084fc"); // void violet
    else if (power >= 40) glowColor = Color.valueOf("fbbf24");  // overdrive amber

    return {
        power: power,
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
const executeEffect = new Effect(34, 120, cons(e => {
    const fin = e.fin();
    const fout = e.fout();
    const rad = 10 + fin * 34;

    Draw.color(Color.valueOf("ff2a55"), Color.white, fout * 0.45);
    Lines.stroke(fout * 3.5);
    Lines.circle(e.x, e.y, rad);

    // Crimson execute X-slash
    const slash = 7 + fin * 18;
    Lines.stroke(fout * 4.5);
    Lines.line(e.x - slash, e.y - slash, e.x + slash, e.y + slash);
    Lines.line(e.x + slash, e.y - slash, e.x - slash, e.y + slash);

    Angles.randLenVectors(e.id, 12, 8 + fin * 38, new Floatc2({
        get(x, y) {
            Fill.circle(e.x + x, e.y + y, fout * 3.2);
        }
    }));
}));

const voidTickEffect = new Effect(22, cons(e => {
    Draw.color(Color.valueOf("c084fc"), Color.valueOf("7c3aed"), e.fin());
    Fill.circle(e.x, e.y, e.fout() * 2.6);
}));

const infuseEffect = new Effect(20, cons(e => {
    Draw.color(e.color, Color.white, e.fin() * 0.5);
    Lines.stroke(e.fout() * 2.2);
    Lines.circle(e.x, e.y, 4 + e.fout() * 14);
}));

// --- Execute Helper ---
function tryExecuteUnit(unit, execPct, sourceBuild) {
    if (unit == null || unit.dead || !unit.type.killable) return false;
    if (unit.maxHealth <= 0) return false;

    if (unit.health <= unit.maxHealth * execPct) {
        executeEffect.at(unit.x, unit.y);
        executeSfx.at(unit.x, unit.y, Mathf.random(0.9, 1.1), 0.75);
        delete unitDots[String(unit.id)];

        // Award bonus Hit Stacks & track executes on the turret that applied it
        if (sourceBuild != null && sourceBuild.added && !sourceBuild.dead) {
            const st = getTurretState(sourceBuild);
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

// --- Custom StatusEffect: Max-Health % True Damage DoT + Execute ---
const voidCorrosion = extend(StatusEffect, "void-corrosion", {
    // Signature works on both v7 (Unit, float) and v8 (Unit, StatusEntry)
    update(unit, entryOrTime) {
        if (unit == null || unit.dead) return;

        const key = String(unit.id);
        let dot = unitDots[key];
        if (!dot) {
            // Safe fallback if status persisted across a save reload
            dot = {
                dotPctPerStack: 0.015,
                stacks: 1,
                execPct: 0.10,
                sourceBuild: null
            };
            unitDots[key] = dot;
        }

        // Max-Health % True Damage per second:
        // damagePierce bypasses Armor; scaling by healthMultiplier & team rule ensures exact % Max HP true damage.
        const pctPerSec = dot.dotPctPerStack * dot.stacks;
        const trueDmgPerTick = unit.maxHealth * pctPerSec * (Time.delta / 60);
        if (trueDmgPerTick > 0) {
            const hm = unit.healthMultiplier > 0 ? unit.healthMultiplier : 1;
            const ruleMult = Vars.state.rules.unitHealth(unit.team);
            const safeRuleMult = ruleMult > 0 ? ruleMult : 1;
            unit.damagePierce(trueDmgPerTick * hm * safeRuleMult, false);
        }

        // Visual void-burn particles
        if (!Vars.headless && Mathf.chanceDelta(0.18 + dot.stacks * 0.04)) {
            Tmp.v1.rnd(Mathf.range(unit.type.hitSize * 0.5));
            voidTickEffect.at(unit.x + Tmp.v1.x, unit.y + Tmp.v1.y);
        }

        // Low-Health Execute check on every DoT tick
        tryExecuteUnit(unit, dot.execPct, dot.sourceBuild);
    },

    onRemoved(unit) {
        if (unit != null) {
            delete unitDots[String(unit.id)];
        }
    }
});

voidCorrosion.color = Color.valueOf("a855f7");
voidCorrosion.effect = Fx.none;
voidCorrosion.effectChance = 0;
voidCorrosion.damage = 0; // handled in custom update() as Max-HP% true damage
voidCorrosion.show = true;

// --- Custom Scaling Bullet Factory ---
function makeScalingBullet(opts) {
    const bullet = extend(BasicBulletType, {
        hitEntity(b, entity, health) {
            this.super$hitEntity(b, entity, health);

            const snap = (b != null && b.data != null && typeof b.data === "object")
                ? b.data
                : computeScalingStats(null, null);

            const ownerBuild = snap.sourceBuild;
            if (ownerBuild != null && ownerBuild.added && !ownerBuild.dead) {
                const st = getTurretState(ownerBuild);
                if (st) st.hitStacks += 1;
            }

            if (entity instanceof Unit) {
                const unit = entity;
                if (unit.dead) return;

                // 1) Current Health Damage (mitigated by armor via unit.damage)
                const curPct = snap.currentHpPct * opts.curHpMult;
                const currentHpDamage = unit.health * curPct;
                if (currentHpDamage > 0) {
                    unit.damage(currentHpDamage);
                }

                if (unit.dead) return;

                // 2) Apply / Stack Max-HP% True Damage DoT
                const key = String(unit.id);
                const dotPct = snap.dotPctPerStack * opts.dotMult;
                const execPct = Math.min(0.38, snap.executePct + opts.execBonus);
                let dot = unitDots[key];
                if (!dot) {
                    dot = {
                        dotPctPerStack: dotPct,
                        stacks: 1,
                        execPct: execPct,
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

        hitTile(b, build, x, y, initialHealth, direct) {
            this.super$hitTile(b, build, x, y, initialHealth, direct);

            if (!direct || build == null || build.team === b.team || build.dead) return;

            const snap = (b != null && b.data != null && typeof b.data === "object")
                ? b.data
                : computeScalingStats(null, null);

            const ownerBuild = snap.sourceBuild;
            if (ownerBuild != null && ownerBuild.added && !ownerBuild.dead) {
                const st = getTurretState(ownerBuild);
                if (st) st.hitStacks += 1;
            }

            // Apply reduced Current-HP% hit damage vs enemy structures
            const bldgCurDmg = build.health * snap.currentHpPct * opts.curHpMult * 0.35;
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
    bullet.frontColor = opts.frontColor;
    bullet.backColor = opts.backColor;
    bullet.trailColor = opts.backColor;
    bullet.trailLength = 7;
    bullet.trailWidth = opts.width * 0.22;
    bullet.hitColor = opts.backColor;
    bullet.hitEffect = Fx.hitBulletColor;
    bullet.despawnEffect = Fx.hitBulletColor;
    bullet.shootEffect = Fx.shootBig;
    bullet.knockback = 0.4;
    return bullet;
}

// --- Ammo Bullet Variants ---
const graphiteBullet = makeScalingBullet({
    speed: 7.5,
    flatDamage: 18,
    lifetime: 36,
    width: 10,
    height: 15,
    ammoMultiplier: 3,
    reloadMultiplier: 1.0,
    curHpMult: 1.0,
    dotMult: 1.0,
    execBonus: 0.0,
    dotDuration: 240,
    frontColor: Color.valueOf("e2e8f0"),
    backColor: Color.valueOf("64748b")
});

const titaniumBullet = makeScalingBullet({
    speed: 8.2,
    flatDamage: 24,
    lifetime: 34,
    width: 11,
    height: 16,
    ammoMultiplier: 3,
    reloadMultiplier: 1.15,
    curHpMult: 1.1,
    dotMult: 1.1,
    execBonus: 0.01,
    dotDuration: 260,
    frontColor: Color.valueOf("bae6fd"),
    backColor: Color.valueOf("38bdf8")
});

const plastaniumBullet = makeScalingBullet({
    speed: 8.0,
    flatDamage: 28,
    lifetime: 34,
    width: 12,
    height: 17,
    ammoMultiplier: 4,
    reloadMultiplier: 1.1,
    curHpMult: 1.25,
    dotMult: 1.15,
    execBonus: 0.015,
    dotDuration: 270,
    frontColor: Color.valueOf("d9f99d"),
    backColor: Color.valueOf("84cc16")
});

const thoriumBullet = makeScalingBullet({
    speed: 8.5,
    flatDamage: 36,
    lifetime: 33,
    width: 13,
    height: 19,
    ammoMultiplier: 4,
    reloadMultiplier: 1.05,
    curHpMult: 1.3,
    dotMult: 1.35,
    execBonus: 0.02,
    dotDuration: 300,
    frontColor: Color.valueOf("fbcfe8"),
    backColor: Color.valueOf("ec4899")
});

const phaseBullet = makeScalingBullet({
    speed: 9.2,
    flatDamage: 40,
    lifetime: 31,
    width: 13,
    height: 20,
    ammoMultiplier: 5,
    reloadMultiplier: 1.2,
    curHpMult: 1.35,
    dotMult: 1.4,
    execBonus: 0.05,
    dotDuration: 320,
    frontColor: Color.valueOf("fde68a"),
    backColor: Color.valueOf("f43f5e")
});

const surgeBullet = makeScalingBullet({
    speed: 9.5,
    flatDamage: 48,
    lifetime: 30,
    width: 14,
    height: 21,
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
const apexReaper = extend(ItemTurret, "apex-reaper", {
    setBars() {
        this.super$setBars();

        this.addBar("scale-power", func(e => new Bar(
            prov(() => {
                const st = getTurretState(e);
                const s = computeScalingStats(st, e);
                return "Hits: " + st.hitStacks + " | Mats: " + st.materialPower + " | Cur: " + (s.currentHpPct * 100).toFixed(1) + "%";
            }),
            prov(() => {
                const st = getTurretState(e);
                return computeScalingStats(st, e).glowColor;
            }),
            floatp(() => {
                const st = getTurretState(e);
                const s = computeScalingStats(st, e);
                return Mathf.clamp(s.power / 400, 0.05, 1);
            })
        )));

        this.addBar("dot-exec", func(e => new Bar(
            prov(() => {
                const st = getTurretState(e);
                const s = computeScalingStats(st, e);
                return "True DoT: " + (s.dotPctPerStack * 100).toFixed(1) + "%x" + s.maxDotStacks +
                    " | Exec <= " + (s.executePct * 100).toFixed(1) + "% (" + st.executes + ")";
            }),
            prov(() => Color.valueOf("ff3b5c")),
            floatp(() => {
                const st = getTurretState(e);
                const s = computeScalingStats(st, e);
                return Mathf.clamp(s.executePct / 0.32, 0.1, 1);
            })
        )));
    }
});

// Block properties (4x4 New Horizon-tier heavy siege turret)
apexReaper.size = 4;
apexReaper.health = 3200;
apexReaper.range = 280;
apexReaper.reload = 38;
apexReaper.recoil = 3.0;
apexReaper.recoilTime = 24;
apexReaper.rotateSpeed = 5.5;
apexReaper.inaccuracy = 1.2;
apexReaper.shootCone = 18;
apexReaper.maxAmmo = 60;
apexReaper.ammoPerShot = 1;
apexReaper.shake = 1.6;
apexReaper.shoot = new ShootAlternate(10.5);
apexReaper.shootY = 18;
apexReaper.shootSound = shootSfx;
apexReaper.ammoUseEffect = Fx.casing3;
apexReaper.heatColor = Color.valueOf("ff3b8d");
apexReaper.outlineRadius = 2;
apexReaper.outlineColor = Color.valueOf("232530");
apexReaper.coolant = apexReaper.consumeCoolant(0.45);
apexReaper.coolantMultiplier = 2.0;
apexReaper.targetAir = true;
apexReaper.targetGround = true;
apexReaper.configurable = true;
apexReaper.category = Category.turret;
apexReaper.buildVisibility = BuildVisibility.shown;
apexReaper.requirements = ItemStack.with(
    Items.copper, 450,
    Items.graphite, 220,
    Items.titanium, 200,
    Items.silicon, 180,
    Items.thorium, 160,
    Items.surgeAlloy, 80
);

// New Horizon-style multi-layer DrawTurret with animated singularity HaloParts over the core
const reaperDrawer = new DrawTurret();

const coreHaloOuter = new HaloPart();
coreHaloOuter.y = -5.5;
coreHaloOuter.shapes = 4;
coreHaloOuter.tri = true;
coreHaloOuter.radius = 2.2;
coreHaloOuter.radiusTo = 3.4;
coreHaloOuter.triLength = 0;
coreHaloOuter.triLengthTo = 6.5;
coreHaloOuter.haloRadius = 5.5;
coreHaloOuter.haloRadiusTo = 8.5;
coreHaloOuter.haloRotateSpeed = 1.6;
coreHaloOuter.color = Color.valueOf("c084fc");
coreHaloOuter.colorTo = Color.valueOf("ff3b6b");
coreHaloOuter.layer = Layer.effect;
reaperDrawer.parts.add(coreHaloOuter);

const coreRing = new ShapePart();
coreRing.y = -5.5;
coreRing.hollow = true;
coreRing.circle = false;
coreRing.sides = 6;
coreRing.radius = 3.0;
coreRing.radiusTo = 6.8;
coreRing.stroke = 0.0;
coreRing.strokeTo = 1.25;
coreRing.rotateSpeed = -2.2;
coreRing.color = Color.valueOf("f43f5e");
coreRing.colorTo = Color.valueOf("e879f9");
coreRing.layer = Layer.effect;
reaperDrawer.parts.add(coreRing);

apexReaper.drawer = reaperDrawer;

// Populate ammoTypes directly (avoids Rhino varargs apply ambiguity)
apexReaper.ammoTypes.put(Items.graphite, graphiteBullet);
apexReaper.ammoTypes.put(Items.titanium, titaniumBullet);
apexReaper.ammoTypes.put(Items.plastanium, plastaniumBullet);
apexReaper.ammoTypes.put(Items.thorium, thoriumBullet);
apexReaper.ammoTypes.put(Items.phaseFabric, phaseBullet);
apexReaper.ammoTypes.put(Items.surgeAlloy, surgeBullet);
if (Items.beryllium != null) apexReaper.ammoTypes.put(Items.beryllium, titaniumBullet);
if (Items.tungsten != null) apexReaper.ammoTypes.put(Items.tungsten, thoriumBullet);
if (Items.carbide != null) apexReaper.ammoTypes.put(Items.carbide, surgeBullet);
apexReaper.limitRange(8);

// Make visible on both Serpulo and Erekir in Mindustry v8
if (apexReaper.shownPlanets != null && Planets.serpulo != null) {
    apexReaper.shownPlanets.add(Planets.serpulo);
    if (Planets.erekir != null) apexReaper.shownPlanets.add(Planets.erekir);
}

// Config handler for toggling Excess Material Infusion mode
apexReaper.config(java.lang.Boolean, new Cons2({
    get(build, val) {
        const st = getTurretState(build);
        if (st) st.infuseExcess = val.booleanValue();
    }
}));

// --- Custom Turret Building Instance ---
apexReaper.buildType = () => extend(ItemTurret.ItemTurretBuild, apexReaper, {
    baseReloadSpeed() {
        const st = getTurretState(this);
        const s = computeScalingStats(st, this);
        return this.super$baseReloadSpeed() * s.reloadMult;
    },

    handleBullet(bullet, offsetX, offsetY, angleOffset) {
        this.super$handleBullet(bullet, offsetX, offsetY, angleOffset);
        if (bullet != null) {
            const st = getTurretState(this);
            bullet.data = computeScalingStats(st, this);
        }
    },

    acceptItem(source, item) {
        if (this.super$acceptItem(source, item)) return true;
        const st = getTurretState(this);
        return st != null && st.infuseExcess && item != null;
    },

    acceptStack(item, amount, source) {
        const st = getTurretState(this);
        if (st != null && st.infuseExcess && item != null) {
            return amount;
        }
        return this.super$acceptStack(item, amount, source);
    },

    handleItem(source, item) {
        const st = getTurretState(this);
        if (st != null && item != null) {
            st.materialPower += getMaterialWeight(item);
            if (item === Items.phaseFabric) st.phaseBonus += 1;
            if (item === Items.surgeAlloy) st.surgeBonus += 1;
        }

        if (this.super$acceptItem(source, item)) {
            this.super$handleItem(source, item);
        } else if (item != null && !Vars.headless && Mathf.chance(0.45)) {
            infuseEffect.at(this.x, this.y, 0, item.color);
        }
    },

    buildConfiguration(table) {
        const self = this;
        const cell = table.button(Icon.download, Styles.clearTogglei, run(() => {
            const st = getTurretState(self);
            self.configure(java.lang.Boolean.valueOf(!st.infuseExcess));
        })).size(42).update(cons(btn => {
            const st = getTurretState(self);
            btn.setChecked(st != null && st.infuseExcess);
        }));
        if (typeof cell.tooltip === "function") {
            cell.tooltip("Infuse Excess Materials (devour incoming items to permanently scale)");
        }
    },

    config() {
        const st = getTurretState(this);
        return java.lang.Boolean.valueOf(st != null && st.infuseExcess);
    },

    draw() {
        this.super$draw();

        // Draw evolving orbital energy ring reflecting current scale power
        const st = getTurretState(this);
        const s = computeScalingStats(st, this);
        if (s.power > 0 || (st && st.infuseExcess)) {
            const intensity = Mathf.clamp(s.power / 250, 0.25, 1.0);
            Draw.z(Layer.turret + 0.2);
            Draw.color(s.glowColor, intensity * 0.85);
            Lines.stroke(1.2 + intensity * 1.2);
            const ringRad = 18.5 + Mathf.sin(Time.time * 0.08) * 1.2;
            Lines.poly(this.x, this.y, 6, ringRad, Time.time * (0.9 + intensity * 1.8));
            if (st && st.infuseExcess) {
                Draw.color(Color.white, 0.45);
                Lines.stroke(0.95);
                Lines.circle(this.x, this.y, ringRad + 3.2);
            }
            Draw.reset();
        }
    },

    onRemoved() {
        this.super$onRemoved();
        delete turretStates[String(this.id)];
    },

    version() {
        return 3;
    },

    write(write) {
        this.super$write(write);
        const st = getTurretState(this);
        write.i(st.hitStacks);
        write.i(st.materialPower);
        write.i(st.phaseBonus);
        write.i(st.surgeBonus);
        write.i(st.executes);
        write.bool(st.infuseExcess);
    },

    read(read, revision) {
        this.super$read(read, revision);
        const st = getTurretState(this);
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
