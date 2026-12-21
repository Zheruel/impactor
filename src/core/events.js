// Tiny global event bus: bus.on('kill', fn) / bus.emit('kill', payload). on() returns an unsubscribe function.
const map = new Map();
export const bus = {
  on(k, f) { if (!map.has(k)) map.set(k, new Set()); map.get(k).add(f); return () => map.get(k).delete(f); },
  emit(k, p) { const s = map.get(k); if (s) for (const f of s) f(p); },
  clear() { map.clear(); },
};
