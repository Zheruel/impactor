# IMPACTOR: build contract

Browser first-person shooter. three.js 0.188, Vite, plain ES modules, no TypeScript. Models, animation, effects and fonts are made in code; some textures are painted with an image model; audio uses openly licensed recordings. No new dependencies.

**Premise.** Dinosaurs made a pact with Hell to survive the asteroid. You are the second asteroid.
**Look.** Heavy metal album cover: exaggerated silhouettes, painterly surfaces, extreme black / blood red / molten orange with bone and gold accents. A giant eclipse hangs dead ahead, so everything is backlit and rim-lit.
**Feel.** Heavy but fast. Every hit lands like a meteor.

## Originality rule (applies to every file)
This is an original game. Do not recreate characters, armour, weapons, monsters, logos, UI, levels, melodies or sounds from Doom or any other existing game, film or band. Design from the descriptions below, with your own shapes, names and colours. No green armour, no visor-helmeted marine, no names or symbols from other franchises.

## Hero: the Impactor
A super-jacked giant who fell with the first asteroid and lay buried for 66 million years. His plate armour has **fossilised**: petrified bone and black meteoric iron, sediment strata, ammonites and ribs embedded in the chest, amber light in the cracks, a tyrant-jaw collar, a horned skull helm with a narrow burning amber slit. Bare, massively muscled upper arms with ash-grey skin and glowing scars. Moss and dust in the crevices.

## Arsenal
- **Mawshield**: a fossil ammonite disc (spiral ribbed shell, about 0.9 m) ringed with tyrant teeth that spin around a molten core. Left arm. Blocks, parries, is thrown as a spinning blade that lodges in big enemies, and leads a charge.
- **Jawbreaker**: quad-barrel shotgun whose barrels run through a raptor skull. The jaw snaps open to eject shells.
- **Ribcage**: chaingun with a rotating cage of ribs that fires bone spikes.
- **Extinction Event**: a caged meteor shard on a petrified arm bone. Charged by parries. Calls down a meteor.

## Colour law
`PAL.parry` (cyan `0x35ffe0`) is reserved for things the player can parry: parryable shots and melee telegraphs. Nothing else in the game may be cyan or teal.

## Conventions
- Metres, seconds, radians. +Y up. Models face **+Z**, their own left is **+X**, feet at y=0, origin between the feet.
- The level runs toward **-Z**. The player's yaw 0 looks at -Z.
- Performance budget: 60 fps on a laptop. Whole frame under about 1.5M triangles including shadows and under 500 draw calls. Share geometry and materials. Instance anything repeated. No per-frame allocations in update loops.
- Only edit the files you own. If shared code (`src/core`, `src/render`, `src/sculpt`, `tools`) has a bug that blocks you, work around it locally and report it at the end.
- The directory is not a git repo. Do not create one.

## Shared tools (read these files first, they are short)
- `src/core/util.js`: rng, noise3, fbm3, ridge3, damp, keys (keyframe curves), ease.
- `src/sculpt/sdf.js`: `Sculpt`, smooth organic meshes from blended primitives, auto-skinned. Use it for every creature and anything organic.
- `src/sculpt/parts.js`: horn, spike, shard, plate, place, mirrorX, merge, tint. Teeth, claws, armour, props.
- `src/render/materials.js`: `painted({...})` for every solid surface, `glowMat(color, intensity)` for glowing things, `clonePainted`, `PAL`, `SUN_DIR`.
- `src/sculpt/test.js`: minimal working example.

Sculpt tips: build muscle groups from many overlapping `limb`s, not one tube. Use `k` (blend radius) small for definition, large for soft flesh. `displace` for wrinkles and folds. `paint(info, c)` gets position, normal, AO and tag: use it for countershading, stripes, scars, mud on the feet. Use `cell` to control triangle count.

## Seeing your work (required, repeatedly)
The scripts in `tools/` start their own short-lived web server (`tools/serve.mjs`), so nothing has to be running. In your own scripts: `import { base } from ".../tools/serve.mjs"` and open `${await base()}/index.html`. Do not start a server that keeps running.

`node tools/shot.mjs "viewer.html?m=<module path under src, no .js>&f=<export>&<opts>" /absolute/out.png`

Viewer opts: `yaw`, `pitch` (degrees; yaw 0 = looking at its front), `dist`, `at=x,y,z`, `fov`, `fog`, `nofloor`, `a=<json args>`, `p=<json params passed to update>`, `t=<0..1 fixed action time>`, `warm=<frames simulated first>`, `still`. Shot opts: `--size 1280x720 --wait ms --eval "js" --frames N --every ms`.
The export may return `{ root, update?(dt, params) }`. Put screenshots in `shots/<yourname>/`. Run several shots in parallel in one command. Look at every screenshot critically with the Read tool and iterate until it would pass for a heavy metal album cover. Fix silhouettes first, then proportions, then surface.

---

## Module: enemies (`src/enemies/models/<name>.js`)
Each exports `create<Name>(args) -> rig`. Build geometry once per module (cache), instantiate per call. Geometry build under 1.5 s each (boss under 3 s).

```
rig = {
  root,                       // Object3D, origin at the feet (ptero: at body centre)
  mesh, bones,                // from Sculpt.instantiate
  mats: [painted materials],  // cloned per instance with clonePainted. Game drives userData.u.uFlash / uHeat / uDissolve
  radius, height,             // collision cylinder
  hits: [{ bone: Bone, offset: Vector3 (bone local), r, part: 'head'|'body'|'limb'|'shell'|'weak' }],  // 5-14 spheres hugging the body
  sockets: { mouth: Object3D, ... },   // children of bones, local +Z = forward out of the mouth
  marks: { bite: 0.45, ... }, // for each attack: the t at which it lands or fires
  gibs: [{ geometry, material, size }],// 5-8 separate chunks: head, limb, meat, bone. Cheap, centred on their own origin
  eyes: material,             // glowMat instance for this enemy's eyes
  update(dt, p),              // full procedural animation
  dispose(),                  // frees cloned materials and skeleton (not shared geometry)
}
p = { time, speed (m/s along facing), strafe (m/s), turn (rad/s), grounded,
      action: string|null, t: 0..1 progress of the action,
      aimYaw, aimPitch,       // head look offset relative to body, radians
      hurt: 0..1 (decays), hurtSide: -1|1, stun: 0..1 (dazed sway), telegraph: 0..1 }
```
Animation quality matters as much as the model: weight, anticipation, overlap (tail and head lag), breathing, foot placement matched to speed. Foot cycle must match ground speed (no skating). Blend smoothly between actions with damped targets. `death` ends in a settled corpse pose at t=1. When `telegraph` > 0 on a parryable melee attack, claws/jaws glow `PAL.parry`.

| Enemy | File | Size | Actions |
|---|---|---|---|
| Gorehound (raptor demon) | `raptor.js` `createRaptor` | 1.7 m tall, 3.2 m long | `bite`, `pounceWind`, `pounce` (airborne), `land`, `stagger`, `roar`, `death` |
| Hexfrill (frilled spitter) | `spitter.js` `createSpitter` | 2.2 m tall | `spit` (parryable volley), `spray` (fan), `melee`, `stagger`, `roar`, `death`. The frill snaps open for attacks |
| Bastion (hell ankylosaur) | `anky.js` `createAnky` | 2.4 m tall, 6 m long | `tail` (parryable club swing), `charge`, `slam` (shockwave), `stagger`, `shellBreak`, `death`. Separate shell plates that the game can blow off: `rig.breakShell()` hides them and returns `[{geometry, material, position, quaternion}]` in world space |
| Shrikewing (pterosaur bomber) | `ptero.js` `createPtero` | 5 m wingspan | `dive`, `bomb`, `shriek`, `stagger`, `death` (tumble). Flaps by default, glides at speed |
| **Kharnotyrant** (boss) | `rex.js` `createRex` | 8.5 m tall, 15 m long | `roar`, `bite` (parryable), `stomp`, `tailSweep`, `cannon` (volley from the back altar), `beam` (hellfire breath), `charge`, `stagger` (head down, exposed), `phase` (transformation), `death`. A gothic bone-and-iron cannon altar is fused to its spine. Extra sockets `cannonL`, `cannonR`. `rig.setPhase(1|2|3)` changes its look: cracks open, more fire |

## Module: world (`src/world/index.js`)
`export async function buildWorld(E, onProgress) -> world` (E = engine from `createEngine`; adds itself to `E.scene`; `onProgress(0..1)`; yield to the browser between heavy steps with `await new Promise(r => setTimeout(r))`).

```
world = {
  collision: BufferGeometry,  // position + index only, world space, low poly, closed walls. Used for player, enemies, bullets
  bounds: { minX, maxX, minZ, maxZ },
  start: { pos: Vector3, yaw },
  zones: { crater, causeway, courtyard, pit, summit },
     // each: { center: Vector3, radius, enter: Box3 (entering it starts the encounter), spawns: [Vector3 ground points], perches: [Vector3 raised spots for spitters], air: [Vector3 for pteros], checkpoint: { pos, yaw } }
  gates: { crater, courtyardIn, courtyardOut, pitIn, pitOut, summitIn }, // each: { set(open, instant), isOpen, box: Box3 } closed gates block via box
  lava: [{ box: Box3 } | { center, r0, r1, y }],  // standing in it hurts
  pickups: [{ type: 'health'|'armor'|'shells'|'spikes'|'ribcage'|'extinction', pos }],
  lavaMeteorTarget: Vector3,  // scenery, optional
  lights: from addLights(), 
  update(dt, time, playerPos),
  setMood(name),              // 'crater'|'jungle'|'temple'|'pit'|'summit': eases fog colour/density and light levels
}
```
Hard rules: walkable floors never overlap vertically (navigation is a 2.5D grid with 1 m cells). Slopes under 40 degrees, steps under 0.4 m. Stairs collide as ramps. No gaps or snags in collision. Fights need clear space with cover that still leaves lanes at least 4 m wide.

## Module: weapons (`src/weapons/viewmodel.js`, `src/weapons/hero.js`)
`createViewmodel(E) -> vm`: builds first-person arms and weapons into `E.vm.scene` (camera at origin looking -Z, fov 58), with its own lights.
```
vm.update(dt, s)   // s = { time, speed, sprint 0..1, grounded, landImpact, lookDX, lookDY, blocking 0..1, charging 0..1, meteorCharge 0..1, spin 0..1 (ribcage barrel), shieldOut bool, health 0..1 }
vm.switchTo(id)    // 'jawbreaker'|'ribcage'|'extinction'; returns duration (s)
vm.fire(id)        // recoil + mechanical action + muzzle flash mesh
vm.parry(perfect), vm.blockHit(), vm.throwShield(), vm.catchShield(), vm.melee(i), vm.chargeStart(), vm.chargeHit(), vm.slam()
vm.muzzle(out: Vector3)  // muzzle position in viewmodel camera space
vm.light(color, intensity) // lights the arms for a moment (explosions, parries)
```
Also `createShieldProp() -> { root, update(dt, spin) }` (world copy for the thrown shield, faces +Z, spins on Z) and `createHero() -> { root, bones, update(dt, { time, pose }) }` full body for the title screen and ending, about 2.4 m tall, `pose`: `'title'` (standing on a skull heap, gun on shoulder, shield low) or `'victory'`.

## Module: audio (`src/audio/index.js`)
Recorded, openly licensed music and sound effects played through Web Audio (sources in CREDITS.md). `export const audio = { init(), resume(), sfx(name, { pos, vol, rate }), listener(pos, forward), loop(name, on, { pos, vol }), music(track), intensity(0..3), duck(amount, seconds), slowmo(k), setVolumes({ master, music, sfx }), suspend() }`
Music tracks: `title`, `level`, `boss`, `victory`. `intensity` layers in: 0 = drone and tribal toms, 1 = palm-muted chug, 2 = full riff and double kick, 3 = blast beats and lead. Changes land on the bar.
SFX names: `shotgun, shotgunRack, spikeFire, spikeHit, chainSpin, meteorCall, meteorFall, meteorImpact, switch, dryFire, parry, parryPerfect, blockHit, shieldUp, shieldThrow, shieldSaw (loop), shieldCatch, shieldStick, chargeStart, chargeHit, melee, meleeHit, execute, hitFlesh, hitArmor, headshot, gib, kill, explosion, step, land, jump, playerHurt, playerDeath, lavaBurn (loop), thrallCry, thrallLeap, thrallDeath, behemothRoar, behemothStep, behemothSweep, behemothQuake, behemothCharge, behemothCannon, behemothDeath, hellTurn, eruption, corruptLoop (loop), multiKill, parryCue, urnBreak, pillarFall, pickupHealth, pickupArmor, pickupAmmo, pickupWeapon, gateOpen, gateClose, raptorCry, raptorBite, raptorPounce, raptorDeath, spitterCry, spit, spitterDeath, ankyRoar, ankyTail, ankySlam, ankyDeath, shellBreak, pteroScreech, pteroBomb, pteroDeath, rexRoar, rexBite, rexStomp, rexCannon, rexBeam (loop), rexStagger, rexDeath, projectileFly (loop), uiHover, uiSelect, waveStart, waveClear, lavaAmb (loop), jungleAmb (loop)`

## Module: ui (`src/ui/index.js`, `src/ui/font.js`, `src/ui/ui.css`)
`createUI(rootEl) -> ui`
```
ui.loading(pct, label)
ui.title({ onStart, onSettings })     ui.hideTitle()
ui.pause({ onResume, onRestart, onQuit, settings, onChange })   ui.hidePause()
ui.death({ onRetry })                 ui.victory({ time, kills, parries, perfect, accuracy, damageTaken, rank }, { onAgain })
ui.hud(state)    // every frame, cheap: { health, maxHealth, armor, maxArmor, weapon, ammo, maxAmmo, shells, spikes, meteor 0..1, melee 0..3, shield 0..1, shieldOut, blocking, combo, spread }
ui.showHud(bool)
ui.hitmarker('hit'|'crit'|'kill'|'armor')   ui.damageFrom(angleRadians, amount)   ui.parry(perfect)
ui.boss(name|null, pct, phase)     ui.banner(title, subtitle, seconds)     ui.prompt(text|null)     ui.pickup(text)
```
