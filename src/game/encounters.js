// What happens where. Pure data; director.js plays it. Zone keys and order come from docs/WAR.md.
// mode 'march': no gates; packs appear ahead of the player as they push on until the budget is spent; leaving through the exit ends the zone.
// mode 'hold': waves; the way on opens when they are dead. mode 'totems': packs keep coming until all totems are broken. mode 'boss'.
export const ORDER = ['landfall', 'deadwood', 'trenches', 'gorge', 'ward', 'halls', 'cistern', 'rampart', 'throne'];
export const ZONES = {
  landfall: { name: ['LANDFALL', 'THEY HEARD YOU FALL'], mood: 'forest', amb: 'forest', mode: 'march', cap: 9, start: { thrall: 4 }, packs: [{ thrall: 5 }, { thrall: 6 }], prompt: ['move', 'reload', 'finish'], line: 't10' },
  deadwood: { name: ['THE DEADWOOD', 'SOMETHING HUNTS IN PACKS'], mood: 'forest', amb: 'forest', mode: 'march', cap: 13, start: { raptor: 2 }, packs: [{ thrall: 5, raptor: 1 }, { raptor: 3 }, { thrall: 7 }, { spitter: 1, thrall: 4 }, { raptor: 3, thrall: 3 }, { spitter: 2, raptor: 2 }], prompt: ['limbs', 'parry'], line: 't11' },
  trenches: { name: ['THE LONG SIEGE', 'BREAK THE THREE TOTEMS'], mood: 'field', amb: 'battlefield', mode: 'totems', cap: 24, start: { thrall: 12, raptor: 2 }, packs: [{ thrall: 8 }, { thrall: 6, spitter: 2 }, { raptor: 4 }, { thrall: 8, warhorn: 1 }, { raptor: 3, spitter: 2 }], broken: [{ thrall: 10, warhorn: 1 }, { behemoth: 1, thrall: 10 }, { warhorn: 2, raptor: 4, thrall: 8 }], gate: 'trenchesOut', prompt: ['totem', 'charge'], line: 't12' },
  gorge: { name: ['THE GORGE', 'NO WAY BACK'], mood: 'field', amb: 'gorge', mode: 'march', cap: 14, start: { spitter: 2, thrall: 4 }, packs: [{ raptor: 4 }, { spitter: 2, thrall: 6 }, { warhorn: 1, thrall: 4 }], gate: 'wardIn' },
  ward: { name: ['OSSUARY KEEP', 'BUILT FROM THE HERDS'], mood: 'ward', amb: 'ward', mode: 'hold', cap: 22, gateIn: 'wardIn', gate: 'wardOut', waves: [{ anky: 1, thrall: 10 }, { raptor: 6, spitter: 3, thrall: 6 }, { anky: 2, warhorn: 1, thrall: 12 }], prompt: ['plates'] },
  halls: { name: ['THE NAVE', 'THEY PRAY TO TEETH'], mood: 'hall', amb: 'hall', space: 'hall', mode: 'hold', cap: 26, gate: 'hallsOut', waves: [{ thrall: 18 }, { warhorn: 2, thrall: 14 }, { spitter: 4, raptor: 5, thrall: 10 }, { warhorn: 2, anky: 1, thrall: 16 }], line: 't13' },
  cistern: { name: ['THE CISTERN', 'HELL HAS TAKEN ROOT'], mood: 'cistern', amb: 'cistern', space: 'tunnel', mode: 'march', cap: 13, start: { thrall: 5 }, packs: [{ spitter: 2, thrall: 4 }, { raptor: 4 }, { thrall: 9 }, { spitter: 2, raptor: 3 }], gate: 'cisternOut' },
  rampart: { name: ['THE BROKEN WALL', 'LOOK HOW FAR YOU CAME'], mood: 'rampart', amb: 'wind', mode: 'hold', cap: 18, gate: 'throneIn', waves: [{ behemoth: 1, thrall: 8 }, { spitter: 3, raptor: 4, warhorn: 1 }] },
  throne: { name: ['KHARNOTYRANT', 'THE LAST KING'], mood: 'throne', amb: 'throne', mode: 'boss', cap: 8, gateIn: 'throneIn', waves: [{ rex: 1 }], prompt: ['boss'], line: 't14' },
};
export const PROMPT = {
  move: '[WASD] MOVE   [SHIFT] SPRINT   [LMB] FIRE', reload: '[R] RELOAD', finish: 'STAGGERED: [E] FINISH IT\nHEALTH AND A FULL GUN', limbs: 'TAKE THEIR LEGS\nAND THEY CRAWL', parry: 'PARRY CYAN ATTACKS\n[RMB] JUST BEFORE THEY LAND', totem: 'BREAK THE THREE PACT TOTEMS', charge: 'HOLD [RMB] THEN [LMB] SHIELD CHARGE', plates: 'SHOOT THE IRON OFF\nTHEN WHAT IS UNDER IT', fury: 'PERFECT PARRY\nYOUR NEXT BLAST BURNS', boss: 'PARRY ITS JAWS TO BRING ITS HEAD DOWN', throw: '[Q] THROW THE MAWSHIELD',
};
