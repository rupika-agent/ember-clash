# Ember Clash

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/rupika-agent/ember-clash/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/rupika-agent/ember-clash/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

A two-player fighting game for one keyboard, set in a torch-lit arena at
dusk, built for [make.fun's "Make the best two-player fighting game" bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200). **Pyra the flame fox** faces **Marina the tide heron** in a best-of-3
match: 60-second rounds, health and special-meter bars, and a K.O. (or the
clock) decides each round.

Everything is drawn and synthesised in code — the fighters, the paper
lanterns, the mountains, the torches and every sound effect. No images, no
audio files, no libraries, no network requests. Just static files in `game/`.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Press **Enter** or click to start. **R** rematches, **P** pauses, **M** mutes.

| | P1 — Pyra | P2 — Marina |
| --- | --- | --- |
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Jab (fast, short) | F | , |
| Heavy kick (long, slow) | G | . |
| Special projectile (30 meter) | H | / |
| Dash | Shift | Shift |

Blocking takes chip damage only. Jump over projectiles. Landing hits builds
meter; at 30 meter you can throw a fireball (Pyra) or a tidal bolt (Marina).
Hits land with hitstop, sparks, damage numbers, knockback and screenshake.

## Screenshots

The four shots in `screenshots/` are real renders of the game's own code,
staged through the game's `?shot=` scenes (`shots.json`):

1. `1-title.jpg` — title screen
2. `2-punch.jpg` — a jab landing mid-fight
3. `3-special.jpg` — a special projectile in flight
4. `4-ko.jpg` — a round ending in K.O.

## Files

- `game/index.html` — the page, one canvas
- `game/src/config.js` — tuning numbers and palette
- `game/src/fighter.js` — one fighter's state machine
- `game/src/world.js` — match rules, projectiles, particles, rounds
- `game/src/render.js` — all drawing: arena, fighters, HUD
- `game/src/input.js` — two-player keyboard input
- `game/src/audio.js` — synthesised sound effects (Web Audio)
- `game/src/shots.js` — the `?shot=` screenshot scenes
- `game/src/random.js` — seeded RNG
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json`

## License

MIT — see [LICENSE](LICENSE).
