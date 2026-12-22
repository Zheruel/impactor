# Audio credits

Everything below was edited, layered and re-encoded for this game. Built files are in `public/audio/`.

## Music

| File | Title | Author | Source | Licence |
|---|---|---|---|---|
| `music-level1.m4a` | Contaminated Clones | Death Illustrator (The Last Bear Ender) | https://thelastbearender.bandcamp.com/album/pantheon-of-mechadivinity | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `music-level2.m4a` | Dread Engine | Death Illustrator (The Last Bear Ender) | https://thelastbearender.bandcamp.com/album/pantheon-of-mechadivinity | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `music-level3.m4a` | Achilles of Capitalism | Death Illustrator (The Last Bear Ender) | https://thelastbearender.bandcamp.com/album/pantheon-of-mechadivinity | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `music-boss.m4a` | Cybernetic Healing | Death Illustrator (The Last Bear Ender) | https://thelastbearender.bandcamp.com/album/pantheon-of-mechadivinity | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `music-giant.m4a` | Die a Month (bars 43 to 54) | Death Illustrator (The Last Bear Ender) | https://thelastbearender.bandcamp.com/album/pantheon-of-mechadivinity | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `music-title.m4a` | Genesis Device | Cloudkicker (Ben Sharp) | https://cloudkicker.bandcamp.com/album/the-discovery | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `music-victory.m4a` | Triumvirate! | Cloudkicker (Ben Sharp) | https://cloudkicker.bandcamp.com/album/the-discovery | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `music-intro.m4a` | Ambient bed made from "Night" and "Genesis Device", stretched and filtered | Cloudkicker (Ben Sharp) | https://cloudkicker.bandcamp.com/album/unending | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

Changes: trimmed, equalised, levelled to -14 LUFS (the intro bed to -21). The game jumps between sections of the tracks.

No track here has a non-commercial licence.

## Voice

`voice.m4a`: lines from `docs/STORY.md`, written for this game. The speaker is an invented voice, made from a written description with [Qwen3-TTS-12Hz-1.7B-VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign) and kept the same from line to line with [Qwen3-TTS-12Hz-1.7B-Base](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base), both by the Qwen team, Apache 2.0. Then pitched down half a semitone, compressed, doubled and placed in a small metal room. No real person and no existing character was imitated.

## Sound effects

All sounds are layered from the recordings below, with pitch, length, tone and level changed, plus a few synthesised layers (sub tones, wind noise, coils, reverbs) made for this game. Licences were read again on the page of each recording in December 2026.

| File | Sounds |
|---|---|
| `sfx-gun.m4a` | shotgun, tailOpen, tailHall, tailTunnel, shotgunLever, parryPerfect, finHit, finRip, finGun, finBlow, totemHum, totemBreak, secretFound, waveStart, waveClear, multiKill, musicDrop, musicRise, meteorFall, playerDeath, gateOpen, gateClose |
| `sfx-hits.m4a` | shellIn, reloadStart, reloadEnd, dryFire, shellDropStone, shellDropMud, shellDropWater, hitFleshLight, hitFleshHeavy, hitBone, hitIron, plateOff, limbOff, headPop, bodyBurst, gorePool, boneCrack, meatRip, impactStone, impactMud, impactWood, impactWater, stepStone, stepMud, stepWater, stepWood, armorRattle, land, beastStepStone, beastStepMud, beastStepWater, beastStepWood, giantStep, shieldRaise, shieldBlock, parry, shieldBash, shieldThrow, shieldWhoosh, shieldStick, shieldCatch, finGrab, pain, heartbeat, uiHover, uiSelect, pickupHealth, pickupArmor, pickupAmmo, parryCue, explosion, eruption, urnBreak, propBreak, pillarFall, melee, meleeHit, jump, chargeStart, spit, projectileFly, lavaBurn, stagger, leaves, waterfall, lavaFlow |
| `sfx-host.m4a` | thrallIdle, thrallAlert, thrallAttack, thrallHurt, thrallDeath, raptorIdle, raptorAlert, raptorAttack, raptorHurt, raptorDeath, spitterIdle, spitterAlert, spitterAttack, spitterHurt, spitterDeath, warhornIdle, warhornAlert, warhornAttack, warhornCharge, warhornSweep, warhornSlam, warhornHurt, warhornDeath, ankyIdle, ankyAlert, ankyAttack, ankyHurt, ankyDeath, behemothIdle, behemothAlert, behemothAttack, behemothHurt, behemothDeath, rexIdle, rexRoar, rexAttack, rexHurt, rexDeath, swarmBed |
| `sfx-intro.m4a` | gunLoad, gunCharge, gunFire, roundFlight, flakBurst, punchThrough, sabotOff, landHit |
| `amb-gorge.m4a` | ambGorge |
| `amb-cistern.m4a` | ambCistern |
| `amb-high.m4a` | ambHigh |
| `amb-rain.m4a` | rainLight, rainHeavy |
| `amb-thunder.m4a` | thunderNear, thunderFar |
| `amb-jungle.m4a` | ambJungle |
| `amb-valley.m4a` | ambValley |
| `amb-gate.m4a` | ambGate |
| `amb-temple.m4a` | ambTemple |
| `amb-crater.m4a` | ambCrater |

### Guns

[The Free Firearm Sound Effects Library](https://archive.org/details/the-free-firearm-sound-effects-library-by-still-north-media) by Still North Media (Ben Jaszczak and others), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

| Recordings | Used in |
|---|---|
| Series I: I_1, I_10, I_3, I_4, I_8, I_9 | dryFire, reloadEnd, reloadStart, shotgun, shotgunLever |
| Series K: K_13, K_18, K_20, K_21, K_22 | ambValley, eruption, explosion, finGun, flakBurst, gunFire, landHit, punchThrough, shellIn, shotgun, tailHall, tailOpen, tailTunnel, thunderNear |
| Series L: L_1, L_10, L_11, L_15, L_2, L_3, L_4, L_9 | dryFire, gunLoad, pickupAmmo, reloadEnd, reloadStart, shellIn, shotgun, shotgunLever, uiSelect |
| Series N: N_13, N_14, N_18, N_26, N_28, N_29, N_30 | ambValley, dryFire, eruption, explosion, finGun, flakBurst, gunFire, gunLoad, pickupAmmo, reloadEnd, sabotOff, shotgun, shotgunLever, tailHall, tailOpen, tailTunnel, thunderNear, uiSelect |
| Series O: O_15, O_17, O_19, O_20, O_21 | ambValley, eruption, explosion, finGun, flakBurst, gunFire, musicDrop, shotgun, tailHall, tailOpen, tailTunnel, thunderNear |

### Animals

From [iNaturalist](https://www.inaturalist.org) observations. Changed: cleaned, pitched, stretched and layered.

| Recording | Author | Licence | Used in |
|---|---|---|---|
| [African Savanna Elephant (sound 103908)](https://www.inaturalist.org/observations/48825579) | Tuoichen | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ambGorge, ambJungle, ambValley, ankyAlert, ankyDeath, behemothAlert, behemothAttack, behemothDeath, behemothHurt, punchThrough, rexAttack, rexDeath, rexHurt, rexRoar, spit, waveStart |
| [American Alligator (sound 435417)](https://www.inaturalist.org/observations/116698446) | aphaywood | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | rexAttack, spitterAlert |
| [American Alligator (sound 435419)](https://www.inaturalist.org/observations/116698784) | aphaywood | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | behemothIdle, rexDeath, rexIdle, rexRoar, spitterAttack, spitterIdle |
| [American Bison (sound 2125578)](https://www.inaturalist.org/observations/392647177) | Cody Stricker | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | warhornAlert, warhornAttack, warhornCharge, warhornDeath, warhornIdle |
| [Asian Elephant (sound 625302)](https://www.inaturalist.org/observations/152494404) | Karthik Thrikkadeeri | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ambHigh, ambTemple, ankyDeath, ankyIdle, behemothDeath, behemothIdle |
| [Black Vulture (sound 2164868)](https://www.inaturalist.org/observations/401399454) | Marcello Mastroianni Albuquerque Araújo | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | raptorAttack, raptorIdle, spitterAttack, spitterIdle |
| [Bobcat (sound 131435)](https://www.inaturalist.org/observations/56997232) | Bob Nieman | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | raptorAlert |
| [California Sea Lion (sound 647569)](https://www.inaturalist.org/observations/155427415) | steve b | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | raptorAlert, raptorHurt |
| [Coiba Island Howler Monkey (sound 1748161)](https://www.inaturalist.org/observations/335749025) | keesgroenendijk | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ambGate, ambJungle, rexRoar, warhornCharge |
| [Common Hippopotamus (sound 96727)](https://www.inaturalist.org/observations/47189274) | Tuoichen | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ankyAlert, ankyAttack, ankyHurt, ankyIdle |
| [Mountain Lion (sound 1189983)](https://www.inaturalist.org/observations/238981410) | Martin Mortensen | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ambJungle, raptorAlert, raptorDeath, raptorHurt, rexHurt, rexRoar, swarmBed, thrallAlert, thrallDeath |
| [Northern Elephant Seal (sound 1705591)](https://www.inaturalist.org/observations/328858513) | Chris (CP) and Pamela (PP) Pipes | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | warhornAttack, warhornHurt |
| [Red Deer (sound 1714554)](https://www.inaturalist.org/observations/330551719) | Patrascu Lucian-Marius | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | ambJungle, ambValley, spitterAlert, spitterDeath, spitterHurt, warhornAlert, warhornHurt |
| [Red Fox (sound 1741271)](https://www.inaturalist.org/observations/334747597) | Andrew Skotnicki | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | raptorDeath, raptorHurt |
| [Southern Lion (sound 1590301)](https://www.inaturalist.org/observations/303066452) | Damien Wallace | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | ambGate, ambValley, behemothAlert, behemothDeath, behemothHurt, rexDeath, rexHurt, rexRoar, warhornAlert, warhornDeath, waveStart |
| [Southern Lion (sound 1590302)](https://www.inaturalist.org/observations/303066452) | Damien Wallace | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | behemothAttack, raptorAttack, rexAttack, rexIdle, thrallAttack, warhornAttack, warhornCharge, warhornHurt, warhornSlam, warhornSweep |
| [Venezuela White-lipped Peccary (sound 1284043)](https://www.inaturalist.org/observations/257852814) | Jan Ebr & Ivana Ebrová | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ambJungle, raptorIdle, spitterAlert, spitterDeath, spitterHurt, spitterIdle, swarmBed, thrallAlert, thrallAttack, thrallHurt, thrallIdle |
| [Western Barn Owl (sound 1838414)](https://www.inaturalist.org/observations/347079676) | Céline | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ambGate, ambGorge, ambJungle, ambValley, spitterAlert, spitterAttack, spitterDeath |
| [Western Barn Owl (sound 1850520)](https://www.inaturalist.org/observations/348700511) | Vasileia Sef | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | spitterAlert, spitterHurt |
| [Yucatán Black Howler Monkey (sound 1710834)](https://www.inaturalist.org/observations/317601296) | Jan Ebr & Ivana Ebrová | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ambHigh, ambJungle, behemothAlert, behemothDeath, punchThrough, rexDeath, totemBreak, warhornAlert, warhornDeath, waveStart |
| [Yucatán Black Howler Monkey (sound 1740431)](https://www.inaturalist.org/observations/334605380) | Melisa Ojeda | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ambGate, behemothAttack, totemHum, waveStart |

### Drums, brass, gongs and anvil

[VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) by Versilian Studios, Sam Gossner and others, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

| Sample | Used in |
|---|---|
| BKCtbss_SusNV_As0_v3_rr1 | secretFound |
| BKCtbss_SusNV_E0_v3_rr1 | finBlow, gunCharge |
| BKCtbss_SusNV_G0_v3_rr1 | totemHum |
| BKCtbss_Trem_E0_v2_rr1 | gunCharge, totemHum |
| EthnicLargeHand_hit_ff_1 | finBlow |
| EthnicLargeMallet_hit_ff_1 | finBlow, multiKill |
| EthnicLargeMallet_hit_ff_2 | finBlow |
| MOHorn_sus_As1_v3_1 | secretFound |
| Timpani1_Hit_v3_rr1_Sum | finBlow, parryPerfect, pickupHealth |
| Timpani1_Hit_v3_rr2_Sum | finBlow, parryPerfect, pickupHealth |
| Timpani2_Hit_v3_rr1_Sum | pickupHealth |
| Timpani2_Hit_v4_rr1_Sum | finBlow, parryPerfect |
| Timpani2_Hit_v4_rr2_Sum | parryPerfect |
| Timpani3_Roll_v5_rr1_Sum | musicRise |
| Tuba3_sus_F0_v1_rr1_Mid | finBlow, gunCharge |
| Tuba3_sus_F1_v3_rr1_Mid | behemothAlert |
| bdrum3_fff_1 | finBlow, multiKill, shotgun |
| bdrum_fff_1 | finBlow, multiKill, musicDrop, playerDeath, shotgun, waveClear, waveStart |
| bdrum_fff_2 | finBlow, shotgun |
| bdrum_muted_fff_1 | heartbeat, shotgun |
| bdrum_muted_fff_2 | heartbeat |
| crash_hit_fff_loose | musicRise |
| gong_hit_f | finBlow, parryPerfect, waveClear |
| gong_hit_ff | parryPerfect, playerDeath, totemBreak |
| gong_hit_fff | gunFire, musicDrop, parryPerfect |
| tenortbn_sus_F1_v3_1 | behemothAlert |
| timpsnare_tenor_fff | multiKill |

### Everything else

[BigSoundBank](https://bigsoundbank.com) by Joseph Sardin, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The number links to the page of the recording.

| Recording | Used in |
|---|---|
| Anvil: [3589](https://bigsoundbank.com/anvil-1-s3589.html), [3590](https://bigsoundbank.com/anvil-2-s3590.html) | parry, parryPerfect |
| Apple crunched: [3081](https://bigsoundbank.com/apple-crunched-3-s3081.html), [3082](https://bigsoundbank.com/apple-crunched-4-s3082.html), [3083](https://bigsoundbank.com/apple-crunched-5-s3083.html) | bodyBurst, boneCrack, finGun, finHit, gateClose, gateOpen, headPop, hitBone, hitFleshHeavy, limbOff, multiKill, plateOff, punchThrough, raptorAttack, shieldBash, shieldBlock, shieldStick, totemBreak, urnBreak |
| Ax on axe wedge: [0706](https://bigsoundbank.com/ax-on-axe-wedge-s0706.html) | hitIron, impactStone |
| Ax on log: [0705](https://bigsoundbank.com/ax-on-log-s0705.html) | gateClose, gateOpen, shieldBash, shieldBlock, shieldCatch, shieldRaise, shieldStick |
| Ax on Wood: [0536](https://bigsoundbank.com/ax-on-wood-s0536.html) | beastStepWood, gateClose, gateOpen, impactWood, shieldBash, shieldBlock, shieldCatch, shieldRaise, shieldStick |
| Belt buckle: [0575](https://bigsoundbank.com/belt-buckle-s0575.html) | armorRattle, chargeStart, finGrab, land, melee, pickupAmmo, pickupArmor, shieldBlock, shieldCatch, shieldRaise, shieldThrow |
| Body Fall: [2452](https://bigsoundbank.com/body-fall-1-s2452.html), [2453](https://bigsoundbank.com/body-fall-2-s2453.html), [2454](https://bigsoundbank.com/body-fall-3-s2454.html), [2455](https://bigsoundbank.com/body-fall-4-s2455.html), [2456](https://bigsoundbank.com/body-fall-5-s2456.html) | ambCrater, ambJungle, ambTemple, ambValley, ankyDeath, beastStepMud, beastStepStone, beastStepWater, beastStepWood, behemothAlert, behemothDeath, bodyBurst, boneCrack, chargeStart, eruption, finGrab, finHit, finRip, gateClose, gateOpen, giantStep, gunFire, gunLoad, heartbeat, hitFleshHeavy, hitIron, impactMud, impactWater, land, landHit, limbOff, meleeHit, parry, parryPerfect, pickupAmmo, pickupArmor, pillarFall, plateOff, playerDeath, propBreak, punchThrough, raptorAttack, rexAttack, rexDeath, rexRoar, sabotOff, shieldBash, shieldBlock, shieldCatch, shieldStick, stagger, stepMud, stepStone, stepWater, stepWood, totemBreak, uiSelect, urnBreak, warhornDeath, warhornSlam, waveStart |
| Boiling water: [0149](https://bigsoundbank.com/boiling-water-s0149.html) | ambCrater, lavaFlow |
| Bones cracking: [0596](https://bigsoundbank.com/bones-cracking-s0596.html) | bodyBurst, boneCrack, finHit, finRip, gateClose, gateOpen, headPop, hitBone, hitFleshHeavy, impactWood, limbOff, meatRip, meleeHit, propBreak, punchThrough, raptorAttack, rexAttack, shieldBash, shieldBlock |
| Breath Horse: [1543](https://bigsoundbank.com/breath-horse-4-s1543.html) | rexIdle, warhornIdle |
| Breath of a horse: [0285](https://bigsoundbank.com/breath-of-a-horse-1-s0285.html), [0286](https://bigsoundbank.com/breath-of-a-horse-2-s0286.html) | rexIdle, warhornCharge, warhornIdle |
| Bronze bell: [2703](https://bigsoundbank.com/bronze-bell-1-s2703.html), [2704](https://bigsoundbank.com/bronze-bell-2-s2704.html), [2705](https://bigsoundbank.com/bronze-bell-3-s2705.html), [2706](https://bigsoundbank.com/bronze-bell-4-s2706.html), [2707](https://bigsoundbank.com/bronze-bell-5-s2707.html), [2709](https://bigsoundbank.com/bronze-bell-7-s2709.html) | parry, parryCue, parryPerfect, sabotOff, secretFound, stagger |
| Bubbles Burst: [1074](https://bigsoundbank.com/bubbles-burst-s1074.html) | ambCrater, lavaFlow |
| Cartridge case 7.62mm on concrete: [1367](https://bigsoundbank.com/bullet-case-7-62mm-on-concrete-1-s1367.html), [1368](https://bigsoundbank.com/bullet-case-7-62mm-on-concrete-2-s1368.html), [1369](https://bigsoundbank.com/bullet-case-7-62mm-on-concrete-3-s1369.html), [1370](https://bigsoundbank.com/bullet-case-7-62mm-on-concrete-4-s1370.html), [1371](https://bigsoundbank.com/bullet-case-7-62mm-on-concrete-5-s1371.html) | shellDropMud, shellDropStone, shellDropWater |
| Cartridge case 9 mm on concrete: [1355](https://bigsoundbank.com/bullet-case-9-mm-on-concrete-1-s1355.html) | shellDropStone |
| Cat roar: [1881](https://bigsoundbank.com/cat-roar-1-s1881.html), [1882](https://bigsoundbank.com/cat-roar-2-s1882.html), [1883](https://bigsoundbank.com/cat-roar-3-s1883.html), [1884](https://bigsoundbank.com/cat-roar-4-s1884.html) | raptorAlert, raptorAttack, raptorDeath, raptorHurt |
| Cave: [2136](https://bigsoundbank.com/cave-2-s2136.html) | ambCistern |
| Chainsaw and falling tree: [2750](https://bigsoundbank.com/chainsaw-and-falling-tree-s2750.html) | behemothDeath |
| Cicada 2, long: [2399](https://bigsoundbank.com/cicada-2-long-s2399.html) | ambGate, ambGorge, ambJungle |
| Cow moos: [2382](https://bigsoundbank.com/cow-moos-2-s2382.html), [2383](https://bigsoundbank.com/cow-moos-3-s2383.html), [2384](https://bigsoundbank.com/cow-moos-4-s2384.html), [2385](https://bigsoundbank.com/cow-moos-5-s2385.html), [2386](https://bigsoundbank.com/cow-moos-6-s2386.html) | ankyAlert, ankyAttack, ankyDeath, ankyHurt |
| Creaking barn door: [0539](https://bigsoundbank.com/creaking-barn-door-s0539.html) | gunCharge, gunFire |
| Donkey, braying: [1549](https://bigsoundbank.com/donkey-braying-1-s1549.html), [1550](https://bigsoundbank.com/donkey-braying-2-s1550.html), [1551](https://bigsoundbank.com/donkey-braying-3-s1551.html) | ankyAlert |
| Drops of water: [1384](https://bigsoundbank.com/drops-of-water-1-s1384.html), [1385](https://bigsoundbank.com/drops-of-water-2-s1385.html), [1387](https://bigsoundbank.com/drops-of-water-4-s1387.html) | ambCistern, ambTemple, gorePool, shellDropWater |
| Dumbbell, placed: [3295](https://bigsoundbank.com/dumbbell-placed-3-s3295.html), [3296](https://bigsoundbank.com/dumbbell-placed-2-s3296.html), [3297](https://bigsoundbank.com/dumbbell-placed-3-s3297.html) | shellIn, shotgunLever |
| Fall 2 sheet steel bars: [1776](https://bigsoundbank.com/fall-2-sheet-steel-bars-1-s1776.html), [1777](https://bigsoundbank.com/fall-2-sheet-steel-bars-2-s1777.html), [1778](https://bigsoundbank.com/fall-2-sheet-steel-bars-3-s1778.html) | ankyDeath, behemothDeath, finHit, gunFire, gunLoad, hitIron, landHit, multiKill, parry, parryPerfect, pickupAmmo, pickupArmor, plateOff, playerDeath, punchThrough, roundFlight, sabotOff, shieldBash, shieldBlock, shieldCatch, warhornSlam |
| Fall of Stone: [1022](https://bigsoundbank.com/fall-of-stone-s1022.html) | beastStepStone, eruption, explosion, gateClose, gateOpen, giantStep, hitIron, impactStone, landHit, pillarFall, totemBreak, urnBreak, warhornSlam |
| Falling sheet steel bar: [1771](https://bigsoundbank.com/falling-sheet-steel-bar-1-s1771.html), [1772](https://bigsoundbank.com/falling-sheet-steel-bar-2-s1772.html), [1773](https://bigsoundbank.com/falling-sheet-steel-bar-3-s1773.html), [1774](https://bigsoundbank.com/falling-sheet-steel-bar-4-s1774.html), [1775](https://bigsoundbank.com/falling-sheet-steel-bar-5-s1775.html) | ankyDeath, chargeStart, finHit, flakBurst, gunFire, gunLoad, hitIron, land, meleeHit, parry, parryCue, parryPerfect, pickupAmmo, pickupArmor, plateOff, playerDeath, reloadEnd, reloadStart, rexDeath, roundFlight, sabotOff, shieldBash, shieldBlock, shieldCatch, shieldRaise, shieldStick, shotgunLever, uiHover, uiSelect, warhornDeath, warhornSlam |
| Field cricket: [1020](https://bigsoundbank.com/field-cricket-s1020.html) | ambGate, ambJungle |
| Fireplace: [2855](https://bigsoundbank.com/fireplace-3-s2855.html) | ambValley |
| Frogs: [0997](https://bigsoundbank.com/frogs-1-s0997.html) | ambJungle |
| Gasoline fire: [1342](https://bigsoundbank.com/gasoline-fire-3-s1342.html) | ambCrater, ambValley, eruption, lavaBurn, lavaFlow, projectileFly |
| Gore (grapefruit): [2597](https://bigsoundbank.com/gore-grapefruit-3-s2597.html), [2598](https://bigsoundbank.com/gore-grapefruit-4-s2598.html), [2599](https://bigsoundbank.com/gore-grapefruit-5-s2599.html), [2600](https://bigsoundbank.com/gore-grapefruit-6-s2600.html), [2601](https://bigsoundbank.com/gore-grapefruit-7-s2601.html), [2602](https://bigsoundbank.com/gore-grapefruit-8-s2602.html) | bodyBurst, finGun, finHit, finRip, gorePool, headPop, hitFleshHeavy, limbOff, meatRip, meleeHit, pickupHealth, punchThrough, shieldStick, spit, spitterAttack, thrallHurt |
| Gore (pepper): [2589](https://bigsoundbank.com/gore-pepper-1-s2589.html), [2590](https://bigsoundbank.com/gore-pepper-2-s2590.html), [2591](https://bigsoundbank.com/gore-pepper-3-s2591.html), [2592](https://bigsoundbank.com/gore-pepper-4-s2592.html), [2593](https://bigsoundbank.com/gore-pepper-1-s2593.html), [2594](https://bigsoundbank.com/gore-pepper-2-s2594.html), [2595](https://bigsoundbank.com/gore-pepper-3-s2595.html), [2596](https://bigsoundbank.com/gore-pepper-4-s2596.html) | ambCistern, ambTemple, bodyBurst, finGrab, finGun, finHit, finRip, gateClose, gateOpen, hitBone, hitFleshHeavy, hitFleshLight, limbOff, meatRip, punchThrough, shieldStick, spitterAttack |
| Gore (zucchini): [2582](https://bigsoundbank.com/gore-zucchini-1-s2582.html), [2583](https://bigsoundbank.com/gore-zucchini-2-s2583.html), [2584](https://bigsoundbank.com/gore-zucchini-3-s2584.html), [2585](https://bigsoundbank.com/gore-zucchini-4-s2585.html), [2586](https://bigsoundbank.com/gore-zucchini-5-s2586.html) | ambCistern, ambTemple, finRip, gateClose, gateOpen, meatRip |
| Growling cat: [1885](https://bigsoundbank.com/growling-cat-1-s1885.html), [1886](https://bigsoundbank.com/growling-cat-2-s1886.html), [1887](https://bigsoundbank.com/growling-cat-3-s1887.html), [1888](https://bigsoundbank.com/growling-cat-4-s1888.html) | raptorIdle, swarmBed |
| Grunts: [0486](https://bigsoundbank.com/grunts-s0486.html) | pain, playerDeath |
| Heavy chain: [0359](https://bigsoundbank.com/heavy-chain-s0359.html) | gunLoad |
| Jumping on wooden pontoon: [1841](https://bigsoundbank.com/jumping-on-wooden-pontoon-1-s1841.html), [1842](https://bigsoundbank.com/jumping-on-wooden-pontoon-2-s1842.html) | beastStepWood |
| Knife blade scraped on a stone: [0327](https://bigsoundbank.com/knife-blade-scraped-on-a-stone-1-s0327.html) | beastStepStone |
| Medium Chain: [0360](https://bigsoundbank.com/medium-chain-1-s0360.html), [0361](https://bigsoundbank.com/medium-chain-2-s0361.html), [0619](https://bigsoundbank.com/medium-chain-s0619.html) | armorRattle, chargeStart, finGrab, gunLoad, jump, land, melee, pickupAmmo, pickupArmor, plateOff, playerDeath, shieldBlock, shieldCatch, shieldRaise, shieldThrow, warhornSweep |
| Metal barrier: Closure: [2358](https://bigsoundbank.com/grinding-metal-barrier-closure-1-s2358.html) | gunLoad |
| Metal grinding: [0779](https://bigsoundbank.com/metal-grinding-s0779.html) | gunCharge, gunLoad |
| Mountain stream: [2754](https://bigsoundbank.com/mountain-stream-1-s2754.html), [2756](https://bigsoundbank.com/mountain-stream-3-s2756.html), [3218](https://bigsoundbank.com/mountain-stream-5-s3218.html) | ambGate, ambGorge, ambJungle, waterfall |
| Nocturnal Insects: [1470](https://bigsoundbank.com/nocturnal-insects-4-s1470.html) | ambJungle, ambValley |
| One frog: [0819](https://bigsoundbank.com/one-frog-s0819.html) | ambJungle |
| Punch: [0444](https://bigsoundbank.com/punches-s0444.html), [0806](https://bigsoundbank.com/punches-3-s0806.html) | finGrab, finHit, headPop, hitBone, hitFleshHeavy, hitFleshLight, meleeHit, pain, shieldBash, stagger |
| Put on boot: [2974](https://bigsoundbank.com/put-on-boot-1-s2974.html), [2975](https://bigsoundbank.com/put-on-boot-2-s2975.html), [2976](https://bigsoundbank.com/put-on-boot-3-s2976.html), [2977](https://bigsoundbank.com/put-on-boot-4-s2977.html) | chargeStart, finGrab, jump, melee, pain, pickupAmmo, pickupArmor, shieldCatch, shieldRaise, shieldThrow, uiHover |
| Rain and Thunder: [0124](https://bigsoundbank.com/rain-and-storm-s0124.html), [0740](https://bigsoundbank.com/rain-and-storm-2-s0740.html) | rainHeavy, rainLight |
| Rain on concrete: [1289](https://bigsoundbank.com/rain-on-concrete-s1289.html) | rainHeavy |
| Rain on Puddle: [1290](https://bigsoundbank.com/rain-on-puddle-s1290.html) | rainHeavy, rainLight |
| Raw carrot crunched: [1594](https://bigsoundbank.com/raw-carrot-crunched-1-s1594.html), [1595](https://bigsoundbank.com/raw-carrot-crunched-2-s1595.html), [1596](https://bigsoundbank.com/raw-carrot-crunched-3-s1596.html) | boneCrack, finGun, finHit, gateOpen, headPop, hitBone, limbOff, multiKill, plateOff, propBreak, raptorAttack, rexAttack, shieldBlock, shieldStick, stagger, totemBreak |
| Running in the Tall Grass: [1843](https://bigsoundbank.com/running-in-the-tall-grass-s1843.html) | ambJungle, leaves |
| Shoes in the Water: [0690](https://bigsoundbank.com/shoes-in-the-water-s0690.html) | stepWater |
| Shot of shovel: [1084](https://bigsoundbank.com/shot-shovel-s1084.html) | plateOff |
| Singing insect: [3090](https://bigsoundbank.com/singing-insect-2-s3090.html) | ambJungle |
| Small Cascade: [0507](https://bigsoundbank.com/small-cascade-s0507.html) | ambGorge, waterfall |
| Song of the common midwife toad: [1053](https://bigsoundbank.com/song-of-the-common-midwife-toad-1-s1053.html) | ambGate, ambJungle |
| Splash, Big: [1519](https://bigsoundbank.com/splash-big-1-s1519.html), [1520](https://bigsoundbank.com/splash-big-2-s1520.html), [1521](https://bigsoundbank.com/splash-big-3-s1521.html) | beastStepWater, impactWater, landHit |
| Splash, Small: [1529](https://bigsoundbank.com/splash-small-1-s1529.html), [1530](https://bigsoundbank.com/splash-small-2-s1530.html), [1531](https://bigsoundbank.com/splash-small-3-s1531.html), [1532](https://bigsoundbank.com/splash-small-4-s1532.html), [1533](https://bigsoundbank.com/splash-small-5-s1533.html), [1534](https://bigsoundbank.com/splash-small-6-s1534.html) | beastStepMud, beastStepWater, bodyBurst, finGun, finHit, finRip, gorePool, headPop, hitFleshLight, impactMud, impactWater, landHit, limbOff, pickupHealth, punchThrough, shellDropWater, spit |
| Step, Shoe on Stone Staircase: [0606](https://bigsoundbank.com/step-shoe-on-stone-staircase-s0606.html) | land, stepStone |
| Steps in the long grass: [0855](https://bigsoundbank.com/steps-in-the-long-grass-s0855.html) | leaves |
| Steps in the Mud: [0495](https://bigsoundbank.com/steps-in-the-mud-s0495.html) | beastStepMud, impactMud, landHit, shellDropMud, stepMud |
| Steps on a wooden floor: [1516](https://bigsoundbank.com/steps-on-a-wooden-floor-2-s1516.html), [1517](https://bigsoundbank.com/steps-on-a-wooden-floor-3-s1517.html), [1518](https://bigsoundbank.com/steps-on-a-wooden-floor-4-s1518.html) | stepWood |
| Steps on the Twigs: [1301](https://bigsoundbank.com/steps-on-the-twigs-s1301.html) | impactWood |
| Stomach gurgling: [1280](https://bigsoundbank.com/stomach-gurgling-1-s1280.html), [1281](https://bigsoundbank.com/stomach-gurgling-2-s1281.html), [3177](https://bigsoundbank.com/stomach-gurgling-4-s3177.html), [3178](https://bigsoundbank.com/stomach-gurgling-5-s3178.html) | raptorDeath, rexDeath, spitterDeath, thrallDeath, warhornDeath |
| Strong wind: [0153](https://bigsoundbank.com/strong-wind-3-s0153.html) | ambCrater, ambHigh, ambValley, meteorFall, roundFlight |
| Strong wind and trees: [1450](https://bigsoundbank.com/strong-wind-and-trees-1-s1450.html), [1452](https://bigsoundbank.com/strong-wind-and-trees-3-s1452.html) | ambGate, ambHigh, ambJungle |
| Thunder: [3113](https://bigsoundbank.com/thunder-2-s3113.html), [3114](https://bigsoundbank.com/thunder-3-s3114.html), [3115](https://bigsoundbank.com/thunder-4-s3115.html), [3180](https://bigsoundbank.com/thunder-7-s3180.html), [3181](https://bigsoundbank.com/thunder-8-s3181.html), [3182](https://bigsoundbank.com/thunder-9-s3182.html), [3183](https://bigsoundbank.com/thunder-10-s3183.html) | ambCrater, ambHigh, thunderFar, thunderNear |
| Tombstone: Opening: [0580](https://bigsoundbank.com/tombstone-opening-s0580.html) | ambCrater, ambTemple, gateClose, gateOpen, secretFound, totemBreak |
| Watercourse: [3132](https://bigsoundbank.com/watercourse-1-s3132.html), [3134](https://bigsoundbank.com/watercourse-3-s3134.html) | ambCistern, ambTemple, lavaBurn |
| Wheelbarrow of limestone, filling: [1635](https://bigsoundbank.com/wheelbarrow-of-limestone-filling-s1635.html) | beastStepStone, behemothDeath, eruption, explosion, gateClose, gateOpen, giantStep, impactStone, land, pillarFall, rexDeath, stepStone, totemBreak, urnBreak, warhornSlam |
| Wheelbarrow of limestone, reversed: [1634](https://bigsoundbank.com/wheelbarrow-of-limestone-reversed-s1634.html) | landHit |
| Whistling of the Wind: [0155](https://bigsoundbank.com/whistling-of-the-wind-2-s0155.html) | ambHigh, ambValley |
| Whoosh: [0572](https://bigsoundbank.com/whoosh-1-s0572.html), [0573](https://bigsoundbank.com/whoosh-2-s0573.html), [1795](https://bigsoundbank.com/whoosh-3-s1795.html), [1796](https://bigsoundbank.com/whoosh-4-s1796.html), [1797](https://bigsoundbank.com/whoosh-5-s1797.html), [1799](https://bigsoundbank.com/whoosh-6-s1799.html) | ankyAttack, behemothAttack, chargeStart, jump, melee, punchThrough, sabotOff, shieldBash, shieldCatch, shieldRaise, shieldThrow, shieldWhoosh, spit, spitterAttack, warhornSweep |
| Wind from inside: [1714](https://bigsoundbank.com/wind-from-inside-1-s1714.html), [1716](https://bigsoundbank.com/wind-from-inside-3-s1716.html) | ambTemple |
| Wooden barn door: [0538](https://bigsoundbank.com/wooden-barn-door-s0538.html) | beastStepWood |
| Zombie: [2106](https://bigsoundbank.com/zombie-1-s2106.html), [2107](https://bigsoundbank.com/zombie-2-s2107.html), [2108](https://bigsoundbank.com/zombie-3-s2108.html), [2109](https://bigsoundbank.com/zombie-4-s2109.html), [2110](https://bigsoundbank.com/zombie-5-s2110.html), [2111](https://bigsoundbank.com/zombie-6-s2111.html), [2112](https://bigsoundbank.com/zombie-7-s2112.html) | swarmBed, thrallAlert, thrallAttack, thrallDeath, thrallHurt, thrallIdle |

## Surface textures

## Fonts

| File | Font | Licence |
|---|---|---|
| `public/fonts/text.woff2` | [Barlow Condensed](https://fonts.google.com/specimen/Barlow+Condensed), The Barlow Project Authors | SIL Open Font License 1.1 |
| `public/fonts/head.woff2` | [Saira Extra Condensed](https://fonts.google.com/specimen/Saira+Extra+Condensed), The Saira Project Authors | SIL Open Font License 1.1 |

Licence texts: `public/fonts/OFL-*.txt`.

## Scanned surfaces, props and sky

`public/tex/pbr`, `public/scan`, `public/tex/sky`: [Poly Haven](https://polyhaven.com), CC0. `hide`, `skin`, `flesh`, `bone`, `iron` and `char` were generated for this game with an image model. `wood` is [Rough Wood](https://polyhaven.com/a/rough_wood), `trunk` is [Bark Brown 02](https://polyhaven.com/a/bark_brown_02).

## Intro pictures

All of `public/tex/intro2/` (`orrun`, `canopy`, `wound`, `leaves`, `storm`, `front`, `puffs`, `bursts`) was generated for this project with an image model.

## Effects and baked light

`public/tex/fx/`: `vol0`, `vol1` and `flame` are simulated by `src/fx/bake/sim.py`; the source pictures of `marks` and `air` were generated for this project with an image model and packed by `src/fx/bake/pack.py`. `public/tex/keep/light.bin` is light baked from the level itself (`src/world2/keep/dev/bake.mjs`).

## Flora kit

`public/tex/flora/`: `leaf_a.webp` + `leaf_n.webp` (atlas of leaves, ivy, hanging moss, litter, stones: colour, alpha, normals, roughness, translucency), `bark_*`, `carpet_*` (moss), `meat_*` (raw muscle), `fall.webp`, `lava.webp`. All were generated for this game with an image model (prompts in `tools/flora/prompts`); normals, roughness and translucency are derived from them, stems and stones are computed. No third-party files.

`docs/target/*.jpg`: mood pictures generated for this game with an image model. They are not part of the game.
