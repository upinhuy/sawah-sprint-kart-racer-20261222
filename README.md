# Sawah Sprint — Balapan Kart Kampung

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/upinhuy/sawah-sprint-kart-racer-20261222/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/upinhuy/sawah-sprint-kart-racer-20261222/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

A complete, original top-down kart racer that runs in a desktop browser from
static files — no network request, no library, no build step. Built for the
[make.fun "Make the best kart racer game" bounty](https://make.fun/bounty/best-kart-racer-game-20261222-1600).

Play it: open `game/index.html` in desktop Chrome, or serve `game/` with
`node serve.ts` and open http://localhost:8080.

## The game

**Sawah Sprint** races 8 karts around *Sirkuit Sawah Senja*, an original
rice-field circuit: 3 laps, a starting grid, item boxes, a lap counter, a
live position, a minimap, and a checkered finish line you can cross first.

- **Drive:** Arrow keys / WASD. **Drift:** hold Shift while steering, release
  for a mini-turbo. **Item:** Space. **Pause:** P. **Mute:** M. Mouse clicks
  the on-screen buttons.
- **Items:** Cabai Turbo (boost), Minyak (oil slick — spins the next kart
  exactly once), Tameng Bambu (shield that eats one hit), Petasan (a rocket
  that chases the kart ahead).
- **Depth:** a dirt shortcut cuts the infield from the right side to the left
  — find it and you skip the whole top of the circuit. Karts behind get the
  comeback items more often, and a light rubber band keeps the pack racing.
- **Sound:** everything is synthesised with WebAudio — engine hum, pickups,
  boost, hits, and a finish fanfare. No audio files.

## Layout

- `game/` — the playable game: `index.html` plus one-job modules in `src/`
  (`config`, `random`, `track`, `kart`, `items`, `racers`, `race`, `render`,
  `audio`, `input`, `shots`, `main`).
- `screenshots/` — four real renders of the game's own code: the race, the
  starting grid, an item in hand, and the finish.
- `main.ts` — the entry program (Node 22, standard library only): copies
  `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's library, copied unchanged.

## Play it

```sh
node serve.ts
# open http://localhost:8080 in desktop Chrome
```

Screenshot scenes (deterministic, same seed gives the same frame):

```sh
node serve.ts
# http://localhost:8080/?shot=start&seed=7
# http://localhost:8080/?shot=race&seed=7
# http://localhost:8080/?shot=items&seed=7
# http://localhost:8080/?shot=finish&seed=7
```

## Referral

Built by [@ipinchan](https://make.fun/r/hv9zk8y5) — referral code `hv9zk8y5`.
