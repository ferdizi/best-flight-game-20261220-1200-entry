/* Nusantara Sky Patrol — flight model.
   Arcade-but-honest physics: throttle drives speed toward a target set by
   drag, pitch trades speed for altitude, bank turns the aircraft, low
   speed stalls, fuel burns, thermals lift, and the ground is unforgiving.
   Units: knots, metres, degrees, feet per minute for vertical speed. */
(function () {
  'use strict';
  var NSP = window.NSP;

  NSP.newPlane = function (start) {
    return {
      x: start.x, y: start.y, alt: start.alt, hdg: start.hdg, spd: start.spd,
      bank: 0, pitch: 2, vs: 0, throttle: 0.72, fuel: 100, hull: 100,
      gear: 0, gearTarget: 0, flaps: 0, onGround: false
    };
  };

  NSP.stallSpeed = function (S) {
    var base = 62 - S.upgrades.wing * 4;      // wing kit lowers the stall
    return base - S.plane.flaps * 7;          // flaps help too
  };

  /* Advance the aircraft by dt seconds given the current input state. */
  NSP.stepFlight = function (S, input, dt) {
    var p = S.plane;
    var engineBoost = 1 + S.upgrades.engine * 0.09;

    // --- controls ---
    var rollRate = 68 + S.upgrades.wing * 9;
    if (input.left) p.bank -= rollRate * dt;
    if (input.right) p.bank += rollRate * dt;
    if (!input.left && !input.right) p.bank -= p.bank * 1.5 * dt; // gentle self-level
    p.bank = NSP.clamp(p.bank, -58, 58);

    if (input.up) p.pitch += 26 * dt;
    if (input.down) p.pitch -= 26 * dt;
    if (!input.up && !input.down) p.pitch += (1.5 - p.pitch) * 0.55 * dt;
    p.pitch = NSP.clamp(p.pitch, -24, 26);

    if (input.throttleUp) p.throttle = NSP.clamp(p.throttle + 0.55 * dt, 0, 1);
    if (input.throttleDown) p.throttle = NSP.clamp(p.throttle - 0.55 * dt, 0, 1);
    p.gear += NSP.clamp(p.gearTarget - p.gear, -dt * 0.8, dt * 0.8);

    // --- speed: thrust vs drag, pitch trades energy ---
    var maxSpd = 196 * engineBoost;
    var target = 34 + p.throttle * (maxSpd - 34);
    if (input.brake) target *= 0.55;
    target -= p.flaps * 16 + p.gear * 11;               // configuration drag
    target -= p.pitch * 2.1;                            // climbing bleeds speed
    p.spd += (target - p.spd) * 0.32 * dt;
    p.spd = NSP.clamp(p.spd, 0, 240);

    // --- stall ---
    var stall = NSP.stallSpeed(S);
    S.stall = p.spd < stall && !p.onGround;
    var liftFactor = S.stall ? NSP.clamp(p.spd / stall, 0.25, 1) : 1;
    if (S.stall) {
      p.pitch -= 15 * dt;                               // nose drops
      p.bank += Math.sin(S.t * 6.5) * 14 * dt;         // wing rock
    }

    // --- turn + climb ---
    var turnRate = (p.bank / 58) * 21 * NSP.clamp(110 / Math.max(p.spd, 40), 0.55, 1.5);
    p.hdg = NSP.wrapDeg(p.hdg + turnRate * dt);
    var climbMs = Math.sin((p.pitch * Math.PI) / 180) * p.spd * 0.514 * liftFactor;
    if (S.stall) climbMs -= (1 - liftFactor) * 13;

    // Thermals over the volcano and sunlit terraces.
    S.thermal = 0;
    var thermalSpots = [[-1950, 2700, 950, 5.5], [2800, 2100, 800, 3.2], [600, 5200, 900, 2.6]];
    thermalSpots.forEach(function (spot) {
      var d = Math.hypot(p.x - spot[0], p.y - spot[1]);
      if (d < spot[2]) S.thermal = Math.max(S.thermal, spot[3] * (1 - d / spot[2]));
    });
    climbMs += S.thermal;

    p.vs = climbMs * 196.85;                            // m/s -> ft/min
    p.alt += climbMs * dt;

    // --- position: airspeed along heading plus wind drift ---
    var ms = p.spd * 0.514;
    var rad = (p.hdg * Math.PI) / 180;
    var windRad = ((S.sortie.windDir + 180) * Math.PI) / 180; // wind FROM direction
    var windMs = S.sortie.windKt * 0.514;
    var gust = S.sortie.storm ? Math.sin(S.t * 1.9) * 4.5 + Math.sin(S.t * 4.7) * 2.2 : 0;
    p.x += (Math.sin(rad) * ms + Math.sin(windRad) * windMs) * dt;
    p.y += (Math.cos(rad) * ms + Math.cos(windRad) * windMs) * dt;
    if (S.sortie.storm) p.bank += gust * dt * 2.4;
    p.alt = NSP.clamp(p.alt, 0, 2400);

    // --- fuel ---
    if (p.fuel > 0) p.fuel = Math.max(0, p.fuel - dt * (0.16 + p.throttle * 0.42));
    if (p.fuel <= 0) p.throttle = Math.max(0, p.throttle - dt * 0.4);

    // --- ground contact ---
    var ground = NSP.groundHeight(p.x, p.y);
    var rwy = NSP.WORLD.RUNWAY;
    var overRunway = Math.abs(p.x - rwy.x) < rwy.wid / 2 + 6 && p.y > -30 && p.y < rwy.len + 30;
    S.overRunway = overRunway;
    if (p.alt <= ground + 2.2) {
      var sinkFpm = -p.vs;
      var aligned = Math.abs(NSP.angDiff(p.hdg, 0)) < 14 || Math.abs(NSP.angDiff(p.hdg, 180)) < 14;
      if (overRunway && p.gear > 0.9 && aligned && sinkFpm < 950 && p.spd < 132) {
        // A landing: score touchdown rate and centreline keeping.
        p.alt = ground + 2.2;
        p.onGround = true;
        var centre = Math.abs(p.x - rwy.x);
        var score = Math.round(NSP.clamp(
          100 - Math.max(0, sinkFpm - 140) * 0.085 - centre * 1.7 - Math.abs(p.bank) * 1.1, 5, 100));
        S.landing = {
          score: score, vs: Math.round(p.vs), centre: Math.round(centre * 10) / 10,
          label: score >= 88 ? 'Greased it' : score >= 70 ? 'Smooth arrival' :
                 score >= 50 ? 'Firm touchdown' : 'Heavy arrival'
        };
        p.pitch += (0 - p.pitch) * 3 * dt;
        p.bank -= p.bank * 3 * dt;
        p.spd = Math.max(0, p.spd - (input.brake ? 26 : 9) * dt);
        p.vs = 0;
        if (p.spd < 14 && !S.landed) { S.landed = true; }
      } else if (p.alt < ground + 1.2) {
        // Terrain strike: hull damage scaled by sink rate, then bounce up.
        var damage = NSP.clamp(6 + Math.max(0, sinkFpm) * 0.03 + (p.gear < 0.5 ? 14 : 0), 6, 46);
        if (S.t - (S._lastStrike || -9) > 1.2) {
          p.hull = Math.max(0, p.hull - damage);
          S._lastStrike = S.t;
          S.flash = 'TERRAIN STRIKE — hull ' + Math.round(p.hull) + '%';
          S.flashUntil = S.t + 2.4;
          if (NSP.audio) NSP.audio.thud();
        }
        p.alt = ground + 26;
        p.pitch = Math.max(p.pitch, 7);
        p.spd = Math.max(52, p.spd * 0.82);
      }
    } else if (p.alt > ground + 14) {
      p.onGround = false;
    }

    // --- ring capture: 3D distance to the active ring centre ---
    var ring = S.rings[S.ringIdx];
    if (ring && !ring.done) {
      var d3 = Math.hypot(p.x - ring.x, p.y - ring.y, (p.alt - ring.alt) * 1.15);
      if (d3 < ring.r) {
        ring.done = true;
        S.ringIdx++;
        var bonus = S.sortie.storm ? 90 : 60;
        S.score += bonus;
        S.coins += 12;
        S.flash = ring.label + ' CLEAR  +' + bonus;
        S.flashUntil = S.t + 2.2;
        S.radio.unshift('Tower: ' + ring.label + ' confirmed, nice flying.');
        S.radio = S.radio.slice(0, 5);
        if (NSP.audio) NSP.audio.chime();
      }
    }
    S.allRingsDone = S.ringIdx >= S.rings.length;
  };

  /* Bearing and distance to the active ring (or runway when rings are done). */
  NSP.targetInfo = function (S) {
    var p = S.plane;
    var ring = S.rings[S.ringIdx];
    var tx, ty, label;
    if (ring) { tx = ring.x; ty = ring.y; label = ring.label; }
    else { tx = 0; ty = 260; label = 'RWY 36'; }
    var dx = tx - p.x, dy = ty - p.y;
    var dist = Math.hypot(dx, dy);
    var bearing = NSP.wrapDeg((Math.atan2(dx, dy) * 180) / Math.PI);
    return { label: label, dist: dist, bearing: bearing, rel: NSP.angDiff(bearing, p.hdg) };
  };
})();
