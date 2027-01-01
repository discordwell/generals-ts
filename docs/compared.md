# Compared with the original

The rules of the game live in floating-point numbers: one number rounded otherwise, and the battle goes another way. So nothing is judged by eye that a program can compare.

Computer players fight whole battles in the original C++ and in Generals Unlimited, by the original's rules. The random numbers of every frame are compared, and in every thirtieth frame the state of the whole game, bit by bit.
Missions are played in the same way: once while nobody gives orders, and once with somebody who does.

## Zero Hour

<!-- node judge/battles.ts <results> --table writes from here -->
| Battles | Number | The same to the end | Frames | Frames before a first difference |
| --- | ---: | ---: | ---: | ---: |
| Every side against every other, two players | 78 | 78 | 702,000 | 100 % |
| Every map, as many players as it holds | 64 | 64 | 576,000 | 100 % |
| To the end of the battle, two players | 12 | 12 | 480,000 | 100 % |
| Any mixture, two to eight players, also with more or less money | 32 | 32 | 288,000 | 100 % |
| **All** | 186 | 186 | 2,046,000 | 100 % |

[Each battle](battles.md)
<!-- to here -->

<!-- node judge/battles.ts <results> --missions --table writes from here -->
292 of 292 runs of 146 missions are the same to the end. [Each run](missions.md)
<!-- to here -->

## Generals

The first game is played by the same engine with its own files and rules.

<!-- node judge/battles.ts <results> --generals --table writes from here -->
| Battles | Number | The same to the end | Frames | Frames before a first difference |
| --- | ---: | ---: | ---: | ---: |
| Every side against every other, two players | 6 | 6 | 54,000 | 100 % |
| Every map, as many players as it holds | 23 | 23 | 207,000 | 100 % |
| To the end of the battle, two players | 12 | 12 | 480,000 | 100 % |
| Any mixture, two to eight players, also with more or less money | 79 | 79 | 711,000 | 100 % |
| **All** | 120 | 120 | 1,452,000 | 100 % |

[Each battle](battles-generals.md)
<!-- to here -->

<!-- node judge/battles.ts <results> --missions --generals --table writes from here -->
64 of 64 runs of 32 missions are the same to the end. [Each run](missions-generals.md)
<!-- to here -->

## Games that people played on the program that was sold

The recording of a game over a network holds a checksum of each player's whole simulation in every hundredth frame, made by the program that was sold, on Windows. So recordings say what the reference cannot: whether the original itself calculates the same.
These are public recordings of Zero Hour 1.04, of two to eight players, with and without computer players, 10 from a collection for tests and 47 that were played on one day in December 2026. By the checksum and the date in their heads 51 were written by the program that was sold, and 6 by others with the same rules: two by a build of October 2026, four by one that we do not know. Those are counted apart.

**With the engine as it is every one differs at the first checksum.** The reference does too, and in all 57 its value is the one of the port: both calculate in doubles and with the sine of GameMath, so that all machines agree. The program that was sold was made with Visual C++ 6 for the processor's old
unit, at 24 bits, and its last bits are others. The numbers that do not depend on that are the original's: the checksum of the rules, and those of all maps.

**In a copy of the engine that calculates as Visual C++ made it, whole games are the same.** `judge/retail/arithmetic.ts` writes this copy: five general rules, and a list of places where the compiler had its own order. No rule of the game is changed.

| Recordings | Number | The same to the end | Checksums that are the same | Half of them are the same for at least |
| --- | ---: | ---: | ---: | ---: |
| From the collection for tests | 10 | 2 | 2,801 of 5,513 | 20,800 frames |
| Of one day | 41 | 25 | 11,863 of 15,127 | 25,200 frames |
| Of one day, written by other programs | 6 | 3 | 2,187 of 2,714 | 46,600 frames |

The longest that is the same to the end took 46 minutes, and one is a game with three computer players. What is left is mostly the order of operations in places that are not in the list yet. In seven of all these games the players' own programs lost their step shortly before the end; from there on there is nothing to compare with.
One of the last bits is a whole frame: a script's timer of 20 seconds counts 600 frames in the program that was sold, and 601 in the reference and here.
The six recordings of Generals in the same collection differ at the first checksum still: the list was read from a program of Zero Hour, and Generals was compiled by itself.

`node judge/retail.ts <Zero Hour> <folder of recordings> --as-sold` plays a whole folder, in another engine too with `--engine`. `judge/retail/words.ts` finds the first frame and the first number that differ, with TheSuperHackers' build for Visual C++ as a second reference
([tools/original/visualc](../tools/original/README.md#the-program-that-was-sold)). Recordings are of real people: neither they nor their names are in this repository.

## How it is measured

- **The simulation.** The original C++ is built for Linux with a few patches ([tools/original](../tools/original/README.md)). It and the port play the same battle, mission or recording, and both write down the state of all objects. `judge/port.ts` plays, `judge/compare.ts` names the first frame, object and field that differ. `judge/battles.ts` does it for many battles and writes the tables above. `judge/orders.ts` invents people who give orders, for all that computer players never do. "The original" on this page is that build, which has the rules of Electronic Arts' release, and not the program that was sold in 2003.
- **The picture.** `judge/pictures.ts` has both draw the same frame with the same camera and compares the pictures.
- **The sound.** `judge/sound.ts` and `judge/compare-sound.ts` compare what both ask of the sound library.
- **The rest.** Each other program in `judge/` compares one part with the C++ that it was translated from: numbers, texts, models, pictures, INI files.
- **Rounding.** `tools/rounding.ts` asks the C++ compiler for the type of each operation and names every place where the translation rounds otherwise.

These programs need the C++ and most of them a copy of the game. The heads of the files say how to start them.
