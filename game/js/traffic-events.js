/* Nusantara Sky Patrol — living airspace: a formation wingman on your
   starboard side, crossing traffic to watch for, a rescue helicopter
   holding over Pulau Karang, and supply crates drifting down under
   parachutes. Traffic is deterministic from the sortie clock, so the
   screenshot scenes and every replay see the same sky, and getting
   close without touching earns a near-miss bonus. */
(function () {
  'use strict';
  var NSP = window.NSP;

  /* Every other aircraft in the archipelago right now. Positions are
     pure functions of S.t: no state to save, no drift between loads. */
  NSP.trafficAt = function (S) {
    var t = S.t;
    // Inter-island cargo twin crossing the strait eastbound, low and slow.
    var cargoX = -855 + ((t * 48) % 5200);
    // Seaplane flying a lazy circuit around the fishing village.
    var seaA = 0.62 + t * 0.045;
    // Rescue helicopter hovering over the reef, nose into the wind.
    var heliBob = Math.sin(t * 1.9) * 3.5;
    return [
      { name: 'CARGO TWIN', kind: 'plane', x: cargoX, y: -700 + Math.sin(t * 0.11) * 60,
        alt: 395, hdg: 90, paint: '#ffb347', stripe: '#7a2d12' },
      { name: 'SEAPLANE', kind: 'plane', x: 3400 + Math.cos(seaA) * 750,
        y: -1300 + Math.sin(seaA) * 750, alt: 190, hdg: NSP.wrapDeg(90 - seaA * 57.3),
        paint: '#2ec4b6', stripe: '#083b4c' },
      { name: 'RESCUE HELI', kind: 'heli', x: -3250 + Math.sin(t * 0.23) * 45,
        y: -820 + Math.cos(t * 0.19) * 45, alt: 138 + heliBob, hdg: 250,
        paint: '#ff8a5e', stripe: '#8a2d12' }
    ];
  };

  /* Your wingman, Sky Patrol 2, holding formation off the right wing.
     The offset lives in the player's own frame, so he banks, climbs
     and turns with you and only wanders a little, like a real pilot. */
  NSP.wingmanAt = function (S) {
    var p = S.plane;
    var rad = (p.hdg * Math.PI) / 180;
    var fwd = 345 + Math.sin(S.t * 0.7) * 14;
    var right = 96 + Math.sin(S.t * 0.53 + 1.7) * 9;
    return {
      name: 'SKY PATROL 2', kind: 'plane',
      x: p.x + Math.sin(rad) * fwd + Math.cos(rad) * right,
      y: p.y + Math.cos(rad) * fwd - Math.sin(rad) * right,
      alt: p.alt - 7 + Math.sin(S.t * 1.3) * 2.5,
      hdg: p.hdg, bank: p.bank, paint: '#f4f7f9', stripe: '#14506e'
    };
  };

  /* Supply crate under a parachute, dropped over the home island's
     east beach on a slow loop: canopy opens high, crate swings gently,
     then a fresh drop starts. Watching one land is its own minigame. */
  NSP.cargoDropAt = function (S) {
    var cycle = (S.t % 30) / 30;
    return {
      x: 620 + Math.sin(S.t * 0.9) * 26 + cycle * 130,
      y: -760 + cycle * 90,
      alt: 430 - cycle * 392,
      swing: Math.sin(S.t * 1.6) * 0.16,
      landed: cycle > 0.97
    };
  };

  function distTo(S, o) {
    return Math.hypot(o.x - S.plane.x, o.y - S.plane.y);
  }

  /* Nearest traffic, for the systems panel and the minimap. */
  NSP.trafficSummary = function (S) {
    var best = null;
    NSP.trafficAt(S).forEach(function (o) {
      var d = distTo(S, o);
      if (!best || d < best.dist) best = { name: o.name, dist: d, altGap: o.alt - S.plane.alt };
    });
    return best;
  };

  /* Proximity watch: a warning when traffic gets close at your level,
     and a one-off bonus for a clean near miss. No mid-air crashes:
     the patrol looks after its own. */
  NSP.stepTraffic = function (S, dt) {
    S._trafficSeen = S._trafficSeen || {};
    S.trafficAlert = null;
    NSP.trafficAt(S).forEach(function (o) {
      var d = distTo(S, o);
      var level = Math.abs(o.alt - S.plane.alt) < 65;
      if (level && d < 460) S.trafficAlert = o.name + ' ' + Math.round(d) + ' m';
      if (level && d < 185 && !S._trafficSeen[o.name]) {
        S._trafficSeen[o.name] = true;
        S.trafficBonus = (S.trafficBonus || 0) + 1;
        S.score += 40;
        S.flash = 'NEAR MISS — ' + o.name + '  +40';
        S.flashUntil = S.t + 2.6;
        S.radio = ['Tower: traffic passing close, Sky Patrol 1.'].concat(S.radio).slice(0, 3);
      }
      if (d > 1400) delete S._trafficSeen[o.name];
    });
  };

  /* ---- drawing ---- */
  function chip(ctx, x, y, label, colour) {
    ctx.font = '800 10.5px "Segoe UI", Arial, sans-serif';
    var tw = ctx.measureText(label).width + 14;
    ctx.fillStyle = 'rgba(6,32,48,0.78)';
    ctx.beginPath(); ctx.roundRect(x - tw / 2, y - 10, tw, 19, 9); ctx.fill();
    ctx.strokeStyle = colour; ctx.lineWidth = 1.1; ctx.stroke();
    ctx.fillStyle = '#eaf6ff'; ctx.textAlign = 'center';
    ctx.fillText(label, x, y + 3.5);
  }

  /* A small twin from behind: wings, tail, prop blur, nav lights.
     Sized by projection scale so it shrinks honestly with distance. */
  function drawMiniPlane(ctx, S, p, o) {
    var s = NSP.clamp(p.scale * 1.25, 0.32, 1.7);
    var bank = ((o.bank || 0) * Math.PI) / 180;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(bank * 0.8);
    ctx.scale(s, s);
    // Wingtip vapour trails streaming back and down.
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    [-1, 1].forEach(function (side) {
      ctx.beginPath();
      ctx.moveTo(side * 30, 0);
      ctx.quadraticCurveTo(side * 34, 12, side * 30, 30);
      ctx.stroke();
    });
    // Main wing and tailplane.
    ctx.fillStyle = o.paint;
    ctx.beginPath();
    ctx.moveTo(-31, -2); ctx.lineTo(31, -2); ctx.lineTo(27, 5); ctx.lineTo(-27, 5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = o.stripe;
    ctx.fillRect(-31, -2, 8, 6); ctx.fillRect(23, -2, 8, 6);
    ctx.beginPath();
    ctx.moveTo(-13, 13); ctx.lineTo(13, 13); ctx.lineTo(10, 18); ctx.lineTo(-10, 18);
    ctx.closePath(); ctx.fill();
    // Fuselage, canopy and fin.
    var g = ctx.createLinearGradient(0, -14, 0, 18);
    g.addColorStop(0, o.paint); g.addColorStop(1, o.stripe);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 2, 6.5, 15, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(20,60,90,0.9)';
    ctx.beginPath(); ctx.ellipse(0, -6, 4.2, 6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = o.stripe;
    ctx.beginPath();
    ctx.moveTo(-1.6, 8); ctx.lineTo(1.6, 8); ctx.lineTo(1.2, 19); ctx.lineTo(-1.2, 19);
    ctx.closePath(); ctx.fill();
    // Engines with spinning prop blur discs.
    [-15, 15].forEach(function (ex) {
      ctx.fillStyle = 'rgba(230,240,248,0.35)';
      ctx.beginPath(); ctx.ellipse(ex, 0, 3.4, 8.5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = o.stripe;
      ctx.beginPath(); ctx.ellipse(ex, 1, 3, 6, 0, 0, 7); ctx.fill();
    });
    // Nav lights: red left, green right, strobe on the tail.
    ctx.fillStyle = '#ff4a3c';
    ctx.beginPath(); ctx.arc(-31, 1, 1.9, 0, 7); ctx.fill();
    ctx.fillStyle = '#2ee66b';
    ctx.beginPath(); ctx.arc(31, 1, 1.9, 0, 7); ctx.fill();
    if (Math.floor(S.t * 1.6) % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath(); ctx.arc(0, 18, 2.1, 0, 7); ctx.fill();
    }
    ctx.restore();
    return s;
  }

  function drawHeli(ctx, S, p, o) {
    var s = NSP.clamp(p.scale * 1.25, 0.32, 1.6);
    var dark = S.sky === 'night' || S.sky === 'dusk';
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(s, s);
    if (dark) { // searchlight cone sweeping the reef below
      var sweep = Math.sin(S.t * 0.8) * 16;
      var beam = ctx.createLinearGradient(0, 4, sweep, 62);
      beam.addColorStop(0, 'rgba(255,246,200,0.5)');
      beam.addColorStop(1, 'rgba(255,246,200,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(-2, 4); ctx.lineTo(2, 4);
      ctx.lineTo(sweep + 15, 62); ctx.lineTo(sweep - 15, 62);
      ctx.closePath(); ctx.fill();
    }
    // Rotor blur, body, tail boom and skids.
    ctx.strokeStyle = 'rgba(240,248,255,0.55)';
    ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-24, -9); ctx.lineTo(24, -9); ctx.stroke();
    ctx.fillStyle = o.paint;
    ctx.beginPath(); ctx.ellipse(0, 0, 10, 7.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(20,60,90,0.9)';
    ctx.beginPath(); ctx.ellipse(-4, -1, 5, 4.6, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = o.stripe; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(8, -1); ctx.lineTo(26, -5); ctx.stroke();
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-8, 10); ctx.lineTo(8, 10);
    ctx.moveTo(-5, 6); ctx.lineTo(-6, 10);
    ctx.moveTo(5, 6); ctx.lineTo(6, 10);
    ctx.stroke();
    if (Math.floor(S.t * 2.2) % 2 === 0) {
      ctx.fillStyle = '#ff4a3c';
      ctx.beginPath(); ctx.arc(0, -8, 2.2, 0, 7); ctx.fill();
    }
    ctx.restore();
    return s;
  }

  function drawCargoDrop(ctx, S, cam) {
    var drop = NSP.cargoDropAt(S);
    var p = NSP.project(cam, drop.x, drop.y, drop.alt);
    if (!p || p.x < 240 || p.x > 1040 || p.y < 90 || p.y > 640) return;
    var s = NSP.clamp(p.scale * 1.5, 0.4, 1.6);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(drop.swing);
    ctx.scale(s, s);
    // Striped canopy, rigging lines and the crate swinging beneath.
    for (var i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#f4f7f9' : '#e8452c';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 17, Math.PI + (i * Math.PI) / 5, Math.PI + ((i + 1) * Math.PI) / 5);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(30,50,66,0.75)';
    ctx.lineWidth = 1.1;
    [-15, -6, 6, 15].forEach(function (lx) {
      ctx.beginPath(); ctx.moveTo(lx, -3); ctx.lineTo(lx * 0.32, 15); ctx.stroke();
    });
    ctx.fillStyle = '#8a6a3c';
    ctx.fillRect(-6, 15, 12, 10);
    ctx.strokeStyle = '#5e4726'; ctx.lineWidth = 1.4;
    ctx.strokeRect(-6, 15, 12, 10);
    ctx.beginPath();
    ctx.moveTo(-6, 15); ctx.lineTo(6, 25);
    ctx.moveTo(6, 15); ctx.lineTo(-6, 25);
    ctx.stroke();
    ctx.restore();
    if (p.fwd < 1700) chip(ctx, p.x, p.y - 17 * s - 14, 'SUPPLY DROP', '#ffb37a');
  }

  /* Drawn over the world, under the HUD panels: wingman first (he is
     closest), then traffic far to near so overlaps read correctly. */
  NSP.drawTraffic = function (ctx, S) {
    if (S.mode === 'hangar' || S.mode === 'debrief') return;
    var cam = NSP.makeCamera(S.plane);
    var actors = NSP.trafficAt(S).map(function (o) {
      return { o: o, p: NSP.project(cam, o.x, o.y, o.alt), d: distTo(S, o) };
    }).filter(function (a) { return a.p; })
      .sort(function (a, b) { return b.d - a.d; });
    actors.forEach(function (a) {
      if (a.p.x < 210 || a.p.x > 1070 || a.p.y < 70 || a.p.y > 660) return;
      var s = a.o.kind === 'heli' ? drawHeli(ctx, S, a.p, a.o)
                                  : drawMiniPlane(ctx, S, a.p, a.o);
      if (a.d < 2900) {
        chip(ctx, a.p.x, a.p.y + 24 * s + 14,
             a.o.name + '  ' + (a.d / 1000).toFixed(1) + ' km',
             a.o.kind === 'heli' ? '#ff8a5e' : '#7fe3ff');
      }
    });
    drawCargoDrop(ctx, S, cam);
    if (S.cam === 'chase') {
      var w = NSP.wingmanAt(S);
      var wp = NSP.project(cam, w.x, w.y, w.alt);
      if (wp) {
        var ws = drawMiniPlane(ctx, S, wp, w);
        chip(ctx, wp.x, wp.y - 20 * ws - 14, 'SKY PATROL 2 · WINGMAN', '#ffc93c');
      }
    }
    // Traffic alert strip under the flash banner.
    if (S.trafficAlert && S.mode === 'fly') {
      chip(ctx, 640, 216, '⚠ TRAFFIC — ' + S.trafficAlert, '#ff8a5e');
    }
  };
})();
