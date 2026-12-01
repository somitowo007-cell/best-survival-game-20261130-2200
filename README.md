[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/somitowo007-cell/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/somitowo007-cell/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Emberwild — Survive the Long Night

A complete, original 2D survival game in the browser. You wake on a wild
island with nothing. By day you chop wood, mine stone, pick berries and
gather fiber, hunt rabbits, and craft what the night demands: a campfire
for warmth, light and cooking, barricades to hold the wolves back, a spear
to fight with, a torch for the dark, and bandages for when it goes wrong.
At night the cold bites, hunger gnaws, and wolves prowl the edge of your
firelight. Eat, stay warm, feed the fire, and see how many days you last.

Everything is drawn and sounded in code — no image or sound files, no
commercial assets, no network requests. The island, weather and wolves are
seeded, so `?seed=N` always gives the same run.

## How to play

- **Move:** WASD or arrow keys · **Sprint:** Shift (drains hunger faster)
- **Gather / fight:** E or mouse click, aimed with the mouse
- **Eat:** Q (cooked meat first, then berries; raw meat is a gamble)
- **Craft:** 1 Campfire (3 wood + 2 stone) · 2 Barricade (4 wood) ·
  3 Spear (2 wood + 1 stone) · 4 Torch (1 wood + 1 fiber) ·
  5 Bandage (2 fiber, heals 30)
- **Pause:** P or Esc · **Mute:** M

Survival rules: hunger falls all day and starvation drains health; at
night (and in rain) warmth falls unless you stand by a lit campfire or
carry a torch, and freezing drains health too. Raw meat cooks by standing
near a lit fire. Campfires burn down — swing at one with wood in your pack
to feed it. Wolves hunt at night, fear firelight, and chew through
barricades. Score counts what you gather and build, wolves slain, and days
survived; your best is kept in the browser.

## How to run

The game is static files under `game/` with no build step. Serve it with
the included server (Node 22.18+):

```sh
node serve.ts
# open http://localhost:8080
```

To hand the entry in (copies `game/` and `screenshots/` to the output
directory and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`?seed=N` fixes the island; `?shot=title|start|play|end&seed=N` stages the
deterministic scenes listed in `shots.json` for the screenshots in
`screenshots/`.

## Layout

- `game/index.html` — the page; `game/src/` — one module per job:
  `config.js` (island, needs, recipes, palette), `world.js` (survival
  simulation: gathering, crafting, day-night, wolves), `render.js`
  (island, creatures, HUD, minimap, night light), `input.js` (keyboard +
  mouse), `audio.js` (generated sound), `random.js` (seeded RNG),
  `shots.js` (screenshot staging), `main.js` (boot and loop).
- `main.ts` — the entry program; `vendor/makefun-game.ts` — the kit's
  dossier library, unchanged. `serve.ts` — local static server.

MIT licensed — see `LICENSE`.
