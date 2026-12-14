// combat.js — ordinary encounters as a real tactical choice. Every beast
// telegraphs its intent: a beast within reach marks the tile it will strike
// next turn (painted red on the map and named in the panel). The player can
// strike first, brace to halve it, shove the beast onto bad ground, spend
// gear, or simply step off the marked tile so the lunge misses and the beast
// is EXPOSED (+1 damage taken). Terrain — ice, scree, chasm, mist, gusts —
// is part of every one of those decisions.

import { tileAt, beastAt, log, unleashStorm } from './world.js';

export const BLOCKED = '#T%';
export function passableForBeast(state, region, x, y) {
  const t = tileAt(state, region, x, y);
  return !BLOCKED.includes(t) && t !== ':' && !/[0-9X]/.test(t) && !beastAt(state, region, x, y);
}

export function planIntents(state) {
  const p = state.player;
  for (const region of state.regions) for (const e of region.enemies) {
    if (!e.alive) { e.intent = null; continue; }
    if (e.region !== p.region || e.blind > 0) { e.intent = e.blind > 0 ? { kind: 'blind' } : null; continue; }
    const dist = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
    if (dist <= 3) e.intent = { kind: 'strike', x: p.x, y: p.y, dmg: e.dmg };
    else if (dist <= 9) e.intent = { kind: 'hunt' };
    else e.intent = null;
  }
}

export function hurtPlayer(state, dmg, why) {
  const p = state.player;
  const dealt = p.braced ? Math.ceil(dmg / 2) : dmg;
  p.hp -= dealt;
  state.stats.damageTaken += dealt;
  log(state, `${why} — you take ${dealt} damage${p.braced ? ' (braced: halved)' : ''}. HP ${Math.max(0, p.hp)}/${p.maxHp}.`);
  if (p.hp <= 0 && state.phase !== 'dead') {
    state.phase = 'dead';
    state.outcome = { win: false, title: 'THE MOUNTAIN KEEPS YOU', line: `Death ends the run in Region ${p.region}. The quest — ${state.quest.title.toLowerCase()} — goes unfinished.` };
    log(state, 'You fall. Death ends the run.');
  }
}

export function hurtBeast(state, e, dmg, why) {
  e.hp -= dmg;
  log(state, `${why} — ${e.name} takes ${dmg} (HP ${Math.max(0, e.hp)}/${e.maxHp}).`);
  if (e.hp <= 0 && e.alive) {
    e.alive = false;
    e.intent = null;
    state.stats.kills++;
    log(state, `The ${e.name} is ${e.kind === 'p' ? 'driven from the shrine' : 'down'}.`);
    if (e.kind === 'p' && state.quest.type === 'beast' && !state.quest.done) {
      state.quest.done = true;
      log(state, state.quest.doneText);
      unleashStorm(state);
    }
  }
}

function slideBeast(state, e, dx, dy) {
  // A beast shoved or lunging onto ice keeps going until the ice ends.
  let crashed = false;
  while (tileAt(state, e.region, e.x, e.y) === '*') {
    const nx = e.x + dx, ny = e.y + dy;
    if (!passableForBeast(state, e.region, nx, ny)) { crashed = true; break; }
    e.x = nx; e.y = ny;
  }
  return crashed;
}

export function beastsAct(state) {
  const p = state.player;
  const region = state.regions[p.region - 1];
  for (const e of region.enemies) {
    if (!e.alive || state.phase === 'dead' || state.phase === 'won') continue;
    if (e.blind > 0) { e.blind--; log(state, `The blinded ${e.name} thrashes at nothing.`); continue; }
    const intent = e.intent;
    e.exposed = false;
    if (intent && intent.kind === 'strike') {
      if (p.x === intent.x && p.y === intent.y) {
        hurtPlayer(state, intent.dmg, `The ${e.name} ${e.verb} true`);
      } else if (passableForBeast(state, e.region, intent.x, intent.y)) {
        const dx = Math.sign(intent.x - e.x), dy = Math.sign(intent.y - e.y);
        e.x = intent.x; e.y = intent.y;
        const crashed = slideBeast(state, e, dx, dy);
        e.exposed = true;
        log(state, `The ${e.name} ${e.verb} at empty ground — MISSES and is EXPOSED (+1 to your next strike)${crashed ? ', skidding into rock' : ''}.`);
        if (crashed) hurtBeast(state, e, 2, 'Rock meets beast');
      } else {
        e.exposed = true;
        log(state, `The ${e.name} ${e.verb} short and is EXPOSED.`);
      }
    } else if (intent && intent.kind === 'hunt') {
      const steps = [[Math.sign(p.x - e.x), 0], [0, Math.sign(p.y - e.y)]].filter(([a, b]) => a || b);
      for (const [dx, dy] of steps) {
        if (passableForBeast(state, e.region, e.x + dx, e.y + dy) && !(e.x + dx === p.x && e.y + dy === p.y)) {
          e.x += dx; e.y += dy;
          slideBeast(state, e, dx, dy);
          break;
        }
      }
    }
  }
  p.braced = false;
  planIntents(state);
}

// The panel text that makes the choice legible in a screenshot: what each
// verb does against the nearest telegraphed beast, with numbers.
export function tacticalOptions(state) {
  const p = state.player;
  const near = state.regions[p.region - 1].enemies
    .filter((e) => e.alive && e.intent && e.intent.kind === 'strike')
    .sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)) - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)))[0];
  if (!near) return null;
  const ground = tileAt(state, near.region, near.x, near.y);
  const shoveNote = ground === '*' ? 'shove it: ice slide into rock = 3 dmg'
    : ground === '^' ? 'shove it: scree carries it 2 tiles, prone'
    : ground === '&' ? 'shove it: mist burns it for 2'
    : 'shove it (F+dir): bad ground or a wall = crash dmg';
  return {
    beast: near,
    lines: [
      `${near.glyph} ${near.name} (HP ${near.hp}/${near.maxHp}) ${near.verb} NEXT TURN at the red tile: ${near.dmg} dmg.`,
      `STRIKE (move into it): 2 dmg${near.exposed ? ' +1 EXPOSED' : ''}, but you stay on the mark.`,
      `BRACE (B): take ${Math.ceil(near.dmg / 2)} instead of ${near.dmg}, +2 stamina.`,
      `SHOVE (F then direction): ${shoveNote}. Costs 2 stamina.`,
      `STEP OFF the red tile: the ${near.verb.replace(/s$/, '')} misses, beast EXPOSED.`,
      p.gear.lantern || p.gear.ward || p.gear.rope
        ? 'USE GEAR (G): flare / pulse / lash breaks its intent. Costs 3 stamina.'
        : 'RETREAT toward a doorway: it must spend its turn hunting you.',
    ],
  };
}
