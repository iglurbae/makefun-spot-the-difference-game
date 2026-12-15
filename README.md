# Twin Lanterns — The Mirrored Market

[![make.fun competition](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/iglurbae/makefun-spot-the-difference-game/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/iglurbae/makefun-spot-the-difference-game/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)

An original spot-the-difference game built for the [make.fun “best spot the difference game” competition](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400). It plays offline in a desktop browser from static files — no build step, no network requests, no libraries, no image or audio files. Every scene is painted procedurally on canvas and every sound is synthesised with WebAudio.

![Twin Lanterns — the Dawn Market mid-hunt: four differences ringed in both pictures, three still to find](screenshots/1-cover.jpg)

## The game

Somewhere between dusk and dawn, the market learned to mirror itself. Every place in the valley now exists twice — an original and a twin — and the twin is never quite honest. A lantern changes colour. A sign that said TEA now says PIE. The cat on the crates is simply… gone.

You are the keeper of the twin lanterns, and your job is to catch every quiet change before the light runs out.

- **Six mirrored places, 57 differences.** Dawn Market (7, Gentle), Harbor Morning (8, Steady), The Greenhouse (9, Tricky), Night Station (10, Sharp), Snow Village (11, Keen) and the Clockwork Observatory (12, Expert) — the set strip shows each set's difficulty as it unlocks. Sets unlock in order and grow denser and subtler: recoloured objects, missing counts, changed numbers and clock hands, flipped moons, a telescope tilted a few degrees, an owl that opens its eyes. Every scene is layered — distant rooftops and mountains behind, textured walls and festoon lights in the middle, shoppers, sailors and waiting passengers in the foreground — so there is always somewhere for a change to hide.
- **Click either picture.** A find rings the difference in *both* twins with a numbered gold marker, a sparkle burst and a chime that climbs a pentatonic ladder as your streak grows. The centre column always shows how many differences are still to find, with one pip per secret.
- **Wrong clicks hurt.** They crack the glass, cost 5 seconds and break your streak. Clicking an already-ringed difference is free.
- **The timer is always in frame.** A full-width bar drains from teal to amber to pulsing red, with a heartbeat tick under 30 seconds. Finishing early converts leftover time into score.
- **Hints behave.** Three per set, 150 points each. A hint pulses a glowing neighbourhood in both pictures — it narrows the search, it never points at the exact object.
- **A real magnifier.** Toggle the lens (L, or hold Shift) and a ×2 brass-rimmed lens follows your mouse over either picture, markers and all.
- **Stars, grades, a campaign.** Each set awards 1–3 stars and a grade (C to S) from mistakes, hints and pace. Clear all six for the campaign screen and a total out of 18 stars. Run out of time and the missed differences are revealed in dashed red before you retry.
- **Sound with a room tone.** Find chimes, a wrong-click thud, hint shimmer, win arpeggio, and a soft two-note pad underneath everything. M mutes.

## How to play

| Input | Action |
| --- | --- |
| Click either picture | Mark a difference |
| H | Spend a hint (glowing neighbourhood) |
| L / hold Shift | Magnifier lens |
| Arrow keys or WASD | Move the mirrored reticle |
| Enter / Space | Mark at the reticle · begin · next set |
| 1–6 | Open an unlocked set |
| P | Pause |
| R | Restart the set |
| M | Mute / unmute |
| Esc | Menu |

## Running it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser. Screenshot staging modes freeze a representative hunt for the entry's screenshots — every one mid-hunt, with differences ringed and more still to find: `?shot=cover|play|hint|station&seed=1`.

To produce the make.fun hand-in locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` into `out/` and writes `out/dossier.json` with the vendored make.fun library.

## Layout

```
game/index.html      the page: one canvas, one module script
game/src/data.js     the six scenes and all 57 planted differences
game/src/world.js    rules and state: marking, streaks, hints, timer, stars
game/src/render.js   the scene painter: each place painted twice, twin altered
game/src/hud.js      frame: top bar, panel markers, centre counter, set strip, lens
game/src/audio.js    WebAudio synthesis: chimes, thuds, shimmer, ambience
game/src/main.js     input, frame loop, screenshot staging
main.ts              hand-in program: copies game/ + screenshots/, writes dossier
serve.ts             tiny static server for local play
shots.json           screenshot staging queries
screenshots/         four real renders of the game (1280×720)
vendor/              makefun-game.ts, copied unchanged from the kit
```

The rules in `world.js` are pure — no DOM, no drawing — so marking, hints, timeouts and campaign completion can be tested headlessly. The painter's scatter detail (cobbles, stars, snow, leaves) is seeded per scene, so both twins share every speck that is not a planted difference.

## License

MIT — see [LICENSE](LICENSE).
