# Every thing in seconds

`node judge/seconds.ts <folder of Zero Hour> --unit NAME` plays small games with a unit, a building or a weapon and says what came of it, in seconds: when it fires the first time and how often, how long a shot flies and what it does to whom, at each rank and with each upgrade, how it aims, drives, turns and stops.
It takes some seconds, and it reads the player's own files, so it knows everything in them. `--brief` leaves out upgrades and the middle ranks, `--only fire` all but one kind of measurement, `--log` says all that happened, `--generals` is for the first game.

It is there to hold engines against each other: the original (the engine in TypeScript by the rules Original), and the one in Rust, by the same rules and by those of Optimized, with 30 and with 60 steps in a second. Nothing but the fineness of the steps may differ between them, and that is measured by playing and not by reading numbers.

## What is the same

Everything of both games, at every rank and with every upgrade, was played in four small games each: by the rules Original in TypeScript, which counts as right, and in Rust in three ways. Optimized is another game on purpose where it mends a fault of the original (docs/repairs.md), so its last column says more: what the finer steps change by themselves.

<!-- judge/seconds.ts --table writes from here: Zero Hour -->

**In Zero Hour 99.7 of 100 numbers are the same by the rules Original; 95.5 of 100 numbers are the same by Optimized with 30 steps; 94.9 of 100 numbers are the same by Optimized with 60 steps; 96.7 of 100 numbers are the same when 60 steps are held against 30, both by Optimized.** That is 267,998 of 268,686; 257,271 of 269,376; 255,910 of 269,482; 259,440 of 268,041. A small game in which one number differs: 395; 3,981; 5,452; 4,320.

| What | Numbers | by the rules Original | by Optimized with 30 steps | by Optimized with 60 steps | when 60 steps are held against 30, both by Optimized |
|---|---:|---|---|---|---|
| Rate of fire, first shot, flight and harm, at each rank and with each upgrade | 84,080 | 99.7 of 100 (6.20 s) | 98.2 of 100 (5.43 s) | 96.9 of 100 (5.00 s) | 97.7 of 100 (5.55 s) |
| First shot at what is behind, beside or far away; turrets | 10,939 | 99.9 of 100 (0.13 s) | 92.2 of 100 (3.63 s) | 91.7 of 100 (3.63 s) | 95.7 of 100 (1.13 s) |
| Harm to each kind of armour | 28,005 | 99.9 of 100 (3.22 s) | 97.6 of 100 (6.45 s) | 95.4 of 100 (6.58 s) | 96.4 of 100 (7.03 s) |
| Each bonus of a weapon | 13,117 | 99.8 of 100 (0.95 s) | 98.5 of 100 (3.59 s) | 96.4 of 100 (3.60 s) | 96.9 of 100 (0.15 s) |
| Who sees an enemy, and when he shoots | 2,234 | 98.3 of 100 (1.20 s) | 97.9 of 100 (1.30 s) | 97.9 of 100 (1.05 s) | 99.4 of 100 (0.73 s) |
| What is loaded meanwhile | 1,877 | all | 99 of 100 (0.07 s) | 96.7 of 100 (1.00 s) | 97.6 of 100 (0.44 s) |
| Until somebody is dead | 9,341 | 98.8 of 100 (2.98 s) | 97.1 of 100 (7.12 s) | 93.9 of 100 (7.10 s) | 94.9 of 100 (4.85 s) |
| Fire, poison, sliding and disabling when the shooting is over | 1,538 | 98.8 of 100 (0.53 s) | 95 of 100 (1.55 s) | 88.7 of 100 (1.47 s) | 89.6 of 100 (0.91 s) |
| Setting off, speed, turning, stopping | 23,932 | all | 97.1 of 100 (2.49 s) | 94.2 of 100 (2.49 s) | 96.8 of 100 (0.80 s) |
| Driving on after shooting, packing up | 3,444 | 99.9 of 100 (0.24 s) | 89.4 of 100 (2.85 s) | 87.3 of 100 (2.73 s) | 94.2 of 100 (2.72 s) |
| From the airfield and back, loading there | 3,162 | all | 59.9 of 100 (1.47 s) | 65.6 of 100 (1.67 s) | 96.8 of 100 (0.20 s) |
| Units, from the click to the door | 1,324 | all | all | 97.8 of 100 (0.03 s) | 97.8 of 100 (0.03 s) |
| Units with too little power | 72 | all | all | all | all |
| Buildings | 528 | all | all | 89.5 of 100 (0.03 s) | 89.5 of 100 (0.03 s) |
| Upgrades | 844 | all | all | all | all |
| Selling | 642 | all | all | all | all |
| Healing by itself | 7,034 | all | 99.6 of 100 (2.00 s) | 99.9 of 100 (2.00 s) | 99.9 of 100 |
| Healing and repair by others | 3,698 | all | all | 99.9 of 100 (0.33 s) | 99.4 of 100 (0.16 s) |
| Hiding and being seen again | 5,473 | 99.5 of 100 (2.13 s) | 98.2 of 100 (2.23 s) | 97.6 of 100 (4.05 s) | 98.5 of 100 (4.63 s) |
| Dying, wrecks | 8,652 | 99.8 of 100 (0.57 s) | 96.4 of 100 (58.73 s) | 96.6 of 100 (58.61 s) | 97.3 of 100 (22.12 s) |
| What special powers do | 21,799 | 99.3 of 100 (10.74 s) | 82.2 of 100 (87.08 s) | 89.4 of 100 (87.12 s) | 93.1 of 100 (18.15 s) |
| Until a power is ready again | 593 | all | 86.5 of 100 (26.72 s) | 83.4 of 100 (17.94 s) | 93.4 of 100 (0.05 s) |
| What a power uncovers | 880 | all | 60.9 of 100 (0.46 s) | 98.5 of 100 (0.43 s) | 63.5 of 100 (0.05 s) |
| Orders while an ability is at work and after it | 16,195 | all | 96.2 of 100 (2.56 s) | 95.4 of 100 (2.46 s) | 98.3 of 100 (0.07 s) |
| Thieves and saboteurs | 1,634 | 99.2 of 100 | 97.3 of 100 (1.03 s) | 98.7 of 100 (0.23 s) | 98.8 of 100 (0.78 s) |
| Mines, traps, crates | 353 | all | 85.6 of 100 (0.79 s) | 96 of 100 (0.74 s) | 92.9 of 100 (1.91 s) |
| Money | 204 | all | 90.5 of 100 (0.21 s) | 88.6 of 100 (0.20 s) | 98.1 of 100 (0.06 s) |
| Ranks | 733 | 99.7 of 100 (8.58 s) | 60.1 of 100 (4.22 s) | 66.1 of 100 (7.74 s) | 96.7 of 100 (0.66 s) |
| Attacking on the way | 4,458 | 99.6 of 100 (1.03 s) | 98.4 of 100 (2.66 s) | 96.5 of 100 (1.72 s) | 97.3 of 100 (1.13 s) |
| Four units one after the other | 212 | all | all | all | all |
| Going in and out, shooting from inside | 1,886 | 99.7 of 100 (2.67 s) | 98.7 of 100 (1.16 s) | 95.4 of 100 (2.25 s) | 96.3 of 100 (4.23 s) |
| Finding who hides | 221 | 95 of 100 (0.03 s) | 96.8 of 100 (1.53 s) | 98.6 of 100 (0.43 s) | 96.3 of 100 (1.52 s) |
| Shooting at who drives across | 889 | 99.5 of 100 (0.80 s) | 97.2 of 100 (6.53 s) | 96.1 of 100 (6.99 s) | 97.3 of 100 (6.05 s) |
| How long fields, wrecks and crates stay | 702 | 99.7 of 100 (10.58 s) | 78.7 of 100 (10.58 s) | 99.2 of 100 (10.58 s) | 99.5 of 100 (1.96 s) |
| Standing on mines | 79 | all | 87.3 of 100 (0.03 s) | all | all |
| Shooting down rockets, leading them away | 2,249 | 98 of 100 (8.63 s) | 95.4 of 100 (7.63 s) | 88.5 of 100 (8.70 s) | 88.9 of 100 (8.37 s) |
| Falling | 5,663 | all | 99.8 of 100 (0.03 s) | 99 of 100 (10.39 s) | 99 of 100 (10.39 s) |

In brackets the time that is farthest off in each kind. With 60 steps in a second 6,927 things come up to three steps sooner after an order, since it is taken up in half the time: they count as the same.

<!-- to here: Zero Hour -->

<!-- judge/seconds.ts --table writes from here: Generals -->

**In Generals 97.8 of 100 numbers are the same by the rules Original; 93.4 of 100 numbers are the same by Optimized with 30 steps; 94 of 100 numbers are the same by Optimized with 60 steps; 97.4 of 100 numbers are the same when 60 steps are held against 30, both by Optimized.** That is 85,111 of 87,009; 81,419 of 87,170; 82,055 of 87,212; 83,243 of 85,388. A small game in which one number differs: 408; 1,680; 1,780; 1,284.

| What | Numbers | Original | Optimized, 30 steps | Optimized, 60 steps | 60 steps against 30 |
|---|---:|---|---|---|---|
| Rate of fire, first shot, flight and harm, at each rank and with each upgrade | 25,449 | 99.7 of 100 (1.13 s) | 96.6 of 100 (2.67 s) | 97.7 of 100 (2.71 s) | 97.9 of 100 (2.55 s) |
| First shot at what is behind, beside or far away; turrets | 3,255 | 99.6 of 100 (4.02 s) | 97.9 of 100 (1.63 s) | 96.4 of 100 (1.57 s) | 96.6 of 100 (0.11 s) |
| Harm to each kind of armour | 7,264 | 99.2 of 100 (0.61 s) | 94.5 of 100 (2.13 s) | 96.9 of 100 (5.11 s) | 97.7 of 100 (0.98 s) |
| Each bonus of a weapon | 7,394 | 98.9 of 100 (1.11 s) | 98.1 of 100 (1.72 s) | 97.8 of 100 (1.65 s) | 97.9 of 100 (0.31 s) |
| What is loaded meanwhile | 572 | 99.4 of 100 (0.53 s) | 98.2 of 100 (0.82 s) | 96.8 of 100 (0.87 s) | 98.4 of 100 (0.07 s) |
| Until somebody is dead | 2,766 | 98.3 of 100 (0.27 s) | 93.1 of 100 (14.37 s) | 93.5 of 100 (14.38 s) | 94.5 of 100 (5.14 s) |
| Fire, poison, sliding and disabling when the shooting is over | 747 | 99.1 of 100 (0.03 s) | 94.6 of 100 (29.97 s) | 90.1 of 100 (29.98 s) | 91.2 of 100 (0.13 s) |
| Setting off, speed, turning, stopping | 9,992 | 99.9 of 100 (0.14 s) | 97.1 of 100 (2.49 s) | 95.3 of 100 (2.49 s) | 97.3 of 100 (1.22 s) |
| Driving on after shooting, packing up | 1,330 | 99.6 of 100 (0.03 s) | 74.9 of 100 (1.41 s) | 74.1 of 100 (1.38 s) | 92.1 of 100 (1.39 s) |
| Units, from the click to the door | 303 | 99.6 of 100 (0.04 s) | all | 99.3 of 100 (0.10 s) | 99.6 of 100 |
| Units with too little power | 18 | all | all | all | all |
| Buildings | 128 | all | 92.9 of 100 (0.14 s) | 80.4 of 100 (0.07 s) | 89 of 100 (0.03 s) |
| Upgrades | 154 | all | all | all | all |
| Selling | 155 | all | all | all | all |
| Healing by itself | 4,159 | all | 99.1 of 100 (0.03 s) | 99.9 of 100 (0.10 s) | all |
| Healing and repair by others | 2,271 | all | 98.9 of 100 (29.90 s) | 98.8 of 100 (29.91 s) | 99.6 of 100 (0.26 s) |
| Hiding and being seen again | 418 | 99.7 of 100 (0.03 s) | 99.2 of 100 (0.03 s) | 97.6 of 100 (0.09 s) | 97.6 of 100 (0.09 s) |
| Dying, wrecks | 2,810 | 99.9 of 100 (0.73 s) | 97.4 of 100 (27.50 s) | 96.9 of 100 (3.40 s) | 97.8 of 100 (1.07 s) |
| What special powers do | 5,689 | 82.1 of 100 (12.79 s) | 68.1 of 100 (36.01 s) | 72 of 100 (34.40 s) | 93.5 of 100 (14.08 s) |
| Until a power is ready again | 112 | 80.3 of 100 | 60.7 of 100 (26.72 s) | 50.8 of 100 (17.94 s) | 81.1 of 100 (0.05 s) |
| What a power uncovers | 184 | 67.3 of 100 | 48.9 of 100 (0.15 s) | 66.3 of 100 (0.15 s) | 63.6 of 100 (0.05 s) |
| Orders while an ability is at work and after it | 4,355 | 88.9 of 100 (5.27 s) | 85.2 of 100 (5.27 s) | 85.1 of 100 (5.27 s) | 98.9 of 100 (0.07 s) |
| Thieves and saboteurs | 203 | all | 98 of 100 (0.23 s) | all | 99.5 of 100 (0.32 s) |
| Mines, traps, crates | 122 | all | 81.3 of 100 (0.70 s) | 96.7 of 100 (0.54 s) | 96.6 of 100 (0.06 s) |
| Who sees an enemy, and when he shoots | 599 | 98.9 of 100 (1.22 s) | 98.3 of 100 (1.31 s) | 98.6 of 100 (0.85 s) | 99.3 of 100 (0.58 s) |
| Shooting at who drives across | 457 | 98.6 of 100 (0.53 s) | 96.9 of 100 (2.35 s) | 96.9 of 100 (2.33 s) | 96 of 100 (0.33 s) |
| Ranks | 234 | all | 58 of 100 (5.93 s) | 65.5 of 100 (6.55 s) | 95.9 of 100 (3.75 s) |
| Attacking on the way | 1,567 | 99 of 100 (1.20 s) | 95.8 of 100 (1.47 s) | 96.1 of 100 (1.32 s) | 97.3 of 100 (1.13 s) |
| Money | 73 | all | 89 of 100 (0.23 s) | 89 of 100 (0.22 s) | 95.8 of 100 (0.06 s) |
| Going in and out, shooting from inside | 382 | 99.4 of 100 (1.33 s) | 98.9 of 100 (0.72 s) | 95.8 of 100 (1.20 s) | 97.1 of 100 (0.67 s) |
| From the airfield and back, loading there | 779 | all | 59.1 of 100 (1.47 s) | 64.8 of 100 (1.67 s) | 96.5 of 100 (0.20 s) |
| Four units one after the other | 55 | all | all | all | all |
| Shooting down rockets, leading them away | 48 | all | all | all | all |
| Standing on mines | 60 | all | 83.3 of 100 (0.03 s) | all | all |
| Finding who hides | 38 | 86.8 of 100 (0.03 s) | 94.7 of 100 (0.03 s) | 97.3 of 100 (0.33 s) | 97.3 of 100 (0.20 s) |
| Falling | 2,439 | all | 99.5 of 100 (0.03 s) | 99.1 of 100 (10.39 s) | 99.1 of 100 (10.39 s) |
| How long fields, wrecks and crates stay | 428 | 99.5 of 100 (10.58 s) | 77.8 of 100 (10.58 s) | 99.5 of 100 (10.58 s) | 99.7 of 100 (0.07 s) |

In brackets the time that is farthest off in each kind. With 60 steps in a second 2,946 things come up to three steps sooner after an order, since it is taken up in half the time: they count as the same.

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
