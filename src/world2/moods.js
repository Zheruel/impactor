// Weather and light per zone. setMood(name) eases toward one of these.
// fog: colour, dens: FogExp2 density, low: [falloff per metre, extra density at y = 0], glow: far fire colour, sun: light shaft colour, key/hemi/env: light levels, rain: 0..1 falling rain, wet: 0..1 surface wetness, dark: sky brightness.
const M = (o) => ({ fog: [0.035, 0.04, 0.046], dens: 0.013, low: [0.1, 0.8], glow: [0, 0, 0], sun: [0.3, 0.34, 0.41], key: 2.5, hemi: 0.42, env: 0.6, rain: 1, wet: 0.85, dark: 0.5, ...o });
export const MOODS = {
  landfall: M({ fog: [0.031, 0.037, 0.042], dens: 0.016, low: [0.12, 0.5], glow: [0.05, 0.02, 0.006], rain: 1 }),
  deadwood: M({ fog: [0.035, 0.04, 0.044], dens: 0.0145, low: [0.1, 0.7], glow: [0.06, 0.024, 0.007] }),
  trenches: M({ fog: [0.04, 0.043, 0.048], dens: 0.0082, low: [0.1, 0.8], glow: [0.13, 0.048, 0.012], rain: 0.8, key: 2.7 }),
  gorge: M({ fog: [0.036, 0.043, 0.052], dens: 0.0098, low: [0.12, 1.0], glow: [0.07, 0.027, 0.008], rain: 0.9 }),
  ward: M({ fog: [0.034, 0.039, 0.046], dens: 0.0105, low: [0.1, 0.6], glow: [0.05, 0.02, 0.006], rain: 0.8 }),
  halls: M({ fog: [0.018, 0.018, 0.02], dens: 0.009, low: [0.1, 0.4], sun: [0.22, 0.24, 0.28], key: 1.6, hemi: 0.22, env: 0.26, rain: 0, wet: 0.35 }),
  cistern: M({ fog: [0.012, 0.012, 0.012], dens: 0.021, low: [0.15, 0.5], sun: [0.05, 0.05, 0.06], key: 0.25, hemi: 0.2, env: 0.18, rain: 0, wet: 0.95 }),
  rampart: M({ fog: [0.036, 0.043, 0.054], dens: 0.0062, low: [0.06, 1.4], glow: [0.05, 0.02, 0.006], rain: 1, key: 2.8 }),
  throne: M({ fog: [0.032, 0.037, 0.046], dens: 0.0085, low: [0.06, 0.8], glow: [0.06, 0.02, 0.005], rain: 0.7 }),
};
