# Every thing in seconds

`node judge/seconds.ts <folder of Zero Hour> --unit NAME` plays small games with a unit, a building or a weapon and says what came of it, in seconds: when it fires the first time and how often, how long a shot flies and what it does to whom, at each rank and with each upgrade, how it aims, drives, turns and stops.
It takes some seconds, and it reads the player's own files, so it knows everything in them. `--brief` leaves out upgrades and the middle ranks, `--only fire` all but one kind of measurement, `--log` says all that happened, `--generals` is for the first game.

It is there to hold engines against each other: the original (the engine in TypeScript by the rules Original), and the one in Rust, by the same rules and by those of Optimized, with 30 and with 60 steps in a second. Nothing but the fineness of the steps may differ between them, and that is measured by playing and not by reading numbers.

## How it works

- **A cell** (`judge/seconds/cells.ts`) is a game of one or a few things: somebody at 1, a target at 2, an order at second 1. It says what lines go into the scene and what is to be read from what happened.
- **A scene** (`scene.ts`) is flat and empty ground with many cells side by side, as far apart as anybody in them sees or shoots. It is plain text: who stands where, and orders at their seconds. A few hundred cells of twelve seconds take a few seconds.
- **An engine** (`typescript.ts`) reads the scene and writes what happens, also as plain text: a shot, health, a place, each with its second. It knows nothing of what is measured.
- **Reading** (`reading.ts`) makes numbers of it. It knows of no engine, so all are measured with the same.
