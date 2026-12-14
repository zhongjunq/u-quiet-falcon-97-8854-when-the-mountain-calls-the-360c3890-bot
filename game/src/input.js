// input.js — keyboard turns. Arrows, WASD and vi keys move (bumping a beast
// strikes it); B braces, F arms a shove for the next direction, G spends gear,
// . waits. No mouse needed; the whole run is playable from the home row.

const DIRS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
};

export function bindKeys(handlers) {
  let shoveArmed = false;
  window.addEventListener('keydown', (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key.startsWith('Arrow') || key === ' ') event.preventDefault();
    if (event.key === 'B') { shoveArmed = false; handlers.onBrace(); return; }
    if (DIRS[key]) {
      const [dx, dy] = DIRS[key];
      if (shoveArmed) { shoveArmed = false; handlers.onShove(dx, dy); }
      else handlers.onMove(dx, dy);
      return;
    }
    shoveArmed = false;
    if (key === 'f') { shoveArmed = true; handlers.onArmShove(); }
    else if (key === 'b' && event.key === 'B') handlers.onBrace();
    else if (key === 'g') handlers.onGear();
    else if (key === '.' || key === ' ') handlers.onWait();
    else if (key === 'Enter') handlers.onRestart();
  });
}
