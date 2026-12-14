# Home-screen music

The game plays **one** home-screen track and stops it the moment a race starts.

## 1. Use the real NCS release (recommended for the shipped game)

Drop the file in this folder with this exact name:

```
public/audio/on-and-on.mp3
```

That is it — `src/game/music.ts` probes `/audio/on-and-on.mp3` on boot, streams and
loops it when it is present, and shows the credit line

> Cartoon, Jéja – On & On (feat. Daniel Levi) [NCS Release]

on the loading screen. NCS releases are free to use in videos and games **with
credit**; keep that attribution visible. The file itself is not committed to this
repository because third-party audio is licensed separately from the code.

## 2. Without the file

If the mp3 is missing, the game falls back to a procedural Web Audio bed written
for NIK RACE: an Am–F–C–G loop at 124 BPM built from pads, a plucked lead,
bass, kick, hats and claps. Nothing to download, works offline, and it obeys the
same mute switch as the engine sound.
