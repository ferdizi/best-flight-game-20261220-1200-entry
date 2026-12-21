/* Nusantara Sky Patrol — HUD and instrument overlays.
   Top bar, compass tape, mission checklist, systems / field-notes panel,
   big flight readouts, fuel and hull bars, configuration indicators,
   minimap, target callout, warnings, hangar and debrief overlays.
   Everything is drawn on the game canvas so screenshots carry the full UI. */
(function () {
  'use strict';
  var NSP = window.NSP;
  var W = 1280, H = 800;
  var INK = '#eaf6ff', DIM = 'rgba(190,218,238,0.78)', AMBER = '#ffc93c', CYAN = '#7fe3ff';

  function panel(ctx, x, y, w, h, alpha) {
    ctx.fillStyle = 'rgba(7,26,40,' + (alpha || 0.72) + ')';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(127,227,255,0.38)';
    ctx.lineWidth = 1.4; ctx.stroke();
  }
  function text(ctx, str, x, y, font, colour, align) {
    ctx.font = font; ctx.fillStyle = colour; ctx.textAlign = align || 'left';
    ctx.fillText(str, x, y);
  }
  function bar(ctx, x, y, w, h, frac, colour) {
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
    ctx.fillStyle = colour;
    var fw = Math.max(h, w * NSP.clamp(frac, 0, 1));
    ctx.beginPath(); ctx.roundRect(x, y, fw, h, h / 2); ctx.fill();
  }

  /* ---------------- top bar + compass ---------------- */
  function drawTopBar(ctx, S) {
    ctx.fillStyle = 'rgba(5,22,36,0.86)';
    ctx.fillRect(0, 0, W, 46);
    ctx.fillStyle = AMBER;
    ctx.fillRect(0, 46, W, 2.5);
    // Winged badge.
    ctx.save();
    ctx.translate(34, 23);
    ctx.fillStyle = '#e8452c';
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); ctx.fill();
    ctx.fillStyle = '#14506e';
    ctx.beginPath();
    ctx.moveTo(-17, 2); ctx.lineTo(0, -3); ctx.lineTo(17, 2); ctx.lineTo(0, 6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    text(ctx, 'NUSANTARA SKY PATROL', 58, 29, '800 19px "Segoe UI", Arial, sans-serif', INK);
    text(ctx, S.sortie.name.toUpperCase(), 352, 29, '700 14px "Segoe UI", Arial, sans-serif', CYAN);
    var rank = NSP.rankFor(S.doneCount);
    var clock = { dawn: '05:48', day: '10:24', dusk: '17:56', night: '21:12', storm: '15:37' }[S.sky] || '10:24';
    text(ctx, rank.title + '  ·  ' + clock + ' WIB', 640, 29, '600 13.5px "Segoe UI", Arial, sans-serif', DIM, 'center');
    text(ctx, 'SCORE ' + S.score, 1012, 29, '800 16px "Consolas", monospace', INK, 'right');
    // Coin purse.
    ctx.fillStyle = AMBER;
    ctx.beginPath(); ctx.arc(1044, 22, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#8a5a00';
    ctx.font = '800 12px Arial, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('C', 1044, 26);
    text(ctx, String(S.coins), 1062, 29, '800 16px "Consolas", monospace', '#ffe9a8');
    text(ctx, 'HULL ' + Math.round(S.plane.hull) + '%', 1258, 29, '700 13px "Consolas", monospace',
         S.plane.hull < 40 ? '#ff8a7a' : DIM, 'right');
  }

  function drawCompass(ctx, S) {
    var cx = W / 2, y = 58, w = 430, h = 34;
    panel(ctx, cx - w / 2, y, w, h, 0.62);
    ctx.save();
    ctx.beginPath(); ctx.roundRect(cx - w / 2 + 4, y + 3, w - 8, h - 6, 8); ctx.clip();
    var pxPerDeg = 3.4;
    for (var d = -70; d <= 70; d += 5) {
      var hdg = NSP.wrapDeg(Math.round((S.plane.hdg + d) / 5) * 5);
      var off = NSP.angDiff(hdg, S.plane.hdg);
      var x = cx + off * pxPerDeg;
      var major = hdg % 30 === 0;
      ctx.strokeStyle = major ? INK : 'rgba(190,218,238,0.55)';
      ctx.lineWidth = major ? 2 : 1.2;
      ctx.beginPath(); ctx.moveTo(x, y + h - 6); ctx.lineTo(x, y + h - (major ? 16 : 11)); ctx.stroke();
      if (major) {
        var label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[hdg] || String(hdg / 10).padStart(2, '0');
        text(ctx, label, x, y + 17, '800 13px "Segoe UI", Arial, sans-serif',
             label.length === 1 ? AMBER : INK, 'center');
      }
    }
    // Target bug on the tape.
    var info = NSP.targetInfo(S);
    if (Math.abs(info.rel) < 62) {
      var bx = cx + info.rel * pxPerDeg;
      ctx.fillStyle = AMBER;
      ctx.beginPath();
      ctx.moveTo(bx, y + h - 3); ctx.lineTo(bx - 6, y + h - 13); ctx.lineTo(bx + 6, y + h - 13);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // Centre caret + digital heading.
    ctx.fillStyle = AMBER;
    ctx.beginPath();
    ctx.moveTo(cx, y + h + 2); ctx.lineTo(cx - 7, y + h - 8); ctx.lineTo(cx + 7, y + h - 8);
    ctx.closePath(); ctx.fill();
    text(ctx, String(Math.round(NSP.wrapDeg(S.plane.hdg))).padStart(3, '0') + '°',
         cx, y + h + 22, '800 15px "Consolas", monospace', '#ffe9a8', 'center');
  }

  /* ---------------- side panels ---------------- */
  function drawMissions(ctx, S) {
    var x = 12, y = 104, w = 216, h = 508;
    panel(ctx, x, y, w, h);
    text(ctx, 'MISSIONS', x + 14, y + 26, '800 14px "Segoe UI", Arial, sans-serif', AMBER);
    text(ctx, S.doneCount + ' / 8 FLOWN', x + w - 14, y + 26, '700 11px "Consolas", monospace', DIM, 'right');
    ctx.fillStyle = 'rgba(127,227,255,0.3)';
    ctx.fillRect(x + 14, y + 36, w - 28, 1.5);
    NSP.SORTIES.forEach(function (sortie, i) {
      var ry = y + 58 + i * 30;
      var done = S.doneSorties.indexOf(sortie.id) >= 0;
      var active = i === S.sortieIdx;
      if (active) {
        ctx.fillStyle = 'rgba(255,201,60,0.16)';
        ctx.beginPath(); ctx.roundRect(x + 7, ry - 19, w - 14, 30, 8); ctx.fill();
        ctx.strokeStyle = 'rgba(255,201,60,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
      }
      // Checkbox.
      ctx.strokeStyle = done ? '#2ee66b' : 'rgba(190,218,238,0.6)';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.roundRect(x + 14, ry - 14, 16, 16, 4); ctx.stroke();
      if (done) {
        ctx.strokeStyle = '#2ee66b'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x + 17, ry - 6); ctx.lineTo(x + 21.5, ry - 1.5); ctx.lineTo(x + 28, ry - 12);
        ctx.stroke();
      }
      text(ctx, sortie.name, x + 40, ry,
           (active ? '800' : '600') + ' 13.5px "Segoe UI", Arial, sans-serif',
           done ? 'rgba(190,230,205,0.85)' : active ? '#fff3d0' : INK);
      text(ctx, sortie.reward + 'c', x + w - 14, ry, '600 11px "Consolas", monospace', DIM, 'right');
    });
    // Career progress toward the full eight-sortie tour.
    var progY = y + 294;
    ctx.fillStyle = 'rgba(127,227,255,0.3)';
    ctx.fillRect(x + 14, progY - 18, w - 28, 1.5);
    text(ctx, 'CAREER', x + 14, progY, '800 11.5px "Segoe UI", Arial, sans-serif', CYAN);
    text(ctx, Math.round(S.doneCount / 8 * 100) + '%', x + w - 14, progY,
         '800 12px "Consolas", monospace', '#ffe9a8', 'right');
    bar(ctx, x + 14, progY + 9, w - 28, 10, S.doneCount / 8, AMBER);
    // Medal wall: earned medals lit, the rest greyed with their goal.
    text(ctx, 'PATROL MEDALS  ' + NSP.medalsEarned(S).length + ' / ' + NSP.MEDALS.length,
         x + 14, progY + 42, '800 11.5px "Segoe UI", Arial, sans-serif', AMBER);
    NSP.MEDALS.forEach(function (medal, i) {
      var my = progY + 58 + i * 17;
      var got = medal.earned(S);
      ctx.fillStyle = got ? AMBER : 'rgba(190,218,238,0.25)';
      ctx.beginPath(); ctx.arc(x + 21, my - 4, 6, 0, 7); ctx.fill();
      ctx.fillStyle = got ? '#8a5a00' : 'rgba(10,36,54,0.7)';
      ctx.font = '800 8px Arial, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(got ? '★' : '?', x + 21, my - 1);
      text(ctx, medal.name, x + 34, my,
           (got ? '800' : '600') + ' 11.5px "Segoe UI", Arial, sans-serif',
           got ? '#ffe9a8' : 'rgba(190,218,238,0.55)');
    });
    var next = NSP.nextRank(S.doneCount);
    text(ctx, next ? 'Next rank: ' + next.title + ' (' + next.need + ' sorties)' : 'Highest rank held',
         x + 14, y + h - 14, '600 11.5px "Segoe UI", Arial, sans-serif', CYAN);
  }

  function drawSystems(ctx, S) {
    var x = W - 228, y = 104, w = 216, h = 508;
    panel(ctx, x, y, w, h);
    text(ctx, 'SYSTEMS · FIELD NOTES', x + 14, y + 26, '800 12.5px "Segoe UI", Arial, sans-serif', AMBER);
    ctx.fillStyle = 'rgba(127,227,255,0.3)';
    ctx.fillRect(x + 14, y + 36, w - 28, 1.5);
    var p = S.plane;
    var rows = [
      ['Wind', S.sortie.windDir + '° at ' + S.sortie.windKt + ' kt' + (S.sortie.storm ? ' GUSTS' : '')],
      ['Thermal', S.thermal > 0.4 ? '+' + S.thermal.toFixed(1) + ' m/s lift' : 'none'],
      ['Objective', S.allRingsDone ? 'Land on RWY 36' : 'Ring ' + (S.ringIdx + 1) + ' of ' + S.rings.length],
      ['Sortie time', Math.floor(S.sortieTime / 60) + ':' + String(Math.floor(S.sortieTime % 60)).padStart(2, '0')],
      ['Wing / Engine', 'Lv ' + S.upgrades.wing + ' / Lv ' + S.upgrades.engine],
      ['Livery', NSP.PAINTS[S.upgrades.paint % NSP.PAINTS.length].name],
      ['Traffic', (function () {
        var near = NSP.trafficSummary(S);
        return near.name.toLowerCase() + ' ' + (near.dist / 1000).toFixed(1) + ' km';
      })()],
      ['Wingman', 'Sky Patrol 2 · form']
    ];
    rows.forEach(function (row, i) {
      var ry = y + 54 + i * 19;
      text(ctx, row[0], x + 14, ry, '600 12px "Segoe UI", Arial, sans-serif', DIM);
      text(ctx, row[1], x + w - 14, ry, '700 12px "Segoe UI", Arial, sans-serif', INK, 'right');
    });
    text(ctx, 'TOWER RADIO', x + 14, y + 210, '800 11.5px "Segoe UI", Arial, sans-serif', CYAN);
    S.radio.slice(0, 3).forEach(function (line, i) {
      text(ctx, line, x + 14, y + 231 + i * 18, '500 11px "Segoe UI", Arial, sans-serif',
           i === 0 ? '#dff3ff' : 'rgba(190,218,238,0.62)');
    });
    // Weather desk forecast for the sortie on the board.
    ctx.fillStyle = 'rgba(127,227,255,0.3)';
    ctx.fillRect(x + 14, y + 282, w - 28, 1.5);
    text(ctx, 'WEATHER DESK', x + 14, y + 302, '800 11.5px "Segoe UI", Arial, sans-serif', AMBER);
    NSP.forecastFor(S.sortie).forEach(function (fc, i) {
      var fy = y + 324 + i * 21;
      text(ctx, fc.slot, x + 14, fy, '800 11px "Consolas", monospace', CYAN);
      text(ctx, fc.wind, x + 52, fy, '700 11px "Consolas", monospace', INK);
      text(ctx, fc.note, x + w - 14, fy, '500 10.5px "Segoe UI", Arial, sans-serif', DIM, 'right');
    });
    drawMinimap(ctx, S, x + 14, y + h - 104, w - 28, 90);
  }

  function drawMinimap(ctx, S, x, y, w, h) {
    ctx.fillStyle = 'rgba(10,52,76,0.9)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(127,227,255,0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
    var range = 6200;
    function mx(wx) { return x + w / 2 + ((wx - S.plane.x) / range) * w; }
    function my(wy) { return y + h / 2 - ((wy - S.plane.y) / range) * h * 1.25; }
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.clip();
    NSP.WORLD.ISLANDS.forEach(function (isl) {
      ctx.fillStyle = isl.kind === 'volcano' ? '#8a7a52' : '#3e8a4e';
      ctx.beginPath();
      ctx.ellipse(mx(isl.x), my(isl.y), Math.max(3, isl.rx / range * w), Math.max(2, isl.ry / range * h * 1.25), 0, 0, 7);
      ctx.fill();
    });
    // Runway tick.
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(mx(0), my(0)); ctx.lineTo(mx(0), my(1100)); ctx.stroke();
    // Rings.
    S.rings.forEach(function (ring, i) {
      if (ring.done) return;
      ctx.strokeStyle = i === S.ringIdx ? AMBER : CYAN;
      ctx.lineWidth = i === S.ringIdx ? 2.4 : 1.5;
      ctx.beginPath(); ctx.arc(mx(ring.x), my(ring.y), i === S.ringIdx ? 5 : 3.6, 0, 7); ctx.stroke();
    });
    // Traffic and wingman blips, so the map shows a living sky.
    NSP.trafficAt(S).forEach(function (o) {
      ctx.fillStyle = o.kind === 'heli' ? '#ff8a5e' : '#7fe3ff';
      ctx.beginPath(); ctx.arc(mx(o.x), my(o.y), 2.6, 0, 7); ctx.fill();
    });
    var wing = NSP.wingmanAt(S);
    ctx.fillStyle = AMBER;
    ctx.beginPath(); ctx.arc(mx(wing.x), my(wing.y), 2.8, 0, 7); ctx.fill();
    // Aircraft arrow.
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate((S.plane.hdg * Math.PI) / 180);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5.5, 6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.restore();
    text(ctx, 'MAP', x + 7, y + 14, '800 9.5px Arial, sans-serif', 'rgba(220,245,255,0.85)');
    text(ctx, 'N', x + w - 10, y + 14, '800 10px Arial, sans-serif', AMBER, 'center');
  }

  /* ---------------- bottom instruments ---------------- */
  function drawInstruments(ctx, S) {
    var p = S.plane;
    var x = 12, y = 628, w = 304, h = 156;
    panel(ctx, x, y, w, h);
    var cells = [
      ['ALT', String(Math.round(p.alt * 3.281)), 'FT'],
      ['SPD', String(Math.round(p.spd)), 'KT'],
      ['HDG', String(Math.round(NSP.wrapDeg(p.hdg))).padStart(3, '0') + '°', ''],
      ['V/S', (p.vs >= 0 ? '+' : '') + Math.round(p.vs), 'FPM']
    ];
    cells.forEach(function (cell, i) {
      var cx = x + 16 + (i % 2) * 148, cy = y + 12 + Math.floor(i / 2) * 56;
      text(ctx, cell[0], cx, cy + 11, '800 11px "Segoe UI", Arial, sans-serif', CYAN);
      text(ctx, cell[1], cx, cy + 40, '800 30px "Consolas", monospace', INK);
      if (cell[2]) text(ctx, cell[2], cx + 92, cy + 40, '700 11px Arial, sans-serif', DIM);
    });
    text(ctx, 'FUEL', x + 16, y + h - 32, '800 10.5px Arial, sans-serif', DIM);
    bar(ctx, x + 58, y + h - 41, 118, 11, p.fuel / 100, p.fuel < 22 ? '#ff6b5e' : '#ffd76a');
    text(ctx, Math.round(p.fuel) + '%', x + 182, y + h - 31, '700 11px "Consolas", monospace', INK);
    text(ctx, 'HULL', x + 16, y + h - 12, '800 10.5px Arial, sans-serif', DIM);
    bar(ctx, x + 58, y + h - 21, 118, 11, p.hull / 100, p.hull < 40 ? '#ff6b5e' : '#2ee66b');
    text(ctx, Math.round(p.hull) + '%', x + 182, y + h - 11, '700 11px "Consolas", monospace', INK);
    if (S.stall) text(ctx, 'STALL', x + w - 16, y + h - 14, '800 15px Arial, sans-serif', '#ff5a4a', 'right');
  }

  function drawConfig(ctx, S) {
    var p = S.plane;
    var x = W - 316, y = 628, w = 304, h = 156;
    panel(ctx, x, y, w, h);
    text(ctx, 'THROTTLE', x + 16, y + 26, '800 11px "Segoe UI", Arial, sans-serif', CYAN);
    bar(ctx, x + 16, y + 34, 190, 15, p.throttle, AMBER);
    text(ctx, Math.round(p.throttle * 100) + '%', x + 216, y + 47, '800 16px "Consolas", monospace', '#ffe9a8');
    var chips = [
      ['GEAR ' + (p.gear > 0.95 ? 'DOWN' : p.gear < 0.05 ? 'UP' : '···'), p.gear > 0.95 ? '#2ee66b' : DIM],
      ['FLAPS ' + p.flaps, p.flaps > 0 ? CYAN : DIM],
      ['BRAKE', S.input.brake ? '#ffb37a' : DIM]
    ];
    chips.forEach(function (chip, i) {
      var cx = x + 16 + i * 96;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath(); ctx.roundRect(cx, y + 62, 88, 30, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(127,227,255,0.3)'; ctx.lineWidth = 1.1; ctx.stroke();
      text(ctx, chip[0], cx + 44, y + 82, '800 12px "Segoe UI", Arial, sans-serif', chip[1], 'center');
    });
    var info = NSP.targetInfo(S);
    text(ctx, 'TARGET ' + info.label, x + 16, y + 118, '700 12.5px "Segoe UI", Arial, sans-serif', INK);
    text(ctx, (info.dist >= 1000 ? (info.dist / 1000).toFixed(1) + ' km' : Math.round(info.dist) + ' m') +
         '  ·  BRG ' + String(Math.round(info.bearing)).padStart(3, '0') + '°',
         x + w - 16, y + 118, '700 12.5px "Consolas", monospace', '#ffe9a8', 'right');
    text(ctx, 'WASD fly · R/F throttle · G gear · C camera',
         x + 16, y + 140, '500 11px "Segoe UI", Arial, sans-serif', DIM);
  }

  /* ---------------- callouts + warnings ---------------- */
  function drawCallouts(ctx, S) {
    // Leader line from the active ring to its callout card.
    var ring = S._activeRingScreen;
    if (ring && S.mode === 'fly') {
      var info = NSP.targetInfo(S);
      var cardX = NSP.clamp(ring.x + ring.r + 56, 250, 800);
      var cardY = ring.y - 96;
      if (cardY < 208) cardY = ring.y + ring.r + 30; // keep clear of the flash banner
      cardY = NSP.clamp(cardY, 118, 470);
      ctx.strokeStyle = 'rgba(255,201,60,0.85)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(ring.x + ring.r * 0.72, ring.y - ring.r * 0.72);
      ctx.lineTo(cardX, cardY + 26);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = AMBER;
      ctx.beginPath(); ctx.arc(ring.x + ring.r * 0.72, ring.y - ring.r * 0.72, 4, 0, 7); ctx.fill();
      panel(ctx, cardX, cardY, 196, 58, 0.8);
      text(ctx, info.label, cardX + 13, cardY + 23, '800 14px "Segoe UI", Arial, sans-serif', '#ffe9a8');
      text(ctx, (info.dist >= 1000 ? (info.dist / 1000).toFixed(2) + ' km' : Math.round(info.dist) + ' m') +
           ' · BRG ' + String(Math.round(info.bearing)).padStart(3, '0') + '°',
           cardX + 13, cardY + 45, '600 12px "Consolas", monospace', INK);
    }
    // Centre flash message.
    if (S.flash && S.t < S.flashUntil) {
      ctx.font = '800 25px "Segoe UI", Arial, sans-serif';
      var tw = ctx.measureText(S.flash).width + 44;
      ctx.fillStyle = 'rgba(7,30,44,0.82)';
      ctx.beginPath(); ctx.roundRect(W / 2 - tw / 2, 148, tw, 44, 22); ctx.fill();
      ctx.strokeStyle = AMBER; ctx.lineWidth = 1.6; ctx.stroke();
      text(ctx, S.flash, W / 2, 178, '800 25px "Segoe UI", Arial, sans-serif', '#ffe9a8', 'center');
    }
    // Stall + low fuel warnings.
    if (S.stall && S.mode === 'fly' && Math.floor(S.t * 2.4) % 2 === 0) {
      ctx.fillStyle = 'rgba(150,18,8,0.88)';
      ctx.beginPath(); ctx.roundRect(W / 2 - 92, 204, 184, 40, 10); ctx.fill();
      text(ctx, '⚠ STALL', W / 2, 232, '800 24px "Segoe UI", Arial, sans-serif', '#ffffff', 'center');
    } else if (S.plane.fuel < 18 && S.mode === 'fly') {
      ctx.fillStyle = 'rgba(120,72,4,0.88)';
      ctx.beginPath(); ctx.roundRect(W / 2 - 110, 204, 220, 40, 10); ctx.fill();
      text(ctx, 'LOW FUEL — LAND SOON', W / 2, 230, '800 16px "Segoe UI", Arial, sans-serif', '#fff3d0', 'center');
    }
    // Objective banner under the compass.
    if (S.mode === 'fly') {
      text(ctx, S.allRingsDone ? 'All rings clear — land on runway 36, gear down (G)'
                               : S.sortie.objective,
           W / 2, 136, '600 13.5px "Segoe UI", Arial, sans-serif', 'rgba(240,250,255,0.92)', 'center');
    }
  }

  NSP.drawHUD = function (ctx, S) {
    drawTopBar(ctx, S);
    drawCompass(ctx, S);
    drawMissions(ctx, S);
    drawSystems(ctx, S);
    if (S.cam !== 'cockpit') {
      drawInstruments(ctx, S);
      drawConfig(ctx, S);
    }
    drawCallouts(ctx, S);
  };

  /* ---------------- hangar + debrief overlays ---------------- */
  function overlayCard(ctx, w, h) {
    ctx.fillStyle = 'rgba(4,16,28,0.55)';
    ctx.fillRect(0, 0, W, H);
    var x = (W - w) / 2, y = (H - h) / 2;
    ctx.fillStyle = 'rgba(8,30,46,0.94)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill();
    ctx.strokeStyle = 'rgba(255,201,60,0.65)'; ctx.lineWidth = 2; ctx.stroke();
    return { x: x, y: y, w: w, h: h };
  }

  function wrapLines(ctx, str, maxWidth, font) {
    ctx.font = font;
    var words = str.split(' '), lines = [], line = '';
    words.forEach(function (word) {
      var trial = line ? line + ' ' + word : word;
      if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
      else line = trial;
    });
    if (line) lines.push(line);
    return lines;
  }

  NSP.drawHangar = function (ctx, S) {
    var c = overlayCard(ctx, 1040, 648);
    text(ctx, 'NUSANTARA SKY PATROL', W / 2, c.y + 50, '800 36px "Segoe UI", Arial, sans-serif', INK, 'center');
    text(ctx, 'Patrol the archipelago. Thread the rings. Grease the landing.',
         W / 2, c.y + 80, '500 15px "Segoe UI", Arial, sans-serif', DIM, 'center');
    var next = NSP.SORTIES[S.sortieIdx];

    /* Left: the full mission board. */
    var lx = c.x + 40, lw = 452;
    text(ctx, 'MISSION BOARD', lx, c.y + 122, '800 15px "Segoe UI", Arial, sans-serif', AMBER);
    text(ctx, S.doneCount + ' / 8 FLOWN', lx + lw, c.y + 122,
         '700 12px "Consolas", monospace', DIM, 'right');
    NSP.SORTIES.forEach(function (sortie, i) {
      var ry = c.y + 142 + i * 40;
      var done = S.doneSorties.indexOf(sortie.id) >= 0;
      var isNext = i === S.sortieIdx;
      ctx.fillStyle = isNext ? 'rgba(255,201,60,0.16)' : 'rgba(255,255,255,0.05)';
      ctx.beginPath(); ctx.roundRect(lx, ry, lw, 34, 9); ctx.fill();
      if (isNext) {
        ctx.strokeStyle = 'rgba(255,201,60,0.65)'; ctx.lineWidth = 1.4; ctx.stroke();
      }
      ctx.strokeStyle = done ? '#2ee66b' : 'rgba(190,218,238,0.6)';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.roundRect(lx + 12, ry + 9, 16, 16, 4); ctx.stroke();
      if (done) {
        ctx.strokeStyle = '#2ee66b'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(lx + 15, ry + 17); ctx.lineTo(lx + 19.5, ry + 21.5); ctx.lineTo(lx + 26, ry + 11);
        ctx.stroke();
      }
      text(ctx, sortie.name, lx + 40, ry + 22,
           (isNext ? '800' : '600') + ' 14.5px "Segoe UI", Arial, sans-serif',
           done ? 'rgba(190,230,205,0.85)' : isNext ? '#fff3d0' : INK);
      text(ctx, sortie.sky + ' · wind ' + sortie.windKt + 'kt', lx + 238, ry + 22,
           '500 12px "Segoe UI", Arial, sans-serif', DIM);
      text(ctx, sortie.reward + 'c', lx + lw - 14, ry + 22,
           '700 12.5px "Consolas", monospace', '#ffe9a8', 'right');
      if (isNext) text(ctx, 'NEXT', lx + lw - 62, ry + 22,
                       '800 10.5px Arial, sans-serif', AMBER, 'right');
    });

    /* Right: next sortie brief, weather desk, logbook, medals. */
    var rx = c.x + 528, rw = c.w - 528 - 40;
    text(ctx, 'NEXT SORTIE — ' + next.name.toUpperCase(), rx, c.y + 122,
         '800 15px "Segoe UI", Arial, sans-serif', AMBER);
    wrapLines(ctx, next.brief, rw, '500 14px "Segoe UI", Arial, sans-serif')
      .forEach(function (line, i) {
        text(ctx, line, rx, c.y + 148 + i * 20, '500 14px "Segoe UI", Arial, sans-serif', INK);
      });
    text(ctx, 'Objective: ' + next.objective, rx, c.y + 196,
         '600 13.5px "Segoe UI", Arial, sans-serif', CYAN);
    text(ctx, 'Reward ' + next.reward + ' coins · wind ' + next.windDir + '° at ' +
         next.windKt + ' kt' + (next.storm ? ' · GUSTS' : ''),
         rx, c.y + 218, '600 13px "Segoe UI", Arial, sans-serif', DIM);
    if (S.dailyBonus) {
      text(ctx, '★ Daily patrol bonus ready: +' + NSP.DAILY_BONUS + ' coins on takeoff',
           rx, c.y + 242, '700 13.5px "Segoe UI", Arial, sans-serif', '#a8ffb0');
    }
    text(ctx, 'WEATHER DESK', rx, c.y + 274, '800 12.5px "Segoe UI", Arial, sans-serif', AMBER);
    NSP.forecastFor(next).forEach(function (fc, i) {
      var fy = c.y + 296 + i * 21;
      text(ctx, fc.slot, rx, fy, '800 11.5px "Consolas", monospace', CYAN);
      text(ctx, fc.wind, rx + 44, fy, '700 11.5px "Consolas", monospace', INK);
      text(ctx, fc.note, rx + 128, fy, '500 12px "Segoe UI", Arial, sans-serif', DIM);
    });
    text(ctx, 'AIRSPACE', rx, c.y + 358, '800 12.5px "Segoe UI", Arial, sans-serif', CYAN);
    text(ctx, 'Sky Patrol 2 on your wing · cargo twin, seaplane, rescue heli',
         rx, c.y + 375, '500 12px "Segoe UI", Arial, sans-serif', DIM);
    text(ctx, 'PILOT LOGBOOK', rx, c.y + 404, '800 12.5px "Segoe UI", Arial, sans-serif', AMBER);
    if (!S.logbook.length) {
      text(ctx, 'No sorties logged yet. The sky is waiting.', rx, c.y + 410,
           '500 12.5px "Segoe UI", Arial, sans-serif', DIM);
    }
    S.logbook.slice(0, 3).forEach(function (line, i) {
      text(ctx, '•  ' + line, rx, c.y + 420 + i * 21,
           '500 12px "Segoe UI", Arial, sans-serif', i === 0 ? INK : DIM);
    });
    var earned = NSP.medalsEarned(S);
    text(ctx, 'MEDALS  ' + earned.length + ' / ' + NSP.MEDALS.length, rx, c.y + 488,
         '800 12.5px "Segoe UI", Arial, sans-serif', AMBER);
    text(ctx, earned.length ? earned.map(function (m) { return '★ ' + m.name; }).join('   ')
                            : 'First medal: finish any sortie.',
         rx, c.y + 510, '700 12px "Segoe UI", Arial, sans-serif', '#ffe9a8');

    /* Bottom: hangar upgrades + controls. */
    text(ctx, 'HANGAR — press 1 / 2 / 3 to buy', lx, c.y + 488,
         '800 14px "Segoe UI", Arial, sans-serif', AMBER);
    NSP.UPGRADES.forEach(function (up, i) {
      var ux = lx + i * 158, uy = c.y + 502;
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.beginPath(); ctx.roundRect(ux, uy, 146, 74, 12); ctx.fill();
      ctx.strokeStyle = 'rgba(127,227,255,0.35)'; ctx.lineWidth = 1.3; ctx.stroke();
      text(ctx, (i + 1) + ' · ' + up.name, ux + 12, uy + 24, '800 13px "Segoe UI", Arial, sans-serif', INK);
      text(ctx, up.key === 'paint' ? NSP.PAINTS[S.upgrades.paint % NSP.PAINTS.length].name
                                   : 'Level ' + S.upgrades[up.key],
           ux + 12, uy + 44, '600 11.5px "Segoe UI", Arial, sans-serif', CYAN);
      text(ctx, NSP.upgradeCost(S, up.key) + ' coins', ux + 12, uy + 64,
           '800 12.5px "Consolas", monospace', '#ffe9a8');
    });
    text(ctx, 'ENTER — take off      WASD / arrows — pitch & roll      R / F — throttle      G gear · T flaps · C camera · P pause',
         W / 2, c.y + c.h - 24, '700 13.5px "Segoe UI", Arial, sans-serif', INK, 'center');
  };

  NSP.drawDebrief = function (ctx, S) {
    var d = S.debrief;
    var c = overlayCard(ctx, 880, 612);
    text(ctx, 'SORTIE DEBRIEF', W / 2, c.y + 50, '800 30px "Segoe UI", Arial, sans-serif', INK, 'center');
    text(ctx, S.sortie.name + '  ·  ' + NSP.rankFor(S.doneCount).title,
         W / 2, c.y + 80, '600 15px "Segoe UI", Arial, sans-serif', CYAN, 'center');
    // Grade medallion.
    var gx = c.x + 128, gy = c.y + 196;
    var gradeColour = { S: '#ffc93c', A: '#2ee66b', B: '#7fe3ff', C: '#ffb37a', D: '#ff8a7a' }[d.grade];
    var glow = ctx.createRadialGradient(gx, gy, 8, gx, gy, 92);
    glow.addColorStop(0, 'rgba(255,220,130,0.4)'); glow.addColorStop(1, 'rgba(255,220,130,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(gx, gy, 92, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(10,36,54,0.95)';
    ctx.beginPath(); ctx.arc(gx, gy, 66, 0, 7); ctx.fill();
    ctx.strokeStyle = gradeColour; ctx.lineWidth = 4; ctx.stroke();
    text(ctx, d.grade, gx, gy + 30, '800 84px "Segoe UI", Arial, sans-serif', gradeColour, 'center');
    text(ctx, 'GRADE', gx, gy + 96, '800 12px Arial, sans-serif', DIM, 'center');
    // Stats table.
    var rows = [
      ['Rings cleared', d.ringsDone + ' / ' + d.ringsTotal],
      ['Landing', d.landing.label + '  (' + d.landing.score + '/100)'],
      ['Touchdown', d.landing.vs + ' fpm · ' + d.landing.centre + ' m off centre'],
      ['Sortie time', Math.floor(S.sortieTime / 60) + ':' + String(Math.floor(S.sortieTime % 60)).padStart(2, '0')],
      ['Hull remaining', Math.round(S.plane.hull) + '%'],
      ['Traffic near misses', (S.trafficBonus || 0) + '  (+' + (S.trafficBonus || 0) * 40 + ')'],
      ['Coins earned', '+' + d.coins],
      ['Total score', String(S.score)]
    ];
    rows.forEach(function (row, i) {
      var ry = c.y + 128 + i * 34;
      text(ctx, row[0], c.x + 262, ry, '600 14.5px "Segoe UI", Arial, sans-serif', DIM);
      text(ctx, row[1], c.x + c.w - 48, ry, '800 15px "Segoe UI", Arial, sans-serif', INK, 'right');
      if (i < rows.length - 1) {
        ctx.fillStyle = 'rgba(127,227,255,0.18)';
        ctx.fillRect(c.x + 262, ry + 11, c.w - 310, 1.2);
      }
    });
    // Medal wall + career progress under the grade medallion.
    var earned = NSP.medalsEarned(S);
    text(ctx, 'MEDALS  ' + earned.length + ' / ' + NSP.MEDALS.length, gx, c.y + 348,
         '800 12px Arial, sans-serif', AMBER, 'center');
    earned.slice(0, 4).forEach(function (medal, i) {
      text(ctx, '★ ' + medal.name, gx, c.y + 372 + i * 21,
           '700 12px "Segoe UI", Arial, sans-serif', '#ffe9a8', 'center');
    });
    bar(ctx, c.x + 48, c.y + 472, 160, 10, S.doneCount / 8, AMBER);
    text(ctx, 'Career ' + S.doneCount + ' / 8 sorties', gx, c.y + 502,
         '600 11.5px "Segoe UI", Arial, sans-serif', CYAN, 'center');
    // Logbook.
    text(ctx, 'PILOT LOGBOOK', c.x + 262, c.y + 404, '800 13px "Segoe UI", Arial, sans-serif', AMBER);
    S.logbook.slice(0, 3).forEach(function (line, i) {
      text(ctx, '•  ' + line, c.x + 262, c.y + 430 + i * 23,
           '500 13px "Segoe UI", Arial, sans-serif', i === 0 ? INK : DIM);
    });
    // Next sortie preview strip.
    var nextIdx = Math.min(S.doneCount, NSP.SORTIES.length - 1);
    var upcoming = NSP.SORTIES[nextIdx];
    ctx.fillStyle = 'rgba(255,201,60,0.12)';
    ctx.beginPath(); ctx.roundRect(c.x + 262, c.y + 508, c.w - 310, 44, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,201,60,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
    text(ctx, 'NEXT: ' + upcoming.name.toUpperCase() + '  ·  ' + upcoming.objective,
         c.x + 280, c.y + 535, '700 13px "Segoe UI", Arial, sans-serif', '#fff3d0');
    text(ctx, 'ENTER — back to hangar for the next sortie',
         W / 2, c.y + c.h - 26, '700 14.5px "Segoe UI", Arial, sans-serif', '#ffe9a8', 'center');
  };

  NSP.drawPaused = function (ctx, S) {
    ctx.fillStyle = 'rgba(4,16,28,0.55)';
    ctx.fillRect(0, 0, W, H);
    text(ctx, 'PAUSED', W / 2, H / 2 - 8, '800 44px "Segoe UI", Arial, sans-serif', INK, 'center');
    text(ctx, 'P or Enter to resume · WASD fly · R/F throttle · G gear · T flaps · C camera',
         W / 2, H / 2 + 34, '600 15px "Segoe UI", Arial, sans-serif', DIM, 'center');
  };
})();
