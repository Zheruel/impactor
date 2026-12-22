# Your own music

Put a file here and reload. It replaces the built-in track of the same name.

| File name | Plays |
|---|---|
| `title` | title screen |
| `intro` | opening cinematic, under the voice |
| `level` | all fights before the boss |
| `giant` | while the walking shrine is alive in the courtyard |
| `boss` | boss fight |
| `victory` | end screen |

Formats: `mp3`, `m4a`, `ogg`, `wav`, `flac`. Example: `level.mp3`. Safari may not play `ogg`.

The game finds the tempo and sorts the song into calm, riff, heavy and peak sections, then jumps between them on bar lines. This works best with a steady tempo. If you add files to a finished build, run `npm run build` again.

## If it guesses wrong

Add `tracks.json` here. Times are in seconds, `offset` is the first downbeat, `intensity` is 0 (calm) to 3 (peak). Everything is optional.

```json
{
  "level": {
    "bpm": 160,
    "offset": 0.52,
    "sections": [
      { "start": 0.52, "end": 12.52, "intensity": 0 },
      { "start": 12.52, "end": 36.52, "intensity": 2 },
      { "start": 36.52, "end": 60.52, "intensity": 3 }
    ]
  }
}
```

Git ignores everything here except this README, so your files stay on your computer. Do not publish a build that contains music you may not share.
