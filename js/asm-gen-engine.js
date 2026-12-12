/* asm-gen-engine.js — 3D rule engine "gen" for items users design themselves
   ("Add a new item"). Instead of hand-written geometry, the item carries its
   own parts list: each part has 3D formulas x, y, z (corner nearest left /
   floor / back) and sx, sy, sz (size along width / height / depth), on the
   item's inputs. The same list made the cutlist, so 3D, elevations and the
   cutlist always agree.

   Rule code "gen:<itemId>"; the parts come from window.ASMGen, filled when the
   item's schema loads (app-asm.js) or by the Add-item review screen. */
(function () {
  'use strict';
  var store = {};
  window.ASMGen = {
    set: function (id, gen) { if (id && gen) store[String(id).toLowerCase()] = gen; },
    get: function (id) { return store[String(id || '').toLowerCase()] || null; }
  };

  var ROLE = { panel: 'carcass', top: 'carcass', shelf: 'shelf', back: 'back', door: 'door', drawer: 'drawer',
               leg: 'side', rail: 'skirting', other: 'divider' };

  function num(v, d) { var n = parseFloat(v); return isFinite(n) ? n : d; }
  function evalF(f, keys, vals) {
    try { var v = new Function(keys.join(','), 'return (' + String(f).replace(/^=/, '') + ');').apply(null, vals); v = Number(v); return isFinite(v) ? v : 0; }
    catch (e) { return 0; }
  }

  function solve(p) {
    var gen = window.ASMGen.get(p._variant);
    var raw = p._raw || {};
    var keys = Object.keys(raw).filter(function (k) { return /^[A-Za-z_][A-Za-z0-9_]*$/.test(k); });
    var vals = keys.map(function (k) { var v = raw[k]; var n = parseFloat(v); return (typeof v === 'number' || (v !== '' && isFinite(n) && String(n) === String(v).trim())) ? n : v; });
    var W = num(raw.w, 1000), Hh = num(raw.h, 750), D = num(raw.d, 500);
    p.W = W; p.H = Hh; p.D = D;
    if (!gen) return { parts: [], notes: [['err', 'This item\'s 3D data is not loaded yet.']] };
    var parts = [];
    (gen.parts || []).forEach(function (q) {
      var e = function (f) { return evalF(f, keys, vals); };
      var x = e(q.x), y = e(q.y), z = e(q.z), sx = e(q.sx), sy = e(q.sy), sz = e(q.sz);
      if (sx <= 0 || sy <= 0 || sz <= 0) return;
      var n = 1, dx = 0, dy = 0, dz = 0;
      if (q.repeat) { n = Math.max(0, Math.min(60, Math.round(e(q.repeat.n)))); dx = e(q.repeat.dx); dy = e(q.repeat.dy); dz = e(q.repeat.dz); }
      var role = ROLE[q.role] || 'carcass';
      if (role === 'carcass' && sx < sy && sx < sz) role = 'side';          // upright end panels read as sides
      for (var i = 0; i < n; i++) {
        var x0 = x + i * dx, y0 = y + i * dy, z0 = z + i * dz;
        parts.push({ role: role, tag: q.part + (n > 1 ? ' ' + (i + 1) : ''), w: sx, h: sy, d: sz,
                     x: x0 + sx / 2 - W / 2, y: y0 + sy / 2, z: z0 + sz / 2 - D / 2 });
      }
    });
    return {
      parts: parts,
      callouts: [], dims: [],
      hud: 'outer <b>' + Math.round(W) + ' × ' + Math.round(Hh) + ' × ' + Math.round(D) + '</b> · <b>' + parts.length + '</b> panels',
      notes: []
    };
  }

  function reg() {
    if (!window.ASM3D || !window.ASM3D.register) return false;
    window.ASM3D.register('gen', { label: 'Your own item', inputs: {}, controls: [], rawInputs: true, solve: solve });
    return true;
  }
  if (!reg()) document.addEventListener('DOMContentLoaded', reg);
})();
