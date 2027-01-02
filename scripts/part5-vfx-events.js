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





