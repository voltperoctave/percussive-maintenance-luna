# Percussive Maintenance for LUNA

By EventField Audio. An arcade game in a LUNA Add On window: you're the studio assistant, the rack
gear is invading, and all you have is an endless supply of dynamic mics.

| File | Purpose |
|---|---|
| `VERSION`, `STAGE` | The single version source. `npm run stamp` writes it everywhere. |
| `manifest.json` | id `com.eventfieldaudio.percussivemaintenance.luna`, 600 x 660 floating window. |
| `game.js` | The rules, no DOM: formation, mics, enemy fire, gobos, power-ups, The Client, scoring. Seeded, testable. |
| `sprites.js` | Loads `assets/sprites/<name>.png`; draws a stand-in in code for any that are missing. |
| `soundscape.js` | The soundscape engine, no DOM: position, movement and kills to notes, controllers and bends, seeded and scale-constrained. |
| `outputs.js` | Plays the engine's actions: MIDI to two LUNA tracks via the SDK (recordable), or a WebAudio preview synth. |
| `main.js` | Canvas, keys, HUD and screens, sound effects, the soundscape panel, pause when LUNA plays (soundscape off). |
| `assets/sprites/SPRITES.md` | The sprite list: names and what each shows. |
| `tests/` | Vitest: the rules, the soundscape engine, the sprite list, versions. |

## Set up on the Mac

```sh
cd ~/dev/percussive-maintenance-luna
npm install
npm test
npx ua-builder install      # link into LUNA's Add Ons folder
```

Then in LUNA: **Add Ons > Windows > Percussive Maintenance**. Close and reopen the window after
adding sprites.

## Controls

Left / Right (or A / D) move, Space (or Up / W) throws, P or Esc pauses, M toggles the game's
sound effects, N switches the soundscape on or off, S opens the soundscape settings, R starts or stops recording in LUNA. The game
keeps Space to itself while its window has focus.

## Soundscape

On by default. It plays the session's first two instrument tracks (S opens the settings to pick
others, or the preview synth): Voice (something
that sustains; it receives notes plus CC10 pan, CC74 cutoff, CC1 mod wheel and pitch bend) and
Texture (bells, plucks, granular). Arm both, press R, play: it records as MIDI. The mapping is in
`soundscape.js`; Chaos widens the randomness (neighbouring degrees, octave jumps, out-of-scale
notes, timing scatter); the seed makes a run repeatable for the same playing.

## Adding art

Generated art lives in `~/dev/percussive-maintenance/assets/sprites` (512 px canvases). Prepare it
for the game (trims the margins shared across each animation's frames, scales to what the game
draws, cover-crops the background to the playfield) with:

```sh
python3 tools/prepare-sprites.py ~/dev/percussive-maintenance/assets/sprites
```

It needs Pillow (`pip3 install pillow`). Any sprite still missing is drawn as a stand-in.

## Licence

Percussive Maintenance is MIT licensed (see `LICENSE`). `vendor/luna.global.js` is the LUNA Builder SDK
from Universal Audio, under the Apache License 2.0 (see `vendor/LICENSE` and `vendor/NOTICE`).
