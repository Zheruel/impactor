// What happens where. Pure data; director.js plays it. Zone keys and order come from docs/WAR.md.
// mode 'march': no gates; packs appear ahead of the player as they push on until the budget is spent; leaving through the exit ends the zone.
// mode 'hold': waves; the way on opens when they are dead. mode 'totems': packs keep coming until all totems are broken. mode 'boss'.
export const ORDER = ['landfall', 'deadwood', 'trenches', 'gorge', 'ward', 'halls', 'cistern', 'rampart', 'throne'];
export const ZONES = {
  landfall: { name: ['LANDFALL', ''], mood: 'landfall', amb: 'forest', mode: 'march', cap: 9, start: { thrall: 4 }, packs: [{ thrall: 5 }, { thrall: 6 }], prompt: ['move', 'reload', 'finish'], line: 't10' },
  deadwood: { name: ['OLD GROWTH', 'FIND A WAY THROUGH'], mood: 'deadwood', amb: 'forest', mode: 'march', cap: 13, start: { raptor: 2 }, packs: [{ thrall: 5, raptor: 1 }, { raptor: 3 }, { thrall: 7 }, { spitter: 1, thrall: 4 }, { raptor: 3, thrall: 3 }, { spitter: 2, raptor: 2 }], prompt: ['limbs', 'parry'], line: 't11' },
  trenches: { name: ['BONE VALLEY', 'DESTROY THE THREE TOTEMS'], mood: 'trenches', amb: 'battlefield', mode: 'totems', cap: 24, start: { thrall: 12, raptor: 2 }, packs: [{ thrall: 8 }, { thrall: 6, spitter: 2 }, { raptor: 4 }, { thrall: 8, warhorn: 1 }, { raptor: 3, spitter: 2 }], broken: [{ thrall: 10, warhorn: 1 }, { behemoth: 1, thrall: 10 }, { warhorn: 2, raptor: 4, thrall: 8 }], gate: 'trenchesOut', prompt: ['charge'], line: 't12' },
  gorge: { name: ['THE GORGE', 'CROSS TO THE TEMPLE'], mood: 'gorge', amb: 'gorge', mode: 'march', cap: 14, start: { spitter: 2, thrall: 4 }, packs: [{ raptor: 4 }, { spitter: 2, thrall: 6 }, { warhorn: 1, thrall: 4 }], gate: 'wardIn' },
  ward: { name: ['THE JAWS', 'BREAK INTO THE TEMPLE'], mood: 'ward', amb: 'ward', mode: 'hold', cap: 22, gateIn: 'wardIn', gate: 'wardOut', waves: [{ anky: 1, thrall: 10 }, { raptor: 6, spitter: 3, thrall: 6 }, { anky: 2, warhorn: 1, thrall: 12 }], prompt: ['plates'], line: 't17' },
  halls: { name: ['THE GREAT HALL', 'CLEAR THE HALL'], mood: 'halls', amb: 'hall', space: 'hall', mode: 'hold', cap: 26, gate: 'hallsOut', waves: [{ thrall: 18 }, { warhorn: 2, thrall: 14 }, { spitter: 4, raptor: 5, thrall: 10 }, { warhorn: 2, anky: 1, thrall: 16 }], line: 't13' },
  cistern: { name: ['THE DROWNED VAULT', 'FIND A WAY UP'], mood: 'cistern', amb: 'cistern', space: 'tunnel', mode: 'march', cap: 13, start: { thrall: 5 }, packs: [{ spitter: 2, thrall: 4 }, { raptor: 4 }, { thrall: 9 }, { spitter: 2, raptor: 3 }], gate: 'cisternOut', line: 't18' },
  rampart: { name: ['THE TERRACES', 'REACH THE CRATER'], mood: 'rampart', amb: 'wind', mode: 'hold', cap: 18, gate: 'throneIn', waves: [{ behemoth: 1, thrall: 8 }, { spitter: 3, raptor: 4, warhorn: 1 }], line: 't19' },
  throne: { name: ['KHARNOTYRANT', 'KILL THE KING'], mood: 'throne', amb: 'throne', mode: 'boss', cap: 8, gateIn: 'throneIn', waves: [{ rex: 1 }], prompt: ['boss'], line: 't14' },
};
export const PROMPT = {
  move: '[WASD] MOVE   [SHIFT] SPRINT   [LMB] FIRE', reload: '[R] RELOAD', finish: '[E] FINISH A STAGGERED ENEMY\nRESTORES HEALTH AND AMMO', limbs: 'SHOOT THE LEGS TO SLOW THEM', parry: '[RMB] PARRY CYAN ATTACKS', totem: 'DESTROY THE THREE TOTEMS', charge: 'HOLD [RMB] AND PRESS [LMB] TO CHARGE', plates: 'SHOOT ARMOUR TO BREAK IT OFF', fury: 'PERFECT PARRY: NEXT SHOT DEALS DOUBLE DAMAGE', boss: 'PARRY ITS BITE TO STAGGER IT', throw: '[Q] THROW SHIELD',
};
