// world.js — builds a seeded run: nine regions, exactly one quest, one true
// clue, gear in the pass, beasts with telegraphed intents, and the storm that
// rewrites the pass once the objective is taken, so the way back is not the
// way up. Pure logic, no DOM: node can import this for headless tests.

import { makeRng } from './random.js';
import { TEMPLATES, REGION_NAMES, WIDTH, HEIGHT } from './regions.js';
import { GEAR } from './gear.js';

export const BEASTS = {
  m: { glyph: 'm', name: 'marmot', hp: 3, dmg: 1, verb: 'nips' },
  g: { glyph: 'g', name: 'goat', hp: 5, dmg: 2, verb: 'charges' },
  i: { glyph: 'i', name: 'ibex', hp: 6, dmg: 2, verb: 'rams' },
  w: { glyph: 'w', name: 'wolf', hp: 5, dmg: 3, verb: 'lunges' },
  r: { glyph: 'r', name: 'raven', hp: 3, dmg: 2, verb: 'dives' },
  y: { glyph: 'y', name: 'wraith', hp: 6, dmg: 3, verb: 'withers' },
  p: { glyph: 'p', name: 'snow leopard', hp: 11, dmg: 3, verb: 'pounces' },
};
const POOL = [['m', 'g'], ['g', 'm'], ['g', 'i'], ['i', 'g'], ['w', 'r'], ['y', 'w'], ['y', 'r'], ['r', 'w'], ['w', 'y']];

export const QUESTS = {
  relic: {
    type: 'relic', glyph: '$', title: 'RECOVER THE SUN BELL',
    goal: 'Take the Sun Bell ($) from the Summit Shrine (Region 9), then get home to X.',
    clue: "True clue (frozen journal, Region 3): 'The Sun Bell hangs in the Summit Shrine. Crampons in the Cairn Shoulder stop the icefall slide. Take the bell and the storm will rewrite your road home.'",
    doneText: 'You lift the Sun Bell. It rings once, and the mountain answers with storm.',
  },
  curse: {
    type: 'curse', glyph: 'K', title: 'BREAK THE CURSE STONE',
    goal: 'Break the Curse Stone (K) in the Summit Shrine (Region 9), then get home to X.',
    clue: "True clue (carved cairn, Region 3): 'The curse is a stone in the Summit Shrine. A Ward Charm in the Hollow Dark turns the curse-mist aside. Break the stone and the pass will change behind you.'",
    doneText: 'The Curse Stone splits with a sound like ice. Mist pours downhill; the storm rises.',
  },
  beast: {
    type: 'beast', glyph: 'p', title: 'DRIVE OUT THE SNOW LEOPARD',
    goal: 'Drive the snow leopard (p) from the Summit Shrine (Region 9), then get home to X.',
    clue: "True clue (scratched slate, Region 3): 'The leopard dens in the Summit Shrine and pounces at the tile it marks. Brace, shove it onto bad ground, or step off the mark and strike it exposed.'",
    doneText: 'The leopard is gone from the shrine. Snow begins to fall sideways.',
  },
};

let nextId = 1;
function makeBeast(kind, x, y, region) {
  const b = BEASTS[kind];
  return { id: nextId++, kind, glyph: b.glyph, name: b.name, verb: b.verb, x, y, region, hp: b.hp, maxHp: b.hp, dmg: b.dmg, intent: null, blind: 0, exposed: false, alive: true };
}

// Gear-gated bands that span a whole region, so the gate cannot be walked around.
const GATE_BANDS = { 3: { cols: [39, 40, 41, 42], tile: ':' }, 5: { cols: [42, 43], tile: '*' }, 6: { cols: [41, 42], tile: '&' } };

export function createRun(seed) {
  const rng = makeRng(seed);
  const quest = { ...QUESTS[rng.pick(['relic', 'curse', 'beast'])], done: false };
  const regions = TEMPLATES.map((rows, idx) => {
    const tiles = rows.map((row) => [...row]);
    const band = GATE_BANDS[idx + 1];
    if (band) for (let y = 1; y < HEIGHT - 1; y++) for (const x of band.cols) {
      if (!/[0-9RCLW?OXS]/.test(tiles[y][x])) tiles[y][x] = band.tile;
    }
    const spawns = [];
    let start = null;
    for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
      if (tiles[y][x] === 'e') { spawns.push([x, y]); tiles[y][x] = '.'; }
      if (tiles[y][x] === 'S') { start = [x, y]; tiles[y][x] = '.'; }
    }
    const count = idx === 0 ? 2 : rng.int(2, 4);
    const enemies = rng.shuffle(spawns).slice(0, count)
      .map(([x, y]) => makeBeast(rng.pick(POOL[idx]), x, y, idx + 1));
    return { n: idx + 1, name: REGION_NAMES[idx], tiles, enemies, visited: idx === 0, changed: new Set() };
  });
  // The objective waits in the shrine (the O tile of Region 9).
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
    if (regions[8].tiles[y][x] === 'O') {
      quest.x = x; quest.y = y;
      regions[8].tiles[y][x] = quest.type === 'beast' ? '.' : quest.glyph;
      if (quest.type === 'beast') regions[8].enemies.push(makeBeast('p', x, y, 9));
    }
  }
  const state = {
    seed: String(seed), rng, quest, regions, turn: 0, phase: 'out',
    player: { region: 1, x: 6, y: 7, hp: 20, maxHp: 20, stam: 10, maxStam: 10, braced: false, gear: {} },
    clueFound: false, storm: false, outcome: null,
    stats: { kills: 0, gearFound: 0, damageTaken: 0, shoves: 0, braces: 0, gearUses: 0, visited: new Set([1]) },
    log: [
      `Seed ${seed} — one quest: ${quest.title}.`,
      'Find the true clue (?) in Region 3. Gear in the pass gates the danger ahead.',
      'Death ends the run. Reach X in Region 1 with the quest done to win.',
    ],
  };
  return state;
}

export function tileAt(state, region, x, y) {
  if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) return '#';
  return state.regions[region - 1].tiles[y][x];
}
export function setTile(state, region, x, y, ch, changed = false) {
  const r = state.regions[region - 1];
  r.tiles[y][x] = ch;
  if (changed) r.changed.add(`${x},${y}`);
}
export function beastAt(state, region, x, y) {
  return state.regions[region - 1].enemies.find((e) => e.alive && e.x === x && e.y === y) || null;
}
export function log(state, line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

// The pass changed: called the moment the objective is taken/done. Rockfall
// seals familiar exits (forcing the gear shortcuts), flood and ice spread,
// wind gusts rake the col, and storm beasts move in. Changed tiles are
// remembered so the renderer can paint them as NEW.
export function unleashStorm(state) {
  if (state.storm) return;
  state.storm = true;
  state.phase = 'return';
  const rng = state.rng;
  const seal = (region, digit, why) => {
    const r = state.regions[region - 1];
    for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
      if (r.tiles[y][x] === digit) { setTile(state, region, x, y, '%', true); }
    }
    log(state, `CHANGED: ${why}`);
  };
  seal(8, '7', 'rockfall seals Region 8 -> 7. Return via the mist cut 8 -> 6.');
  if (state.player.gear.rope) seal(4, '3', 'rockfall seals Region 4 -> 3. Cross back by the rope chasm 5 -> 3.');
  // Flood the low regions, spread ice on the stair, gust the col.
  const scatter = (region, from, to, n) => {
    const r = state.regions[region - 1];
    const spots = [];
    for (let y = 1; y < HEIGHT - 1; y++) for (let x = 1; x < WIDTH - 1; x++) {
      if (from.includes(r.tiles[y][x])) spots.push([x, y]);
    }
    for (const [x, y] of rng.shuffle(spots).slice(0, n)) setTile(state, region, x, y, to, true);
  };
  scatter(1, '.,', '~', 16); scatter(2, '.,', '~', 12);
  scatter(4, '.^', '*', 14); scatter(3, ".'", '*', 10);
  scatter(8, ".'", '»', 18); scatter(7, '.&', '&', 12);
  for (const region of [2, 5, 7]) {
    const r = state.regions[region - 1];
    for (let tries = 0; tries < 60; tries++) {
      const x = rng.int(3, WIDTH - 4), y = rng.int(2, HEIGHT - 3);
      if ('.,'.includes(r.tiles[y][x]) && !beastAt(state, region, x, y)) {
        r.enemies.push(makeBeast('w', x, y, region));
        r.changed.add(`${x},${y}`);
        break;
      }
    }
  }
  log(state, 'THE PASS HAS CHANGED: % rockfall, ~ flood, * new ice, » storm gusts, new wolves.');
  log(state, 'Get home to X in Region 1 — by a different road than you came.');
}

export function gearList(state) {
  return Object.values(GEAR).map((g) => ({ ...g, owned: !!state.player.gear[g.id] }));
}
