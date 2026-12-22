// What the south is made of, by place: solid things register a spot, everything else follows from the terrain. Used for hit effects and footsteps.
import { southY, southEdge, corrupt, polyline, STREAM, POOLS, GORGE, riverZ } from '../plan.js';
const M = []; // x, z, radius, name
export const mark = (x, z, r, name) => M.push(x, z, r, name);
/** f(x, z, radius, name) for every solid thing registered so far. */ export const eachMark = (f) => { for (let i = 0; i < M.length; i += 4) f(M[i], M[i + 1], M[i + 2], M[i + 3]); };
export const clearMarks = () => { M.length = 0; };
export function surfaceSouth(p, n) {
  const y = southY(p.x, p.z, false), up = n ? n.y : 1, high = p.y > y + 0.35 || up < 0.55; if (high) for (let i = 0; i < M.length; i += 4) { const r = M[i + 2], dx = p.x - M[i], dz = p.z - M[i + 1]; if (dx * dx + dz * dz < r * r) return M[i + 3]; } if (high) return 'rock';
  for (let i = 0; i < POOLS.length; i++) if (Math.hypot(p.x - POOLS[i][0], p.z - POOLS[i][1]) < POOLS[i][2]) return 'water'; if (p.z > -146 && polyline(STREAM, p.x, p.z) < 1.9) return 'water'; if (p.z < GORGE.south && y < -9) return Math.abs(p.z - riverZ(p.x)) < 4.5 ? 'water' : 'gravel';
  const c = corrupt(p.x, p.z); return c > 0.6 ? 'rock' : c > 0.35 ? 'dirt' : southEdge(p.x, p.z) > -3 ? 'moss' : 'mud';
}
