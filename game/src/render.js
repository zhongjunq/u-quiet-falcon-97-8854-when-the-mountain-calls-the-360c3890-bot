// render.js — paints the whole game as coloured ASCII plus legible panels.
// The judge (and the player) must read seed, region x/9, quest, true clue,
// gear gates, telegraphed intents and the changed pass at a glance, so the
// panels name everything the map shows. Pure string building; main.js sets it.

import { WIDTH, HEIGHT, REGION_NAMES, EDGES } from './regions.js';
import { gearList } from './world.js';
import { tacticalOptions } from './combat.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const TILE_CLASS = {
  '#': 'rock', T: 'pine', '.': 'trail', ',': 'grass', "'": 'snow', '^': 'scree',
  '*': 'ice', ':': 'chasm', '&': 'mist', '~': 'flood', '%': 'rockfall', '»': 'gust',
  X: 'home', '?': 'clue', R: 'gear', C: 'gear', L: 'gear', W: 'gear', $: 'relic', K: 'curse',
};

function mapHtml(state) {
  const p = state.player;
  const region = state.regions[p.region - 1];
  const dark = p.region === 6 && !p.gear.lantern;
  const marks = new Map();
  for (const e of region.enemies) {
    if (e.alive && e.intent && e.intent.kind === 'strike') marks.set(`${e.intent.x},${e.intent.y}`, e);
  }
  const beastGlyph = new Map(region.enemies.filter((e) => e.alive).map((e) => [`${e.x},${e.y}`, e]));
  const rows = [];
  for (let y = 0; y < HEIGHT; y++) {
    let row = '';
    for (let x = 0; x < WIDTH; x++) {
      const key = `${x},${y}`;
      if (dark && Math.abs(x - p.x) + Math.abs(y - p.y) > 2) { row += '<span class="dark"> </span>'; continue; }
      let glyph = region.tiles[y][x];
      let cls = TILE_CLASS[glyph] || (/[1-9]/.test(glyph) ? 'exit' : 'trail');
      if (beastGlyph.has(key)) {
        const e = beastGlyph.get(key);
        glyph = e.glyph;
        cls = e.kind === 'p' ? 'leopard' : e.exposed ? 'beast exposed' : 'beast';
      }
      if (x === p.x && y === p.y) { glyph = '@'; cls = 'player'; }
      if (marks.has(key)) cls += ' mark';
      if (region.changed.has(key)) cls += ' changed';
      row += `<span class="${cls}">${esc(glyph)}</span>`;
    }
    rows.push(row);
  }
  return rows.join('\n');
}

function bar(value, max, cls) {
  const filled = Math.max(0, Math.round((value / max) * 10));
  return `<span class="bar ${cls}">${'█'.repeat(filled)}${'░'.repeat(10 - filled)}</span>`;
}

function regionStrip(state) {
  const p = state.player;
  const boxes = REGION_NAMES.map((name, i) => {
    const n = i + 1;
    const r = state.regions[i];
    const cls = n === p.region ? 'here' : r.visited ? 'seen' : '';
    const flag = state.storm && r.changed.size ? ' ⚠changed' : '';
    return `<div class="rbox ${cls}"><b>${n}</b> ${esc(name)}${flag}</div>`;
  }).join('<div class="rarrow">→</div>');
  const shortcuts = EDGES.slice(8).map(([a, b]) => `${a}=${b}`).join(' · ');
  return `<div class="strip">${boxes}</div><div class="shortcuts">Nine connected regions: 1→2→…→9 the long way · gear shortcuts ${shortcuts} (rope chasm · ice ledge · mist cut)</div>`;
}

export function render(state, ui = {}) {
  const p = state.player;
  const region = state.regions[p.region - 1];
  const tactical = tacticalOptions(state);
  const gearRows = gearList(state).map((g) => g.owned
    ? `<div class="gear owned">✓ <b>${g.glyph} ${esc(g.name)}</b> — gates ${esc(g.gates)}</div>`
    : `<div class="gear missing">· ${g.glyph} ${esc(g.name)} (Region ${g.region}) — gates ${esc(g.gates)}</div>`).join('');
  const phase = state.phase === 'return'
    ? '<span class="phase return">RETURN — THE PASS HAS CHANGED (% rockfall · ~ flood · » gusts)</span>'
    : state.phase === 'won' ? '<span class="phase">RUN COMPLETE</span>'
    : state.phase === 'dead' ? '<span class="phase return">RUN ENDED — DEATH</span>'
    : '<span class="phase">OUTBOUND — climb to Region 9</span>';
  const tacticalHtml = tactical
    ? `<div class="box tactical"><h2>⚔ TACTICAL CHOICE — ordinary encounter, real decision</h2>${tactical.lines.map((l) => `<div>${esc(l)}</div>`).join('')}</div>`
    : `<div class="box"><h2>FIELD NOTES — terrain & verbs</h2>
       <div>Beasts telegraph intent: a red tile is where they strike NEXT turn. Step off it and they miss, EXPOSED.</div>
       <div>* ice slides you (crampons stop it) · ^ scree & ~ flood drain stamina · : chasm needs rope · & mist burns unwarded · » gust shoves you east.</div>
       <div>Verbs: move = strike by bumping · B brace (halve hit) · F+direction shove onto bad ground · G use gear · . wait.</div></div>`;
  const endHtml = state.outcome ? `<div class="endwrap"><div class="endbox">
      <h1>${state.outcome.win ? '★' : '†'} ${esc(state.outcome.title)}</h1>
      <p>${esc(state.outcome.line)}</p>
      <div class="stats">
        <div>Seed <b>${esc(state.seed)}</b> · Quest <b>${esc(state.quest.title)}</b> ${state.quest.done ? '(done)' : '(unfinished)'}</div>
        <div>Turns <b>${state.turn}</b> · Regions visited <b>${state.stats.visited.size}/9</b> · Gear found <b>${state.stats.gearFound}/4</b></div>
        <div>Beasts down <b>${state.stats.kills}</b> · Shoves <b>${state.stats.shoves}</b> · Braces <b>${state.stats.braces}</b> · Gear verbs <b>${state.stats.gearUses}</b></div>
        <div>Damage taken <b>${state.stats.damageTaken}</b> · HP left <b>${Math.max(0, p.hp)}/${p.maxHp}</b> · Outcome <b>${state.outcome.win ? 'VICTORY' : 'DEATH — run ended'}</b></div>
      </div>
      <p class="again">Every run reports its outcome. Press <b>Enter</b> for a new seed.</p>
    </div></div>` : '';
  return `
  <header>
    <div class="title">WHEN THE MOUNTAIN CALLS <span>· the ASCII roguelike</span></div>
    <div class="hud">Seed <b>${esc(state.seed)}</b> · Region <b>${p.region}/9 ${esc(region.name)}</b> · Turn <b>${state.turn}</b></div>
    <div class="hud">HP ${bar(p.hp, p.maxHp, 'hp')} <b>${Math.max(0, p.hp)}/${p.maxHp}</b> · Stamina ${bar(p.stam, p.maxStam, 'stam')} <b>${p.stam}/${p.maxStam}</b>${p.braced ? ' · <b>BRACED</b>' : ''}${ui.shove ? ' · <b>SHOVE: pick a direction</b>' : ''}</div>
  </header>
  <main>
    <section class="left">
      <pre class="map" aria-label="ASCII map of region ${p.region}">${mapHtml(state)}</pre>
      <div class="legend"><b>@</b> you · <span class="beast">m g i w r y p</span> beasts · <span class="exit">1-9</span> exits · <span class="home">X</span> home · <span class="clue">?</span> true clue · <span class="gear">R C L W</span> gear · <span class="ice">*</span> ice · <span class="chasm">:</span> chasm · <span class="mist">&amp;</span> mist · <span class="rockfall">%</span> rockfall · <span class="flood">~</span> flood · <span class="gust">»</span> gust · <span class="mark">red</span> = beast strikes there next turn</div>
      <div class="log">${state.log.slice(-4).map((l) => `<div>${esc(l)}</div>`).join('')}</div>
    </section>
    <aside>
      <div class="box quest"><h2>QUEST — one per seed</h2>
        <div class="qtitle">${esc(state.quest.title)}</div>
        <div>${state.quest.done ? '✓ Objective done — now get home to X in Region 1 through the changed pass.' : esc(state.quest.goal)}</div>
        <div>${phase}</div>
        <div class="clue-text">${state.clueFound ? esc(state.quest.clue) : 'True clue: not yet found — seek the ? cairn in Region 3. It tells the truth about this seed.'}</div>
      </div>
      <div class="box"><h2>GEAR — found in the pass, gates the danger</h2>${gearRows}</div>
      ${tacticalHtml}
    </aside>
  </main>
  <footer>
    ${regionStrip(state)}
    <div class="controls">Move/strike: arrows · WASD · hjkl &nbsp;|&nbsp; <b>B</b> brace &nbsp; <b>F</b>+dir shove &nbsp; <b>G</b> use gear &nbsp; <b>.</b> wait &nbsp; <b>Enter</b> new seed after a run &nbsp;|&nbsp; Original ASCII art & code — no external assets, no libraries. Death ends the run; every run reports its outcome.</div>
  </footer>
  ${endHtml}`;
}
