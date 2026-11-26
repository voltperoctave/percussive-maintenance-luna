# Percussive Maintenance sprites

These are prepared from the generated originals by `tools/prepare-sprites.py` (trimmed, scaled,
background cover-cropped). Drop PNGs here with exactly these names. Any that are missing are drawn as stand-ins in code
(`sprites.js`), so the game always plays. A real PNG replaces its stand-in on the next reload;
no code changes. Transparent backgrounds, front view, generated large (about 512 px): the game
scales them down and keeps their proportions.

Style: same illustrated cartoon style as Glow Job and Permanent Record. Generic studio gear only:
no brand names, logos or real-product look-alikes.

## Player
- `player-idle.png` studio assistant from behind, headphones round the neck, lanyard, ready to throw
- `player-throw.png` same, arm forward mid-throw
- `player-hit.png` same, dazed, tangled in tape
- `life-icon.png` small head and shoulders (lives counter)

## Projectiles
- `mic.png` generic dynamic mic, side-on (spins in flight)
- `tape-loop.png` tangled loop of tape (tape machines)
- `vu-needle.png` broken red meter needle (compressors and racks)
- `spark.png` electrical spark (tube preamps)
- `note.png` crumpled feedback sticky note (The Client)

## Enemies: two walking frames each, plus a hit frame
- `tape-a.png` `tape-b.png` `tape-hit.png` reel-to-reel tape machine, angry eyes in the reels
- `comp-a.png` `comp-b.png` `comp-hit.png` rack compressor, two VU meters as eyes
- `rack-a.png` `rack-b.png` `rack-hit.png` small rack of 500-series modules, knobs as teeth
- `tube-a.png` `tube-b.png` `tube-hit.png` tube preamp with glowing valves
- `explosion-1.png` to `explosion-4.png` puff, burst, sparks, smoke (with stray knobs and screws)

## Boss: The Client
- `client-a.png` `client-b.png` smug client, sunglasses, coffee and phone (b: mid-gesture)
- `client-hit.png` coffee spilling, sunglasses askew
- `client-defeated.png` slumped, holding a "sounds great, mate" note

## Power-ups (readable at 32 px)
- `pu-coffee.png` takeaway coffee: faster, two mics at once
- `pu-gaffer.png` gaffer tape: shield for three hits
- `pu-cable.png` coiled mic cable: sweeps the lowest row
- `pu-talkback.png` big red talkback button: freezes everything for 3 s

## Cover
- `gobo-1.png` to `gobo-4.png` acoustic gobo on wheels, pristine to badly dented

## Screens
- `title.png` the game's title art (about 3:1)
- `background.png` dark live room looking up, low contrast (600 x 660 or larger, same shape)
- `game-over.png` the assistant asleep on the console (wide)
- `avatar.png` square character art (also used as the Add On icon once added to manifest.json)
