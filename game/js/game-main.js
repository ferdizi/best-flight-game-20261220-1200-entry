/* Nusantara Sky Patrol — game shell.
   Owns the state, keyboard input, sortie flow (hangar -> fly -> debrief),
   localStorage career save, and the deterministic ?shot= screenshot modes
   used for the entry cover images. Rendering lives in world-terrain,
   aircraft-render and hud-instruments; physics in flight-physics. */
(function () {
  'use strict';
  var NSP = window.NSP;
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  var SAVE_KEY = 'nusantara-sky-patrol-v1';
  function loadSave() {
    try {
      var raw = window.localStorage.getItem(SAVE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* private mode: play unsaved */ }
    return null;
  }
  function storeSave(S) {
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify({
        coins: S.coins, score: S.score, doneSorties: S.doneSorties,
        upgrades: S.upgrades, logbook: S.logbook.slice(0, 12), lastDaily: S.lastDaily
      }));
    } catch (e) { /* ignore */ }
  }

  var save = loadSave() || {};
  var S = {
    t: 0, mode: 'hangar', cam: 'chase', sky: 'day',
    sortieIdx: 0, sortie: NSP.SORTIES[0], rings: [], ringIdx: 0,
    plane: NSP.newPlane(NSP.SORTIES[0].start),
    input: { left: false, right: false, up: false, down: false, throttleUp: false, throttleDown: false, brake: false },
    score: save.score || 0, coins: save.coins || 180,
    doneSorties: save.doneSorties || [], doneCount: 0,
    upgrades: save.upgrades || { wing: 0, engine: 0, paint: 0 },
    logbook: save.logbook || [], lastDaily: save.lastDaily || '',
    radio: [], flash: '', flashUntil: 0, stall: false, thermal: 0,
    sortieTime: 0, landing: null, landed: false, allRingsDone: false,
    debrief: null, dailyBonus: false, frozen: false
  };
  S.doneCount = S.doneSorties.length;
  S.sortieIdx = Math.min(S.doneCount, NSP.SORTIES.length - 1);
  S.dailyBonus = NSP.dailyBonusAvailable(S);

  function setupSortie(idx, keepMode) {
    S.sortieIdx = idx;
    S.sortie = NSP.SORTIES[idx];
    S.sky = S.sortie.sky;
    S.rings = NSP.buildRings(S.sortie);
    S.ringIdx = 0;
    S.plane = NSP.newPlane(S.sortie.start);
    S.sortieTime = 0;
    S.landing = null;
    S.landed = false;
    S.allRingsDone = false;
    S.stall = false;
    S.radio = [
      'Tower: ' + S.sortie.name.split('· ')[1] + ', cleared for patrol.',
      'Tower: wind ' + S.sortie.windDir + ' at ' + S.sortie.windKt + ', runway 36 in use.',
      'Ops: rings are lit, good hunting.'
    ];
    if (!keepMode) S.mode = 'fly';
  }

  function finishSortie() {
    var d = NSP.gradeSortie(S);
    S.debrief = d;
    S.coins += d.coins;
    S.score += d.total * 4;
    if (S.doneSorties.indexOf(S.sortie.id) < 0 && d.ringsDone === d.ringsTotal) {
      S.doneSorties.push(S.sortie.id);
      S.doneCount = S.doneSorties.length;
    }
    S.logbook.unshift(
      S.sortie.name + ' — grade ' + d.grade + ', ' + d.ringsDone + '/' + d.ringsTotal +
      ' rings, ' + d.landing.label.toLowerCase() + ', +' + d.coins + ' coins.');
    S.mode = 'debrief';
    storeSave(S);
    if (NSP.audio) NSP.audio.fanfare();
  }

  function startSortie() {
    setupSortie(S.sortieIdx);
    if (S.dailyBonus) {
      S.coins += NSP.DAILY_BONUS;
      S.lastDaily = new Date().toDateString();
      S.dailyBonus = false;
      S.flash = 'DAILY PATROL BONUS +' + NSP.DAILY_BONUS;
      S.flashUntil = S.t + 3;
      storeSave(S);
    }
    if (NSP.audio) { NSP.audio.unlock(); NSP.audio.radio(); }
  }

  /* ---------------- input ---------------- */
  var KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    KeyR: 'throttleUp', ShiftLeft: 'throttleUp', ShiftRight: 'throttleUp',
    KeyF: 'throttleDown', ControlLeft: 'throttleDown', ControlRight: 'throttleDown',
    Space: 'brake'
  };
  window.addEventListener('keydown', function (ev) {
    if (NSP.audio) NSP.audio.unlock();
    if (KEYMAP[ev.code]) { S.input[KEYMAP[ev.code]] = true; ev.preventDefault(); }
    if (ev.repeat) return;
    if (ev.code === 'KeyG' && S.mode === 'fly') {
      S.plane.gearTarget = S.plane.gearTarget > 0.5 ? 0 : 1;
      S.flash = S.plane.gearTarget ? 'GEAR DOWN' : 'GEAR UP';
      S.flashUntil = S.t + 1.6;
      if (NSP.audio) NSP.audio.click();
    }
    if (ev.code === 'KeyT' && S.mode === 'fly') {
      S.plane.flaps = (S.plane.flaps + 1) % 3;
      S.flash = 'FLAPS ' + S.plane.flaps;
      S.flashUntil = S.t + 1.6;
      if (NSP.audio) NSP.audio.click();
    }
    if (ev.code === 'KeyC') {
      S.cam = S.cam === 'chase' ? 'cockpit' : 'chase';
      if (NSP.audio) NSP.audio.click();
    }
    if (ev.code === 'KeyP') {
      if (S.mode === 'fly') S.mode = 'paused';
      else if (S.mode === 'paused') S.mode = 'fly';
    }
    if (ev.code === 'Enter') {
      if (S.mode === 'hangar') startSortie();
      else if (S.mode === 'paused') S.mode = 'fly';
      else if (S.mode === 'debrief') {
        S.sortieIdx = Math.min(S.doneCount, NSP.SORTIES.length - 1);
        setupSortie(S.sortieIdx, true);
        S.mode = 'hangar';
      }
    }
    if (S.mode === 'hangar' && ['Digit1', 'Digit2', 'Digit3'].indexOf(ev.code) >= 0) {
      var up = NSP.UPGRADES[Number(ev.code.slice(-1)) - 1];
      var cost = NSP.upgradeCost(S, up.key);
      if (S.coins >= cost) {
        S.coins -= cost;
        S.upgrades[up.key]++;
        S.flash = up.name.toUpperCase() + ' FITTED';
        storeSave(S);
        if (NSP.audio) NSP.audio.chime();
      } else {
        S.flash = 'NOT ENOUGH COINS';
        if (NSP.audio) NSP.audio.click();
      }
      S.flashUntil = S.t + 2;
    }
  });
  window.addEventListener('keyup', function (ev) {
    if (KEYMAP[ev.code]) S.input[KEYMAP[ev.code]] = false;
  });
  canvas.addEventListener('pointerdown', function () {
    if (NSP.audio) NSP.audio.unlock();
    if (S.mode === 'hangar') startSortie();
  });

  /* ---------------- deterministic screenshot scenes ----------------
     ?shot=cover|hangar|cockpit|debrief&seed=1 renders a frozen, fully
     populated scene from the real game code (no separate mock art). */
  function applyShot(shot) {
    S.frozen = true;
    S.t = 12.4;
    S.coins = 1240;
    S.score = 4860;
    S.doneSorties = ['ring-run', 'cargo-drop', 'photo-pass'];
    S.doneCount = 3;
    S.upgrades = { wing: 1, engine: 1, paint: 0 };
    S.logbook = [
      '3 · Photo Pass — grade A, 5/5 rings, smooth arrival, +512 coins.',
      '2 · Cargo Drop — grade S, 4/4 rings, greased it, +688 coins.',
      '1 · Ring Run — grade A, 5/5 rings, smooth arrival, +470 coins.'
    ];

    if (shot === 'cover') {
      setupSortie(0, true);
      S.mode = 'fly'; S.cam = 'chase';
      S.plane = NSP.newPlane({ x: 140, y: -1680, alt: 352, hdg: 2, spd: 124 });
      S.plane.bank = -13; S.plane.pitch = 3; S.plane.throttle = 0.78; S.plane.vs = 640;
      S.plane.fuel = 82; S.plane.hull = 96;
      S.rings[0].done = false;
      S.sortieTime = 96;
      S.flash = 'RING 1 AHEAD — THREAD IT';
      S.flashUntil = S.t + 99;
      S.radio = [
        'Tower: Sky Patrol 1, ring one is lit ahead.',
        'Sky Patrol 2: on your right wing, lead.',
        'Ops: cargo twin crossing the strait.'
      ];
    } else if (shot === 'hangar') {
      setupSortie(3, true); // rescue beacon is next on the board
      S.mode = 'hangar'; S.cam = 'chase'; S.sky = 'day';
      S.dailyBonus = true;
      S.plane = NSP.newPlane({ x: 140, y: -1680, alt: 352, hdg: 2, spd: 124 });
      S.plane.bank = -8; S.plane.throttle = 0.6; S.plane.vs = 320;
      S.plane.fuel = 88; S.plane.hull = 97;
      S.sortieTime = 0;
      S.radio = [
        'Tower: hangar doors open, Sky Patrol 1.',
        'Ops: rescue beacon sortie is next up.',
        'Tower: wind light, sea breeze building.'
      ];
    } else if (shot === 'rings') {
      setupSortie(4, true); // storm slalom
      S.mode = 'fly'; S.cam = 'chase';
      S.plane = NSP.newPlane({ x: -260, y: -980, alt: 408, hdg: 18, spd: 131 });
      S.plane.bank = 17; S.plane.pitch = 2; S.plane.throttle = 0.84; S.plane.vs = 310;
      S.plane.fuel = 64; S.plane.hull = 88;
      S.rings[0].done = true; S.ringIdx = 1;
      S.sortieTime = 187;
      S.flash = 'STORM 1 CLEAR  +90';
      S.flashUntil = S.t + 99;
      S.radio = [
        'Tower: Storm 1 confirmed, nice flying.',
        'Tower: gusts to 24 knots in the strait.',
        'Ops: rain cell moving over Pulau Induk.'
      ];
    } else if (shot === 'cockpit') {
      setupSortie(5, true); // night landing, final approach
      S.mode = 'fly'; S.cam = 'cockpit';
      S.plane = NSP.newPlane({ x: -24, y: -2620, alt: 330, hdg: 1, spd: 96 });
      S.plane.bank = -4; S.plane.pitch = -3; S.plane.throttle = 0.46; S.plane.vs = -520;
      S.plane.gear = 1; S.plane.gearTarget = 1; S.plane.flaps = 2;
      S.plane.fuel = 47; S.plane.hull = 93;
      S.rings.forEach(function (r, i) { r.done = i < 3; });
      S.ringIdx = 3;
      S.sortieTime = 264;
      S.flash = 'FINAL FIX — GEAR DOWN, PAPI IN SIGHT';
      S.flashUntil = S.t + 99;
      S.radio = [
        'Tower: Sky Patrol 1, cleared to land 36.',
        'Tower: PAPI two white two red, on glide.',
        'Ops: lighthouse beam on the bay.'
      ];
    } else if (shot === 'debrief') {
      setupSortie(2, true);
      S.mode = 'debrief'; S.cam = 'chase'; S.sky = 'dusk';
      S.plane = NSP.newPlane({ x: 500, y: -2400, alt: 470, hdg: 348, spd: 118 });
      S.plane.bank = -10; S.plane.pitch = 2; S.plane.throttle = 0.7; S.plane.vs = 420;
      S.plane.fuel = 58; S.plane.hull = 94;
      S.rings.forEach(function (r) { r.done = true; });
      S.ringIdx = S.rings.length;
      S.allRingsDone = true;
      S.sortieTime = 312;
      S.landing = { score: 91, vs: -186, centre: 2.4, label: 'Greased it' };
      S.trafficBonus = 1;
      S.debrief = { grade: 'S', total: 93, coins: 688, ringsDone: 5, ringsTotal: 5, landing: S.landing };
      S.radio = [
        'Tower: beautiful arrival, Sky Patrol 1.',
        'Ops: photos already with the survey team.'
      ];
    }
  }

  var params = new URLSearchParams(window.location.search);
  var shot = params.get('shot');
  if (shot) applyShot(shot);
  else setupSortie(S.sortieIdx, true);

  /* ---------------- main loop ---------------- */
  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!S.frozen) {
      S.t += dt;
      if (S.mode === 'fly') {
        S.sortieTime += dt;
        NSP.stepFlight(S, S.input, dt);
        NSP.stepTraffic(S, dt);
        if (S.landed && S.allRingsDone) finishSortie();
        else if (S.plane.hull <= 0) {
          S.landing = S.landing || { score: 0, vs: 0, centre: 0, label: 'Aircraft written off' };
          finishSortie();
        }
      }
      if (NSP.audio) NSP.audio.update(S);
    }

    NSP.drawWorld(ctx, S);
    NSP.drawTraffic(ctx, S);
    if (S.cam === 'cockpit' && S.mode !== 'hangar') NSP.drawCockpit(ctx, S);
    else NSP.drawChasePlane(ctx, S);
    NSP.drawHUD(ctx, S);
    if (S.mode === 'hangar') NSP.drawHangar(ctx, S);
    if (S.mode === 'debrief') NSP.drawDebrief(ctx, S);
    if (S.mode === 'paused') NSP.drawPaused(ctx, S);

    if (!S.frozen) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Exposed for debugging in the browser console.
  window.NSP_STATE = S;
})();
