# Nusantara Sky Patrol

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/ferdizi/best-flight-game-20261220-1200-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/ferdizi/best-flight-game-20261220-1200-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

Entry for the [make.fun bounty](https://make.fun/bounty/best-flight-game-20261220-1200).

A flight game over a tropical archipelago. You are the sky patrol pilot for
nine islands — a smoking volcano, rice terraces, a fishing village, a
lighthouse bay — flying eight sorties: ring runs, a dawn cargo drop, a photo
pass, a dusk rescue, a storm slalom, a night landing, a volcano survey and a
golden-hour grand tour. Thread glowing target rings in order, manage fuel,
wind and thermals, then bring the twin-engine patrol plane home to runway 36
and get graded on the touchdown.

## How to play

Open `game/index.html` in a browser (or run `node serve.ts` and visit the
local address it prints). No build step, no network, no libraries.

- **Enter** — take off / confirm
- **WASD or arrow keys** — pitch and roll
- **R / F** (or Shift / Ctrl) — throttle up / down
- **Space** — airbrake
- **G** — landing gear, **T** — flaps
- **C** — chase / cockpit camera
- **P** — pause
- **1 / 2 / 3** in the hangar — buy wing, engine and paint upgrades

## Features

- Pseudo-3D projected archipelago: sun-glitter sea, nine islands with
  beaches, reefs, jungle, terraces and a smoking volcano, boats, birds,
  clouds, a lighthouse with a rotating beam, and a marked runway with
  threshold keys, centreline, edge lights and PAPI.
- Large chase-view aircraft with banking, propeller blur, nav lights and
  liveries, plus a full cockpit with artificial horizon, airspeed,
  altimeter, heading, vertical speed and fuel gauges.
- Honest arcade flight model: throttle/drag energy, pitch-speed trade,
  banked turns, stall with wing rock and warning, wind drift and storm
  gusts, thermals over the volcano, fuel burn, hull damage, and landing
  scoring by touchdown rate and centreline.
- Eight sorties with different skies (dawn, day, dusk, night, storm),
  objectives and rewards; career ladder from Cadet to Sky Marshal; coins,
  hangar upgrades, daily patrol bonus, pilot logbook and S/A/B/C debriefs.
- Mission board hangar: all eight sorties with sky, wind and reward, the
  next sortie brief, a three-slot weather-desk forecast, logbook, patrol
  medals and upgrade cards on one screen.
- Eight patrol medals (First Patrol to Sky Marshal) tracked live on the
  mission panel, hangar wall and debrief, plus a career progress bar.
- Full HUD: compass tape with target bug, mission checklist with medal
  wall, systems, tower-radio and weather-desk panel, minimap, big
  ALT/SPD/HDG/V/S readouts, fuel and hull bars, throttle/gear/flaps
  indicators and a target callout with leader line. Cockpit adds a
  landing checklist, radio stack and breaker row.
- Living airspace: Sky Patrol 2 flies formation off your right wing,
  a cargo twin crosses the strait, a seaplane circuits the fishing
  village and a rescue helicopter holds over the reef with a searchlight
  at dusk. Traffic shows on the minimap and systems panel, proximity
  warnings flash under the banner, clean near misses earn +40, and
  supply crates drift down under striped parachutes by the east beach.
- Synthesized WebAudio: twin-engine drone, airspeed wind, ring chimes,
  stall warble, radio blips and landing thuds. Career saves to localStorage.
- Deterministic screenshot scenes via `?shot=cover|hangar|cockpit|debrief&seed=1`,
  rendered by the real game code at 1280x800.

## Layout

- `game/index.html`, `game/style.css` — page shell
- `game/js/world-terrain.js` — world data, projection, terrain rendering
- `game/js/aircraft-render.js` — chase aircraft and cockpit
- `game/js/traffic-events.js` — wingman, traffic, rescue heli, supply drops
- `game/js/hud-instruments.js` — HUD, panels, minimap, hangar/debrief
- `game/js/missions-career.js` — sorties, ranks, upgrades, grading
- `game/js/flight-physics.js` — flight model and ring/landing logic
- `game/js/audio-synth.js` — synthesized sound
- `game/js/game-main.js` — state, input, sortie flow, screenshot modes
