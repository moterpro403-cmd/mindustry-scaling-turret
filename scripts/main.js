// Apex Reaper Mod Bootstrapper (v2.29.2+)
// Loads the 5 modular scripts inside a private shared Rhino scope so:
//  1) Each ~125 KB module compiles cleanly under Android & Desktop Rhino Codegen (opt=0),
//     well below JVM/DEX jump-offset and memory limits (zero Interpreter fallback!).
//  2) All 5 modules share variables/functions cleanly without polluting global scope
//     or colliding with other mods (New Horizon, Flameout, Create, etc.).
(function() {
    var mod = Vars.mods.locateMod("scaling-turret");
    if (mod == null) mod = Vars.mods.getMod("scaling-turret");
    var scripts = Vars.mods.getScripts();
    var parts = [
        "part1-turret.js",
        "part2-sovereign.js",
        "part3-escorts-beacon.js",
        "part4-godslayer-3d.js",
        "part5-vfx-events.js"
    ];
    if (mod == null || mod.root == null || scripts == null || scripts.context == null || scripts.scope == null) {
        Log.err("[Apex Reaper] Failed to initialize modular script loader.");
        return;
    }
    var modScope = Object.create(scripts.scope);
    var dir = mod.root.child("scripts");
    for (var i = 0; i < parts.length; i++) {
        var fi = dir.child(parts[i]);
        if (!fi.exists()) {
            Log.err("[Apex Reaper] Missing script module: scripts/" + parts[i]);
            continue;
        }
        scripts.context.evaluateString(modScope, fi.readString(), "scaling-turret/" + parts[i], 1);
    }
})();
