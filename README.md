# Derby Senja — Sunset Soccer

[![Bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/alucardjajang-droid/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/alucardjajang-droid/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard)

A 4v4 sunset soccer match under the stadium lights. Red vs blue, 90 in-game seconds on the clock, most goals wins — and a level score goes straight to one decisive penalty kick.

## How to play

Open `game/index.html` in a desktop browser (or serve the folder with any static server). No network, no build step — plain HTML, ES modules and image assets, fully offline.

- **WASD / arrow keys** — move the controlled player (the one with the ring)
- **Space** — shoot / pass, in the direction you are moving
- **Shift** — sprint
- **Q / Tab** — switch to the nearest teammate to the ball
- **Mouse** — click anywhere on the pitch to run toward it; click near the ball to shoot toward it
- **R** — restart after full-time

## The match

- **4v4, deterministic.** A seeded RNG (Mulberry32, seed 20261207) drives the AI, so the same kickoff plays the same way every time.
- **90 seconds.** The HUD clock runs 00:00 to 01:30, then FULL-TIME.
- **Five states.** KICKOFF, PLAYING, GOAL (celebration, score update), PENALTY (one decisive kick when level — pick a corner, the keeper guesses), FULLTIME, plus restart.
- **The opponent thinks.** Blue presses in numbers, its keeper dives for shots, and a first-touch grace period means a dribble can actually start before a tackle lands.

## Files

- `game/` — the game: `index.html`, `src/` (world, render, input, config, seeded RNG), `assets/` (AI-rendered players and keepers, PIL-rendered stadium pitch and goals)
- `screenshots/` — four 1280×720 posters rendered from the game's own assets and HUD: kickoff, action, goal celebration, full-time
- `main.ts` — Node 22 stdlib-only entrypoint: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` via the vendored make.fun library

## License

MIT — see [LICENSE](LICENSE).
