/* Nusantara Sky Patrol — sorties, career ladder, upgrades and debriefs.
   Eight patrol sorties over the archipelago, each with its own sky, wind,
   ring course and objective. Finishing sorties earns coins and rank;
   coins buy wing, engine and paint upgrades in the hangar. */
(function () {
  'use strict';
  var NSP = window.NSP;

  /* Ring courses are waypoint lists: x, y, altitude (m), label. */
  var SORTIES = [
    {
      id: 'ring-run', name: '1 · Ring Run', sky: 'day', windDir: 90, windKt: 6, storm: false,
      brief: 'Thread the training rings north of Pulau Induk, then land on runway 36.',
      objective: 'Fly 5 rings in order, land on RWY 36', reward: 220,
      start: { x: 0, y: -1500, alt: 330, hdg: 0, spd: 118 },
      rings: [
        [0, -620, 335, 'RING 1'], [260, 240, 360, 'RING 2'], [-240, 1100, 390, 'RING 3'],
        [180, 1960, 420, 'RING 4'], [0, 2820, 450, 'RING 5']
      ]
    },
    {
      id: 'cargo-drop', name: '2 · Cargo Drop', sky: 'dawn', windDir: 140, windKt: 9, storm: false,
      brief: 'Dawn supply run to Pulau Nelayan. Cross the drop gates low and steady.',
      objective: 'Cross 4 drop gates, return and land', reward: 300,
      start: { x: -400, y: -1200, alt: 300, hdg: 30, spd: 112 },
      rings: [
        [900, -200, 300, 'GATE A'], [2100, 500, 270, 'GATE B'],
        [3200, -600, 240, 'DROP ZONE'], [1500, -1500, 320, 'GATE C']
      ]
    },
    {
      id: 'photo-pass', name: '3 · Photo Pass', sky: 'day', windDir: 200, windKt: 5, storm: false,
      brief: 'Survey photographers want the terraces and the lighthouse framed in rings.',
      objective: 'Frame 5 photo rings, land before fuel runs low', reward: 340,
      start: { x: 300, y: -900, alt: 420, hdg: 350, spd: 108 },
      rings: [
        [1500, 900, 430, 'PHOTO 1'], [2700, 2000, 470, 'TERRACES'], [1200, 2600, 500, 'PHOTO 3'],
        [820, 1560, 300, 'LIGHTHOUSE'], [-300, 400, 360, 'PHOTO 5']
      ]
    },
    {
      id: 'rescue-beacon', name: '4 · Rescue Beacon', sky: 'dusk', windDir: 250, windKt: 12, storm: false,
      brief: 'A fishing boat fired a flare off Pulau Karang. Find the beacon rings at dusk.',
      objective: 'Reach 4 beacon rings, land at dusk', reward: 420,
      start: { x: 0, y: -600, alt: 360, hdg: 320, spd: 122 },
      rings: [
        [-1200, 200, 340, 'BEACON 1'], [-2600, -500, 300, 'BEACON 2'],
        [-3300, -900, 260, 'RESCUE'], [-1500, -1800, 330, 'BEACON 4']
      ]
    },
    {
      id: 'storm-slalom', name: '5 · Storm Slalom', sky: 'storm', windDir: 300, windKt: 24, storm: true,
      brief: 'A squall line is crossing the strait. Slalom the rings, mind the gusts.',
      objective: 'Slalom 6 storm rings, land in the rain', reward: 540,
      start: { x: -600, y: -1900, alt: 380, hdg: 12, spd: 126 },
      rings: [
        [-420, -900, 390, 'STORM 1'], [380, -80, 430, 'STORM 2'], [-460, 820, 400, 'STORM 3'],
        [420, 1720, 460, 'STORM 4'], [-380, 2620, 430, 'STORM 5'], [120, 3500, 480, 'STORM 6']
      ]
    },
    {
      id: 'night-landing', name: '6 · Night Landing', sky: 'night', windDir: 60, windKt: 7, storm: false,
      brief: 'Night circuit: follow the lit rings, trust the PAPI, grease the landing.',
      objective: 'Fly 4 lit rings, night landing on RWY 36', reward: 560,
      start: { x: 900, y: -2100, alt: 400, hdg: 338, spd: 110 },
      rings: [
        [500, -1200, 380, 'NIGHT 1'], [-500, -300, 350, 'NIGHT 2'],
        [-700, 800, 330, 'NIGHT 3'], [0, -1500, 300, 'FINAL FIX']
      ]
    },
    {
      id: 'volcano-survey', name: '7 · Volcano Survey', sky: 'dawn', windDir: 170, windKt: 10, storm: false,
      brief: 'Circle Gunung Api and sample the plume. Thermals over the crater lift hard.',
      objective: 'Survey 5 rings around the volcano, land', reward: 640,
      start: { x: -300, y: -800, alt: 520, hdg: 330, spd: 124 },
      rings: [
        [-1100, 1100, 620, 'SURVEY 1'], [-1950, 2000, 780, 'PLUME'], [-2800, 3000, 840, 'SURVEY 3'],
        [-1800, 3800, 800, 'SURVEY 4'], [-600, 2800, 660, 'SURVEY 5']
      ]
    },
    {
      id: 'grand-tour', name: '8 · Grand Tour', sky: 'dusk', windDir: 110, windKt: 8, storm: false,
      brief: 'The full archipelago tour at golden hour. Every island, one flight.',
      objective: 'Tour 7 island rings, land for the logbook', reward: 900,
      start: { x: 0, y: -1700, alt: 460, hdg: 0, spd: 128 },
      rings: [
        [1500, 400, 470, 'NELAYAN'], [2800, 2100, 520, 'SAWAH'], [600, 4200, 560, 'UTARA'],
        [-1950, 2700, 720, 'GUNUNG API'], [-3300, -900, 470, 'KARANG'],
        [-900, -3200, 500, 'SELATAN'], [0, -1900, 380, 'HOME']
      ]
    }
  ];
  NSP.SORTIES = SORTIES;

  var RANKS = [
    { title: 'Cadet', need: 0 }, { title: 'Pilot Officer', need: 1 },
    { title: 'Flight Lieutenant', need: 2 }, { title: 'Squadron Leader', need: 3 },
    { title: 'Wing Commander', need: 5 }, { title: 'Group Captain', need: 6 },
    { title: 'Air Commodore', need: 7 }, { title: 'Sky Marshal', need: 8 }
  ];
  NSP.RANKS = RANKS;
  NSP.rankFor = function (doneCount) {
    var rank = RANKS[0];
    RANKS.forEach(function (r) { if (doneCount >= r.need) rank = r; });
    return rank;
  };
  NSP.nextRank = function (doneCount) {
    for (var i = 0; i < RANKS.length; i++) if (doneCount < RANKS[i].need) return RANKS[i];
    return null;
  };

  var UPGRADES = [
    { key: 'wing', name: 'Wing Kit', desc: 'Lower stall speed, crisper roll', base: 260 },
    { key: 'engine', name: 'Engine Tune', desc: 'More thrust, faster climb', base: 320 },
    { key: 'paint', name: 'Paint Shop', desc: 'New patrol livery each visit', base: 140 }
  ];
  NSP.UPGRADES = UPGRADES;
  NSP.upgradeCost = function (S, key) {
    var def = UPGRADES.filter(function (u) { return u.key === key; })[0];
    return def.base + S.upgrades[key] * 180;
  };

  /* Build the live ring objects for a sortie. */
  NSP.buildRings = function (sortie) {
    return sortie.rings.map(function (r, i) {
      return { x: r[0], y: r[1], alt: r[2], r: 68, label: r[3], done: false, index: i };
    });
  };

  /* Grade a finished sortie from rings, landing quality, time and hull. */
  NSP.gradeSortie = function (S) {
    var ringsDone = S.rings.filter(function (r) { return r.done; }).length;
    var ringFrac = S.rings.length ? ringsDone / S.rings.length : 0;
    var landing = S.landing || { score: 0, vs: 0, centre: 0, label: 'No landing' };
    var timeBonus = NSP.clamp(1 - S.sortieTime / 420, 0, 1);
    var total = ringFrac * 55 + landing.score * 0.30 + timeBonus * 8 + (S.plane.hull / 100) * 7;
    var grade = total >= 88 ? 'S' : total >= 74 ? 'A' : total >= 58 ? 'B' : total >= 40 ? 'C' : 'D';
    var coins = Math.round(S.sortie.reward * (0.35 + ringFrac * 0.65) + landing.score * 1.6);
    if (grade === 'S') coins += 150;
    return {
      grade: grade, total: Math.round(total), coins: coins,
      ringsDone: ringsDone, ringsTotal: S.rings.length, landing: landing
    };
  };

  /* Patrol medals: long-term goals pinned to the mission board, the
     hangar wall and the debrief. Each medal reads the live career
     state, so earning one is a real event, not decoration. */
  var MEDALS = [
    { id: 'first-patrol', name: 'First Patrol', desc: 'Finish any sortie',
      earned: function (S) { return S.doneCount >= 1; } },
    { id: 'ring-master', name: 'Ring Master', desc: 'Clear 3 sorties clean',
      earned: function (S) { return S.doneCount >= 3; } },
    { id: 'storm-rider', name: 'Storm Rider', desc: 'Beat the Storm Slalom',
      earned: function (S) { return S.doneSorties.indexOf('storm-slalom') >= 0; } },
    { id: 'night-owl', name: 'Night Owl', desc: 'Land the Night Landing',
      earned: function (S) { return S.doneSorties.indexOf('night-landing') >= 0; } },
    { id: 'volcano-watch', name: 'Volcano Watch', desc: 'Survey Gunung Api',
      earned: function (S) { return S.doneSorties.indexOf('volcano-survey') >= 0; } },
    { id: 'sky-marshal', name: 'Sky Marshal', desc: 'Fly all 8 sorties',
      earned: function (S) { return S.doneCount >= 8; } },
    { id: 'coin-hoard', name: 'Coin Hoard', desc: 'Hold 1,000 coins at once',
      earned: function (S) { return S.coins >= 1000; } },
    { id: 'ace-score', name: 'Ace Score', desc: 'Reach 4,000 total score',
      earned: function (S) { return S.score >= 4000; } }
  ];
  NSP.MEDALS = MEDALS;
  NSP.medalsEarned = function (S) {
    return MEDALS.filter(function (m) { return m.earned(S); });
  };

  /* Weather desk: a three-slot forecast for the sortie on the board.
     Wind veers and freshens through the day; the storm sortie gets a
     squall warning instead of a fair-weather outlook. */
  NSP.forecastFor = function (sortie) {
    var slots = ['NOW', '+1H', '+2H'];
    var outlook = {
      day: ['Sea breeze', 'Cumulus up', 'Thermals'],
      dawn: ['Strait mist', 'Mist lifting', 'Light east'],
      dusk: ['Golden calm', 'Haze rising', 'Dusk 18:12'],
      night: ['Clear moon', 'Dew forming', 'Late fog'],
      storm: ['Squall near', 'Gusts 24kt', 'Rain easing']
    }[sortie.sky] || ['Fair', 'Fair', 'Fair'];
    return slots.map(function (slot, i) {
      var dir = (sortie.windDir + i * 20) % 360;
      var kt = Math.max(2, sortie.windKt + (i === 1 ? 3 : i === 2 ? -1 : 0));
      return {
        slot: slot,
        wind: String(dir).padStart(3, '0') + '°/' + kt + 'kt',
        note: outlook[i]
      };
    });
  };

  NSP.DAILY_BONUS = 120;
  NSP.dailyBonusAvailable = function (save) {
    var today = new Date().toDateString();
    return save.lastDaily !== today;
  };
})();
