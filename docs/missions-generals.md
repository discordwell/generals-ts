# Missions against the original: the first game

Written by `node judge/battles.ts <results> --missions --generals --table`. The missions of the game, and its other maps for one player, are played in the reference (`tools/original`) and in the engine in TypeScript
with a camera that their scripts move and wait for. In the first round nobody plays; in the others somebody gives orders, whose choices follow from the number. Compared as in `docs/battles.md`, and
the place of the camera in every frame.

Campaigns are numbered as in the game's rules; - is a map that belongs to none. A mission that is lost ends before the frame to which it was to be played.

64 of 64 runs of 32 missions are the same to the end.

| Run | Campaign | Mission | Strength | Orders | Frames | The same | First difference |
| ---: | ---: | ---: | --- | --- | ---: | ---: | --- |
| 0 | 1 | 1 | medium | none | 9000 | all 9001 |  |
| 1 | 2 | 1 | medium | none | 9000 | all 9001 |  |
| 2 | 2 | 2 | medium | none | 9000 | all 9001 |  |
| 3 | 2 | 3 | medium | none | 9000 | all 9001 |  |
| 4 | 2 | 4 | medium | none | 9000 | all 9001 |  |
| 5 | 2 | 5 | medium | none | 9000 | all 9001 |  |
| 6 | 2 | 6 | medium | none | 9000 | all 9001 |  |
| 7 | 2 | 7 | medium | none | 9000 | all 9001 |  |
| 8 | 3 | 1 | medium | none | 9000 | all 9001 |  |
| 9 | 3 | 2 | medium | none | 9000 | all 9001 |  |
| 10 | 3 | 3 | medium | none | 9000 | all 9001 |  |
| 11 | 3 | 4 | medium | none | 9000 | all 9001 |  |
| 12 | 3 | 5 | medium | none | 9000 | all 9001 |  |
| 13 | 3 | 6 | medium | none | 9000 | all 9001 |  |
| 14 | 3 | 7 | medium | none | 9000 | all 9001 |  |
| 15 | 4 | 1 | medium | none | 9000 | all 9001 |  |
| 16 | 4 | 2 | medium | none | 9000 | all 9001 |  |
| 17 | 4 | 3 | medium | none | 9000 | all 3363 |  |
| 18 | 4 | 4 | medium | none | 9000 | all 9001 |  |
| 19 | 4 | 5 | medium | none | 9000 | all 9001 |  |
| 20 | 4 | 6 | medium | none | 9000 | all 9001 |  |
| 21 | 4 | 7 | medium | none | 9000 | all 9001 |  |
| 22 | - | 1 | medium | none | 9000 | all 9001 |  |
| 23 | - | 2 | medium | none | 9000 | all 9001 |  |
| 24 | - | 3 | medium | none | 9000 | all 9001 |  |
| 25 | - | 4 | medium | none | 9000 | all 9001 |  |
| 26 | - | 5 | medium | none | 9000 | all 9001 |  |
| 27 | - | 6 | medium | none | 9000 | all 9001 |  |
| 28 | - | 7 | medium | none | 9000 | all 9001 |  |
| 29 | - | 8 | medium | none | 9000 | all 9001 |  |
| 30 | - | 9 | medium | none | 9000 | all 9001 |  |
| 31 | - | 10 | medium | none | 9000 | all 9001 |  |
| 32 | 1 | 1 | easy | yes | 9000 | all 9062 |  |
| 33 | 2 | 1 | easy | yes | 9000 | all 9001 |  |
| 34 | 2 | 2 | easy | yes | 9000 | all 9001 |  |
| 35 | 2 | 3 | easy | yes | 9000 | all 9001 |  |
| 36 | 2 | 4 | easy | yes | 9000 | all 9001 |  |
| 37 | 2 | 5 | easy | yes | 9000 | all 9085 |  |
| 38 | 2 | 6 | easy | yes | 9000 | all 8955 |  |
| 39 | 2 | 7 | easy | yes | 9000 | all 8356 |  |
| 40 | 3 | 1 | easy | yes | 9000 | all 9166 |  |
| 41 | 3 | 2 | easy | yes | 9000 | all 9001 |  |
| 42 | 3 | 3 | easy | yes | 9000 | all 9001 |  |
| 43 | 3 | 4 | easy | yes | 9000 | all 9001 |  |
| 44 | 3 | 5 | easy | yes | 9000 | all 9001 |  |
| 45 | 3 | 6 | easy | yes | 9000 | all 9002 |  |
| 46 | 3 | 7 | easy | yes | 9000 | all 9532 |  |
| 47 | 4 | 1 | easy | yes | 9000 | all 9001 |  |
| 48 | 4 | 2 | easy | yes | 9000 | all 6302 |  |
| 49 | 4 | 3 | easy | yes | 9000 | all 7286 |  |
| 50 | 4 | 4 | easy | yes | 9000 | all 6127 |  |
| 51 | 4 | 5 | easy | yes | 9000 | all 9001 |  |
| 52 | 4 | 6 | easy | yes | 9000 | all 7359 |  |
| 53 | 4 | 7 | easy | yes | 9000 | all 7766 |  |
| 54 | - | 1 | easy | yes | 9000 | all 9001 |  |
| 55 | - | 2 | easy | yes | 9000 | all 9001 |  |
| 56 | - | 3 | easy | yes | 9000 | all 7826 |  |
| 57 | - | 4 | easy | yes | 9000 | all 9001 |  |
| 58 | - | 5 | easy | yes | 9000 | all 9001 |  |
| 59 | - | 6 | easy | yes | 9000 | all 9001 |  |
| 60 | - | 7 | easy | yes | 9000 | all 9001 |  |
| 61 | - | 8 | easy | yes | 9000 | all 9001 |  |
| 62 | - | 9 | easy | yes | 9000 | all 9001 |  |
| 63 | - | 10 | easy | yes | 9000 | all 9001 |  |
