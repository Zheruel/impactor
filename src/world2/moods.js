// Weather and light per zone. setMood(name) eases toward one of these.
// fog: colour, dens: FogExp2 density, low: [falloff per metre, extra density at y = 0], glow: far fire colour, sun: light shaft colour, key/hemi/env: light levels, rain: 0..1 falling rain, wet: 0..1 surface wetness, dark: sky brightness, shaft: strength of the light shafts through the canopy, haze: how much mist hides the sky.
const M = (o) => ({ fog: [0.074, 0.106, 0.094], dens: 0.0108, low: [0.1, 0.8], glow: [0, 0, 0], sun: [0.5, 0.6, 0.57], key: 3.6, hemi: 0.85, env: 0.82, rain: 0.8, wet: 0.8, dark: 0.85, shaft: 1, haze: 0.95, ...o });
export const MOODS = {
  landfall: M({ fog: [0.175, 0.232, 0.222], dens: 0.0094, low: [0.1, 0.65], sun: [0.66, 0.82, 0.78], glow: [0.02, 0.009, 0.003], key: 3.9, hemi: 0.24, env: 0.34, rain: 0.65, wet: 0.7, shaft: 2 }),
  deadwood: M({ fog: [0.15, 0.205, 0.183], dens: 0.0104, low: [0.1, 0.7], sun: [0.66, 0.82, 0.74], glow: [0.03, 0.012, 0.004], key: 4, hemi: 0.25, env: 0.34, rain: 0.55, wet: 0.7, shaft: 2.2 }),
  trenches: M({ fog: [0.158, 0.182, 0.172], dens: 0.0072, low: [0.1, 0.75], sun: [0.62, 0.72, 0.68], glow: [0.2, 0.072, 0.018], key: 4, hemi: 0.26, env: 0.34, rain: 0.6, wet: 0.6, shaft: 1.3, haze: 0.74 }),
  gorge: M({ fog: [0.158, 0.205, 0.205], dens: 0.0082, low: [0.07, 0.8], sun: [0.64, 0.8, 0.79], glow: [0.1, 0.037, 0.011], key: 3.9, hemi: 0.24, env: 0.32, rain: 0.8, shaft: 1.9 }),
  ward: M({ haze: 0.5, fog: [0.068, 0.083, 0.084], dens: 0.0095, low: [0.1, 0.6], glow: [0.1, 0.036, 0.01], key: 2.9, hemi: 0.7, env: 0.8, shaft: 0 }),
  halls: M({ haze: 0, fog: [0.018, 0.019, 0.019], dens: 0.009, low: [0.1, 0.4], sun: [0.22, 0.24, 0.28], key: 1.6, hemi: 0.22, env: 0.26, rain: 0, wet: 0.35, dark: 0.5, shaft: 0 }),
  cistern: M({ haze: 0, fog: [0.012, 0.012, 0.012], dens: 0.021, low: [0.15, 0.5], sun: [0.05, 0.05, 0.06], key: 0.25, hemi: 0.2, env: 0.18, rain: 0, wet: 0.95, dark: 0.5, shaft: 0 }),
  rampart: M({ haze: 0.72, fog: [0.078, 0.1, 0.098], dens: 0.0036, low: [0.05, 0.7], glow: [0.1, 0.036, 0.01], rain: 1, key: 2.9, hemi: 0.65, env: 0.75, dark: 0.7, shaft: 0 }),
  throne: M({ haze: 0.5, fog: [0.044, 0.042, 0.044], dens: 0.0085, low: [0.06, 0.8], glow: [0.16, 0.05, 0.012], rain: 0.5, hemi: 0.5, env: 0.6, dark: 0.55, shaft: 0 }),
};
