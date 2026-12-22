// Weather and light per zone. setMood(name) eases toward one of these.
// fog: colour, dens: FogExp2 density, low: [falloff per metre, extra density at y = 0], glow: far fire colour, sun: light shaft colour, key/hemi/env: light levels, rain: 0..1 falling rain, wet: 0..1 surface wetness, dark: sky brightness, shaft: strength of the light shafts through the canopy, haze: how much mist hides the sky.
const M = (o) => ({ fog: [0.074, 0.106, 0.094], dens: 0.0108, low: [0.1, 0.8], glow: [0, 0, 0], sun: [0.5, 0.6, 0.57], key: 3.6, hemi: 0.85, env: 0.82, rain: 0.8, wet: 0.8, dark: 0.85, shaft: 1, haze: 0.95, ...o });
export const MOODS = {
  landfall: M({ fog: [0.076, 0.11, 0.098], dens: 0.0108, low: [0.11, 0.7], glow: [0.03, 0.013, 0.004], rain: 0.7 }),
  deadwood: M({ fog: [0.07, 0.105, 0.088], dens: 0.0114, low: [0.1, 0.8], glow: [0.035, 0.014, 0.005], rain: 0.6, shaft: 1.25 }),
  trenches: M({ fog: [0.07, 0.09, 0.083], dens: 0.0078, low: [0.1, 0.9], glow: [0.13, 0.05, 0.014], key: 3.4, shaft: 0.75, haze: 0.8 }),
  gorge: M({ fog: [0.073, 0.099, 0.096], dens: 0.0086, low: [0.11, 1.0], glow: [0.09, 0.034, 0.01], rain: 0.9, shaft: 0.9 }),
  ward: M({ haze: 0.5, fog: [0.068, 0.083, 0.084], dens: 0.0095, low: [0.1, 0.6], glow: [0.1, 0.036, 0.01], key: 2.9, hemi: 0.7, env: 0.8, shaft: 0 }),
  halls: M({ haze: 0, fog: [0.018, 0.019, 0.019], dens: 0.009, low: [0.1, 0.4], sun: [0.22, 0.24, 0.28], key: 1.6, hemi: 0.22, env: 0.26, rain: 0, wet: 0.35, dark: 0.5, shaft: 0 }),
  cistern: M({ haze: 0, fog: [0.012, 0.012, 0.012], dens: 0.021, low: [0.15, 0.5], sun: [0.05, 0.05, 0.06], key: 0.25, hemi: 0.2, env: 0.18, rain: 0, wet: 0.95, dark: 0.5, shaft: 0 }),
  rampart: M({ haze: 0.72, fog: [0.078, 0.1, 0.098], dens: 0.0036, low: [0.05, 0.7], glow: [0.1, 0.036, 0.01], rain: 1, key: 2.9, hemi: 0.65, env: 0.75, dark: 0.7, shaft: 0 }),
  throne: M({ haze: 0.5, fog: [0.044, 0.042, 0.044], dens: 0.0085, low: [0.06, 0.8], glow: [0.16, 0.05, 0.012], rain: 0.5, hemi: 0.5, env: 0.6, dark: 0.55, shaft: 0 }),
};
