/* Nusantara Sky Patrol — world data and pseudo-3D terrain rendering.
   World units are metres: +x east, +y north, altitude in metres above sea.
   The camera sits at the aircraft and looks along its heading; every world
   point is rotated into camera space (forward / right) and projected with a
   simple pinhole model, so islands, the runway and target rings all share
   one consistent perspective. */
(function () {
  'use strict';
  var NSP = (window.NSP = window.NSP || {});

  var W = 1280, H = 800, FOCAL = 660;

  /* Deterministic pseudo-random from an integer seed, so scenery (trees,
     glitter, clouds) is identical on every load and in screenshots. */
  function rnd(seed) {
    var x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }
  NSP.rnd = rnd;
  NSP.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  NSP.lerp = function (a, b, t) { return a + (b - a) * t; };
  NSP.wrapDeg = function (d) { d %= 360; return d < 0 ? d + 360 : d; };
  NSP.angDiff = function (a, b) {
    var d = NSP.wrapDeg(a - b);
    return d > 180 ? d - 360 : d;
  };

  /* ---------------- world layout ---------------- */
  // Runway 18/36 on the home island, threshold at origin, pointing north.
  var RUNWAY = { x: 0, y: 0, len: 1100, wid: 46, hdg: 0, elev: 6 };

  // Islands: centre, radii, peak height, character.
  var ISLANDS = [
    { x: 0,     y: 500,   rx: 1350, ry: 1650, peak: 130, name: 'Pulau Induk',  kind: 'home' },
    { x: -1950, y: 2700,  rx: 1250, ry: 1020, peak: 700, name: 'Gunung Api',   kind: 'volcano' },
    { x: 2800,  y: 2100,  rx: 1150, ry: 900,  peak: 210, name: 'Pulau Sawah',  kind: 'terraces' },
    { x: -3300, y: -900,  rx: 950,  ry: 800,  peak: 160, name: 'Pulau Karang', kind: 'reef' },
    { x: 3400,  y: -1300, rx: 1050, ry: 850,  peak: 190, name: 'Pulau Nelayan', kind: 'village' },
    { x: 600,   y: 5200,  rx: 1700, ry: 1200, peak: 320, name: 'Pulau Utara',  kind: 'jungle' },
    { x: -900,  y: -4200, rx: 1400, ry: 1000, peak: 240, name: 'Pulau Selatan', kind: 'jungle' },
    { x: 5200,  y: 4200,  rx: 900,  ry: 760,  peak: 150, name: 'Pulau Kecil',  kind: 'reef' },
    { x: -5600, y: 4800,  rx: 1100, ry: 900,  peak: 280, name: 'Pulau Barat',  kind: 'jungle' }
  ];

  var LIGHTHOUSE = { x: 820, y: 1560, h: 64 };
  var BOATS = [
    { x: -1150, y: 300, hdg: 40, sail: true }, { x: 1300, y: 900, hdg: 310, sail: true },
    { x: -700, y: -1600, hdg: 90, sail: false }, { x: 1900, y: -500, hdg: 200, sail: true },
    { x: -2100, y: 1300, hdg: 150, sail: false }, { x: 900, y: 3000, hdg: 20, sail: true },
    { x: 2600, y: 600, hdg: 260, sail: false }, { x: -1500, y: -2600, hdg: 330, sail: true }
  ];

  NSP.WORLD = { RUNWAY: RUNWAY, ISLANDS: ISLANDS, LIGHTHOUSE: LIGHTHOUSE, BOATS: BOATS };

  /* Height of the ground at a world point (for collision + touchdown). */
  NSP.groundHeight = function (x, y) {
    var best = 0;
    for (var i = 0; i < ISLANDS.length; i++) {
      var s = ISLANDS[i];
      var dx = (x - s.x) / s.rx, dy = (y - s.y) / s.ry;
      var d = dx * dx + dy * dy;
      if (d < 1) {
        var h = s.peak * Math.pow(1 - d, 1.35);
        if (s.kind === 'home') h = Math.min(h, 46); // flattened airfield plateau
        if (h > best) best = h;
      }
    }
    if (Math.abs(x - RUNWAY.x) < RUNWAY.wid && y > -80 && y < RUNWAY.len + 80) {
      best = Math.max(best, RUNWAY.elev);
    }
    return best;
  };

  /* ---------------- projection ---------------- */
  function makeCamera(plane) {
    var rad = (plane.hdg * Math.PI) / 180;
    return {
      x: plane.x, y: plane.y, alt: plane.alt,
      sin: Math.sin(rad), cos: Math.cos(rad),
      horizon: 326 + plane.pitch * 5.2,
      roll: (plane.bank * Math.PI) / 180
    };
  }
  NSP.makeCamera = makeCamera;

  /* Project a world point. Returns null when behind the camera. */
  function project(cam, x, y, z) {
    var dx = x - cam.x, dy = y - cam.y;
    var fwd = dx * cam.sin + dy * cam.cos;      // along heading
    var right = dx * cam.cos - dy * cam.sin;    // starboard
    if (fwd < 28) return null;
    var sx = W / 2 + (right / fwd) * FOCAL;
    var sy = cam.horizon + ((cam.alt - z) / fwd) * FOCAL;
    // Camera roll rotates the whole image around screen centre.
    if (cam.roll !== 0) {
      var ox = sx - W / 2, oy = sy - H / 2;
      var c = Math.cos(-cam.roll * 0.55), s = Math.sin(-cam.roll * 0.55);
      sx = W / 2 + ox * c - oy * s;
      sy = H / 2 + ox * s + oy * c;
    }
    return { x: sx, y: sy, fwd: fwd, scale: FOCAL / fwd };
  }
  NSP.project = project;

  function poly(ctx, pts, fill) {
    if (pts.length < 3) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  /* ---------------- sky, sun, sea ---------------- */
  var SKIES = {
    dawn:  { top: '#2e5f8a', mid: '#e8956d', low: '#ffd9a0', sun: '#fff3c4', sea1: '#2b7ea6', sea2: '#155e7d', night: 0 },
    day:   { top: '#2f7fc4', mid: '#79c7e8', low: '#d8f2fb', sun: '#fffbe8', sea1: '#1f9db4', sea2: '#0d6e8c', night: 0 },
    dusk:  { top: '#33406e', mid: '#c96f4a', low: '#ffb37a', sun: '#ffe9b8', sea1: '#2a6d8f', sea2: '#174a66', night: 0.25 },
    night: { top: '#060d24', mid: '#12294d', low: '#274a73', sun: '#f4f7ff', sea1: '#0d3350', sea2: '#071f36', night: 1 },
    storm: { top: '#3a4a58', mid: '#6d828f', low: '#a8b8ba', sun: '#e8ecec', sea1: '#2e6b74', sea2: '#1a4750', night: 0.35 }
  };
  NSP.SKIES = SKIES;

  function drawSky(ctx, S, cam) {
    var sky = SKIES[S.sky] || SKIES.day;
    var g = ctx.createLinearGradient(0, 0, 0, cam.horizon + 60);
    g.addColorStop(0, sky.top); g.addColorStop(0.62, sky.mid); g.addColorStop(1, sky.low);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, cam.horizon + 80);

    // Sun (or moon at night), fixed bearing so it swings as you turn.
    var sunBrg = S.sky === 'night' ? 210 : 118;
    var rel = NSP.angDiff(sunBrg, S.plane.hdg);
    if (Math.abs(rel) < 78) {
      var sx = W / 2 + Math.tan((rel * Math.PI) / 180) * FOCAL;
      var sy = cam.horizon - (S.sky === 'night' ? 205 : 148);
      var glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 150);
      glow.addColorStop(0, sky.sun);
      glow.addColorStop(0.18, 'rgba(255,244,200,0.85)');
      glow.addColorStop(1, 'rgba(255,244,200,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(sx, sy, 150, 0, 7); ctx.fill();
      ctx.fillStyle = sky.sun;
      ctx.beginPath(); ctx.arc(sx, sy, S.sky === 'night' ? 21 : 30, 0, 7); ctx.fill();
      if (S.sky === 'night') { // crescent shadow + stars
        ctx.fillStyle = sky.top;
        ctx.beginPath(); ctx.arc(sx + 11, sy - 6, 18, 0, 7); ctx.fill();
      }
    }
    if (sky.night > 0.4) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (var i = 0; i < 130; i++) {
        var px = rnd(i * 3 + 1) * W, py = rnd(i * 7 + 2) * (cam.horizon - 30);
        if (py < 4) continue;
        ctx.globalAlpha = 0.35 + rnd(i) * 0.65;
        ctx.fillRect(px, py, rnd(i * 11) > 0.9 ? 2.4 : 1.4, 1.4);
      }
      ctx.globalAlpha = 1;
    }
    return sky;
  }

  function drawSea(ctx, S, cam, sky) {
    var g = ctx.createLinearGradient(0, cam.horizon - 4, 0, H);
    g.addColorStop(0, sky.sea1); g.addColorStop(1, sky.sea2);
    ctx.fillStyle = g;
    ctx.fillRect(0, cam.horizon - 4, W, H - cam.horizon + 4);

    // Sun glitter path: short bright dashes seeded on the water plane.
    var sunBrg = S.sky === 'night' ? 210 : 118;
    var rel = NSP.angDiff(sunBrg, S.plane.hdg);
    ctx.lineCap = 'round';
    for (var i = 0; i < 240; i++) {
      var dist = 260 + rnd(i * 13 + 5) * 5200;
      var spread = (rnd(i * 17 + 9) - 0.5) * (0.10 + dist / 9000);
      var brg = ((S.plane.hdg + rel * 0.92) * Math.PI) / 180 + spread;
      var wx = S.plane.x + Math.sin(brg) * dist;
      var wy = S.plane.y + Math.cos(brg) * dist;
      var p = project(cam, wx, wy, 0);
      if (!p || p.y < cam.horizon || p.y > H) continue;
      var len = NSP.clamp(26 * p.scale, 2, 34);
      ctx.strokeStyle = S.sky === 'night' ? 'rgba(210,230,255,0.5)' : 'rgba(255,246,205,0.55)';
      ctx.lineWidth = NSP.clamp(2.4 * p.scale, 0.7, 3);
      ctx.beginPath(); ctx.moveTo(p.x - len / 2, p.y); ctx.lineTo(p.x + len / 2, p.y); ctx.stroke();
    }
    // Gentle wave strokes everywhere else.
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    for (var j = 0; j < 150; j++) {
      var a = rnd(j * 23 + 3) * Math.PI * 2;
      var d2 = 200 + rnd(j * 29 + 4) * 3800;
      var q = project(cam, S.plane.x + Math.sin(a) * d2, S.plane.y + Math.cos(a) * d2, 0);
      if (!q || q.y < cam.horizon + 2 || q.y > H) continue;
      var l2 = NSP.clamp(20 * q.scale, 2, 26);
      ctx.lineWidth = NSP.clamp(1.8 * q.scale, 0.6, 2.2);
      ctx.beginPath(); ctx.moveTo(q.x - l2 / 2, q.y); ctx.lineTo(q.x + l2 / 2, q.y); ctx.stroke();
    }
  }

  /* ---------------- islands ---------------- */
  function islandRing(cam, isl, shrink, lift) {
    var pts = [];
    for (var i = 0; i < 40; i++) {
      var a = (i / 40) * Math.PI * 2;
      var wob = 1 + 0.10 * Math.sin(a * 3 + isl.x * 0.01) + 0.06 * Math.sin(a * 7 + isl.y * 0.01);
      var x = isl.x + Math.cos(a) * isl.rx * shrink * wob;
      var y = isl.y + Math.sin(a) * isl.ry * shrink * wob;
      var p = project(cam, x, y, lift);
      if (p) pts.push(p);
    }
    return pts;
  }

  function drawIsland(ctx, S, cam, isl) {
    var centre = project(cam, isl.x, isl.y, 0);
    var dist = Math.hypot(isl.x - S.plane.x, isl.y - S.plane.y);
    if (dist > 11000) return;
    var night = (SKIES[S.sky] || SKIES.day).night;

    // Reef shallows, beach, then stacked green contours up to the peak.
    poly(ctx, islandRing(cam, isl, 1.16, 0), night > 0.5 ? 'rgba(38,110,130,0.55)' : 'rgba(94,205,196,0.55)');
    poly(ctx, islandRing(cam, isl, 1.0, 1), night > 0.5 ? '#5d5a44' : '#ecd9a3');
    var greens = night > 0.5
      ? ['#1d4630', '#1a3f2b', '#173826', '#143021', '#112818']
      : ['#57a84e', '#4a9a45', '#3e8a3e', '#337a38', '#2a6b32'];
    var steps = isl.kind === 'volcano' ? 3 : 5;
    for (var s = 0; s < steps; s++) {
      var t = s / steps;
      var lift = isl.peak * Math.pow(t, 1.5) * (isl.kind === 'home' ? 0.32 : 0.92);
      poly(ctx, islandRing(cam, isl, 0.94 - t * 0.52, lift), greens[s % greens.length]);
    }

    if (isl.kind === 'terraces') drawTerraces(ctx, cam, isl, night);
    if (isl.kind === 'volcano') drawVolcano(ctx, S, cam, isl, night);
    if (isl.kind === 'village') drawVillage(ctx, cam, isl, night);
    if (dist < 5200) drawTrees(ctx, cam, isl, night);
    // Keep island names out of the active ring: the gate owns that space.
    var ringNow = S.rings && S.rings[S.ringIdx];
    var ringPt = ringNow && !ringNow.done
      ? project(cam, ringNow.x, ringNow.y, ringNow.alt) : null;
    var labelClear = !ringPt || !centre ||
      Math.hypot(centre.x - ringPt.x, centre.y - ringPt.y) > 130;
    if (centre && labelClear && dist > 900 && dist < 5400 &&
        centre.y > cam.horizon - 130 &&
        centre.x > 262 && centre.x < 1018 && centre.y > 150) {
      ctx.font = '600 12px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(6,32,44,0.55)';
      var labelY = centre.y - isl.peak * centre.scale * 0.9 - 10;
      var tw = ctx.measureText(isl.name).width + 14;
      ctx.beginPath(); ctx.roundRect(centre.x - tw / 2, labelY - 13, tw, 19, 9); ctx.fill();
      ctx.fillStyle = 'rgba(235,250,255,0.95)';
      ctx.fillText(isl.name, centre.x, labelY + 1);
    }
  }

  function drawTerraces(ctx, cam, isl, night) {
    // Concentric rice-terrace arcs in alternating greens and mirror water.
    for (var s = 0; s < 6; s++) {
      var t = s / 6;
      var pts = islandRing(cam, isl, 0.80 - t * 0.42, 14 + t * isl.peak * 0.55);
      if (pts.length < 3) continue;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.strokeStyle = s % 2 ? (night > 0.5 ? 'rgba(90,150,170,0.7)' : 'rgba(190,232,220,0.9)')
                              : (night > 0.5 ? 'rgba(40,110,60,0.8)' : 'rgba(140,220,110,0.9)');
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  function drawVolcano(ctx, S, cam, isl, night) {
    var base = islandRing(cam, isl, 0.62, isl.peak * 0.30);
    var crater = project(cam, isl.x, isl.y, isl.peak);
    if (!crater || base.length < 3) return;
    // Cone shaded in two halves for a lit / shadow side.
    var left = [], right = [];
    base.forEach(function (p) { (p.x < crater.x ? left : right).push(p); });
    poly(ctx, left.concat([crater]), night > 0.5 ? '#2c3a34' : '#5d7a52');
    poly(ctx, [crater].concat(right), night > 0.5 ? '#22302a' : '#48663f');
    // Ash cap and glowing crater.
    var capR = Math.max(4, 150 * crater.scale);
    ctx.fillStyle = night > 0.5 ? '#4a4a4c' : '#8a8578';
    ctx.beginPath(); ctx.ellipse(crater.x, crater.y + capR * 0.22, capR, capR * 0.34, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff7a33';
    ctx.beginPath(); ctx.ellipse(crater.x, crater.y + capR * 0.22, capR * 0.42, capR * 0.15, 0, 0, 7); ctx.fill();
    // Drifting smoke puffs.
    for (var i = 0; i < 13; i++) {
      var rise = ((S.t * 14 + i * 32) % 400);
      var px = crater.x + rise * 0.55 * crater.scale * 2.2 + Math.sin(i * 2.1 + S.t * 0.4) * 6;
      var py = crater.y - rise * crater.scale * 1.9;
      var r = (13 + rise * 0.13) * Math.max(0.25, crater.scale * 2.4);
      ctx.fillStyle = 'rgba(240,242,244,' + (0.34 - rise / 1500) + ')';
      ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
    }
  }

  function drawVillage(ctx, cam, isl, night) {
    for (var i = 0; i < 26; i++) {
      var a = rnd(i * 31 + 7) * Math.PI * 2;
      var rr = 0.25 + rnd(i * 37 + 8) * 0.5;
      var x = isl.x + Math.cos(a) * isl.rx * rr;
      var y = isl.y + Math.sin(a) * isl.ry * rr;
      var p = project(cam, x, y, NSP.groundHeight(x, y));
      if (!p) continue;
      var s = NSP.clamp(26 * p.scale, 1.5, 15);
      ctx.fillStyle = night > 0.5 ? '#3a3f4a' : '#f2e3c2';
      ctx.fillRect(p.x - s / 2, p.y - s * 0.55, s, s * 0.55);
      ctx.fillStyle = night > 0.5 ? '#23262e' : '#b5563c';
      ctx.beginPath();
      ctx.moveTo(p.x - s * 0.62, p.y - s * 0.55);
      ctx.lineTo(p.x, p.y - s * 1.05);
      ctx.lineTo(p.x + s * 0.62, p.y - s * 0.55);
      ctx.closePath(); ctx.fill();
      if (night > 0.5) {
        ctx.fillStyle = 'rgba(255,205,110,0.95)';
        ctx.fillRect(p.x - 1, p.y - s * 0.38, 2, 2);
      }
    }
  }

  function drawTrees(ctx, cam, isl, night) {
    for (var i = 0; i < 90; i++) {
      var a = rnd(i * 41 + isl.x) * Math.PI * 2;
      var rr = Math.sqrt(rnd(i * 43 + isl.y)) * 0.86;
      var x = isl.x + Math.cos(a) * isl.rx * rr;
      var y = isl.y + Math.sin(a) * isl.ry * rr;
      if (isl.kind === 'home' && Math.abs(x) < 130 && y > -160 && y < 1300) continue; // keep runway clear
      var p = project(cam, x, y, NSP.groundHeight(x, y));
      if (!p || p.fwd < 60) continue;
      var s = NSP.clamp(30 * p.scale, 1.2, 20);
      ctx.fillStyle = night > 0.5 ? '#12351f' : (i % 3 ? '#2e7d32' : '#43a047');
      ctx.beginPath(); ctx.arc(p.x, p.y - s * 0.5, s * 0.5, 0, 7); ctx.fill();
      ctx.fillStyle = night > 0.5 ? '#0d2a18' : '#6d4c2f';
      ctx.fillRect(p.x - s * 0.06, p.y - s * 0.3, s * 0.12, s * 0.3);
    }
  }

  /* ---------------- runway, lighthouse, boats ---------------- */
  function drawRunway(ctx, S, cam) {
    var r = RUNWAY, night = (SKIES[S.sky] || SKIES.day).night;
    var corners = [
      [-r.wid / 2, 0], [r.wid / 2, 0], [r.wid / 2, r.len], [-r.wid / 2, r.len]
    ].map(function (c) { return project(cam, r.x + c[0], r.y + c[1], r.elev); });
    if (corners.some(function (p) { return !p; })) {
      // Partly behind us: draw only if the far threshold is visible.
      if (!corners[2] || !corners[3]) return;
      corners[0] = corners[0] || { x: 120, y: H + 60 };
      corners[1] = corners[1] || { x: W - 120, y: H + 60 };
    }
    // Apron + strip.
    poly(ctx, corners, night > 0.5 ? '#2c3138' : '#4a4f55');
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y); ctx.lineTo(corners[3].x, corners[3].y);
    ctx.moveTo(corners[1].x, corners[1].y); ctx.lineTo(corners[2].x, corners[2].y);
    ctx.stroke();

    function stripMark(x0, y0, x1, y1, colour) {
      var a = project(cam, x0, y0, r.elev + 0.4), b = project(cam, x1, y1, r.elev + 0.4);
      if (!a || !b) return;
      ctx.strokeStyle = colour;
      ctx.lineWidth = NSP.clamp(3.2 * a.scale, 1, 7);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // Threshold piano keys both ends.
    for (var k = -3; k <= 3; k++) {
      if (k === 0) continue;
      stripMark(k * 5.6, 14, k * 5.6, 74, 'rgba(255,255,255,0.95)');
      stripMark(k * 5.6, r.len - 74, k * 5.6, r.len - 14, 'rgba(255,255,255,0.95)');
    }
    // Centreline dashes + touchdown zone.
    for (var d = 110; d < r.len - 90; d += 90) stripMark(0, d, 0, d + 42, 'rgba(255,255,255,0.92)');
    stripMark(-9, 210, -9, 300, 'rgba(255,255,255,0.85)');
    stripMark(9, 210, 9, 300, 'rgba(255,255,255,0.85)');
    // Runway numbers near the near threshold.
    var num = project(cam, 0, 118, r.elev + 0.5);
    if (num && num.fwd < 2600) {
      ctx.save();
      ctx.translate(num.x, num.y);
      ctx.scale(1, 0.42);
      ctx.font = '800 ' + NSP.clamp(64 * num.scale, 8, 54) + 'px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.fillText('36', 0, 0);
      ctx.restore();
    }
    // Edge lights + PAPI beside the touchdown zone.
    for (var e = 0; e <= r.len; e += 92) {
      [-r.wid / 2 - 4, r.wid / 2 + 4].forEach(function (ex) {
        var p = project(cam, ex, e, r.elev + 1.2);
        if (!p) return;
        ctx.fillStyle = night > 0.3 ? '#ffe9a8' : 'rgba(255,240,190,0.85)';
        ctx.beginPath(); ctx.arc(p.x, p.y, NSP.clamp(2.6 * p.scale, 1, 4.5), 0, 7); ctx.fill();
      });
    }
    for (var pi = 0; pi < 4; pi++) {
      var pp = project(cam, -r.wid / 2 - 16 - pi * 7, 250, r.elev + 1.4);
      if (!pp) continue;
      ctx.fillStyle = pi < 2 ? '#ffffff' : '#ff4444';
      ctx.beginPath(); ctx.arc(pp.x, pp.y, NSP.clamp(3.4 * pp.scale, 1.4, 6), 0, 7); ctx.fill();
    }
    // Small terminal + tower beside the strip.
    drawAirfieldBuildings(ctx, cam, night);
  }

  function drawAirfieldBuildings(ctx, cam, night) {
    var base = project(cam, 150, 420, 10);
    if (!base || base.fwd > 4200) return;
    var s = NSP.clamp(120 * base.scale, 4, 92);
    ctx.fillStyle = night > 0.5 ? '#39404c' : '#e8eef2';
    ctx.fillRect(base.x - s * 0.9, base.y - s * 0.34, s * 1.8, s * 0.34);
    ctx.fillStyle = night > 0.5 ? '#232830' : '#c65b39';
    ctx.beginPath();
    ctx.moveTo(base.x - s, base.y - s * 0.34);
    ctx.lineTo(base.x, base.y - s * 0.58);
    ctx.lineTo(base.x + s, base.y - s * 0.34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = night > 0.5 ? 'rgba(255,210,120,0.95)' : 'rgba(70,140,180,0.9)';
    for (var i = 0; i < 6; i++) ctx.fillRect(base.x - s * 0.78 + i * s * 0.27, base.y - s * 0.26, s * 0.16, s * 0.15);
    // Control tower.
    var tx = base.x + s * 1.25;
    ctx.fillStyle = night > 0.5 ? '#2e343e' : '#d7dee4';
    ctx.fillRect(tx - s * 0.09, base.y - s * 0.95, s * 0.18, s * 0.95);
    ctx.fillStyle = night > 0.5 ? 'rgba(255,215,130,0.95)' : 'rgba(60,130,175,0.95)';
    ctx.fillRect(tx - s * 0.17, base.y - s * 1.12, s * 0.34, s * 0.2);
    ctx.fillStyle = '#ff5544';
    ctx.beginPath(); ctx.arc(tx, base.y - s * 1.2, Math.max(1.6, s * 0.035), 0, 7); ctx.fill();
  }

  function drawLighthouse(ctx, S, cam) {
    var L = LIGHTHOUSE, night = (SKIES[S.sky] || SKIES.day).night;
    var base = project(cam, L.x, L.y, 4);
    var top = project(cam, L.x, L.y, L.h);
    if (!base || !top || base.fwd > 7000) return;
    var wdt = NSP.clamp(16 * base.scale, 2, 26);
    for (var i = 0; i < 5; i++) {
      var y0 = NSP.lerp(base.y, top.y, i / 5), y1 = NSP.lerp(base.y, top.y, (i + 1) / 5);
      var ww = wdt * (1 - i * 0.09);
      ctx.fillStyle = i % 2 ? '#e8452c' : '#f6f2e8';
      ctx.fillRect(base.x - ww / 2, y1, ww, y0 - y1);
    }
    ctx.fillStyle = '#26313c';
    ctx.fillRect(top.x - wdt * 0.42, top.y - wdt * 0.5, wdt * 0.84, wdt * 0.5);
    ctx.beginPath();
    ctx.moveTo(top.x - wdt * 0.55, top.y - wdt * 0.5);
    ctx.lineTo(top.x, top.y - wdt * 1.05);
    ctx.lineTo(top.x + wdt * 0.55, top.y - wdt * 0.5);
    ctx.closePath(); ctx.fill();
    // Rotating beam, strongest at dusk and night.
    var beamA = 0.10 + night * 0.30;
    var ang = S.t * 0.7;
    ctx.save();
    ctx.translate(top.x, top.y - wdt * 0.25);
    ctx.rotate(Math.sin(ang) * 0.5);
    var bg = ctx.createLinearGradient(0, 0, 340 * base.scale + 60, 0);
    bg.addColorStop(0, 'rgba(255,240,180,' + beamA + ')');
    bg.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(340 * base.scale + 60, -26 * base.scale - 8);
    ctx.lineTo(340 * base.scale + 60, 26 * base.scale + 8);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#fff2b0';
    ctx.beginPath(); ctx.arc(top.x, top.y - wdt * 0.25, Math.max(2, wdt * 0.2), 0, 7); ctx.fill();
  }

  function drawBoats(ctx, S, cam) {
    BOATS.forEach(function (b, i) {
      var drift = Math.sin(S.t * 0.05 + i * 2.4) * 60;
      var x = b.x + drift, y = b.y + Math.cos(S.t * 0.04 + i) * 40;
      var p = project(cam, x, y, 0);
      if (!p || p.fwd > 6000) return;
      var s = NSP.clamp(64 * p.scale, 2, 54);
      // Wake.
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = Math.max(1, s * 0.05);
      ctx.beginPath(); ctx.moveTo(p.x - s * 1.5, p.y + s * 0.16); ctx.lineTo(p.x, p.y); ctx.stroke();
      // Hull.
      ctx.fillStyle = i % 2 ? '#8a4b2a' : '#31556e';
      ctx.beginPath();
      ctx.moveTo(p.x - s * 0.55, p.y);
      ctx.lineTo(p.x + s * 0.55, p.y);
      ctx.lineTo(p.x + s * 0.36, p.y + s * 0.2);
      ctx.lineTo(p.x - s * 0.36, p.y + s * 0.2);
      ctx.closePath(); ctx.fill();
      if (b.sail) {
        ctx.strokeStyle = '#5a4632'; ctx.lineWidth = Math.max(1, s * 0.045);
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - s * 1.25); ctx.stroke();
        ctx.fillStyle = 'rgba(255,252,240,0.96)';
        ctx.beginPath();
        ctx.moveTo(p.x + s * 0.05, p.y - s * 1.22);
        ctx.lineTo(p.x + s * 0.05, p.y - s * 0.08);
        ctx.lineTo(p.x + s * 0.62, p.y - s * 0.08);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(240,230,205,0.9)';
        ctx.beginPath();
        ctx.moveTo(p.x - s * 0.05, p.y - s * 1.1);
        ctx.lineTo(p.x - s * 0.05, p.y - s * 0.08);
        ctx.lineTo(p.x - s * 0.45, p.y - s * 0.08);
        ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = '#e8e2d2';
        ctx.fillRect(p.x - s * 0.2, p.y - s * 0.34, s * 0.42, s * 0.34);
      }
    });
  }

  /* ---------------- clouds, birds, rain ---------------- */
  function drawClouds(ctx, S, cam) {
    var storm = S.sky === 'storm';
    var night = (SKIES[S.sky] || SKIES.day).night;
    for (var i = 0; i < 26; i++) {
      var a = rnd(i * 53 + 11) * Math.PI * 2;
      var dist = 1400 + rnd(i * 59 + 12) * 6500;
      var alt = 620 + rnd(i * 61 + 13) * (storm ? 420 : 700);
      var x = S.plane.x + Math.sin(a) * dist + ((S.t * 9 + i * 130) % 900);
      var y = S.plane.y + Math.cos(a) * dist;
      var p = project(cam, x, y, alt);
      if (!p || p.y < -80 || p.y > cam.horizon + 30) continue;
      var s = NSP.clamp(430 * p.scale, 18, 210);
      var base = storm ? 'rgba(88,102,112,' : night > 0.5 ? 'rgba(40,58,88,' : 'rgba(255,255,255,';
      for (var k = 0; k < 6; k++) {
        var cx = p.x + (k - 2.5) * s * 0.34;
        var cy = p.y + Math.sin(k * 1.7 + i) * s * 0.07;
        var r = s * (0.30 - Math.abs(k - 2.5) * 0.045);
        ctx.fillStyle = base + (storm ? 0.92 : 0.88) + ')';
        ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.25, r * 0.62, 0, 0, 7); ctx.fill();
      }
      ctx.fillStyle = storm ? 'rgba(60,72,82,0.55)' : night > 0.5 ? 'rgba(24,36,60,0.5)' : 'rgba(196,224,242,0.55)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + s * 0.16, s * 0.95, s * 0.20, 0, 0, 7); ctx.fill();
    }
  }

  function drawBirds(ctx, S, cam) {
    ctx.strokeStyle = 'rgba(24,44,58,0.8)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (var i = 0; i < 14; i++) {
      var a = rnd(i * 67 + 21) * Math.PI * 2 + S.t * 0.012;
      var dist = 700 + rnd(i * 71 + 22) * 2200;
      var p = project(cam, S.plane.x + Math.sin(a) * dist, S.plane.y + Math.cos(a) * dist,
                      240 + rnd(i * 73) * 260);
      if (!p || p.y < 60 || p.y > cam.horizon + 60) continue;
      var s = NSP.clamp(26 * p.scale, 3, 17);
      var flap = Math.sin(S.t * 7 + i * 1.9) * s * 0.45;
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y + flap);
      ctx.quadraticCurveTo(p.x - s * 0.4, p.y - s * 0.3, p.x, p.y);
      ctx.quadraticCurveTo(p.x + s * 0.4, p.y - s * 0.3, p.x + s, p.y + flap);
      ctx.stroke();
    }
  }

  function drawRain(ctx, S) {
    if (S.sky !== 'storm') return;
    ctx.strokeStyle = 'rgba(220,238,248,0.4)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (var i = 0; i < 170; i++) {
      var x = (rnd(i * 83) * (W + 200) + S.t * 260) % (W + 200) - 100;
      var y = (rnd(i * 89) * H + S.t * 980) % H;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 7, y + 22);
    }
    ctx.stroke();
  }

  /* ---------------- target rings ---------------- */
  function drawRings(ctx, S, cam) {
    S.rings.forEach(function (ring, idx) {
      if (ring.done) return;
      var p = project(cam, ring.x, ring.y, ring.alt);
      if (!p) return;
      var r = Math.max(7, ring.r * p.scale);
      var active = idx === S.ringIdx;
      var pulse = 1 + Math.sin(S.t * 3.2) * 0.045;
      // Glow halo.
      var halo = ctx.createRadialGradient(p.x, p.y, r * 0.7, p.x, p.y, r * 1.45);
      halo.addColorStop(0, active ? 'rgba(255,190,60,0.30)' : 'rgba(90,220,255,0.16)');
      halo.addColorStop(1, 'rgba(255,190,60,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.45, 0, 7); ctx.fill();
      // Double ring with tick marks.
      ctx.strokeStyle = active ? '#ffc93c' : 'rgba(110,225,255,0.85)';
      ctx.lineWidth = NSP.clamp(r * 0.11, 2.5, 11);
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r * pulse, r * 0.94 * pulse, 0, 0, 7); ctx.stroke();
      ctx.strokeStyle = active ? 'rgba(255,240,200,0.95)' : 'rgba(220,248,255,0.7)';
      ctx.lineWidth = Math.max(1.4, r * 0.035);
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.86 * pulse, r * 0.81 * pulse, 0, 0, 7); ctx.stroke();
      ctx.strokeStyle = active ? '#ff9d2e' : 'rgba(110,225,255,0.8)';
      ctx.lineWidth = Math.max(1.6, r * 0.05);
      for (var k = 0; k < 8; k++) {
        var a = (k / 8) * Math.PI * 2 + S.t * 0.5;
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * r * 1.02, p.y + Math.sin(a) * r * 0.96);
        ctx.lineTo(p.x + Math.cos(a) * r * 1.16, p.y + Math.sin(a) * r * 1.09);
        ctx.stroke();
      }
      // Centre dot + label with distance.
      ctx.fillStyle = active ? '#ffd76a' : 'rgba(180,240,255,0.9)';
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, r * 0.06), 0, 7); ctx.fill();
      // Label only the active ring: the rest stay as clean glowing
      // gates, so the course reads at a glance.
      if (r > 15 && idx === S.ringIdx) {
        var distM = Math.round(Math.hypot(ring.x - S.plane.x, ring.y - S.plane.y));
        var label = ring.label + '  ' + (distM >= 1000 ? (distM / 1000).toFixed(1) + ' km' : distM + ' m');
        ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
        var tw = ctx.measureText(label).width + 16;
        ctx.fillStyle = active ? 'rgba(84,52,4,0.82)' : 'rgba(6,40,58,0.78)';
        ctx.beginPath(); ctx.roundRect(p.x - tw / 2, p.y - r - 34, tw, 22, 11); ctx.fill();
        ctx.strokeStyle = active ? '#ffc93c' : 'rgba(110,225,255,0.7)';
        ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = '#fff7e0';
        ctx.textAlign = 'center';
        ctx.fillText(label, p.x, p.y - r - 19);
      }
      if (active) S._activeRingScreen = { x: p.x, y: p.y, r: r };
    });
  }

  /* ---------------- full scene ---------------- */
  NSP.drawWorld = function (ctx, S) {
    var cam = makeCamera(S.plane);
    var sky = drawSky(ctx, S, cam);
    drawSea(ctx, S, cam, sky);
    // Far islands first so near ones overlap correctly.
    var sorted = ISLANDS.slice().sort(function (a, b) {
      var da = Math.hypot(a.x - S.plane.x, a.y - S.plane.y);
      var db = Math.hypot(b.x - S.plane.x, b.y - S.plane.y);
      return db - da;
    });
    sorted.forEach(function (isl) { drawIsland(ctx, S, cam, isl); });
    drawBoats(ctx, S, cam);
    drawRunway(ctx, S, cam);
    drawLighthouse(ctx, S, cam);
    drawClouds(ctx, S, cam);
    drawBirds(ctx, S, cam);
    S._activeRingScreen = null;
    drawRings(ctx, S, cam);
    drawRain(ctx, S);
    if (S.sky === 'night' || S.sky === 'dusk') {
      ctx.fillStyle = S.sky === 'night' ? 'rgba(4,10,30,0.16)' : 'rgba(60,30,40,0.08)';
      ctx.fillRect(0, 0, W, H);
    }
    return cam;
  };
})();
