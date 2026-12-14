// actions.js — everything the adventurer can do on a keyboard turn: move
// (with ice slide, scree/flood stamina, mist burn, storm gusts), strike by
// bumping, brace, shove, spend gear, pick things up, and travel the exits
// between the nine regions. Each action that spends a turn lets the beasts
// act on their telegraphed intents.

import { tileAt, setTile, beastAt, log, unleashStorm } from './world.js';
import { GEAR, hazardNote } from './gear.js';
import { beastsAct, hurtBeast, hurtPlayer, planIntents } from './combat.js';

const GEAR_BY_GLYPH = Object.fromEntries(Object.values(GEAR).map((g) => [g.glyph, g]));

function endTurn(state) {
  state.turn++;
  const p = state.player;
  const t = tileAt(state, p.region, p.x, p.y);
  if (t === '&' && !p.gear.ward) hurtPlayer(state, 1, 'Curse-mist burns unwarded skin');
  if (t === '»') {
    const nx = p.x + 1;
    if (!'#T%:'.includes(tileAt(state, p.region, nx, p.y)) && !beastAt(state, p.region, nx, p.y)) {
      p.x = nx;
      log(state, 'A storm gust (») shoves you east.');
    }
  }
  if (state.phase !== 'dead' && state.phase !== 'won') beastsAct(state);
  else planIntents(state);
}

function travel(state, dest) {
  const p = state.player;
  const from = p.region;
  const region = state.regions[dest - 1];
  region.visited = true;
  state.stats.visited.add(dest);
  // Arrive beside the exit tile that points back where we came from.
  outer: for (let y = 0; y < region.tiles.length; y++) for (let x = 0; x < region.tiles[y].length; x++) {
    if (region.tiles[y][x] === String(from)) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
        const t = tileAt(state, dest, x + dx, y + dy);
        if (!'#T%:'.includes(t) && !/[0-9]/.test(t) && !beastAt(state, dest, x + dx, y + dy)) {
          p.region = dest; p.x = x + dx; p.y = y + dy;
          break outer;
        }
      }
      p.region = dest; p.x = x; p.y = y;
      break outer;
    }
  }
  log(state, `Region ${dest}/9 — ${region.name}.${state.storm && region.changed.size ? ' The storm has rewritten this place.' : ''}`);
  if (dest === 6 && !p.gear.lantern) log(state, 'Dark. Without a lantern you see only 2 tiles.');
  if (dest === 6 && p.gear.lantern) log(state, 'Your storm lantern holds the dark back.');
}

function pickup(state, x, y, t) {
  const p = state.player;
  if (GEAR_BY_GLYPH[t]) {
    const g = GEAR_BY_GLYPH[t];
    p.gear[g.id] = true;
    state.stats.gearFound++;
    setTile(state, p.region, x, y, '.');
    log(state, `GEAR: ${g.name} (${g.glyph}) — gates ${g.gates}.`);
    return true;
  }
  if (t === '?') {
    state.clueFound = true;
    setTile(state, p.region, x, y, '.');
    log(state, state.quest.clue);
    return true;
  }
  if (t === state.quest.glyph && state.quest.type !== 'beast' && !state.quest.done) {
    state.quest.done = true;
    setTile(state, p.region, x, y, '.');
    log(state, state.quest.doneText);
    unleashStorm(state);
    return true;
  }
  return false;
}

export function move(state, dx, dy) {
  if (state.phase === 'dead' || state.phase === 'won') return;
  const p = state.player;
  let nx = p.x + dx, ny = p.y + dy;
  const beast = beastAt(state, p.region, nx, ny);
  if (beast) { // bump = strike
    const ground = tileAt(state, p.region, p.x, p.y);
    let dmg = 2 + (beast.exposed ? 1 : 0);
    if (p.gear.crampons && (ground === '*' || ground === '^')) dmg += 1;
    hurtBeast(state, beast, dmg, `You strike the ${beast.name}${beast.exposed ? ' while EXPOSED' : ''}`);
    endTurn(state);
    return;
  }
  const t = tileAt(state, p.region, nx, ny);
  if ('#T%'.includes(t)) { log(state, t === '%' ? 'Fresh rockfall (%) blocks the way — the pass has changed.' : 'Rock and pine say no.'); return; }
  if (t === ':' && !p.gear.rope) { log(state, 'A chasm (:) — no rope, no crossing. Rope waits in Region 2.'); return; }
  if (t === 'X') {
    if (state.quest.done) {
      p.x = nx; p.y = ny;
      state.phase = 'won';
      state.outcome = { win: true, title: 'YOU CAME DOWN ALIVE', line: `${state.quest.title} — done, and home through the changed pass.` };
      log(state, 'Home. The mountain lets you go — this time.');
    } else log(state, 'The trailhead home. The mountain still calls: finish the quest first.');
    endTurn(state);
    return;
  }
  if (/[1-9]/.test(t)) { travel(state, Number(t)); endTurn(state); return; }
  p.x = nx; p.y = ny;
  pickup(state, nx, ny, t);
  const ground = tileAt(state, p.region, p.x, p.y);
  if (ground === '^' || ground === '~') { p.stam = Math.max(0, p.stam - 1); log(state, `${ground === '^' ? 'Scree (^)' : 'Floodwater (~)'} costs 1 stamina.`); }
  if (ground === ':' && p.gear.rope) { p.stam = Math.max(0, p.stam - 1); log(state, 'You cross on your rope, hand over hand.'); }
  if (ground === '*' && !p.gear.crampons) {
    let slid = 0;
    while (tileAt(state, p.region, p.x, p.y) === '*') {
      const sx = p.x + dx, sy = p.y + dy;
      const st = tileAt(state, p.region, sx, sy);
      if ('#T%:'.includes(st) || beastAt(state, p.region, sx, sy) || /[1-9X]/.test(st)) break;
      p.x = sx; p.y = sy; slid++;
      pickup(state, p.x, p.y, tileAt(state, p.region, p.x, p.y));
    }
    if (slid) log(state, `Bare ice (*): you slide ${slid} tile${slid > 1 ? 's' : ''}. Crampons (Region 3) would stop this.`);
  }
  const note = hazardNote(tileAt(state, p.region, p.x, p.y), p.gear);
  if (note) log(state, `Here: ${note}.`);
  endTurn(state);
}

export function wait(state) {
  if (state.phase === 'dead' || state.phase === 'won') return;
  const p = state.player;
  p.stam = Math.min(p.maxStam, p.stam + 2);
  log(state, 'You wait, breathing thin air. +2 stamina.');
  endTurn(state);
}

export function brace(state) {
  if (state.phase === 'dead' || state.phase === 'won') return;
  const p = state.player;
  p.braced = true;
  p.stam = Math.min(p.maxStam, p.stam + 2);
  state.stats.braces++;
  log(state, 'You brace behind your pack: next hit halved, +2 stamina.');
  endTurn(state);
}

export function shove(state, dx, dy) {
  if (state.phase === 'dead' || state.phase === 'won') return;
  const p = state.player;
  const beast = beastAt(state, p.region, p.x + dx, p.y + dy);
  if (!beast) { log(state, 'Nothing there to shove.'); return; }
  if (p.stam < 2) { log(state, 'Too winded to shove (needs 2 stamina). Brace or wait.'); return; }
  p.stam -= 2;
  state.stats.shoves++;
  const ground = tileAt(state, p.region, beast.x, beast.y);
  let steps = ground === '^' ? 2 : 1;
  while (steps-- > 0 && beast.alive) {
    const nx = beast.x + dx, ny = beast.y + dy;
    const t = tileAt(state, p.region, nx, ny);
    if (t === ':') { hurtBeast(state, beast, 99, `Shoved into the chasm, the ${beast.name} falls`); break; }
    if ('#T%'.includes(t) || beastAt(state, p.region, nx, ny)) { hurtBeast(state, beast, 2, `Shoved into rock, the ${beast.name} crashes`); break; }
    beast.x = nx; beast.y = ny;
    if (t === '*') { // ice slide
      while (tileAt(state, p.region, beast.x, beast.y) === '*') {
        const sx = beast.x + dx, sy = beast.y + dy;
        if ('#T%:'.includes(tileAt(state, p.region, sx, sy)) || beastAt(state, p.region, sx, sy)) {
          hurtBeast(state, beast, 3, `Sliding on ice into rock, the ${beast.name} crashes`);
          break;
        }
        beast.x = sx; beast.y = sy;
      }
      break;
    }
    if (t === '&') hurtBeast(state, beast, 2, `Shoved into curse-mist, the ${beast.name} burns`);
    if (t === '~') hurtBeast(state, beast, 1, `Shoved into floodwater, the ${beast.name} flounders`);
  }
  if (beast.alive) log(state, `You shove the ${beast.name} ${dx > 0 ? 'east' : dx < 0 ? 'west' : dy > 0 ? 'south' : 'north'} — its marked strike is ruined.`);
  beast.intent = { kind: 'hunt' };
  endTurn(state);
}

export function useGear(state) {
  if (state.phase === 'dead' || state.phase === 'won') return;
  const p = state.player;
  const near = state.regions[p.region - 1].enemies.filter((e) => e.alive);
  const dist = (e) => Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
  if (p.stam < 3) { log(state, 'Too winded for gear work (needs 3 stamina).'); return; }
  if (p.gear.lantern && near.some((e) => dist(e) <= 1)) {
    p.stam -= 3; state.stats.gearUses++;
    for (const e of near) if (dist(e) <= 1) { e.blind = 1; e.intent = { kind: 'blind' }; }
    log(state, 'Lantern FLARE: adjacent beasts are blinded for 1 turn.');
  } else if (p.gear.ward && near.some((e) => dist(e) <= 2)) {
    p.stam -= 3; state.stats.gearUses++;
    for (const e of near) if (dist(e) <= 2) {
      const dx = Math.sign(e.x - p.x), dy = Math.sign(e.y - p.y);
      for (let i = 0; i < 2; i++) {
        const nx = e.x + dx, ny = e.y + dy;
        if ('#T%:'.includes(tileAt(state, p.region, nx, ny)) || beastAt(state, p.region, nx, ny)) break;
        e.x = nx; e.y = ny;
      }
      e.intent = { kind: 'hunt' };
      if (e.kind === 'y') hurtBeast(state, e, 2, 'The ward pulse sears the wraith');
    }
    log(state, 'Ward PULSE: beasts are repelled 2 tiles.');
  } else if (p.gear.rope && near.some((e) => dist(e) >= 2 && dist(e) <= 3)) {
    const e = near.filter((b) => dist(b) >= 2 && dist(b) <= 3).sort((a, b) => dist(a) - dist(b))[0];
    p.stam -= 3; state.stats.gearUses++;
    const dx = Math.sign(p.x - e.x), dy = Math.sign(p.y - e.y);
    const nx = e.x + (dx || 0), ny = e.y + (dx ? 0 : dy);
    if (!'#T%:'.includes(tileAt(state, p.region, nx, ny))) { e.x = nx; e.y = ny; }
    e.exposed = true; e.intent = { kind: 'hunt' };
    log(state, `Rope LASH: you haul the ${e.name} off its mark — EXPOSED.`);
  } else if (p.gear.crampons && near.some((e) => dist(e) <= 1)) {
    const e = near.filter((b) => dist(b) <= 1)[0];
    p.stam -= 3; state.stats.gearUses++;
    hurtBeast(state, e, 3, `Crampon KICK to the ${e.name}`);
  } else {
    log(state, 'No gear verb fits here. Gear: ' + (Object.keys(p.gear).length ? Object.keys(p.gear).join(', ') : 'none yet — find R, C, L, W in the pass.'));
    return;
  }
  endTurn(state);
}
