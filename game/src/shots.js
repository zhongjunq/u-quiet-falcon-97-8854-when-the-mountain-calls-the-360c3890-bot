// shots.js — deterministic screenshot states, reached with ?shot=<name>&seed=<seed>.
// Each state is set up through the game's own data (gear owned, clue found,
// storm unleashed, outcome recorded), so the screenshots are real renders of
// real states a player can reach, never composited.

import { log, unleashStorm } from './world.js';
import { planIntents } from './combat.js';

let shotId = 9000;
function beast(kind, name, verb, glyph, x, y, region, hp, dmg) {
  return { id: shotId++, kind, name, verb, glyph, x, y, region, hp, maxHp: hp, dmg, intent: null, blind: 0, exposed: false, alive: true };
}
function visit(state, upTo) {
  for (let n = 1; n <= upTo; n++) { state.regions[n - 1].visited = true; state.stats.visited.add(n); }
}

export function applyShot(state, shot) {
  const p = state.player;
  if (shot === 'cover') {
    // Mid-climb: clue read, two gear pieces owned, quest and gates on show.
    p.region = 3; p.x = 24; p.y = 8; p.hp = 17; p.stam = 8;
    p.gear = { rope: true, crampons: true };
    state.clueFound = true; state.turn = 47; state.stats.gearFound = 2;
    visit(state, 3);
    for (const row of state.regions[2].tiles) for (let x = 0; x < row.length; x++) if (row[x] === '?' || row[x] === 'C') row[x] = '.';
    state.log = [
      'GEAR: Crampons (C) — gates ice ( * ): no slide, and the Region 5 icefall.',
      'The rope chasm (:) east is the 3=5 shortcut; the long way climbs through Region 4.',
      state.quest.clue,
    ];
  } else if (shot === 'encounter') {
    // Ordinary encounter on the icefall: two beasts, intents marked, verbs priced.
    p.region = 5; p.x = 20; p.y = 8; p.hp = 14; p.stam = 7;
    p.gear = { rope: true, crampons: true, lantern: true };
    state.clueFound = true; state.turn = 96; state.stats.gearFound = 3;
    visit(state, 5);
    for (const row of state.regions[4].tiles) for (let x = 0; x < row.length; x++) if (row[x] === 'L') row[x] = '.';
    const region = state.regions[4];
    region.enemies = [
      beast('w', 'wolf', 'lunges', 'w', 22, 8, 5, 5, 3),
      beast('w', 'wolf', 'lunges', 'w', 18, 6, 5, 4, 3),
      beast('r', 'raven', 'dives', 'r', 24, 5, 5, 3, 2),
    ];
    state.log = [
      'Region 5/9 — Icefall Shelf. Your crampons bite; the wolves slide.',
      'Two wolves mark your tile. The red square is where they strike next turn.',
      'Strike, brace, shove one onto the ice, flare the lantern — or step off the mark.',
    ];
  } else if (shot === 'return') {
    // Objective done: storm has sealed the familiar exit and rewritten the col.
    p.gear = { rope: true, crampons: true, lantern: true, ward: true };
    state.clueFound = true; state.quest.done = true;
    state.turn = 158; p.hp = 11; p.stam = 6; state.stats.gearFound = 4;
    visit(state, 9);
    unleashStorm(state);
    p.region = 8; p.x = 14; p.y = 8;
    const region = state.regions[7];
    region.enemies.push(beast('w', 'storm wolf', 'lunges', 'w', 18, 10, 8, 5, 3));
    log(state, 'Rockfall (%) seals 8 -> 7. The mist cut 8 -> 6 is your road now — ward charm up.');
  } else if (shot === 'end') {
    p.gear = { rope: true, crampons: true, lantern: true, ward: true };
    state.clueFound = true; state.quest.done = true; state.storm = true;
    state.phase = 'won'; state.turn = 203; p.hp = 9; p.stam = 5;
    p.region = 1; p.x = 2; p.y = 7;
    state.stats = { kills: 9, gearFound: 4, damageTaken: 23, shoves: 6, braces: 5, gearUses: 4, visited: new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]) };
    visit(state, 9);
    state.outcome = { win: true, title: 'YOU CAME DOWN ALIVE', line: `${state.quest.title} — done, and home through the changed pass: rockfall, flood and storm wolves behind you.` };
    state.log = ['Home. The mountain lets you go — this time.', 'Run report below: seed, quest, turns, gear, outcome.'];
  }
  planIntents(state);
  return state;
}
