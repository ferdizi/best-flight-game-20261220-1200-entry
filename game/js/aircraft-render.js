/* Nusantara Sky Patrol — aircraft rendering.
   Chase view: a large twin-engine patrol plane drawn from behind and
   slightly above, banking with the flight model, with spinning propellers,
   nav lights, livery stripes and a readable registration.
   Cockpit view: instrument panel with six lit gauges, yoke and throttle. */
(function () {
  'use strict';
  var NSP = window.NSP;
  var W = 1280, H = 800;

  var PAINTS = [
    { name: 'Patrol White', body: '#f4f7f9', shade: '#c9d6de', stripe: '#e8452c', accent: '#14506e', wing: '#e8eef2' },
    { name: 'Sunset Orange', body: '#ffb347', shade: '#e08a2e', stripe: '#7a2d12', accent: '#fff3e0', wing: '#f59a35' },
    { name: 'Ocean Teal', body: '#2ec4b6', shade: '#1d9488', stripe: '#083b4c', accent: '#eafffb', wing: '#25ab9e' },
    { name: 'Midnight', body: '#33415e', shade: '#232e45', stripe: '#ffc93c', accent: '#dbe7ff', wing: '#2b3852' }
  ];
  NSP.PAINTS = PAINTS;

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  }

  /* ---------------- chase-view aircraft ---------------- */
  NSP.drawChasePlane = function (ctx, S) {
    var p = S.plane;
    var paint = PAINTS[S.upgrades.paint % PAINTS.length];
    var bob = Math.sin(S.t * 1.7) * 3;
    var cx = W / 2 + p.bank * 1.1;
    var cy = 556 + bob - p.pitch * 2.2;
    var bankRad = (p.bank * Math.PI) / 180;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(bankRad * 0.82);

    // Soft shadow blob far below (only reads over land/water, still pretty).
    ctx.fillStyle = 'rgba(4,30,44,0.18)';
    ctx.beginPath(); ctx.ellipse(0, 148, 210, 26, 0, 0, 7); ctx.fill();

    var wingSpan = 520, wingY = 6;

    /* Tailplane first (behind fuselage from this angle). */
    ctx.fillStyle = paint.shade;
    ctx.beginPath();
    ctx.moveTo(-118, 58); ctx.lineTo(-30, 44); ctx.lineTo(30, 44); ctx.lineTo(118, 58);
    ctx.lineTo(104, 74); ctx.lineTo(-104, 74);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = paint.stripe;
    ctx.fillRect(-118, 58, 26, 12);
    ctx.fillRect(92, 58, 26, 12);

    /* Main wings with slight dihedral, ailerons and flap lines. */
    [-1, 1].forEach(function (side) {
      var tipX = side * wingSpan / 2, tipY = wingY - 26;
      var g = ctx.createLinearGradient(0, wingY - 30, 0, wingY + 34);
      g.addColorStop(0, paint.wing); g.addColorStop(1, paint.shade);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(side * 34, wingY - 20);
      ctx.lineTo(tipX, tipY);
      ctx.quadraticCurveTo(tipX + side * 14, tipY + 12, tipX - side * 6, tipY + 26);
      ctx.lineTo(side * 40, wingY + 30);
      ctx.closePath(); ctx.fill();
      // Livery stripe along the wing.
      ctx.fillStyle = paint.stripe;
      ctx.beginPath();
      ctx.moveTo(side * 150, wingY - 17);
      ctx.lineTo(side * 196, wingY - 20);
      ctx.lineTo(side * 196, wingY + 24);
      ctx.lineTo(side * 150, wingY + 27);
      ctx.closePath(); ctx.fill();
      // Aileron + flap separation lines.
      ctx.strokeStyle = 'rgba(30,50,66,0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(side * 120, wingY + 22); ctx.lineTo(side * (wingSpan / 2 - 34), tipY + 22);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(side * 196, wingY - 20); ctx.lineTo(side * 196, wingY + 24);
      ctx.stroke();
      // Roundel on each wing.
      var rx = side * 228, ry = wingY - 2;
      ctx.fillStyle = '#e8452c';
      ctx.beginPath(); ctx.ellipse(rx, ry, 17, 10, side * -0.06, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(rx, ry, 10.5, 6, side * -0.06, 0, 7); ctx.fill();
      // Wingtip nav light: red port, green starboard, with glow.
      var light = side < 0 ? '#ff3b30' : '#2ee66b';
      var lg = ctx.createRadialGradient(tipX, tipY + 10, 1, tipX, tipY + 10, 26);
      lg.addColorStop(0, light); lg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(tipX, tipY + 10, 26, 0, 7); ctx.fill();
      ctx.fillStyle = light;
      ctx.beginPath(); ctx.arc(tipX, tipY + 10, 5, 0, 7); ctx.fill();
    });

    /* Engine nacelles + propeller blur discs. */
    [-1, 1].forEach(function (side) {
      var ex = side * 138, ey = wingY + 4;
      // Prop blur disc (translucent) with two faint blade arcs.
      var spin = S.t * 40 + (side > 0 ? 1.4 : 0);
      ctx.fillStyle = 'rgba(220,235,245,0.20)';
      ctx.beginPath(); ctx.ellipse(ex, ey - 6, 17, 62, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(240,248,255,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(ex, ey - 6, 17, 62, 0, spin % 3.14, (spin % 3.14) + 2.2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(ex, ey - 6, 17, 62, 0, (spin % 3.14) + 3.14, (spin % 3.14) + 5.3); ctx.stroke();
      // Nacelle body.
      var ng = ctx.createLinearGradient(ex - 24, 0, ex + 24, 0);
      ng.addColorStop(0, paint.shade); ng.addColorStop(0.5, paint.body); ng.addColorStop(1, paint.shade);
      ctx.fillStyle = ng;
      rr(ctx, ex - 23, ey - 26, 46, 78, 20); ctx.fill();
      ctx.fillStyle = paint.accent;
      rr(ctx, ex - 23, ey + 26, 46, 12, 6); ctx.fill();
      // Spinner + exhausts.
      ctx.fillStyle = paint.stripe;
      ctx.beginPath(); ctx.ellipse(ex, ey - 28, 9, 13, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(40,44,50,0.85)';
      ctx.fillRect(ex - 17, ey + 40, 8, 12);
      ctx.fillRect(ex + 9, ey + 40, 8, 12);
      // Gear leg when down.
      if (p.gear > 0.05) {
        var drop = 34 * p.gear;
        ctx.strokeStyle = '#39434e'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(ex, ey + 48); ctx.lineTo(ex, ey + 48 + drop); ctx.stroke();
        ctx.fillStyle = '#1c222a';
        ctx.beginPath(); ctx.ellipse(ex, ey + 56 + drop, 11, 15, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#8fa3b3';
        ctx.beginPath(); ctx.arc(ex, ey + 56 + drop, 4.5, 0, 7); ctx.fill();
      }
    });

    /* Fuselage: tapered body seen from behind-above. */
    var fg = ctx.createLinearGradient(-52, 0, 52, 0);
    fg.addColorStop(0, paint.shade); fg.addColorStop(0.42, paint.body);
    fg.addColorStop(0.62, paint.body); fg.addColorStop(1, paint.shade);
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(0, -118);                       // nose top
    ctx.bezierCurveTo(40, -112, 54, -70, 54, -18);
    ctx.bezierCurveTo(54, 34, 40, 74, 24, 96); // tapering to tail cone
    ctx.lineTo(-24, 96);
    ctx.bezierCurveTo(-40, 74, -54, 34, -54, -18);
    ctx.bezierCurveTo(-54, -70, -40, -112, 0, -118);
    ctx.closePath(); ctx.fill();

    // Cheatline stripes running down the fuselage sides.
    ctx.fillStyle = paint.stripe;
    [-1, 1].forEach(function (side) {
      ctx.beginPath();
      ctx.moveTo(side * 50, -44);
      ctx.bezierCurveTo(side * 53, 6, side * 44, 52, side * 27, 88);
      ctx.lineTo(side * 19, 88);
      ctx.bezierCurveTo(side * 34, 48, side * 42, 2, side * 40, -44);
      ctx.closePath(); ctx.fill();
    });

    /* Canopy with sky reflection and two pilot helmets. */
    var cg = ctx.createLinearGradient(0, -104, 0, -34);
    cg.addColorStop(0, '#bfe9ff'); cg.addColorStop(0.55, '#4d93bd'); cg.addColorStop(1, '#27587c');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(0, -106);
    ctx.bezierCurveTo(30, -102, 40, -76, 38, -48);
    ctx.bezierCurveTo(36, -34, 22, -28, 0, -28);
    ctx.bezierCurveTo(-22, -28, -36, -34, -38, -48);
    ctx.bezierCurveTo(-40, -76, -30, -102, 0, -106);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,44,62,0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
    // Canopy frame bars.
    ctx.beginPath(); ctx.moveTo(0, -106); ctx.lineTo(0, -30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-38, -62); ctx.quadraticCurveTo(0, -52, 38, -62); ctx.stroke();
    // Helmets.
    [-15, 15].forEach(function (hx, i) {
      ctx.fillStyle = i ? '#f2f5f7' : '#ffc93c';
      ctx.beginPath(); ctx.arc(hx, -58, 10.5, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(20,40,58,0.85)';
      ctx.beginPath(); ctx.ellipse(hx, -61, 8, 5, 0, Math.PI, 7); ctx.fill();
    });
    // Sun glint.
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(-16, -84, 7, 17, 0.35, 0, 7); ctx.fill();

    // Cabin windows row.
    ctx.fillStyle = 'rgba(38,84,112,0.92)';
    for (var wi = 0; wi < 4; wi++) {
      [-1, 1].forEach(function (side) {
        rr(ctx, side * 44 - 5, -16 + wi * 17, 10, 11, 4); ctx.fill();
      });
    }

    /* Vertical fin with flag colours + registration. */
    ctx.fillStyle = paint.accent;
    ctx.beginPath();
    ctx.moveTo(-7, 96);
    ctx.bezierCurveTo(-8, 40, -6, 6, 0, -14);
    ctx.bezierCurveTo(6, 6, 8, 40, 7, 96);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8452c';
    ctx.beginPath();
    ctx.moveTo(-6.4, 30); ctx.lineTo(6.4, 30); ctx.lineTo(7, 58); ctx.lineTo(-7, 58);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-7, 58, 14, 14);
    // Rudder hinge line + beacon.
    ctx.strokeStyle = 'rgba(10,30,46,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 92); ctx.stroke();
    var beaconOn = (S.t % 1.1) < 0.14;
    if (beaconOn) {
      var bg2 = ctx.createRadialGradient(0, 20, 1, 0, 20, 30);
      bg2.addColorStop(0, 'rgba(255,60,50,0.95)'); bg2.addColorStop(1, 'rgba(255,60,50,0)');
      ctx.fillStyle = bg2;
      ctx.beginPath(); ctx.arc(0, 20, 30, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath(); ctx.arc(0, 20, 4, 0, 7); ctx.fill();

    // Registration split either side of the fin on the rear fuselage.
    ctx.fillStyle = paint.accent;
    ctx.font = '800 15px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PK-', -28, 46);
    ctx.fillText('NSP', 28, 46);
    ctx.font = '800 10px Arial, sans-serif';
    ctx.fillStyle = 'rgba(20,60,84,0.85)';
    ctx.fillText('SKY', -28, 20);
    ctx.fillText('PATROL', 30, 20);

    // Nose gear.
    if (p.gear > 0.05) {
      var nd = 30 * p.gear;
      ctx.strokeStyle = '#39434e'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, -96); ctx.lineTo(0, -96 + nd + 26); ctx.stroke();
      ctx.fillStyle = '#1c222a';
      ctx.beginPath(); ctx.ellipse(0, -64 + nd, 8, 12, 0, 0, 7); ctx.fill();
    }

    ctx.restore();
  };

  /* ---------------- cockpit ---------------- */
  function gauge(ctx, x, y, r, label, valueText, frac, colour) {
    ctx.fillStyle = '#10161f';
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#3d4c5e'; ctx.lineWidth = 3; ctx.stroke();
    // Tick ring.
    ctx.strokeStyle = 'rgba(210,230,245,0.75)';
    for (var i = 0; i <= 10; i++) {
      var a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (r - 7), y + Math.sin(a) * (r - 7));
      ctx.lineTo(x + Math.cos(a) * (r - 13), y + Math.sin(a) * (r - 13));
      ctx.stroke();
    }
    // Needle.
    var na = Math.PI * 0.75 + NSP.clamp(frac, 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = colour; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(na) * r * 0.18, y - Math.sin(na) * r * 0.18);
    ctx.lineTo(x + Math.cos(na) * (r - 15), y + Math.sin(na) * (r - 15));
    ctx.stroke();
    ctx.fillStyle = '#d7e6f2';
    ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill();
    ctx.font = '700 10px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(190,215,235,0.9)';
    ctx.fillText(label, x, y + r * 0.52);
    ctx.font = '800 13px "Consolas", monospace';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(valueText, x, y + r * 0.78);
  }

  function artificialHorizon(ctx, x, y, r, S) {
    var p = S.plane;
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
    ctx.translate(x, y);
    ctx.rotate((-p.bank * Math.PI) / 180);
    var pitchPx = p.pitch * 2.4;
    ctx.fillStyle = '#3d8fc4';
    ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
    ctx.fillStyle = '#7a5a34';
    ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-r * 1.6, pitchPx); ctx.lineTo(r * 1.6, pitchPx); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6;
    [-20, -10, 10, 20].forEach(function (deg) {
      var yy = pitchPx - deg * 2.4;
      var half = Math.abs(deg) === 10 ? r * 0.42 : r * 0.26;
      ctx.beginPath(); ctx.moveTo(-half, yy); ctx.lineTo(half, yy); ctx.stroke();
    });
    ctx.restore();
    // Fixed aircraft symbol + bezel.
    ctx.strokeStyle = '#ffc93c'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.62, y); ctx.lineTo(x - r * 0.18, y); ctx.lineTo(x - r * 0.18, y + 7);
    ctx.moveTo(x + r * 0.62, y); ctx.lineTo(x + r * 0.18, y); ctx.lineTo(x + r * 0.18, y + 7);
    ctx.stroke();
    ctx.fillStyle = '#ffc93c';
    ctx.beginPath(); ctx.arc(x, y, 3.6, 0, 7); ctx.fill();
    ctx.strokeStyle = '#3d4c5e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
    ctx.font = '700 10px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(190,215,235,0.9)';
    ctx.fillText('ATTITUDE', x, y + r + 14);
  }

  NSP.drawCockpit = function (ctx, S) {
    var p = S.plane;
    // Windscreen pillars + glareshield.
    ctx.fillStyle = '#141b26';
    ctx.beginPath();
    ctx.moveTo(238, H); ctx.lineTo(330, 372); ctx.lineTo(392, 372); ctx.lineTo(360, H);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(W - 238, H); ctx.lineTo(W - 330, 372); ctx.lineTo(W - 392, 372); ctx.lineTo(W - 360, H);
    ctx.closePath(); ctx.fill();
    // Nose cowl visible through the windscreen.
    var paint = PAINTS[S.upgrades.paint % PAINTS.length];
    ctx.fillStyle = paint.shade;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 128, 452);
    ctx.quadraticCurveTo(W / 2, 408, W / 2 + 128, 452);
    ctx.lineTo(W / 2 + 96, 486); ctx.lineTo(W / 2 - 96, 486);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = paint.stripe;
    ctx.fillRect(W / 2 - 110, 448, 220, 7);

    // Main panel.
    var pg = ctx.createLinearGradient(0, 452, 0, H);
    pg.addColorStop(0, '#232f3e'); pg.addColorStop(0.14, '#1a2431'); pg.addColorStop(1, '#10161f');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(252, H); ctx.lineTo(300, 452);
    ctx.quadraticCurveTo(W / 2, 424, W - 300, 452);
    ctx.lineTo(W - 252, H);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(130,180,220,0.35)'; ctx.lineWidth = 2; ctx.stroke();

    // Six-pack gauges.
    var gy1 = 540, gy2 = 656, r = 52;
    gauge(ctx, 442, gy1, r, 'AIRSPEED KT', String(Math.round(p.spd)), p.spd / 220, '#7fe3ff');
    artificialHorizon(ctx, 566, gy1, r, S);
    gauge(ctx, 690, gy1, r, 'ALTITUDE FT', String(Math.round(p.alt * 3.281)), (p.alt * 3.281 % 1000) / 1000, '#ffe9a8');
    gauge(ctx, 442, gy2, r - 6, 'HEADING', String(Math.round(NSP.wrapDeg(p.hdg))).padStart(3, '0') + '°', NSP.wrapDeg(p.hdg) / 360, '#a8ffb0');
    gauge(ctx, 566, gy2, r - 6, 'VERT SPEED', (p.vs >= 0 ? '+' : '') + Math.round(p.vs), 0.5 + p.vs / 4000, '#ffb37a');
    gauge(ctx, 690, gy2, r - 6, 'FUEL', Math.round(p.fuel) + '%', p.fuel / 100, p.fuel < 22 ? '#ff6b5e' : '#ffd76a');

    // Annunciator lights row.
    var lights = [
      ['GEAR', p.gear > 0.95, '#2ee66b'], ['FLAPS', p.flaps > 0, '#7fe3ff'],
      ['STALL', S.stall, '#ff3b30'], ['FUEL LO', p.fuel < 22, '#ffb02e'],
      ['RING', true, '#ffc93c']
    ];
    lights.forEach(function (L, i) {
      var x = 796 + (i % 3) * 74, y = 500 + Math.floor(i / 3) * 44;
      ctx.fillStyle = L[1] ? L[2] : 'rgba(70,86,104,0.55)';
      rr(ctx, x, y, 64, 32, 6); ctx.fill();
      ctx.font = '800 11px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = L[1] ? '#10202e' : 'rgba(200,220,238,0.55)';
      ctx.fillText(L[0], x + 32, y + 20);
    });

    // Throttle quadrant.
    ctx.fillStyle = '#0d131c';
    rr(ctx, 796, 606, 212, 88, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(130,180,220,0.3)'; ctx.stroke();
    ctx.font = '700 10px Arial, sans-serif';
    ctx.fillStyle = 'rgba(190,215,235,0.9)';
    ctx.textAlign = 'left';
    ctx.fillText('THROTTLE', 810, 626);
    ctx.fillStyle = '#26313f';
    rr(ctx, 810, 636, 184, 16, 8); ctx.fill();
    ctx.fillStyle = '#ffc93c';
    rr(ctx, 810, 636, 184 * p.throttle, 16, 8); ctx.fill();
    ctx.fillStyle = '#f4f7f9';
    var knobX = 810 + 184 * p.throttle;
    rr(ctx, knobX - 7, 628, 14, 32, 5); ctx.fill();
    ctx.font = '800 13px "Consolas", monospace';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(Math.round(p.throttle * 100) + '%  N1', 810, 682);

    // Yoke in front of the pilot.
    ctx.save();
    ctx.translate(348, 682);
    ctx.rotate((p.bank * Math.PI) / 180 * 0.7);
    ctx.strokeStyle = '#0b0f16'; ctx.lineWidth = 12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, 38, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
    ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, 52); ctx.stroke();
    ctx.fillStyle = '#1c2634';
    rr(ctx, -24, -8, 48, 26, 8); ctx.fill();
    ctx.font = '800 10px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffc93c';
    ctx.fillText('NSP', 0, 9);
    ctx.restore();

    // Lower panel: landing checklist, radio stack, breaker row.
    ctx.fillStyle = '#f3ead2';
    rr(ctx, 420, 700, 196, 82, 6); ctx.fill();
    ctx.fillStyle = '#5a4a22';
    ctx.font = '800 11px Arial, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('LANDING CHECK', 434, 720);
    ctx.font = '600 11.5px Arial, sans-serif';
    var checks = [
      ['Gear', p.gear > 0.95], ['Flaps ' + p.flaps, p.flaps > 0],
      ['PAPI in sight', S.allRingsDone || S.ringIdx >= 3]
    ];
    checks.forEach(function (item, i) {
      var cy2 = 738 + i * 16;
      ctx.strokeStyle = item[1] ? '#2e7d32' : '#9a8a5a'; ctx.lineWidth = 1.6;
      ctx.strokeRect(434, cy2 - 10, 11, 11);
      if (item[1]) {
        ctx.beginPath();
        ctx.moveTo(436, cy2 - 4); ctx.lineTo(439, cy2 - 1); ctx.lineTo(444, cy2 - 9);
        ctx.stroke();
      }
      ctx.fillStyle = '#4a3d1e';
      ctx.fillText(item[0], 452, cy2);
    });
    ctx.fillStyle = '#0d141d';
    rr(ctx, 648, 700, 210, 82, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(130,180,220,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.font = '800 10.5px Arial, sans-serif';
    ctx.fillStyle = '#7fe3ff';
    ctx.fillText('RADIO STACK', 664, 720);
    ctx.font = '800 15px "Consolas", monospace';
    ctx.fillStyle = '#a8ffb0';
    ctx.fillText('118.10  TOWER', 664, 744);
    ctx.fillStyle = '#ffc93c';
    ctx.fillText('121.50  GUARD', 664, 768);
    for (var b = 0; b < 8; b++) {
      ctx.fillStyle = b === 5 ? '#e8452c' : '#2c3a4a';
      ctx.beginPath(); ctx.arc(884 + b * 17, 760, 5, 0, 7); ctx.fill();
    }
    ctx.font = '700 9.5px Arial, sans-serif';
    ctx.fillStyle = 'rgba(190,218,238,0.7)';
    ctx.fillText('BREAKERS', 884, 738);

    // Compass card on the glareshield.
    ctx.fillStyle = '#10161f';
    rr(ctx, W / 2 - 46, 438, 92, 30, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(130,180,220,0.4)'; ctx.stroke();
    ctx.font = '800 17px "Consolas", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#a8ffb0';
    ctx.fillText(String(Math.round(NSP.wrapDeg(p.hdg))).padStart(3, '0') + '°', W / 2, 460);
  };
})();
