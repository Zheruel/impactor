# IMPACTOR

A heavy metal first-person shooter for the browser. The kings of Kharn sold their jungle world to Hell to survive the asteroid. You fell with that asteroid and did not die. Now your ship fires you back down. One king is left.

**Play:** https://zheruel.github.io/impactor/ (desktop Chrome, Edge or Safari, mouse and keyboard, headphones on)

| Input | Action |
|---|---|
| WASD, Shift, Space | Move, sprint, jump |
| Left mouse | Fire the Gravemaker |
| R | Reload |
| Right mouse | Block. Tap just before a **cyan** attack lands to parry it. A perfect parry loads a burning shell |
| Hold right, then left mouse | Shield charge |
| Q | Throw or recall the Mawshield |
| E | Melee, finish a dazed enemy |
| Esc | Pause and settings |

The game lowers its own resolution to hold 60 fps.

IMPACTOR is an original game: its hero, creatures, weapons, places and story are its own.

## Development
```
npm install
npm run dev      # http://localhost:5199
npm run build    # static site in dist/
```
Built with three.js. Models, animation and effects are made in code; some textures come from an image model or from CC0 scans. Sources and licences: [docs/CREDITS.md](docs/CREDITS.md).

Tests start their own server and queue so that only one browser runs at a time:

| Command | What it does |
|---|---|
| `node tools/check-mechanics.mjs` | Combat rules |
| `node tools/leaks.mjs` | Ways out of the level |
| `node tools/playthrough.mjs` | A bot plays the mission |
| `node tools/perf.mjs halls` | Frame times of a fight |
| `node tools/audio-check.mjs --only files` | Audio files and levels |
