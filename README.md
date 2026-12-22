# IMPACTOR

**You are the second asteroid.** A heavy metal first-person shooter for the browser. The dinosaurs made a pact with Hell to survive extinction. You fell with the first asteroid, spent 66 million years turning to stone, and now you are going back down.

**Play:** https://zheruel.github.io/impactor/ (desktop Chrome, Edge or Safari, mouse and keyboard, headphones on)

| Input | Action |
|---|---|
| WASD, Shift, Space | Move, sprint, jump |
| Left mouse | Fire |
| Right mouse | Block. Tap just before a **cyan** attack lands to parry it. A perfect parry makes your next shotgun blast burn |
| Hold right, then left mouse | Shield charge |
| Q | Throw or recall the Mawshield |
| E | Melee, execute dazed enemies, tear open a kneeling giant |
| 1, 2, 3 or wheel | Jawbreaker, Ribcage, Extinction Event |
| Esc | Pause and settings |

Stuck on slow hardware? Lower *Painterly* in the settings, or close other tabs: the game also lowers its own resolution to hold 60 fps.

## Development
```
npm install
npm run dev      # http://localhost:5199
npm run build    # static site in dist/
```
Built with three.js. Models, animation and effects are generated in code; some textures are painted with an image model, and surface detail comes from CC0 material scans. Music and sound sources are listed in [docs/CREDITS.md](docs/CREDITS.md).

No server needed: `node tools/check-mechanics.mjs` tests the combat rules, `node tools/playthrough.mjs` lets a bot play the mission, `node tools/check-world.mjs` validates the level, `node tools/perf.mjs` profiles a fight.
