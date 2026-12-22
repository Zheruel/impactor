# IMPACTOR: the dark war rebuild

**World look: `docs/JUNGLE.md` replaces the level, palette and siege parts of this file.**

Read this first, then the parts of `docs/CONTRACT.md` you need (rig format, conventions, tools). **Where the two disagree, this file wins.** The old "album cover / painterly" look is dead: ignore every instruction about painted surfaces, eclipse, orange skies, rim light and glowing cracks.

## What the player asked for
1. Realistic, dark graphics. Grim siege war, wet stone, mud, iron, smoke, storm light. It must look like a modern big budget shooter.
2. A much bigger, sprawling level.
3. One gun that feels awesome (a shotgun) and the shield. Nothing else.
4. Glory kills, and enemies that lose pieces as you shoot them. Enemies that look good and are easy to tell apart.

## Originality (hard rule)
IMPACTOR is an original game. Doom: The Dark Ages is only the bar for mood, weight and polish. Do not copy or closely imitate its hero, armour, shield, weapons, monsters, places, UI, logo, sounds or music, or those of any other game or film. No green armoured marine, no visor helmet, no saw-edged round shield copied from it, no skull-and-pentagram demon branding. Use our own designs described here.

## Look
- **Palette:** charcoal, wet slate, mud brown, ash, cold blue-grey sky. Dried blood. Fire (torches, burning wrecks, far glow) is the only warm light and is used sparingly. Cyan stays reserved for things the player can parry.
- **Realism rules:** believable anatomy and mass, asymmetry, dirt, scars, wear. Muted colour. Small glowing eyes, not lamps. No glowing cracks over whole bodies, no oversized cartoon spikes, no stripes of saturated red. If it could be a toy or a cartoon, redo it.
- **Materials:** `painted({ tex, ... })` in `src/render/materials.js` now gives scanned, physically based surfaces (list and options in its comment and in `src/render/surfaces.js`). World surfaces keep the scan's colour (`native: 1`, leave `color` near white, use grey to darken); creatures take the hue from vertex colour x `color` and the detail from the scan. Rain, puddles, wounds and wet blood are built in. Vertex colours are linear albedo: real things are 0.02 to 0.5, never pure black or white.
- **Light:** storm sky image lighting (`E.env`, `scene.environment`), one cold key light with shadows from `SUN_DIR` (ahead-left), `createSky()` in `src/render/skylight.js`. The viewer already uses all of this. Do not add fake rim lights.
- Do not use `getTextures()`, `triS` or `tP`; they only exist for models that have not been rebuilt yet.

## Budget
60 fps on a MacBook at about 1080p: at most 1.6M triangles including shadows, 450 draw calls, no per-frame allocation, no shader compiled during play. Total download may grow by about 25 MB. Load under about 12 s.

## Files you may touch
Only the files your task names. Report problems in shared files at the end instead of editing them. Never run `git` commands that change anything. Do not delete files; list what became unused. Put screenshots in `shots/<your task>/` and look at every one with the Read tool. Compare against photographs in your head, not against the old game.

---

## Hero and arms
A huge, scarred man in fossilised plate: petrified bone fused with black meteoric iron, stained by mud and blood. In first person: thick bare forearm with straps and scars, broken iron and fossil gauntlets.

## Shotgun: **Gravemaker**
Short, brutally heavy lever-action shotgun, blackened forged steel, worn brass, dark cracked wood, two stacked bores, a fossil claw as the lever. Real mechanical parts: it should look like a museum photograph of a weapon that never existed. 6 shells in the gun, unlimited reserve is fine, quick reload by hand (shell by shell, interruptible).

## Shield: **Mawshield**
Kept as an idea, rebuilt for the new look: a heavy iron-bound fossil ammonite slab, asymmetrical, chipped, riveted, with a worn spiral boss. No spinning teeth ring, no molten core. Blocks, parries, bashes, is thrown.

## Enemies
All use `Gore` (`src/enemies/gore.js`, demo `src/enemies/gore-test.js`). Every rig returns the usual fields from CONTRACT.md plus:
- `gore`: a `Gore` instance. Call `rig.gore.after()` at the end of `update`. Skin materials use `painted({ gore: true, space: 'object', ... })` cloned per instance.
- `hits[i].region`: region name or null. Regions for limbs, head, jaw, tail, horns as fits, 5 to 9 per creature. Hits on severed bones are skipped by the game.
- `armor` (armoured kinds only): `[{ name, hp, region, mesh }]`, separate rigid meshes parented to bones that the game knocks off one by one.
- `finish`: `{ point: Object3D, height, dist }`: where the player grabs it for a finisher, and how far away the camera should stand.
- Actions added for all: `dazed` (looping, barely standing, exposed), `finish0`, `finish1` (what the body does during the two finishers, t 0..1, in step with the timings below), `limp` param 0..1 (a leg is gone: drags itself or hops), and `update` must look right with any region missing.
- 2 to 3 `variant`s with different scars, sizes, armour scraps and skin tones.

| Kind | File | Silhouette at 40 m | Role |
|---|---|---|---|
| **Thrall** | `thrall.js` | Man-sized, hunched, long arms, rag and bone scraps | Corpse infantry, comes in crowds, dies in one blast |
| **Gorehound** | `raptor.js` | Low, long, horizontal, whip tail | Raptor hunting pack, flanks and leaps. Real dromaeosaur anatomy, patchy mangy quills, flayed snout |
| **Hexfrill** | `spitter.js` | Tall upright neck with a wide torn frill | Ranged. Spits cyan volleys the player can parry |
| **Warhorn** | `warhorn.js` (new) | 3.4 m biped, massive shoulders and bull horns, one arm is an iron maul | Heavy brute, carnotaur head. Charges, sweeps (parryable), ground slam |
| **Bastion** | `anky.js` | 6 m long, low, wide, iron-plated tank | Ankylosaur in riveted siege armour that must be shot off piece by piece |
| **Behemoth** | `behemoth.js` | 8 m ceratopsian war beast carrying a small iron-and-timber siege tower | Giant, two or three in the whole level |
| **Kharnotyrant** | `rex.js` | 8.5 m tyrannosaur with a chained iron crown-collar | Boss, three phases, loses jaw plates, an arm and an eye |

The flying Shrikewing is cut.

## Finishers (glory kills)
A dazed enemy (cyan-free white-hot shimmer handled by the game) can be finished with E. The game moves the camera, plays `vm.finisher(kind, variant)` and `rig action finish0/1` together. Shared timing, t = 0..1 over `dur` seconds: `grab` 0.18, `hit` 0.5 (the main blow, blood), `rip` 0.72 (a region is torn off or the body bursts), end 1. `dur`: thrall 0.8, raptor 0.95, spitter 1.0, warhorn 1.35, anky 1.4, behemoth 2.2.

| Kind | finish0 | finish1 |
|---|---|---|
| thrall | shield rim through the neck, head flies | gauntlet caves in the chest |
| raptor | grabbed by the throat, jaw torn off | stomped to the ground, shield edge drops on the neck |
| spitter | frill grabbed and ripped, muzzle under the chin, fire | shield punched into the throat |
| warhorn | maul arm blocked and torn off, blow to the head | horn snapped and driven into the eye |
| anky | shield edge under the head plate, levered open, blast inside | same, from the side |
| behemoth | climb the horn, muzzle into the eye, fire twice | same |

## Level: the march on Ossuary Keep
About 25 minutes. One continuous landscape, 420 m wide and 700 m long, start in the south, keep in the north (toward -Z). Not a corridor: wide fields, forks that rejoin, high ground, trenches, optional places with rewards. Walkable floors never overlap vertically.

| # | Zone key | Place | z about | Fight |
|---|---|---|---|---|
| 1 | `landfall` | Impact crater in a drowned, dead forest: black water, mud, giant bare trees, rain | 20 to -40 | first thralls |
| 2 | `deadwood` | Fork: **left** a sunken gully under roots, **right** a ridge past a colossal ribcage. Both rejoin | -40 to -150 | gorehound packs, thralls |
| 3 | `trenches` | The big one: 190 x 130 m open battlefield before the keep. Trenches, sharpened stakes, burning siege wrecks, craters, dead megafauna. Three **pact totems** to destroy in any order | -150 to -290 | everything, one behemoth |
| 4 | `gorge` | River gorge with a broken stone bridge above and a wet path at the bottom, both usable | -290 to -350 | spitters on ledges, a warhorn |
| 5 | `ward` | Outer ward behind the gate: siege yard, stables, armoury, rampart walk around it | -350 to -430 | bastions, gorehounds |
| 6 | `halls` | Inside: long vaulted nave, side chapels, torchlight, pillars, dust in light shafts | -430 to -510 | thralls in crowds, warhorns |
| 7 | `cistern` | Below: flooded crypt that Hell has grown into, meat on stone, low and dark | -510 to -560 | hexfrills, thralls, gorehounds |
| 8 | `rampart` | Out into the storm: broken wall walk and a skybridge with the whole march visible behind you | -560 to -600 | behemoth on the bridge |
| 9 | `throne` | The king's court: round roofless hall, 34 m radius, chained braziers | -600 to -680 | boss |

`world` returns the shape in CONTRACT.md with these zone keys in this order, plus per zone: `spawns` (12 or more spread out, out of sight where possible), `perches`, `heavy: [Vector3]` for big enemies, `exit: Vector3`; `totems: [{ pos, radius, height, hp, broken, break(), restore() }]`; `secrets: [Box3]`; `pickups`. Gates: `trenchesOut`, `wardIn`, `wardOut`, `hallsOut`, `cisternOut`, `throneIn`. `air` is not needed. `world.lava` becomes hazards (deep black water and burning oil).

## Scanned props
`public/scan/*.glb` (Poly Haven, CC0; meshopt compressed, WebP textures; load with `GLTFLoader` + `MeshoptDecoder` from `three/examples/jsm/libs/meshopt_decoder.module.js`): `fern_02 dead_tree_trunk dead_tree_trunk_02 rock_moss_set_01 rock_moss_set_02 namaqualand_cliff_02 pine_roots dead_quiver_trunk rock_face_01 rock_face_02 tree_stump_01 boulder_01 (54k triangles, hero use only) dry_branches_medium_01 rock_07 rock_09 grass_medium_01`. Quantised positions: bake each node's matrix before instancing. More can be fetched from Poly Haven or ambientCG (CC0 only; use a generic User-Agent such as `asset-fetch/1.0`, nothing about the user or project). Keep raw downloads out of the repo.

## Original designs only
Every silhouette, name, emblem, prop and layout must be our own. When a detail starts to look like something from a known game or film, change it.
