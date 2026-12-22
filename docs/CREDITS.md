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
| `sfx-gun.m4a` | shotgun, tailOpen, tailHall, tailTunnel, shotgunLever, parryPerfect, finHit, finRip, finGun, finBlow, totemHum, totemBreak, portcullisUp, portcullisDown, secretFound, waveStart, waveClear, multiKill, musicDrop, musicRise, meteorFall, playerDeath |
| `sfx-hits.m4a` | shellIn, reloadStart, reloadEnd, dryFire, shellDropStone, shellDropMud, shellDropWater, hitFleshLight, hitFleshHeavy, hitBone, hitIron, plateOff, limbOff, headPop, bodyBurst, gorePool, boneCrack, meatRip, impactStone, impactMud, impactWood, impactWater, stepStone, stepMud, stepWater, stepWood, armorRattle, land, beastStepStone, beastStepMud, beastStepWater, beastStepWood, giantStep, shieldRaise, shieldBlock, parry, shieldBash, shieldThrow, shieldWhoosh, shieldStick, shieldCatch, finGrab, pain, heartbeat, uiHover, uiSelect, pickupHealth, pickupArmor, pickupAmmo, parryCue, explosion, eruption, urnBreak, propBreak, pillarFall, melee, meleeHit, jump, chargeStart, spit, projectileFly, lavaBurn, stagger |
| `sfx-host.m4a` | thrallIdle, thrallAlert, thrallAttack, thrallHurt, thrallDeath, raptorIdle, raptorAlert, raptorAttack, raptorHurt, raptorDeath, spitterIdle, spitterAlert, spitterAttack, spitterHurt, spitterDeath, warhornIdle, warhornAlert, warhornAttack, warhornCharge, warhornSweep, warhornSlam, warhornHurt, warhornDeath, ankyIdle, ankyAlert, ankyAttack, ankyHurt, ankyDeath, behemothIdle, behemothAlert, behemothAttack, behemothHurt, behemothDeath, rexIdle, rexRoar, rexAttack, rexHurt, rexDeath, swarmBed |
| `sfx-intro.m4a` | gunLoad, gunCharge, gunFire, roundFlight, flakBurst, punchThrough, sabotOff, landHit |
| `amb-storm.m4a` | ambStorm |
| `amb-battle.m4a` | ambBattle |
| `amb-gorge.m4a` | ambGorge |
| `amb-ward.m4a` | ambWard |
| `amb-nave.m4a` | ambNave |
| `amb-cistern.m4a` | ambCistern |
| `amb-high.m4a` | ambHigh |
| `amb-throne.m4a` | ambThrone |
| `amb-rain.m4a` | rainLight, rainHeavy |
| `amb-thunder.m4a` | thunderNear, thunderFar |

### Guns

[The Free Firearm Sound Effects Library](https://archive.org/details/the-free-firearm-sound-effects-library-by-still-north-media) by Still North Media (Ben Jaszczak and others), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

| Recordings | Used in |
|---|---|
| Series I: I_1, I_10, I_3, I_4, I_8, I_9 | dryFire, reloadEnd, reloadStart, shotgun, shotgunLever |
| Series K: K_13, K_18, K_20, K_21, K_22 | ambBattle, eruption, explosion, finGun, flakBurst, gunFire, landHit, punchThrough, shellIn, shotgun, tailHall, tailOpen, tailTunnel, thunderNear |
| Series L: L_1, L_10, L_11, L_15, L_2, L_3, L_4, L_9 | dryFire, gunLoad, pickupAmmo, reloadEnd, reloadStart, shellIn, shotgun, shotgunLever, uiSelect |
| Series N: N_13, N_14, N_18, N_26, N_28, N_29, N_30 | ambBattle, dryFire, eruption, explosion, finGun, flakBurst, gunFire, gunLoad, pickupAmmo, reloadEnd, sabotOff, shotgun, shotgunLever, tailHall, tailOpen, tailTunnel, thunderNear, uiSelect |
| Series O: O_15, O_17, O_19, O_20, O_21 | ambBattle, eruption, explosion, finGun, flakBurst, gunFire, musicDrop, shotgun, tailHall, tailOpen, tailTunnel, thunderNear |

### Animals

From [iNaturalist](https://www.inaturalist.org) observations. Changed: cleaned, pitched, stretched and layered.

| Recording | Author | Licence | Used in |
|---|---|---|---|
| [African Savanna Elephant (sound 103908)](https://www.inaturalist.org/observations/48825579) | Tuoichen | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ankyAlert, ankyDeath, behemothAlert, behemothAttack, behemothDeath, behemothHurt, punchThrough, rexAttack, rexDeath, rexHurt, rexRoar, spit |
| [American Alligator (sound 435417)](https://www.inaturalist.org/observations/116698446) | aphaywood | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | rexAttack, spitterAlert |
| [American Alligator (sound 435419)](https://www.inaturalist.org/observations/116698784) | aphaywood | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | behemothIdle, rexDeath, rexIdle, rexRoar, spitterAttack, spitterIdle |
| [American Bison (sound 2125578)](https://www.inaturalist.org/observations/392647177) | Cody Stricker | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | warhornAlert, warhornAttack, warhornCharge, warhornDeath, warhornIdle |
| [Asian Elephant (sound 625302)](https://www.inaturalist.org/observations/152494404) | Karthik Thrikkadeeri | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ankyDeath, ankyIdle, behemothDeath, behemothIdle |
| [Black Vulture (sound 2164868)](https://www.inaturalist.org/observations/401399454) | Marcello Mastroianni Albuquerque Araújo | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | raptorAttack, raptorIdle, spitterAttack, spitterIdle |
| [Bobcat (sound 131435)](https://www.inaturalist.org/observations/56997232) | Bob Nieman | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | raptorAlert |
| [California Sea Lion (sound 647569)](https://www.inaturalist.org/observations/155427415) | steve b | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | raptorAlert, raptorHurt |
| [Coiba Island Howler Monkey (sound 1748161)](https://www.inaturalist.org/observations/335749025) | keesgroenendijk | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | rexRoar, warhornCharge |
| [Common Hippopotamus (sound 96727)](https://www.inaturalist.org/observations/47189274) | Tuoichen | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ankyAlert, ankyAttack, ankyHurt, ankyIdle |
| [Mountain Lion (sound 1189983)](https://www.inaturalist.org/observations/238981410) | Martin Mortensen | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | raptorAlert, raptorDeath, raptorHurt, rexHurt, rexRoar, swarmBed, thrallAlert, thrallDeath |
| [Northern Elephant Seal (sound 1705591)](https://www.inaturalist.org/observations/328858513) | Chris (CP) and Pamela (PP) Pipes | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | warhornAttack, warhornHurt |
| [Red Deer (sound 1714554)](https://www.inaturalist.org/observations/330551719) | Patrascu Lucian-Marius | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | spitterAlert, spitterDeath, spitterHurt, warhornAlert, warhornHurt |
| [Red Fox (sound 1741271)](https://www.inaturalist.org/observations/334747597) | Andrew Skotnicki | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | raptorDeath, raptorHurt |
| [Southern Lion (sound 1590301)](https://www.inaturalist.org/observations/303066452) | Damien Wallace | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | behemothAlert, behemothDeath, behemothHurt, rexDeath, rexHurt, rexRoar, warhornAlert, warhornDeath |
| [Southern Lion (sound 1590302)](https://www.inaturalist.org/observations/303066452) | Damien Wallace | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | behemothAttack, raptorAttack, rexAttack, rexIdle, thrallAttack, warhornAttack, warhornCharge, warhornHurt, warhornSlam, warhornSweep |
| [Venezuela White-lipped Peccary (sound 1284043)](https://www.inaturalist.org/observations/257852814) | Jan Ebr & Ivana Ebrová | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | raptorIdle, spitterAlert, spitterDeath, spitterHurt, spitterIdle, swarmBed, thrallAlert, thrallAttack, thrallHurt, thrallIdle |
| [Western Barn Owl (sound 1838414)](https://www.inaturalist.org/observations/347079676) | Céline | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | spitterAlert, spitterAttack, spitterDeath |
| [Western Barn Owl (sound 1850520)](https://www.inaturalist.org/observations/348700511) | Vasileia Sef | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | spitterAlert, spitterHurt |
| [Yucatán Black Howler Monkey (sound 1710834)](https://www.inaturalist.org/observations/317601296) | Jan Ebr & Ivana Ebrová | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | behemothAlert, behemothDeath, punchThrough, rexDeath, totemBreak, warhornAlert, warhornDeath |
| [Yucatán Black Howler Monkey (sound 1740431)](https://www.inaturalist.org/observations/334605380) | Melisa Ojeda | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | ambThrone, behemothAttack, totemHum |

### Drums, brass, gongs and anvil

[VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) by Versilian Studios, Sam Gossner and others, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

| Sample | Used in |
|---|---|
| BKCtbss_SusNV_As0_v3_rr1 | ambThrone, secretFound |
| BKCtbss_SusNV_E0_v3_rr1 | ambNave, ambThrone, finBlow, gunCharge, waveStart |
| BKCtbss_SusNV_G0_v3_rr1 | totemHum |
| BKCtbss_Trem_E0_v2_rr1 | gunCharge, totemHum |
| EthnicLargeHand_hit_ff_1 | finBlow |
| EthnicLargeMallet_hit_ff_1 | ambBattle, ambWard, finBlow, multiKill, waveStart |
| EthnicLargeMallet_hit_ff_2 | finBlow |
| MOHorn_sus_As1_v3_1 | ambBattle, secretFound, waveStart |
| Timpani1_Hit_v3_rr1_Sum | finBlow, parryPerfect, pickupHealth |
| Timpani1_Hit_v3_rr2_Sum | finBlow, parryPerfect, pickupHealth |
| Timpani2_Hit_v3_rr1_Sum | pickupHealth |
| Timpani2_Hit_v4_rr1_Sum | ambBattle, finBlow, parryPerfect |
| Timpani2_Hit_v4_rr2_Sum | parryPerfect |
| Timpani3_Roll_v5_rr1_Sum | musicRise |
| Tuba3_sus_As0_v3_rr1_Mid | waveClear |
| Tuba3_sus_F0_v1_rr1_Mid | finBlow, gunCharge |
| Tuba3_sus_F1_v3_rr1_Mid | ambBattle, behemothAlert, waveStart |
| bdrum3_fff_1 | ambBattle, ambWard, finBlow, multiKill, shotgun, waveStart |
| bdrum_fff_1 | ambBattle, ambThrone, ambWard, finBlow, multiKill, musicDrop, playerDeath, shotgun, waveClear, waveStart |
| bdrum_fff_2 | finBlow, shotgun |
| bdrum_muted_fff_1 | heartbeat, shotgun |
| bdrum_muted_fff_2 | heartbeat |
| crash_hit_fff_loose | musicRise |
| gong_hit_f | finBlow, parryPerfect, waveClear |
| gong_hit_ff | parryPerfect, playerDeath, totemBreak |
| gong_hit_fff | gunFire, musicDrop, parryPerfect |
| tenortbn_sus_F1_v3_1 | ambBattle, behemothAlert |
| timpsnare_tenor_fff | multiKill |

### Everything else

[BigSoundBank](https://bigsoundbank.com) by Joseph Sardin, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The number links to the page of the recording.

| Recording | Used in |
|---|---|
| Anvil: [3589](https://bigsoundbank.com/anvil-1-s3589.html), [3590](https://bigsoundbank.com/anvil-2-s3590.html) | parry, parryPerfect |
| Apple crunched: [3081](https://bigsoundbank.com/apple-crunched-3-s3081.html), [3082](https://bigsoundbank.com/apple-crunched-4-s3082.html), [3083](https://bigsoundbank.com/apple-crunched-5-s3083.html) | bodyBurst, boneCrack, finGun, finHit, headPop, hitBone, hitFleshHeavy, limbOff, multiKill, plateOff, punchThrough, raptorAttack, shieldBash, shieldBlock, shieldStick, totemBreak, urnBreak |
| Ax on axe wedge: [0706](https://bigsoundbank.com/ax-on-axe-wedge-s0706.html) | hitIron, impactStone |
| Ax on log: [0705](https://bigsoundbank.com/ax-on-log-s0705.html) | shieldBash, shieldBlock, shieldCatch, shieldRaise, shieldStick |
| Ax on Wood: [0536](https://bigsoundbank.com/ax-on-wood-s0536.html) | beastStepWood, impactWood, shieldBash, shieldBlock, shieldCatch, shieldRaise, shieldStick |
| Belt buckle: [0575](https://bigsoundbank.com/belt-buckle-s0575.html) | armorRattle, chargeStart, finGrab, land, melee, pickupAmmo, pickupArmor, shieldBlock, shieldCatch, shieldRaise, shieldThrow |
| Body Fall: [2452](https://bigsoundbank.com/body-fall-1-s2452.html), [2453](https://bigsoundbank.com/body-fall-2-s2453.html), [2454](https://bigsoundbank.com/body-fall-3-s2454.html), [2455](https://bigsoundbank.com/body-fall-4-s2455.html), [2456](https://bigsoundbank.com/body-fall-5-s2456.html) | ankyDeath, beastStepMud, beastStepStone, beastStepWater, beastStepWood, behemothAlert, behemothDeath, bodyBurst, boneCrack, chargeStart, eruption, finGrab, finHit, finRip, giantStep, gunFire, gunLoad, heartbeat, hitFleshHeavy, hitIron, impactMud, impactWater, land, landHit, limbOff, meleeHit, parry, parryPerfect, pickupAmmo, pickupArmor, pillarFall, plateOff, playerDeath, portcullisDown, portcullisUp, propBreak, punchThrough, raptorAttack, rexAttack, rexDeath, rexRoar, sabotOff, shieldBash, shieldBlock, shieldCatch, shieldStick, stagger, stepMud, stepStone, stepWater, stepWood, totemBreak, uiSelect, urnBreak, warhornDeath, warhornSlam |
| Bones cracking: [0596](https://bigsoundbank.com/bones-cracking-s0596.html) | bodyBurst, boneCrack, finHit, finRip, headPop, hitBone, hitFleshHeavy, impactWood, limbOff, meatRip, meleeHit, propBreak, punchThrough, raptorAttack, rexAttack, shieldBash, shieldBlock |
| Breath Horse: [1543](https://bigsoundbank.com/breath-horse-4-s1543.html) | rexIdle, warhornIdle |
| Breath of a horse: [0285](https://bigsoundbank.com/breath-of-a-horse-1-s0285.html), [0286](https://bigsoundbank.com/breath-of-a-horse-2-s0286.html) | rexIdle, warhornCharge, warhornIdle |
| Bronze bell: [2703](https://bigsoundbank.com/bronze-bell-1-s2703.html), [2704](https://bigsoundbank.com/bronze-bell-2-s2704.html), [2705](https://bigsoundbank.com/bronze-bell-3-s2705.html), [2706](https://bigsoundbank.com/bronze-bell-4-s2706.html), [2707](https://bigsoundbank.com/bronze-bell-5-s2707.html), [2709](https://bigsoundbank.com/bronze-bell-7-s2709.html) | parry, parryCue, parryPerfect, sabotOff, secretFound, stagger |
| Cartridge case 7.62mm on concrete: [1367](https://bigsoundbank.com/bullet-case-7-62mm-on-concrete-1-s1367.html), [1368](https://bigsoundbank.com/bullet-case-7-62mm-on-concrete-2-s1368.html), [1369](https://bigsoundbank.com/bullet-case-7-62mm-on-concrete-3-s1369.html), [1370](https://bigsoundbank.com/bullet-case-7-62mm-on-concrete-4-s1370.html), [1371](https://bigsoundbank.com/bullet-case-7-62mm-on-concrete-5-s1371.html) | shellDropMud, shellDropStone, shellDropWater |
| Cartridge case 9 mm on concrete: [1355](https://bigsoundbank.com/bullet-case-9-mm-on-concrete-1-s1355.html) | shellDropStone |
| Cat roar: [1881](https://bigsoundbank.com/cat-roar-1-s1881.html), [1882](https://bigsoundbank.com/cat-roar-2-s1882.html), [1883](https://bigsoundbank.com/cat-roar-3-s1883.html), [1884](https://bigsoundbank.com/cat-roar-4-s1884.html) | raptorAlert, raptorAttack, raptorDeath, raptorHurt |
| Cave: [2136](https://bigsoundbank.com/cave-2-s2136.html) | ambCistern |
| Chainsaw and falling tree: [2750](https://bigsoundbank.com/chainsaw-and-falling-tree-s2750.html) | behemothDeath |
| Cow moos: [2382](https://bigsoundbank.com/cow-moos-2-s2382.html), [2383](https://bigsoundbank.com/cow-moos-3-s2383.html), [2384](https://bigsoundbank.com/cow-moos-4-s2384.html), [2385](https://bigsoundbank.com/cow-moos-5-s2385.html), [2386](https://bigsoundbank.com/cow-moos-6-s2386.html) | ankyAlert, ankyAttack, ankyDeath, ankyHurt |
| Creaking barn door: [0539](https://bigsoundbank.com/creaking-barn-door-s0539.html) | ambNave, ambWard, gunCharge, gunFire |
| Donkey, braying: [1549](https://bigsoundbank.com/donkey-braying-1-s1549.html), [1550](https://bigsoundbank.com/donkey-braying-2-s1550.html), [1551](https://bigsoundbank.com/donkey-braying-3-s1551.html) | ankyAlert |
| Drops of water: [1384](https://bigsoundbank.com/drops-of-water-1-s1384.html), [1385](https://bigsoundbank.com/drops-of-water-2-s1385.html), [1387](https://bigsoundbank.com/drops-of-water-4-s1387.html) | ambCistern, gorePool, shellDropWater |
| Dumbbell, placed: [3295](https://bigsoundbank.com/dumbbell-placed-3-s3295.html), [3296](https://bigsoundbank.com/dumbbell-placed-2-s3296.html), [3297](https://bigsoundbank.com/dumbbell-placed-3-s3297.html) | shellIn, shotgunLever |
| Fall 2 sheet steel bars: [1776](https://bigsoundbank.com/fall-2-sheet-steel-bars-1-s1776.html), [1777](https://bigsoundbank.com/fall-2-sheet-steel-bars-2-s1777.html), [1778](https://bigsoundbank.com/fall-2-sheet-steel-bars-3-s1778.html) | ambNave, ankyDeath, behemothDeath, finHit, gunFire, gunLoad, hitIron, landHit, multiKill, parry, parryPerfect, pickupAmmo, pickupArmor, plateOff, playerDeath, portcullisDown, portcullisUp, punchThrough, roundFlight, sabotOff, shieldBash, shieldBlock, shieldCatch, warhornSlam |
| Fall of Stone: [1022](https://bigsoundbank.com/fall-of-stone-s1022.html) | beastStepStone, eruption, explosion, giantStep, hitIron, impactStone, landHit, pillarFall, portcullisDown, totemBreak, urnBreak, warhornSlam |
| Falling sheet steel bar: [1771](https://bigsoundbank.com/falling-sheet-steel-bar-1-s1771.html), [1772](https://bigsoundbank.com/falling-sheet-steel-bar-2-s1772.html), [1773](https://bigsoundbank.com/falling-sheet-steel-bar-3-s1773.html), [1774](https://bigsoundbank.com/falling-sheet-steel-bar-4-s1774.html), [1775](https://bigsoundbank.com/falling-sheet-steel-bar-5-s1775.html) | ambNave, ankyDeath, chargeStart, finHit, flakBurst, gunFire, gunLoad, hitIron, land, meleeHit, parry, parryCue, parryPerfect, pickupAmmo, pickupArmor, plateOff, playerDeath, portcullisDown, portcullisUp, reloadEnd, reloadStart, rexDeath, roundFlight, sabotOff, shieldBash, shieldBlock, shieldCatch, shieldRaise, shieldStick, shotgunLever, uiHover, uiSelect, warhornDeath, warhornSlam |
| Fireplace: [2855](https://bigsoundbank.com/fireplace-3-s2855.html) | ambWard |
| Gasoline fire: [1342](https://bigsoundbank.com/gasoline-fire-3-s1342.html) | ambThrone, eruption, lavaBurn, projectileFly |
| Gore (grapefruit): [2597](https://bigsoundbank.com/gore-grapefruit-3-s2597.html), [2598](https://bigsoundbank.com/gore-grapefruit-4-s2598.html), [2599](https://bigsoundbank.com/gore-grapefruit-5-s2599.html), [2600](https://bigsoundbank.com/gore-grapefruit-6-s2600.html), [2601](https://bigsoundbank.com/gore-grapefruit-7-s2601.html), [2602](https://bigsoundbank.com/gore-grapefruit-8-s2602.html) | bodyBurst, finGun, finHit, finRip, gorePool, headPop, hitFleshHeavy, limbOff, meatRip, meleeHit, pickupHealth, punchThrough, shieldStick, spit, spitterAttack, thrallHurt |
| Gore (pepper): [2589](https://bigsoundbank.com/gore-pepper-1-s2589.html), [2590](https://bigsoundbank.com/gore-pepper-2-s2590.html), [2591](https://bigsoundbank.com/gore-pepper-3-s2591.html), [2592](https://bigsoundbank.com/gore-pepper-4-s2592.html), [2593](https://bigsoundbank.com/gore-pepper-1-s2593.html), [2594](https://bigsoundbank.com/gore-pepper-2-s2594.html), [2595](https://bigsoundbank.com/gore-pepper-3-s2595.html), [2596](https://bigsoundbank.com/gore-pepper-4-s2596.html) | bodyBurst, finGrab, finGun, finHit, finRip, hitBone, hitFleshHeavy, hitFleshLight, limbOff, meatRip, punchThrough, shieldStick, spitterAttack |
| Gore (zucchini): [2582](https://bigsoundbank.com/gore-zucchini-1-s2582.html), [2583](https://bigsoundbank.com/gore-zucchini-2-s2583.html), [2584](https://bigsoundbank.com/gore-zucchini-3-s2584.html), [2585](https://bigsoundbank.com/gore-zucchini-4-s2585.html), [2586](https://bigsoundbank.com/gore-zucchini-5-s2586.html) | finRip, meatRip |
| Grinding metal gate: [0683](https://bigsoundbank.com/grinding-metal-gate-s0683.html) | portcullisDown, portcullisUp |
| Growling cat: [1885](https://bigsoundbank.com/growling-cat-1-s1885.html), [1886](https://bigsoundbank.com/growling-cat-2-s1886.html), [1887](https://bigsoundbank.com/growling-cat-3-s1887.html), [1888](https://bigsoundbank.com/growling-cat-4-s1888.html) | raptorIdle, swarmBed |
| Grunts: [0486](https://bigsoundbank.com/grunts-s0486.html) | pain, playerDeath |
| Heavy chain: [0359](https://bigsoundbank.com/heavy-chain-s0359.html) | ambWard, gunLoad, portcullisDown, portcullisUp |
| Jumping on wooden pontoon: [1841](https://bigsoundbank.com/jumping-on-wooden-pontoon-1-s1841.html), [1842](https://bigsoundbank.com/jumping-on-wooden-pontoon-2-s1842.html) | beastStepWood |
| Knife blade scraped on a stone: [0327](https://bigsoundbank.com/knife-blade-scraped-on-a-stone-1-s0327.html) | beastStepStone |
| Manual winch: [0902](https://bigsoundbank.com/manual-winch-2-s0902.html) | portcullisUp |
| Medium Chain: [0360](https://bigsoundbank.com/medium-chain-1-s0360.html), [0361](https://bigsoundbank.com/medium-chain-2-s0361.html), [0619](https://bigsoundbank.com/medium-chain-s0619.html) | ambWard, armorRattle, chargeStart, finGrab, gunLoad, jump, land, melee, pickupAmmo, pickupArmor, plateOff, playerDeath, portcullisDown, portcullisUp, shieldBlock, shieldCatch, shieldRaise, shieldThrow, warhornSweep |
| Metal barrier: Closure: [2358](https://bigsoundbank.com/grinding-metal-barrier-closure-1-s2358.html) | gunLoad |
| Metal grinding: [0779](https://bigsoundbank.com/metal-grinding-s0779.html) | gunCharge, gunLoad |
| Mountain stream: [2756](https://bigsoundbank.com/mountain-stream-3-s2756.html), [3218](https://bigsoundbank.com/mountain-stream-5-s3218.html) | ambGorge |
| Punch: [0444](https://bigsoundbank.com/punches-s0444.html), [0806](https://bigsoundbank.com/punches-3-s0806.html) | finGrab, finHit, headPop, hitBone, hitFleshHeavy, hitFleshLight, meleeHit, pain, shieldBash, stagger |
| Put on boot: [2974](https://bigsoundbank.com/put-on-boot-1-s2974.html), [2975](https://bigsoundbank.com/put-on-boot-2-s2975.html), [2976](https://bigsoundbank.com/put-on-boot-3-s2976.html), [2977](https://bigsoundbank.com/put-on-boot-4-s2977.html) | chargeStart, finGrab, jump, melee, pain, pickupAmmo, pickupArmor, shieldCatch, shieldRaise, shieldThrow, uiHover |
| Rain and Thunder: [0124](https://bigsoundbank.com/rain-and-storm-s0124.html), [0740](https://bigsoundbank.com/rain-and-storm-2-s0740.html) | rainHeavy, rainLight |
| Rain on concrete: [1289](https://bigsoundbank.com/rain-on-concrete-s1289.html) | rainHeavy |
| Rain on Puddle: [1290](https://bigsoundbank.com/rain-on-puddle-s1290.html) | rainHeavy, rainLight |
| Raw carrot crunched: [1594](https://bigsoundbank.com/raw-carrot-crunched-1-s1594.html), [1595](https://bigsoundbank.com/raw-carrot-crunched-2-s1595.html), [1596](https://bigsoundbank.com/raw-carrot-crunched-3-s1596.html) | boneCrack, finGun, finHit, headPop, hitBone, limbOff, multiKill, plateOff, propBreak, raptorAttack, rexAttack, shieldBlock, shieldStick, stagger, totemBreak |
| Shoes in the Water: [0690](https://bigsoundbank.com/shoes-in-the-water-s0690.html) | stepWater |
| Shot of shovel: [1084](https://bigsoundbank.com/shot-shovel-s1084.html) | plateOff |
| Splash, Big: [1519](https://bigsoundbank.com/splash-big-1-s1519.html), [1520](https://bigsoundbank.com/splash-big-2-s1520.html), [1521](https://bigsoundbank.com/splash-big-3-s1521.html) | beastStepWater, impactWater, landHit |
| Splash, Small: [1529](https://bigsoundbank.com/splash-small-1-s1529.html), [1530](https://bigsoundbank.com/splash-small-2-s1530.html), [1531](https://bigsoundbank.com/splash-small-3-s1531.html), [1532](https://bigsoundbank.com/splash-small-4-s1532.html), [1533](https://bigsoundbank.com/splash-small-5-s1533.html), [1534](https://bigsoundbank.com/splash-small-6-s1534.html) | beastStepMud, beastStepWater, bodyBurst, finGun, finHit, finRip, gorePool, headPop, hitFleshLight, impactMud, impactWater, landHit, limbOff, pickupHealth, punchThrough, shellDropWater, spit |
| Step, Shoe on Stone Staircase: [0606](https://bigsoundbank.com/step-shoe-on-stone-staircase-s0606.html) | land, stepStone |
| Steps in the Mud: [0495](https://bigsoundbank.com/steps-in-the-mud-s0495.html) | beastStepMud, impactMud, landHit, shellDropMud, stepMud |
| Steps on a wooden floor: [1516](https://bigsoundbank.com/steps-on-a-wooden-floor-2-s1516.html), [1517](https://bigsoundbank.com/steps-on-a-wooden-floor-3-s1517.html), [1518](https://bigsoundbank.com/steps-on-a-wooden-floor-4-s1518.html) | stepWood |
| Steps on the Twigs: [1301](https://bigsoundbank.com/steps-on-the-twigs-s1301.html) | impactWood |
| Stomach gurgling: [1280](https://bigsoundbank.com/stomach-gurgling-1-s1280.html), [1281](https://bigsoundbank.com/stomach-gurgling-2-s1281.html), [3177](https://bigsoundbank.com/stomach-gurgling-4-s3177.html), [3178](https://bigsoundbank.com/stomach-gurgling-5-s3178.html) | raptorDeath, rexDeath, spitterDeath, thrallDeath, warhornDeath |
| Strong wind: [0152](https://bigsoundbank.com/strong-wind-2-s0152.html), [0153](https://bigsoundbank.com/strong-wind-3-s0153.html) | ambBattle, ambGorge, ambHigh, ambStorm, ambWard, meteorFall, roundFlight |
| Strong wind and trees: [1450](https://bigsoundbank.com/strong-wind-and-trees-1-s1450.html), [1452](https://bigsoundbank.com/strong-wind-and-trees-3-s1452.html) | ambBattle, ambStorm |
| Thunder: [3113](https://bigsoundbank.com/thunder-2-s3113.html), [3114](https://bigsoundbank.com/thunder-3-s3114.html), [3115](https://bigsoundbank.com/thunder-4-s3115.html), [3180](https://bigsoundbank.com/thunder-7-s3180.html), [3181](https://bigsoundbank.com/thunder-8-s3181.html), [3182](https://bigsoundbank.com/thunder-9-s3182.html), [3183](https://bigsoundbank.com/thunder-10-s3183.html) | ambStorm, thunderFar, thunderNear |
| Tombstone: Opening: [0580](https://bigsoundbank.com/tombstone-opening-s0580.html) | secretFound, totemBreak |
| Watercourse: [3132](https://bigsoundbank.com/watercourse-1-s3132.html), [3134](https://bigsoundbank.com/watercourse-3-s3134.html) | ambCistern, lavaBurn |
| Wheelbarrow of limestone, filling: [1635](https://bigsoundbank.com/wheelbarrow-of-limestone-filling-s1635.html) | beastStepStone, behemothDeath, eruption, explosion, giantStep, impactStone, land, pillarFall, portcullisDown, rexDeath, stepStone, totemBreak, urnBreak, warhornSlam |
| Wheelbarrow of limestone, reversed: [1634](https://bigsoundbank.com/wheelbarrow-of-limestone-reversed-s1634.html) | landHit |
| Whistling of the Wind: [0155](https://bigsoundbank.com/whistling-of-the-wind-2-s0155.html) | ambHigh, ambStorm |
| Whoosh: [0572](https://bigsoundbank.com/whoosh-1-s0572.html), [0573](https://bigsoundbank.com/whoosh-2-s0573.html), [1795](https://bigsoundbank.com/whoosh-3-s1795.html), [1796](https://bigsoundbank.com/whoosh-4-s1796.html), [1797](https://bigsoundbank.com/whoosh-5-s1797.html), [1799](https://bigsoundbank.com/whoosh-6-s1799.html) | ankyAttack, behemothAttack, chargeStart, jump, melee, punchThrough, sabotOff, shieldBash, shieldCatch, shieldRaise, shieldThrow, shieldWhoosh, spit, spitterAttack, warhornSweep |
| Wind and tree squeaks: [1051](https://bigsoundbank.com/wind-and-tree-squeaks-s1051.html) | ambStorm |
| Wind from inside: [1714](https://bigsoundbank.com/wind-from-inside-1-s1714.html), [1716](https://bigsoundbank.com/wind-from-inside-3-s1716.html) | ambCistern, ambNave, ambThrone, ambWard |
| Wooden barn door: [0538](https://bigsoundbank.com/wooden-barn-door-s0538.html) | beastStepWood |
| Zombie: [2106](https://bigsoundbank.com/zombie-1-s2106.html), [2107](https://bigsoundbank.com/zombie-2-s2107.html), [2108](https://bigsoundbank.com/zombie-3-s2108.html), [2109](https://bigsoundbank.com/zombie-4-s2109.html), [2110](https://bigsoundbank.com/zombie-5-s2110.html), [2111](https://bigsoundbank.com/zombie-6-s2111.html), [2112](https://bigsoundbank.com/zombie-7-s2112.html) | swarmBed, thrallAlert, thrallAttack, thrallDeath, thrallHurt, thrallIdle |

## Retired sound files

`sfx-fight.m4a`, `sfx-beasts.m4a`, `sfx-war.m4a` and `ambience.m4a` are no longer loaded by the game. Their sources, for as long as the files are in the repository:

| Source | Author | Licence | Used in |
|---|---|---|---|
| [2 High Quality Explosions](https://opengameart.org/content/2-high-quality-explosions) | qubodup | CC BY 3.0 | explosion, meteorImpact |
| [Allegri: Miserere mei, Deus](https://commons.wikimedia.org/wiki/File:Allegri_-_Miserere_Mei,_Deus_-_Ensamble_Esc%C3%A9nico_Vocal_(audio).ogg), slowed and pitched | Ensamble Escénico Vocal | CC BY 3.0 | corruptLoop, hellTurn, introEyes, introKing, introRiser, introSwell |
| [Bald Eagle Screams](https://opengameart.org/content/bald-eagle-screams) | qubodup | CC BY 3.0 | pteroDeath, pteroScreech |
| [Big Explosion](https://opengameart.org/content/big-explosion) | Lamoot | CC BY 3.0 | meteorImpact |
| [Chaingun, pistol, rifle, shotgun shots](https://opengameart.org/content/chaingun-pistol-rifle-shotgun-shots) | qubodup | CC BY 3.0 | spikeFire |
| [Cracking Sounds](https://opengameart.org/content/cracking-sounds) | Varkalandar | CC BY 4.0 | introCrust |
| [Falling Rock](https://opengameart.org/content/falling-rock) | spookymodem | CC BY 3.0 | hitArmor |
| [Goblin Scream](https://opengameart.org/content/goblin-scream) | spookymodem | CC BY 3.0 | thrallCry, thrallDeath, thrallLeap |
| [Rumble/explosion](https://opengameart.org/content/rumbleexplosion) | qubodup | CC BY 3.0 | explosion |
| [100 CC0 SFX #2](https://opengameart.org/content/100-cc0-sfx-2) | rubberduck | CC0 1.0 | chainSpin, jump, step |
| [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) | rubberduck | CC0 1.0 | behemothCannon, behemothDeath, musicRise, parryPerfect, pickupWeapon, waveClear, waveStart |
| [2 wooden squish splatter sequences](https://opengameart.org/content/2-wooden-squish-splatter-sequences) | qubodup | CC0 1.0 | execute, gib, headshot |
| [20 Sword Sound Effects (Attacks and Clashes)](https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes) | StarNinjas | CC0 1.0 | parry, parryPerfect, shotgun |
| [4 Metal Dings/Rings](https://opengameart.org/content/4-metal-dingsrings) | StarNinjas | CC0 1.0 | introEyes, parry, parryCue, parryPerfect, pickupArmor, shieldThrow, uiSelect |
| [40 CC0 water / splash / slime SFX](https://opengameart.org/content/40-cc0-water-splash-slime-sfx) | rubberduck | CC0 1.0 | execute, gib, headshot, hitFlesh, lavaAmb, lavaBurn, meleeHit, pickupHealth, raptorDeath, spit, spitterDeath, thrallDeath |
| [75 CC0 breaking / falling / hit sfx](https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx) | rubberduck | CC0 1.0 | ankySlam, behemothStep, corruptLoop, eruption, introCrust, pillarFall, rexStomp, shellBreak, urnBreak |
| [80 CC0 creature SFX](https://opengameart.org/content/80-cc0-creature-sfx) | rubberduck | CC0 1.0 | raptorBite, rexBite, spit |
| [80 CC0 creture SFX #2](https://opengameart.org/content/80-cc0-creture-sfx-2) | rubberduck | CC0 1.0 | ankySlam, land, rexStomp |
| [Breaking Rock](https://opengameart.org/content/breaking-rock) | themightyglider | CC0 1.0 | hitArmor, shellBreak |
| [Cave In](https://opengameart.org/content/cave-in) | StarNinjas | CC0 1.0 | ankySlam, behemothQuake, rexDeath |
| [Chain winch sounds](https://opengameart.org/content/chain-winch-sounds) | bart | CC0 1.0 | chainSpin |
| [Deep Bone Crack/Break SFX](https://opengameart.org/content/deep-bone-crackbreak-sfx) | Zane Little Music | CC0 1.0 | chargeHit, execute, headshot, kill, meleeHit, multiKill, raptorBite, rexBite, shellBreak, shieldStick, shotgun, spikeHit, thrallDeath |
| [Different steps on wood, stone, leaves, gravel and mud](https://opengameart.org/content/different-steps-on-wood-stone-leaves-gravel-and-mud) | TinyWorlds | CC0 1.0 | land, step, swarmBed |
| [GOLD TAPE 12 Animals](https://archive.org/details/GOLD_TAPE_12_Animals) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | jungleAmb, spitterCry, thrallCry |
| [GOLD TAPE 33 Explosions and War](https://archive.org/details/GOLD_TAPE_33_Explosions_and_War) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | parryPerfect, shotgun |
| [Goblins Sound Pack](https://opengameart.org/content/goblins-sound-pack) | artisticdude | CC0 1.0 | thrallCry, thrallDeath, thrallLeap |
| [Gun reload sounds](https://opengameart.org/content/gun-reload-sounds) | SpringySpringo | CC0 1.0 | pickupWeapon, shotgunRack |
| [Metal Impact Sounds](https://opengameart.org/content/metal-impact-sounds) | BMacZero | CC0 1.0 | hitArmor, shieldUp, spikeHit |
| [Metal footsteps on concrete](https://opengameart.org/content/metal-footsteps-on-concrete) | Thimras | CC0 1.0 | land, step |
| [Monster or beast sounds](https://opengameart.org/content/monster-or-beast-sounds) | pauliuw | CC0 1.0 | behemothCharge, behemothDeath, behemothRoar, introKing |
| [Monster snarls](https://opengameart.org/content/monster-snarls) | Darsycho | CC0 1.0 | ankyDeath, ankyRoar, raptorBite, raptorCry, raptorPounce, rexDeath, rexRoar, rexStagger, spitterCry, spitterDeath, thrallCry, thrallLeap |
| [Moving Boulder](https://opengameart.org/content/moving-boulder) | themightyglider | CC0 1.0 | gateClose |
| [Red Library Animals Misc](https://archive.org/details/Red_Library_Animals_Misc) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | ankyDeath, ankyRoar, rexDeath, rexRoar |
| [Red Library Fights](https://archive.org/details/Red_Library_Fights) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | behemothCharge, behemothStep, behemothSweep, chargeHit, gib, hitFlesh, introCrust, meleeHit, pillarFall, playerHurt, rexStomp, shieldCatch |
| [Red Library Guns Artillery](https://archive.org/details/Red_Library_Guns_Artillery) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | behemothCannon, meteorFall, rexCannon |
| [Red Library Guns Misc](https://archive.org/details/Red_Library_Guns_Misc) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | chargeStart |
| [Red Library Impacts](https://archive.org/details/Red_Library_Impacts) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | ankyDeath, behemothDeath, behemothStep, gateClose, land, playerDeath, raptorBite, rexBite, rexDeath, rexStomp, shieldStick |
| [Red Library Metal](https://archive.org/details/Red_Library_Metal) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | behemothCharge, behemothStep, behemothSweep, blockHit, gateClose, gateOpen, kill, parry, parryPerfect |
| [Red Library Music](https://archive.org/details/Red_Library_Music) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | behemothDeath, hellTurn, introEyes, introKing, introRiser, introSwell, multiKill |
| [SSE Library AMBIENCE](https://archive.org/details/SSE_Library_AMBIENCE) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | jungleAmb |
| [SSE Library ANIMALS](https://archive.org/details/SSE_Library_ANIMALS) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | ankyRoar, pickupWeapon, rexBite, rexDeath, rexRoar, waveStart |
| [SSE Library BIRDS](https://archive.org/details/SSE_Library_BIRDS) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | spitterCry, thrallCry, thrallDeath, thrallLeap |
| [SSE Library CREATURES](https://archive.org/details/SSE_Library_CREATURES) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | ankyDeath, ankyRoar, behemothCannon, behemothCharge, behemothDeath, behemothRoar, behemothSweep, chargeStart, corruptLoop, eruption, hellTurn, introCrust, introEyes, introForge, introKing, introRiser, jungleAmb, meteorCall, pteroBomb, pteroDeath, pteroScreech, raptorCry, raptorDeath, raptorPounce, rexBeam, rexBite, rexCannon, rexDeath, rexRoar, rexStagger, spit, spitterCry, spitterDeath, thrallCry, waveStart |
| [SSE Library DESTRUCTION](https://archive.org/details/SSE_Library_DESTRUCTION) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | behemothDeath, behemothQuake, hellTurn, pillarFall |
| [SSE Library DOORS](https://archive.org/details/SSE_Library_DOORS) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | gateOpen |
| [SSE Library EXPLOSIONS](https://archive.org/details/SSE_Library_EXPLOSIONS) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | behemothDeath, behemothQuake, corruptLoop, eruption, explosion, hellTurn, introCrust, introReentry, meteorCall, meteorFall, meteorImpact, musicDrop, musicRise, pillarFall, pteroBomb, rexDeath |
| [SSE Library FIGHT](https://archive.org/details/SSE_Library_FIGHT) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | chargeHit, headshot, playerDeath, raptorDeath, spitterDeath |
| [SSE Library FIRE](https://archive.org/details/SSE_Library_FIRE) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | corruptLoop, eruption, introEyes, introForge, introReentry, introRiser, lavaAmb, lavaBurn, meteorFall, projectileFly, pteroBomb, rexBeam, spit |
| [SSE Library GUNS](https://archive.org/details/SSE_Library_GUNS) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | behemothCannon, chainSpin, dryFire, pickupAmmo, rexCannon, rexStomp, shotgun, shotgunRack, spikeFire, switch |
| [SSE Library METAL](https://archive.org/details/SSE_Library_METAL) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | behemothDeath, behemothStep, behemothSweep, blockHit, chargeHit, gateClose, gateOpen, hellTurn, hitArmor, multiKill, musicRise, parry, parryCue, parryPerfect, pickupWeapon, playerDeath, playerHurt, rexStagger, shellBreak, shieldCatch, shieldSaw, shieldThrow, spikeFire, uiHover, uiSelect, waveClear |
| [SSE Library ROCKS](https://archive.org/details/SSE_Library_ROCKS) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | ankyDeath, ankySlam, behemothCharge, behemothQuake, behemothStep, introCrust, pillarFall, rexDeath, rexStomp |
| [SSE Library SWOOSHES](https://archive.org/details/SSE_Library_SWOOSHES) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | ankyTail, behemothSweep, meteorCall, meteorFall, shieldSaw |
| [SSE Library WEAPONS](https://archive.org/details/SSE_Library_WEAPONS) | Sunset Editorial / USC Cinematic Arts | CC0 1.0 | ankySlam, ankyTail, behemothQuake, behemothSweep, blockHit, chargeHit, chargeStart, execute, gateClose, gateOpen, hellTurn, hitFlesh, introKing, jump, kill, land, melee, multiKill, musicDrop, parry, parryPerfect, pickupArmor, pickupWeapon, pteroBomb, raptorPounce, shieldCatch, shieldStick, shieldThrow, shieldUp, shotgunRack, spikeHit, switch, thrallLeap, uiSelect, urnBreak, waveClear, waveStart |
| [Shotgun Reload Sound effects](https://opengameart.org/content/shotgun-reload-sound-effects) | zer0_sol | CC0 1.0 | pickupAmmo, shotgunRack |
| [Small Dino Raspy Calls](https://opengameart.org/content/small-dino-raspy-calls) | CaveboyTup | CC0 1.0 | raptorCry, raptorDeath, thrallCry |
| [Stone, rock or wood moved sound](https://opengameart.org/content/stone-rock-or-wood-moved-sound) | pauliuw | CC0 1.0 | gateOpen |
| [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) | artisticdude | CC0 1.0 | melee, shieldUp |
| [T-rex Calls](https://opengameart.org/content/t-rex-calls) | CaveboyTup | CC0 1.0 | rexDeath, rexRoar |
| [The Free Firearm Sound Library](https://opengameart.org/content/the-free-firearm-sound-library) | Ben Jaszczak and others | CC0 1.0 | behemothCannon, explosion, meteorImpact, rexCannon, shotgun, spikeFire |
| [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) (real brass and drums) | Versilian Studios, Sam Gossner and others | CC0 1.0 | behemothCannon, behemothCharge, behemothDeath, behemothQuake, behemothRoar, behemothStep, behemothSweep, eruption, gib, headshot, hellTurn, introCrust, introEyes, introForge, introKing, introRiser, introSwell, kill, meleeHit, multiKill, parry, parryPerfect, pillarFall, shotgun, thrallDeath, urnBreak |
| [War Horns](https://opengameart.org/content/war-horns) | Eldritch Grim | CC0 1.0 | behemothCharge, behemothDeath, behemothRoar, hellTurn, introEyes, introKing, introRiser, introSwell, multiKill |

## Surface textures

`public/tex/mat/` is baked from scans by [ambientCG](https://ambientcg.com) (CC0 1.0): Rock058, Rock060, Bark012, Metal064, Ground068, Ground110, Snow013, Lava005.

## Fonts

| File | Font | Licence |
|---|---|---|
| `public/fonts/text.woff2` | [Barlow Condensed](https://fonts.google.com/specimen/Barlow+Condensed), The Barlow Project Authors | SIL Open Font License 1.1 |
| `public/fonts/head.woff2` | [Saira Extra Condensed](https://fonts.google.com/specimen/Saira+Extra+Condensed), The Saira Project Authors | SIL Open Font License 1.1 |

## Scanned surfaces, props and sky

`public/tex/pbr`, `public/scan`, `public/tex/sky`: [Poly Haven](https://polyhaven.com), CC0. `hide`, `skin`, `flesh`, `bone`, `iron` and `char` were generated for this game with an image model.
