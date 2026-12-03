# Senja Balap — Sunset Circuit Racing

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/dikafebrianyanto-a11y/best-racing-game-01/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/dikafebrianyanto-a11y/best-racing-game-01/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A complete, original 2D top-down racing game for the make.fun
**best-racing-game-20261202-2000** bounty. No commercial names, art or music:
the track, the cars, the sounds and the sunset palette are all hand-made.

## The game

Race 3 laps around the **Sunset Circuit** — a winding loop with a long start
straight, a tight right-hand hairpin, a fast S-section and a late-braking
hairpin back onto the straight. Five cars on the grid: you plus four AI
opponents that rubber-band to keep the field close for the whole race.

Pick your car on the title screen:

| Car | Character |
| --- | --- |
| **KOMODO** | Grippy all-rounder — easiest through the hairpins |
| **ELANG** | Fastest on the straight, loosest in the corners |
| **BADAK** | Heavy and unshakeable — strong launch, lower top speed |

Brake early for the hairpins, carry speed out of the last corner onto the
straight, and watch the checkpoints: cutting the track cannot skip a lap.
Drift through corners to leave tyre marks and smoke; run wide and the grass
slows you down with a rumble.

## Controls

- **W / ↑** accelerate · **S / ↓** brake / reverse · **A D / ← →** steer
- **Space** brake · **P / Esc** pause · **R** restart · **M** mute
- Mouse: click a car on the title screen to pick it and race

HUD shows lap, position, speed (km/h), race timer and best lap, plus a live
minimap of the circuit. The results screen lists final positions with best
laps and total times.

## Sound

All sound is synthesised live with WebAudio — engine hum that follows your
speed, tyre skid, countdown beeps and a finish fanfare. No audio files.

## Play it

```sh
node serve.ts   # serves game/ at http://localhost:8080
```

Static files only: open `game/index.html` from any static server in desktop
Chrome. No network requests, no build step.

## Layout

- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `game/index.html` — the page
- `game/src/track.js` — the Sunset Circuit spline + lap/checkpoint math
- `game/src/cars.js` — car definitions + arcade physics (drift, off-track)
- `game/src/ai.js` — AI drivers + rubber-banding
- `game/src/particles.js` — tyre marks, smoke, dirt, sparks, speed lines
- `game/src/audio.js` — WebAudio synth (engine, skid, beeps, fanfare)
- `game/src/render.js` — world, track, cars, camera
- `game/src/hud.js` — HUD, minimap, countdown, title, pause, results
- `game/src/input.js` — keyboard + mouse state
- `game/src/game.js` — race state machine + fixed-step loop
- `game/src/main.js` — bootstrap + headless test hooks (`?autodrive=1`,
  `?laps=N`, `?car=…`)

## License

MIT — see [LICENSE](LICENSE).
