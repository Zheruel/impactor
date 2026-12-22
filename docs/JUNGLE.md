# Orrun: the living jungle (new world direction)

**This file wins over WAR.md and CONTRACT.md on everything about the world.** The user rejected the medieval look. Target pictures: `docs/target/a.jpg` (start), `b.jpg` (temple), `c.jpg` (boss crater). Look at them before you start and compare every screenshot with them.

## The idea
A lush, ancient megafauna jungle that hell is eating alive. The deeper you go, the more hell has won.

| Zone key (unchanged) | Place | Alive : corrupted |
|---|---|---|
| `landfall` | Impact crater in giant rainforest: smashed trunks, steaming mud, streams, ferns. Sauropod herd far off in the mist | 95 : 5 |
| `deadwood` | **Old Growth.** Fork: a stream gully under buttress roots, or a mossy ridge through a colossal overgrown ribcage | 80 : 20 |
| `trenches` | **Bone Valley.** Huge trampled clearing: herd trails worn deep into the earth (the old trenches), giant skeletons, standing stones, fallen trees, burning ground cracks, the three totems | 55 : 45 |
| `gorge` | River gorge, waterfalls, a natural stone arch and root bridge above, wet path below | 50 : 50 |
| `ward` | **The Jaws.** Temple forecourt: flooded causeway, monoliths, terraces, a gate that is the open mouth of a carved beast | 45 : 55 |
| `halls` | Inside: cyclopean pillared hall, roots through the roof, shafts of light, flesh in the joints | 30 : 70 |
| `cistern` | Drowned vault: black water, roots, the temple's stone turning to meat | 15 : 85 |
| `rampart` | **The Terraces.** High steps of the pyramid in the storm, the whole jungle and its burning wounds visible behind you | 30 : 70 |
| `throne` | **The Crater.** Ring of monoliths and colossal ribs, charred trees, molten falls, last green ferns at the rim | 5 : 95 |

## Banned
Castles, battlements, round or square towers, palisades, sharpened stakes, siege towers, catapults, carts, timbered trenches, portcullises, torches on brackets, banners, brick courses, church vaults, pointed arches. If it could stand in medieval Europe it is wrong.

## Look
- Photoreal, wet, dark but **lush**: deep saturated greens near the player, blue-grey mist with depth, cold shafts through the canopy. Storm sky stays. Layers in every view: big leaf in front, trunks in the middle, giants and mist behind.
- Scale is megafauna: trunks 3 to 9 m thick with buttress roots, 40 to 60 m tall, tree ferns 5 to 9 m, leaves up to 3 m. The player should feel small.
- Hell: ground split by glowing cracks with cooled crust, plants near them burnt black, raw wet flesh and bone growing over bark and stone, black smoke, ash. Orange and red light only comes from there. Cyan stays reserved for parryable attacks.
- Stone: cyclopean, irregular fitted megaliths (1.5 to 5 m blocks), worn soft, moss, ferns in the joints, roots splitting them. Carved reliefs of beasts, our own designs, not copied from a real culture, game or film.
- Everything is an original design.

## Rules that stay
- **Layout stays:** zone keys, gates, bounds, `southY`, walkable floors, spawns, exits, checkpoints, totems (new look), pickups, secrets and nav all keep working. Move something only if the new look needs it.
- Combat must stay readable: fighting floors open, dense growth at the edges and overhead. Foliage under about 0.6 m may stand on fighting floors, without collision. Enemies must stand out from the plants.
- Budget: 60 fps at 1080p on a MacBook, at most 1.6M triangles including shadows and 450 draw calls in any view with the world alone at most 1.3M / 330, no per-frame allocation, no shader compile in play. Alpha-tested leaves are expensive: tight card shapes, few overlapping layers near the camera, LODs, shadows only from big plants. Downloads: at most +20 MB for the whole jungle.
- CC0 sources only (Poly Haven, ambientCG), generic User-Agent `asset-fetch/1.0`; image-model textures are fine. Record sources in `docs/CREDITS.md`.
- **One headless browser at a time**, through `base()` in `tools/serve.mjs`. One page, 960x540, many views per load (`tools/film.mjs`), few runs. No long bakes without need, at most 2 worker browsers.
- Touch only the files your task names. No git commands that change anything. Delete nothing, list what became unused.

## Flora kit: `src/world2/flora/index.js` (made by the flora agent, used by both halves)
```js
await loadFlora(ctx)                       // once, before use
ctx.flora.tree(kind, x, y, z, { h, r, yaw, seed, corrupt })   // kinds: 'giant' (buttressed), 'strangler', 'palm', 'fallen', 'stump', 'charred'; adds its own trunk collision
ctx.flora.plant(kind, x, y, z, { s, yaw, corrupt })           // 'treefern','fern','cycad','broadleaf','monstera','grass','moss','creeper','horsetail'; no collision
ctx.flora.scatter({ kinds, area: (x, z) => density 0..1, y: (x, z) => height, bounds, spacing, corrupt: (x, z) => 0..1, seed })
ctx.flora.vine(from, to, { sag, leaves, corrupt })            // hanging or between two points
ctx.flora.root(points, radii, { corrupt })                    // big roots over ground or stone
ctx.flora.flesh(points | { p, n, r }, { ... })                // hell growth: tendons, sacs, meat sheets over bark or stone
ctx.flora.crack(points, { width, depth, heat })               // glowing ground crack: crust, inner light, heat shimmer, smoke hook
ctx.flora.falls({ x, y, z, w, h, yaw, lava })                 // waterfall or molten fall with mist and pool splash
ctx.flora.finish()                         // build batches; update and cull are registered on ctx
```
`corrupt` 0..1 goes from lush green through wilted and burnt to black bark with flesh. Plants sway in the wind and react to `G` wetness.
