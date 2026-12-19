# Sky Courier

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/layerport/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/layerport/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

A bush-plane courier flying mail and cargo between island airstrips. Thread
the glowing rings over the lagoon, watch your fuel, mind the gusts — then put
her down gently on the Coral Bay strip. Three sorties, one plane, no autopilot.

## How to play

You are the pilot of a little red-and-cream mail plane. Each sortie starts on
the Palm Harbour strip with a full tank (or nearly). Open the throttle, lift
off, and fly the glowing rings in order — each one pays 250 points. Once every
ring is flown, land gently on the Coral Bay strip to complete the delivery:
slow, level, sinking under 9 ft/s. A hard landing, a hillside, or the sea ends
the sortie. An empty tank leaves you one glide.

Sortie 1, **First Light**, is a calm morning. Sortie 2, **Crosswind Mail**,
brings gusts that push you sideways. Sortie 3, **Storm Post**, is six rings in
the strongest wind of the season. Beat the par time and land with fuel left
for bonus points. Your best total across the three sorties is the score that
counts.

## Controls

- **Up arrow** — open the throttle and climb
- **Down arrow** — close the throttle and descend
- **Left / Right arrows** — bank the wings; the plane turns into the bank
- **W / S** — throttle only, for a finer hand
- **R** — restart the sortie
- **P** — pause
- **M** — mute
- **Mouse** — the title-screen buttons (Start flying, How to fly, Sound)

Below stall speed the wing stops flying and the nose drops, so keep your
speed up until the wheels are nearly on the strip. The artificial horizon,
compass, fuel and throttle gauges are always lit on the HUD.

## Screenshots

Open the game with `?shot=start|fly|ring|land&seed=1` for a fixed,
reproducible view: the title screen, mid-flight, approaching a ring, and the
final approach to Coral Bay.

## Running it

No build step, no network — every asset is drawn on canvas and every sound is
a WebAudio oscillator. Serve `game/` with any static server:

```
node serve.ts
```

then open http://localhost:8080 in a desktop browser.

## License

MIT — see LICENSE.
