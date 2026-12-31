# Compared with the original

The rules of the game live in floating-point numbers: one number rounded otherwise, and the battle goes another way. So nothing is judged by eye that a program can compare.

Computer players fight whole battles in the original C++ and in this version, by the original's rules. The random numbers of every frame are compared, and in every thirtieth frame the state of the whole game, bit by bit.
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

## How it is measured

- **The simulation.** The original C++ is built for Linux with a few patches ([tools/original](../tools/original/README.md)). It and the port play the same battle, mission or recording, and both write down the state of all objects. `judge/port.ts` plays, `judge/compare.ts` names the first frame, object and field that differ. `judge/battles.ts` does it for many battles and writes the tables above. `judge/orders.ts` invents people who give orders, for all that computer players never do. "The original" on this page is that build, which has the rules of Electronic Arts' release, and not the program that was sold in 2003.
- **The picture.** `judge/pictures.ts` has both draw the same frame with the same camera and compares the pictures.
- **The sound.** `judge/sound.ts` and `judge/compare-sound.ts` compare what both ask of the sound library.
- **The rest.** Each other program in `judge/` compares one part with the C++ that it was translated from: numbers, texts, models, pictures, INI files.
- **Rounding.** `tools/rounding.ts` asks the C++ compiler for the type of each operation and names every place where the translation rounds otherwise.

These programs need the C++ and most of them a copy of the game. The heads of the files say how to start them.
