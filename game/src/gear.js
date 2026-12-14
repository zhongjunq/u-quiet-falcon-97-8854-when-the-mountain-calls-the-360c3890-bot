// gear.js — the four pieces of kit hidden in the pass. Each one gates a danger:
// without it a route is blocked or punishing, with it the same ground is safe,
// and each also grants a combat verb (key G) so gear shapes fights, not just doors.

export const GEAR = {
  rope: {
    id: 'rope', glyph: 'R', name: 'Coil of Rope', region: 2,
    gates: 'chasm ( : ) crossings & the 3-5 shortcut',
    verb: 'Lash: pull a beast 1 tile toward you, off its marked tile',
  },
  crampons: {
    id: 'crampons', glyph: 'C', name: 'Crampons', region: 3,
    gates: 'ice ( * ) — no slide, and the Region 5 icefall',
    verb: 'Kick: +1 strike damage on ice or scree',
  },
  lantern: {
    id: 'lantern', glyph: 'L', name: 'Storm Lantern', region: 5,
    gates: 'the dark of Region 6 (sight 2 without it)',
    verb: 'Flare: blind every adjacent beast for 1 turn',
  },
  ward: {
    id: 'ward', glyph: 'W', name: 'Ward Charm', region: 6,
    gates: 'curse-mist ( & ) in Regions 7-8 — no mist burn',
    verb: 'Pulse: repel wraiths & beasts 2 tiles',
  },
};

export const GEAR_ORDER = ['rope', 'crampons', 'lantern', 'ward'];

// What a tile does to a traveller who lacks the matching gear.
export function hazardNote(tile, gear) {
  if (tile === ':' && !gear.rope) return 'a chasm — no rope, no crossing';
  if (tile === '*' && !gear.crampons) return 'bare ice — you will slide';
  if (tile === '&' && !gear.ward) return 'curse-mist burns unwarded skin';
  if (tile === '~') return 'floodwater — slow, cold, -1 stamina a step';
  if (tile === '^') return 'scree — loose stone, -1 stamina a step';
  if (tile === '%') return 'fresh rockfall — impassable';
  return '';
}
