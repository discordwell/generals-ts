# Every thing in seconds

`node judge/seconds.ts <folder of Zero Hour> --unit NAME` plays small games with a unit, a building or a weapon and says what came of it, in seconds: when it fires the first time and how often, how long a shot flies and what it does to whom, at each rank and with each upgrade, how it aims, drives, turns and stops.
It takes some seconds, and it reads the player's own files, so it knows everything in them. `--brief` leaves out upgrades and the middle ranks, `--only fire` all but one kind of measurement, `--log` says all that happened, `--generals` is for the first game.

It is there to hold engines against each other: the original (the engine in TypeScript by the rules Original), and the one in Rust, by the same rules and by those of Optimized, with 30 and with 60 steps in a second. Nothing but the fineness of the steps may differ between them, and that is measured by playing and not by reading numbers.

## What is the same

Everything of both games, at every rank and with every upgrade, was played in four small games each: by the rules Original in TypeScript, which counts as right, and in Rust in three ways. Optimized is another game on purpose where it mends a fault of the original (docs/repairs.md). So the last columns say more: what the finer steps change by themselves, and what the engine changes by itself.

The tables are of the night to 2 January 2027; only what the two engines say by the rules Original about other things than shooting is of the afternoon before. By the rules Original nearly all that is left is chance: played one by one with the same random numbers (`--rust 30 --first`) the two engines say the same to the last digit, but for very few games. When the bases with which a game begins stand there too (`--first --bases`), some things that happen in one step come in another order in the two, and a plane lets go a frame sooner or later; that is why special powers of the first game are 95 of 100 by Original. Whole battles are the same in both, so it seems to lie in how the two begin a small game; that is not proven. Where the engines differ by Optimized, many things come in another order within a step: a kill that brings a rank already shortens the pause after the same shot, so whoever shoots a row of soldiers is done half a second sooner.

What is left between 60 and 30 steps is mostly one frame of 30 or less: how long something is seen, when a field of fire or poison begins. Where it is more it comes of this, and was looked at one by one:

- **A plane turns as soon as it is told.** It begins half a frame sooner, so it is elsewhere on its circle when its order comes, and shoots up to a tenth of a second later or sooner.
- **Who speeds up hard goes beyond the speed that he wants by part of a step.** That part is half as large, so the fastest bomber drops its load 0.15 s later.
- **A rocket bursts within its last step.** The step is half as long, so it bursts closer to whom it was meant for, does him the same harm, and hits what stands behind him less often.
- **Speed is added before place in each step,** so what is pushed all the time, as by its motor or by gravity, comes half a step less far than it would with the original's. A car sets off 0.03 s later, a bomb falls 0.05 s and a parachute 0.13 s longer. Half of a step's push added to its place would take that away; it changes all that moves with 60 steps and has not been done.
- **How high somebody bounces** hangs on where in its step he meets the ground, as in the original: chance.
- **One bus that gets a bomb by an upgrade** creeps past an enemy whom it cannot shoot when it is told to attack on its way, in the original too: 11 a second. With 60 steps it is 28, and 8 from number 12 of the repairs on: then it too drives for a thirtieth of a second at a time, and speeds up in it.
- **Whoever gets in the way of another one on foot dances around him** by chance, for seconds.

What the tool has found so far and has been mended since: with 60 steps whoever attacked on his way crept to his victim, a blast threw a quarter as high, flames and poison lost 6 of 100 shots, soldiers in two vehicles did not shoot, the stones of a mob did nothing to soldiers, a truck that sprays poison left a field of it after nearly each shot, whoever could not shoot an enemy crept past him more than twice as fast, and each of the dozen states of a dock cost a step and no frame, so that workers brought up to 3 of 100 more and a single supply truck, which then had to wait a second, 8 of 100 less. These last two come with number 12 of the repairs. This tool had called the docks the same: it counts whole loads in two minutes. In the fast order, with 30 steps too, two fields out of one bomb cleared each other away, a bomb that leaves gas behind was gone before it hit, the bombs of a carpet fell too far on, and soldiers who got out to fight shot two seconds late.

<!-- judge/seconds.ts --table writes from here: Zero Hour -->

**In Zero Hour 99.7 of 100 numbers are the same by the rules Original; 95.1 of 100 numbers are the same by Optimized with 30 steps; 94.1 of 100 numbers are the same by Optimized with 60 steps; 96.7 of 100 numbers are the same when 60 steps are held against 30, both by Optimized; 98.3 of 100 numbers are the same when Optimized is held against Optimized in TypeScript, both with 30 steps.** That is 304,702 of 305,434; 291,882 of 306,761; 288,954 of 306,926; 294,894 of 304,787; 299,985 of 304,935. A small game in which one number differs: 434; 4,812; 6,510; 5,120; 2,463.

| What | Numbers | Original | Optimized, 30 steps | Optimized, 60 steps | 60 steps against 30 | Optimized against Optimized in TypeScript |
|---|---:|---|---|---|---|---|
| Who sees an enemy, and when he shoots | 2,234 | 98.3 of 100 (1.20 s) | 97.2 of 100 (1.30 s) | 97.2 of 100 (1.05 s) | 99.4 of 100 (0.73 s) | 99.2 of 100 (1.30 s) |
| What is loaded meanwhile | 1,877 | all | 99 of 100 (0.07 s) | 96.9 of 100 (1.00 s) | 97.8 of 100 (0.44 s) | 99.6 of 100 (0.07 s) |
| Until somebody is dead | 9,288 | 99.6 of 100 (4.70 s) | 97.5 of 100 (2.82 s) | 94.7 of 100 (7.10 s) | 95.3 of 100 (1.63 s) | 98.3 of 100 (12.32 s) |
| Fire, poison, sliding and disabling when the shooting is over | 1,536 | 98 of 100 (0.53 s) | 94.4 of 100 (0.75 s) | 87.2 of 100 (1.10 s) | 88.8 of 100 (4.06 s) | 95.6 of 100 (0.50 s) |
| Setting off, speed, turning, stopping | 23,932 | all | 97.1 of 100 (2.49 s) | 94.3 of 100 (2.49 s) | 96.8 of 100 (0.80 s) | 99.8 of 100 (0.07 s) |
| Driving on after shooting, packing up | 3,444 | 99.9 of 100 (0.24 s) | 89.4 of 100 (2.85 s) | 87.4 of 100 (2.73 s) | 94.4 of 100 (2.72 s) | 94.3 of 100 (1.20 s) |
| From the airfield and back, loading there | 3,162 | all | 60 of 100 (1.47 s) | 65.8 of 100 (1.67 s) | 96.8 of 100 (0.20 s) | all |
| Units, from the click to the door | 1,324 | all | 98.1 of 100 (2.20 s) | 96.9 of 100 (2.07 s) | 97.7 of 100 (0.13 s) | 99.3 of 100 (0.13 s) |
| Units with too little power | 72 | all | all | all | all | all |
| Buildings | 528 | all | all | 89.5 of 100 (0.03 s) | 89.5 of 100 (0.03 s) | all |
| Upgrades | 844 | all | all | all | all | all |
| Selling | 642 | all | all | all | all | all |
| Healing by itself | 7,034 | all | 99.6 of 100 (2.00 s) | 99.9 of 100 (2.00 s) | 99.9 of 100 | 99.6 of 100 (0.03 s) |
| Healing and repair by others | 3,698 | all | all | 99.8 of 100 (0.33 s) | 99.5 of 100 (0.15 s) | all |
| Hiding and being seen again | 5,474 | 99.4 of 100 (2.13 s) | 98.1 of 100 (2.23 s) | 97.7 of 100 (2.40 s) | 98.6 of 100 (4.63 s) | 98.3 of 100 (2.33 s) |
| Dying, wrecks | 8,652 | 99.8 of 100 (0.57 s) | 86.2 of 100 (58.73 s) | 86.5 of 100 (58.61 s) | 97.5 of 100 (16.50 s) | 97.5 of 100 (42.47 s) |
| What special powers do | 21,799 | 99.4 of 100 (7.92 s) | 86.2 of 100 (87.08 s) | 89.3 of 100 (87.12 s) | 94.8 of 100 (13.42 s) | 93.4 of 100 (47.12 s) |
| Until a power is ready again | 593 | all | 86.5 of 100 (26.72 s) | 83.4 of 100 (17.94 s) | 93.4 of 100 (0.05 s) | all |
| What a power uncovers | 880 | all | 62.2 of 100 (0.03 s) | all | 63.8 of 100 (0.05 s) | 63.6 of 100 (0.03 s) |
| Orders while an ability is at work and after it | 16,195 | all | 95.6 of 100 (2.56 s) | 95 of 100 (2.46 s) | 98.3 of 100 (0.07 s) | all |
| Thieves and saboteurs | 1,634 | all | 98 of 100 (1.03 s) | 99.5 of 100 (0.23 s) | 98.8 of 100 (0.78 s) | 98.5 of 100 (1.06 s) |
| Mines, traps, crates | 353 | all | 85.6 of 100 (0.79 s) | 96 of 100 (0.74 s) | 93.2 of 100 (1.91 s) | 83.8 of 100 (0.75 s) |
| Money | 204 | all | all | all | all | all |
| Ranks | 732 | all | 56.7 of 100 (4.22 s) | 64.2 of 100 (4.67 s) | 96.8 of 100 (0.13 s) | 63.8 of 100 (1.32 s) |
| Attacking on the way | 4,459 | 99.5 of 100 (1.07 s) | 98.5 of 100 (2.66 s) | 96.5 of 100 (1.42 s) | 97.1 of 100 (1.13 s) | 99.1 of 100 (1.76 s) |
| Four units one after the other | 212 | all | all | all | all | all |
| Going in and out, shooting from inside | 1,886 | 99.7 of 100 (2.67 s) | 98.7 of 100 (1.16 s) | 95.4 of 100 (2.25 s) | 96.3 of 100 (4.23 s) | 99.4 of 100 (0.55 s) |
| Finding who hides | 221 | 95 of 100 (0.03 s) | 96.8 of 100 (1.53 s) | 98.6 of 100 (0.43 s) | 96.3 of 100 (1.52 s) | 96.3 of 100 (0.30 s) |
| How long fields, wrecks and crates stay | 702 | all | 79 of 100 (0.07 s) | 99.5 of 100 (0.06 s) | 99.5 of 100 (1.96 s) | 78.9 of 100 (1.88 s) |
| Standing on mines | 79 | all | 87.3 of 100 (0.03 s) | all | all | 87.3 of 100 (0.03 s) |
| Shooting down rockets, leading them away | 2,249 | 97.9 of 100 (8.63 s) | 95 of 100 (7.63 s) | 90.4 of 100 (5.22 s) | 91.3 of 100 (8.37 s) | 92 of 100 (7.89 s) |
| Falling | 5,663 | all | 99.8 of 100 (0.03 s) | 99 of 100 (10.39 s) | 99 of 100 (10.39 s) | 99.8 of 100 (0.03 s) |
| Rate of fire, first shot, flight and harm, at each rank and with each upgrade | 86,666 | 99.8 of 100 (5.85 s) | 98.3 of 100 (5.43 s) | 97 of 100 (5.00 s) | 97.8 of 100 (5.55 s) | 99.5 of 100 (6.78 s) |
| Harm to each kind of armour | 27,983 | 99.9 of 100 (3.14 s) | 98 of 100 (6.45 s) | 95.7 of 100 (6.58 s) | 96.2 of 100 (7.03 s) | 99.2 of 100 (1.91 s) |
| First shot at what is behind, beside or far away; turrets | 10,935 | 99.9 of 100 (0.13 s) | 92.4 of 100 (3.63 s) | 91.9 of 100 (3.63 s) | 95.7 of 100 (0.20 s) | 99.6 of 100 (0.61 s) |
| Each bonus of a weapon | 13,104 | 99.9 of 100 (0.95 s) | 99 of 100 (3.59 s) | 97 of 100 (3.60 s) | 96.7 of 100 (0.15 s) | 99.5 of 100 (0.08 s) |
| Weapons that need a button, a rider, a plan or a neighbour | 34,255 | 99.4 of 100 (1.18 s) | 91.5 of 100 (1.83 s) | 89 of 100 (5.92 s) | 95 of 100 (6.17 s) | 97.3 of 100 (2.13 s) |
| Shooting at who drives across | 889 | 99.5 of 100 (0.80 s) | 97.8 of 100 (0.23 s) | 96.8 of 100 (0.23 s) | 97 of 100 (0.17 s) | 98.7 of 100 (2.17 s) |

In brackets the time that is farthest off in each kind. With 60 steps in a second 7,195 things come up to three steps sooner after an order, since it is taken up in half the time: they count as the same.

<!-- to here: Zero Hour -->

<!-- judge/seconds.ts --table writes from here: Generals -->

**In Generals 99.6 of 100 numbers are the same by the rules Original; 94.4 of 100 numbers are the same by Optimized with 30 steps; 94.6 of 100 numbers are the same by Optimized with 60 steps; 97 of 100 numbers are the same when 60 steps are held against 30, both by Optimized.** That is 95,409 of 95,762; 90,726 of 96,014; 90,972 of 96,082; 92,755 of 95,586. A small game in which one number differs: 108; 1,692; 1,845; 1,561.

| What | Numbers | Original | Optimized, 30 steps | Optimized, 60 steps | 60 steps against 30 |
|---|---:|---|---|---|---|
| What is loaded meanwhile | 572 | all | 98.6 of 100 (0.82 s) | 96.8 of 100 (0.87 s) | 98.4 of 100 (0.07 s) |
| Until somebody is dead | 2,751 | 99.8 of 100 (2.57 s) | 94.4 of 100 (14.37 s) | 95 of 100 (1.60 s) | 94.7 of 100 (14.12 s) |
| Fire, poison, sliding and disabling when the shooting is over | 747 | all | 95.7 of 100 (0.63 s) | 90.6 of 100 (0.61 s) | 90.5 of 100 (0.13 s) |
| Setting off, speed, turning, stopping | 9,992 | 99.9 of 100 (0.14 s) | 97.1 of 100 (2.49 s) | 95.3 of 100 (2.49 s) | 97.3 of 100 (1.22 s) |
| Driving on after shooting, packing up | 1,330 | all | 75.5 of 100 (0.88 s) | 74.6 of 100 (1.30 s) | 92.1 of 100 (1.39 s) |
| Units, from the click to the door | 303 | all | 97.3 of 100 (2.07 s) | 97.7 of 100 (2.04 s) | 99.3 of 100 |
| Units with too little power | 18 | all | all | all | all |
| Buildings | 128 | all | 88.2 of 100 (0.14 s) | 79.6 of 100 (0.07 s) | 89 of 100 (0.03 s) |
| Upgrades | 154 | all | all | all | all |
| Selling | 155 | all | all | all | all |
| Healing by itself | 4,159 | 99.9 of 100 (0.30 s) | 99.1 of 100 (0.03 s) | 99.9 of 100 (0.10 s) | all |
| Healing and repair by others | 2,271 | all | 99 of 100 (29.90 s) | 98.8 of 100 (29.91 s) | 99.6 of 100 (0.26 s) |
| Hiding and being seen again | 418 | 99.7 of 100 (0.03 s) | 99.2 of 100 (0.03 s) | 97.6 of 100 (0.09 s) | 97.6 of 100 (0.09 s) |
| Dying, wrecks | 2,809 | 99.7 of 100 (0.50 s) | 84.4 of 100 (27.50 s) | 84.3 of 100 (3.40 s) | 97.8 of 100 (1.70 s) |
| What special powers do | 5,643 | 95.7 of 100 (0.07 s) | 82.4 of 100 (36.01 s) | 83.1 of 100 (34.40 s) | 92.1 of 100 (14.08 s) |
| Until a power is ready again | 112 | all | 80.3 of 100 (26.72 s) | 70.5 of 100 (17.94 s) | 84.8 of 100 (0.05 s) |
| What a power uncovers | 184 | all | 66.3 of 100 (0.03 s) | all | 66.3 of 100 (0.05 s) |
| Orders while an ability is at work and after it | 4,052 | all | 95.3 of 100 (2.56 s) | 95.3 of 100 (2.23 s) | 99 of 100 (0.06 s) |
| Thieves and saboteurs | 203 | all | 98 of 100 (0.23 s) | all | 99.5 of 100 (0.32 s) |
| Mines, traps, crates | 122 | all | 81.3 of 100 (0.70 s) | 96.7 of 100 (0.54 s) | 96.6 of 100 (0.06 s) |
| Who sees an enemy, and when he shoots | 601 | 99 of 100 (1.22 s) | 98.1 of 100 (1.31 s) | 98.5 of 100 (0.85 s) | 99.3 of 100 (0.58 s) |
| Ranks | 234 | 99.5 of 100 (4.65 s) | 55.5 of 100 (5.93 s) | 63.1 of 100 (5.93 s) | 95.9 of 100 (3.75 s) |
| Attacking on the way | 1,569 | 99.2 of 100 (1.16 s) | 96.1 of 100 (0.96 s) | 96.4 of 100 (1.32 s) | 96.1 of 100 (1.13 s) |
| Money | 73 | all | all | all | all |
| Going in and out, shooting from inside | 382 | 99.7 of 100 (1.15 s) | 98.9 of 100 (0.72 s) | 95.8 of 100 (1.20 s) | 97.1 of 100 (0.67 s) |
| From the airfield and back, loading there | 779 | all | 59.1 of 100 (1.47 s) | 64.8 of 100 (1.67 s) | 96.5 of 100 (0.20 s) |
| Four units one after the other | 55 | all | all | all | all |
| Shooting down rockets, leading them away | 48 | all | all | all | all |
| Standing on mines | 60 | all | 83.3 of 100 (0.03 s) | all | all |
| Finding who hides | 38 | 86.8 of 100 (0.03 s) | 94.7 of 100 (0.03 s) | 97.3 of 100 (0.33 s) | 97.3 of 100 (0.20 s) |
| Falling | 2,439 | all | 99.5 of 100 (0.03 s) | 99.1 of 100 (10.39 s) | 99.1 of 100 (10.39 s) |
| How long fields, wrecks and crates stay | 428 | all | 78.2 of 100 (0.07 s) | all | 99.7 of 100 (0.07 s) |
| Rate of fire, first shot, flight and harm, at each rank and with each upgrade | 26,045 | 99.9 of 100 (4.13 s) | 97.2 of 100 (0.99 s) | 98.4 of 100 (2.71 s) | 98.1 of 100 (2.55 s) |
| Harm to each kind of armour | 7,256 | 99.9 of 100 (0.61 s) | 95.7 of 100 (2.13 s) | 97.7 of 100 (5.11 s) | 97.5 of 100 (0.98 s) |
| First shot at what is behind, beside or far away; turrets | 3,251 | 99.9 of 100 (0.67 s) | 98.3 of 100 (0.49 s) | 96.7 of 100 (0.62 s) | 96.6 of 100 (0.20 s) |
| Each bonus of a weapon | 7,381 | 99.8 of 100 (1.11 s) | 99.5 of 100 (0.23 s) | 98.8 of 100 (0.14 s) | 97.6 of 100 (0.31 s) |
| Shooting at who drives across | 457 | all | 97.1 of 100 (1.12 s) | 97.4 of 100 (0.37 s) | 96 of 100 (0.33 s) |
| Weapons that need a button, a rider, a plan or a neighbour | 8,543 | 99.4 of 100 (1.08 s) | 89.5 of 100 (18.43 s) | 86.9 of 100 (29.35 s) | 94.2 of 100 (0.32 s) |

In brackets the time that is farthest off in each kind. With 60 steps in a second 2,964 things come up to three steps sooner after an order, since it is taken up in half the time: they count as the same.

<!-- to here: Generals -->

## Against the engine in Rust

`node judge/seconds.ts <folder> --unit NAME --rust 30` plays the same small games in both engines by the rules Original, and names what differs, the worst first. `--rust 60` asks the Rust engine for the rules Optimized with 60 steps in a second, `--rust 30,optimized` for the same with 30. What that engine does not have yet it says itself.

The same is what lies within one step of 60, or within 1 of 100 for what adds up: rates, harm, lengths. With 60 steps in a second what comes of an order may also come up to three steps sooner, since then an order is taken up in half the time: that is wanted, and the tool counts it by itself. What differs from game to game is played several times (`--seeds 3,4,5,6`) and may differ by as much as so few games leave open. Each time the small game also lies elsewhere over the cells of the path finder and its orders come a little later: where the cells lie under a wall decides how long somebody walks around it, and where a circling plane just looks decides which way it turns. Two engines are compared game by game.

`--rust 30 --first` is sharper: each small game is played by itself on an empty map, both engines draw the same random numbers, and then both say the same to the last digit: places, harm, and the state of the random numbers behind each step (`chance`). Where they part it names the first lines that only one of them has. That is the fault; what differs behind it may all come of it. It takes about a second for each small game. What the engine has put there by itself is cleared away first, unless one says `--bases`.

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

With 60 steps in a second the scripts of a map still have their turn 30 times in a second: in every second step. Then nothing that counts turns has to be read anew, and only what a script hands to a unit, a power or the picture is turned into steps of the game. What lasts a single step, as that somebody is at the end of his way, lasts until they have had their turn ("What scripts hear of" in repairs.md). `node judge/seconds/scripts.ts <folder>` goes through the scripts of all maps, 152 of Zero Hour and 57 of Generals with the sets for skirmishes, and lists what goes by the clock in them:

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

- **Every weapon that one meets in a game is fired,** also those that nobody fires who is only told to attack somebody (`arms.ts`, `--only arms`): behind a button, in the hands of a rider, after a plan of the headquarters, with the help of a neighbour, against mines, against poison, and into a house with somebody in it. Of the 363 weapons in the files of Zero Hour 305 are fired; most of the others belong to nobody, and the rest stand in for another one.
- **A cell** (`judge/seconds/cells.ts`) is a game of one or a few things: somebody at 1, a target at 2, an order at second 1. It says what lines go into the scene and what is to be read from what happened.
- **A scene** (`scene.ts`) is flat and empty ground with many cells side by side, as far apart as anybody in them sees or shoots. It is plain text: who stands where, and orders at their seconds. A few hundred cells of twelve seconds take a few seconds.
- **An engine** (`typescript.ts`, and `rust/seconds` for the one in Rust) reads the scene and writes what happens, also as plain text: a shot, health, a place, each with its second. It knows nothing of what is measured.
- **Reading** (`reading.ts`) makes numbers of it. It knows of no engine, so all are measured with the same.
