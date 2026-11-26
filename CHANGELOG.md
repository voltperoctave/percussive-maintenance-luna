# Percussive Maintenance changelog

## 1.0.0

First public release.

- The soundscape is on from the start, playing through LUNA. The **♫ On / Off** button in the corner, or N, stops and starts it; off sends every note off.
- Closing the window stops the game and every note, and reopening it starts fresh on the title screen.
- The EventField Audio logo and version are on the title and game over screens.
- It picks the session's first two instrument tracks for Voice and Texture by itself, and picks again when you open a session that doesn't have the ones you chose. Audio tracks are no longer listed, since they can't play MIDI.
- Built on LUNA Builder SDK 3.1.2, and listed under Utility.
- Needs LUNA 3.1.1 or later.
- Your high score is kept with this install, so it starts again from zero if you installed a beta before.

## 0.2.0 beta

Soundscape: your playing becomes music. And the real artwork.

- All 41 sprites in, replacing the stand-ins: the assistant, the gear, The Client, power-ups, gobos, explosions, title, background and game over. Gobos, The Client and the assistant are now tall to suit the art. The Add On has its own icon.

- Where you stand, how you move and how you take the gear out play two instruments, in LUNA (MIDI to any two tracks, recordable) or on a built-in preview synth.
- Voice: a held note that follows you across the screen, left low and dark to right high and bright, with pan (CC10), filter (CC74) and mod wheel (CC1) riding your position and speed.
- Texture: moving makes a drizzle of grains (denser the faster you go); throws pluck; each kill rings a note in the register of the gear it destroyed (tape machines low, tubes high), longer for long shots, cascading for combos; misses blip, hits bend the voice down, power-ups swell, The Client brings a low cluster, and every cleared wave moves the harmony.
- Key, scale (ten, from Dorian to Hirajoshi), Chaos (in key and calm, to straying and wild), grain density and a seed: the same seed and the same playing make the same piece; or a new seed every game.
- Press S for the settings, R to start or stop recording in LUNA without leaving the game. With the soundscape on, the game no longer pauses when LUNA plays. Pausing, game over and Panic switch every note off.

## 0.1.0 beta

First beta for LUNA testers.

- You are the studio assistant; rogue rack gear (tape machines, compressors, 500-series racks, tube preamps) is invading, and you have an endless supply of dynamic mics.
- Formation speeds up as you thin it out and steps down at the edges; every fourth wave is The Client.
- Gobos soak up incoming fire and wear down. Power-ups: coffee (faster, two mics), gaffer tape (shield), mic cable (sweeps a row), talkback (freeze).
- Pauses when LUNA starts playing or the window loses focus. Sound effects are off until you press M. High score is kept on your Mac.
- Space is kept for the game while you play, so it never starts LUNA's transport by accident.
