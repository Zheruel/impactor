// Real sizes of everything in the kit, in metres. Placement code can rely on these; they stay stable.
/** Trees: h = height (length for 'fallen'), r = trunk radius above the buttress, spread = radius of the solid root flare as a multiple of r, crown = canopy radius as a multiple of h. */
export const TREE = {
  giant: { h: 48, r: 2.4, spread: 2.1, crown: 0.3 }, strangler: { h: 38, r: 2, spread: 1.9, crown: 0.34 }, palm: { h: 13, r: 0.26, spread: 1.5, crown: 0.3 },
  fallen: { h: 26, r: 1.5, spread: 2, crown: 0 }, stump: { h: 3.2, r: 1.9, spread: 2.1, crown: 0 }, charred: { h: 19, r: 1.1, spread: 2.2, crown: 0.35 },
};
/** Plants at s = 1: h = height, w = width. far = distance at which they are gone. */
export const PLANT = {
  treefern: { h: 5.6, w: 5.6, far: 130 }, fern: { h: 1, w: 2, far: 56 }, cycad: { h: 1.9, w: 3.2, far: 85 }, broadleaf: { h: 4.2, w: 4.4, far: 100 }, monstera: { h: 1.3, w: 2, far: 60 },
  grass: { h: 0.45, w: 1.1, far: 38 }, moss: { h: 0.1, w: 1.8, far: 34 }, litter: { h: 0.14, w: 2, far: 36 }, creeper: { h: 0.14, w: 1.6, far: 45 }, horsetail: { h: 1.6, w: 0.9, far: 52 }, bush: { h: 2.4, w: 3, far: 95 }, bough: { h: 2, w: 5, far: 90 },
};
