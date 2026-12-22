// Every file the title and the opening need, asked for at once so the downloads run while the models are being built.
// A missing or extra name does no harm: whoever needs a file still loads it. `node tools/load.mjs` shows what a first visit fetches.
const FILES = {
  'tex/sky': 'storm.hdr storm.webp',
  'tex/flora': 'bark_a.webp leaf_n.webp leaf_a.webp carpet_a.webp carpet_n.webp bark_n.webp meat_a.webp fall.webp lava.webp meat_n.webp',
  'scan': 'dead_tree_trunk.glb dead_tree_trunk_02.glb rock_moss_set_01.glb rock_moss_set_02.glb namaqualand_cliff_02.glb pine_roots.glb dead_quiver_trunk.glb rock_face_01.glb rock_face_02.glb tree_stump_01.glb dry_branches_medium_01.glb rock_07.glb rock_09.glb',
  'tex/pbr': 'mud_a.webp mud_n.webp leaves_a.webp leaves_n.webp gravel_a.webp gravel_n.webp soil_a.webp soil_n.webp cliff_a.webp cliff_n.webp moss_a.webp moss_n.webp bone_a.webp bone_n.webp hide_a.webp hide_n.webp flesh_a.webp flesh_n.webp trunk_a.webp trunk_n.webp bark_a.webp bark_n.webp rock_a.webp rock_n.webp lichen_a.webp lichen_n.webp slate_a.webp slate_n.webp iron_n.webp iron_a.webp skin_a.webp skin_n.webp rust_a.webp rust_n.webp plate_a.webp plate_n.webp',
  'tex/keep': 'light.bin',
  'tex/fx': 'vol1.webp air.webp vol0.webp marks.webp flame.webp',
  'tex/intro2': 'front.webp puffs.webp storm.webp bursts.webp orrun.webp leaves.webp canopy.webp wound.webp',
  'audio': 'sfx-gun.m4a sfx-host.m4a sfx-hits.m4a music-title.m4a voice.m4a music-intro.m4a',
};
export function fetchFirst({ audio = true } = {}) { const base = import.meta.env?.BASE_URL ?? './'; for (const [d, list] of Object.entries(FILES)) if (audio || d !== 'audio') for (const f of list.split(' ')) fetch(`${base}${d}/${f}`, { priority: d === 'tex/sky' ? 'high' : 'low' }).then((r) => r.blob()).catch(() => {}); }
