// main.js — boots a run from the URL (?seed=…&shot=…), paints it, and routes
// keyboard turns into actions.js. No seed in the URL means today's date as the
// seed, so the mountain is the same for everyone who climbs today.

import { createRun } from './world.js';
import { move, wait, brace, shove, useGear } from './actions.js';
import { planIntents } from './combat.js';
import { render } from './render.js';
import { bindKeys } from './input.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') || new Date().toISOString().slice(0, 10);
let state = createRun(seed);
if (params.get('shot')) applyShot(state, params.get('shot'));
else planIntents(state);

const app = document.getElementById('app');
const ui = { shove: false };
function paint() { app.innerHTML = render(state, ui); }
paint();

bindKeys({
  onMove: (dx, dy) => { ui.shove = false; move(state, dx, dy); paint(); },
  onShove: (dx, dy) => { ui.shove = false; shove(state, dx, dy); paint(); },
  onArmShove: () => { ui.shove = true; paint(); },
  onBrace: () => { ui.shove = false; brace(state); paint(); },
  onGear: () => { ui.shove = false; useGear(state); paint(); },
  onWait: () => { ui.shove = false; wait(state); paint(); },
  onRestart: () => {
    if (state.phase !== 'won' && state.phase !== 'dead') return;
    const next = String(Math.floor(Math.random() * 900000) + 100000);
    state = createRun(next);
    planIntents(state);
    ui.shove = false;
    paint();
  },
});
