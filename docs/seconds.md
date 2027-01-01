# Every thing in seconds

`node judge/seconds.ts <folder of Zero Hour> --unit NAME` plays small games with a unit, a building or a weapon and says what came of it, in seconds: when it fires the first time and how often, how long a shot flies and what it does to whom, at each rank and with each upgrade, how it aims, drives, turns and stops.
It takes some seconds, and it reads the player's own files, so it knows everything in them. `--brief` leaves out upgrades and the middle ranks, `--only fire` all but one kind of measurement, `--log` says all that happened, `--generals` is for the first game.

It is there to hold engines against each other: the original (the engine in TypeScript by the rules Original), and the one in Rust, by the same rules and by those of Optimized, with 30 and with 60 steps in a second. Nothing but the fineness of the steps may differ between them, and that is measured by playing and not by reading numbers.

## What is the same

Everything of both games, at every rank and with every upgrade, was played in four small games each: by the rules Original in TypeScript, which counts as right, and in Rust in three ways. Optimized is another game on purpose where it mends a fault of the original (docs/repairs.md), so its last column says more: what the finer steps change by themselves.

<!-- judge/seconds.ts --table writes from here: Zero Hour -->

<!-- to here: Zero Hour -->

<!-- judge/seconds.ts --table writes from here: Generals -->

<!-- to here: Generals -->

## Against the engine in Rust

`node judge/seconds.ts <folder> --unit NAME --rust 30` plays the same small games in both engines by the rules Original, and names what differs, the worst first. `--rust 60` asks the Rust engine for the rules Optimized with 60 steps in a second, `--rust 30,optimized` for the same with 30. What that engine does not have yet it says itself.

The same is what lies within one step of 60, or within 1 of 100 for what adds up: rates, harm, lengths. With 60 steps in a second what comes of an order may also come up to three steps sooner, since then an order is taken up in half the time: that is wanted, and the tool counts it by itself. What differs from game to game is played several times (`--seeds 3,4,5,6`) and may differ by as much as so few games leave open. Each time the small game also lies elsewhere over the cells of the path finder and its orders come a little later: where the cells lie under a wall decides how long somebody walks around it, and where a circling plane just looks decides which way it turns. Two engines are compared game by game.

`--rust 30 --first` is sharper: each small game is played by itself on an empty map, both engines draw the same random numbers, and then both say the same to the last digit: places, harm, and the state of the random numbers behind each step (`chance`). Where they part it names the first lines that only one of them has. That is the fault; what differs behind it may all come of it. It takes about a second for each small game.

`--to FILE` keeps what was measured, `--compare FILE,FILE` holds two of them against each other. With `--part 3/8 --at-once 4` everything of a game goes through in parts of some minutes. `--fault "weapon NAME m_primaryDamage 1.02"` makes a mistake on purpose, to see that it is found.

## Whole battles

`node judge/seconds/battles.ts <folder> --games 0-233 --to FILE` lets computer players fight, each side against each, and keeps who wins, how long it takes and what is earned, built and lost. Game number n is the same pair with the same seed in every engine. `--compare FILE,FILE` says what differs by more than chance leaves open. With `--engine "rust/x run seconds" --rate 60 --rules optimized` the engine in Rust plays them, from the settings alone. A battle takes some minutes of a processor in TypeScript and less than one in Rust.

Two hard computers on a map for two, each of the twelve sides against each and against itself, up to 30 minutes. Each column stands beside the one before it, with the same battles: what lies within the doubt, two standard errors, is chance.

<!-- judge/seconds/battles.ts --table writes from here -->

| | Original in TypeScript | Original in Rust | Optimized in Rust | the same with 60 steps |
|---|---:|---:|---:|---:|
| Battles | 156 | 155 | 154 | 155 |
| Of 100 battles end within 30 minutes | 72 | 72 ± 10 | 69 ± 10 | 74 ± 10 |
| Minutes | 24 | 23 ± 1 | 24 ± 1 | 23 ± 1 |
| Of 100 the one in the first place wins | 60 | 48 ± 11 | 58 ± 11 | 45 ± 11 |
| Earned a minute | 100 of 100 | 105 ± 4 | 107 ± 4 | 108 ± 4 |
| Spent a minute | 100 of 100 | 104 ± 5 | 103 ± 5 | 106 ± 5 |
| Units built a minute | 100 of 100 | 102 ± 5 | 101 ± 4 | 103 ± 4 |
| Buildings built a minute | 100 of 100 | 103 ± 5 | 102 ± 5 | 107 ± 5 |
| Units lost a minute | 100 of 100 | 99 ± 5 | 105 ± 5 | 104 ± 6 |
| Buildings lost a minute | 100 of 100 | 102 ± 13 | 102 ± 13 | 106 ± 13 |
| The side whose share of wins changes most, in standard errors | | 0.9 | 1.9 | 1.9 |

<!-- battles to here -->

## Scripts of maps

With 60 steps in a second the scripts of a map still have their turn 30 times in a second: in every second step. Then nothing that counts turns has to be read anew, and only what a script hands to a unit, a power or the picture is turned into steps of the game. `node judge/seconds/scripts.ts <folder>` goes through the scripts of all maps, 152 of Zero Hour and 57 of Generals with the sets for skirmishes, and lists what goes by the clock in them:

| What | In Zero Hour | In Generals | With 60 steps in a second |
|---|---:|---:|---|
| Timer in seconds | 6,157 | 1,828 | 30 for each second, rounded up, and one less in each turn of the scripts |
| Timer in turns | 1,413 | 239 | the number as it stands: turns of the scripts, 30 in a second |
| Guard, wait or turn around for so many turns | 511 | 152 | the number as it stands, counted in turns of the scripts. What the unit does meanwhile goes in steps of the game |
| Countdown of a special power, in seconds | 130 | 42 | seconds times the steps of the game: it lies with the power and not with the scripts |
| Flash of a unit or a button, in seconds | 220 | 91 | seconds times the steps of the game |
| Camera: moves and turns, in seconds | 1,576 | 774 | seconds, in the picture |
| Fading in and out, in turns | 304 | 71 | the number as it stands: turns of the scripts |
| Shaking the screen, uncovering a place, captions for a while | 603 | 174 | seconds or milliseconds times the steps of the game |
| Speed of the game and of the picture | 193 | 120 | a number of steps in a second means those of 30: doubled at 60 |
| Has a timer run out? | 6,140 | 2,020 | asked in each turn of the scripts |
| Has somebody come in, gone out, been seen, been hit? Only true for a moment | 2,405 | 830 | whatever happened in the two steps since the last turn: a short visit must not be missed |
| Looked at only each so many seconds | 2,171 | 383 | each so many seconds of 30 turns, the first time after up to two seconds by chance |
| Runs in each turn and adds something | 52 | 26 | right as long as the scripts have 30 turns; with 60 it would go twice as fast |

The last row is what goes wrong first where scripts run in each step: money that is given in each turn for which a player has too little of it, harm in each turn, and counters of what is only true for a moment.

## How it works

- **A cell** (`judge/seconds/cells.ts`) is a game of one or a few things: somebody at 1, a target at 2, an order at second 1. It says what lines go into the scene and what is to be read from what happened.
- **A scene** (`scene.ts`) is flat and empty ground with many cells side by side, as far apart as anybody in them sees or shoots. It is plain text: who stands where, and orders at their seconds. A few hundred cells of twelve seconds take a few seconds.
- **An engine** (`typescript.ts`, and `rust/seconds` for the one in Rust) reads the scene and writes what happens, also as plain text: a shot, health, a place, each with its second. It knows nothing of what is measured.
- **Reading** (`reading.ts`) makes numbers of it. It knows of no engine, so all are measured with the same.
