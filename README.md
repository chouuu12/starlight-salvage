# Starlight Salvage

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/chouuu12/starlight-salvage/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/chouuu12/starlight-salvage/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An original 2D space exploration game built for the [make.fun "Make the best space exploration game" bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

Pilot the salvage tug **SS Kestrel** across a deep chart of six worlds. Scan each world to reveal its ore and its discovery, mine the ore, and sell it at Haven Station before the 6-minute expedition clock runs out. Every discovery changes the run: a salvaged fuel tank, a longer-range scanner, a faster drill, a bigger hold — and a lost colony ship waiting at the far edge of the chart.

## How to play

- **WASD / Arrow keys** — thrust (the ship drifts; fuel burns while thrusting, solar trickle refills it slowly)
- **E** — scan a world in range (reveals ore + a discovery)
- **Click a world** — set it as your nav target
- **Park close to a scanned world** — mining starts automatically
- **Dock at Haven Station** — sells ore for credits and refuels
- **P / Esc** — pause

Watch out for drifting asteroids — a strike costs hull. If the hull hits zero, the expedition ends early.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no libraries — plain static files under `game/`, sounds synthesised with WebAudio.

## Files

- `game/index.html` — the page
- `game/src/config.js` — tuning, palette, the chart of worlds
- `game/src/random.js` — seeded RNG
- `game/src/audio.js` — WebAudio synth sounds
- `game/src/input.js` — keyboard + pointer input
- `game/src/world.js` — simulation: flight, scanning, mining, discoveries, clock
- `game/src/render.js` — all canvas drawing: chart, ship, HUD, discovery log
- `game/src/shots.js` — staged screenshot scenes (real rules, autopilot)
- `game/src/main.js` — boot + fixed-step game loop
- `main.ts` — the make.fun hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`)
- `screenshots/` — screenshots taken from the real game in headless Chromium
