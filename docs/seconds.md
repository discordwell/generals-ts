# Every thing in seconds

`node judge/seconds.ts <folder of Zero Hour> --unit NAME` plays small games with a unit, a building or a weapon and says what came of it, in seconds: when it fires the first time and how often, how long a shot flies and what it does to whom, at each rank and with each upgrade, how it aims, drives, turns and stops.
It takes some seconds, and it reads the player's own files, so it knows everything in them. `--brief` leaves out upgrades and the middle ranks, `--only fire` all but one kind of measurement, `--log` says all that happened, `--generals` is for the first game.

It is there to hold engines against each other: the original (the engine in TypeScript by the rules Original), and the one in Rust, by the same rules and by those of Optimized, with 30 and with 60 steps in a second. Nothing but the fineness of the steps may differ between them, and that is measured by playing and not by reading numbers.

## Against the engine in Rust

`node judge/seconds.ts <folder> --unit NAME --rust 30` plays the same small games in both engines by the rules Original, and names what differs, the worst first. `--rust 60` asks the Rust engine for the rules Optimized with 60 steps in a second, `--rust 30,optimized` for the same with 30. What that engine does not have yet it says itself.

The same is what lies within one step of 60, or within 1 of 100 for what adds up: rates, harm, lengths. What differs from game to game by chance is played with several seeds (`--seeds 3,4,5,6`), and may differ by as much as so few games leave open.

`--to FILE` keeps what was measured, `--compare FILE,FILE` holds two of them against each other. With `--part 3/8 --at-once 4` everything of a game goes through in parts of some minutes. `--fault "weapon NAME m_primaryDamage 1.02"` makes a mistake on purpose, to see that it is found.

## How it works

- **A cell** (`judge/seconds/cells.ts`) is a game of one or a few things: somebody at 1, a target at 2, an order at second 1. It says what lines go into the scene and what is to be read from what happened.
- **A scene** (`scene.ts`) is flat and empty ground with many cells side by side, as far apart as anybody in them sees or shoots. It is plain text: who stands where, and orders at their seconds. A few hundred cells of twelve seconds take a few seconds.
- **An engine** (`typescript.ts`, and `rust/seconds` for the one in Rust) reads the scene and writes what happens, also as plain text: a shot, health, a place, each with its second. It knows nothing of what is measured.
- **Reading** (`reading.ts`) makes numbers of it. It knows of no engine, so all are measured with the same.
