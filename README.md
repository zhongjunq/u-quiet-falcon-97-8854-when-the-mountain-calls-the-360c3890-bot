# When the Mountain Calls: The ASCII Roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/zhongjunq/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890-bot/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/zhongjunq/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890-bot/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original ASCII roguelike that plays offline in a desktop browser from its
own files — no libraries, no external assets, original ASCII art throughout.

A seeded mountain pass of **nine connected regions** (Trailhead Pines to the
Summit Shrine, with gear-gated shortcuts 3=5, 5=7, 6=8) and one adventurer,
`@`, on keyboard turns. Each seed sets **exactly one quest** — recover the
Sun Bell, break the Curse Stone, or drive out the snow leopard — and hides a
**true clue** in Region 3 that tells the truth about that seed. **Gear found
in the pass gates the danger**: rope for the chasm, crampons for the icefall,
a storm lantern for the Hollow Dark, a ward charm for the curse-mist. Take
the objective and the storm rewrites the pass — rockfall seals familiar
exits, flood and ice spread, gusts rake the col, storm wolves move in — so
the way back is never the way up. Death ends the run, and every run ends
with a report: seed, quest, turns, gear, outcome.

## The tactical core

Ordinary encounters are decisions, not dice. Every beast **telegraphs its
intent**: the red tile is where it strikes next turn, and the panel prices
your options with numbers — strike (2 dmg, but you stay on the mark), brace
(halve the hit), shove it onto ice/scree/mist/chasm for crash damage, spend
gear (lantern flare, ward pulse, rope lash), or step off the mark so the
lunge misses and the beast is **EXPOSED** (+1 to your next strike). Terrain
is part of every choice: ice slides, scree and flood drain stamina, mist
burns the unwarded, gusts shove you east.

## How to play

```sh
node serve.ts
# open http://localhost:8080  (try ?seed=42 — same seed, same mountain)
```

- Move / strike by bumping: arrow keys, WASD, or hjkl (yubn for diagonals)
- **B** brace · **F** then a direction: shove · **G** use gear · **.** wait
- Reach `X` in Region 1 with the quest done to win; death ends the run
- Screenshot states: `?shot=cover|encounter|return|end&seed=42` (see shots.json)

## Layout

- `game/` — the static game (`index.html` + ES modules in `game/src/`:
  `random.js` seeded RNG, `regions.js` the nine maps, `gear.js` gates,
  `world.js` run generation + storm, `combat.js` telegraphed intents,
  `actions.js` player verbs, `render.js` ASCII + panels, `input.js`
  keyboard, `shots.js` screenshot states, `main.js` boot)
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` via the vendored make.fun library
- `serve.ts` — tiny local static server for `game/`
- `screenshots/` — four real renders of the game (cover first)

## Credits

Original ASCII art and code, written for this bounty. No external art, no
libraries, nothing loaded over the network. MIT licensed.
