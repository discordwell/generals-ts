# Battles against the original: the first game

Written by `node judge/battles.ts <results> --generals --table`. Computer players fight in the reference (`tools/original`) and in the engine in TypeScript. The random numbers are compared in every frame, and in every
thirtieth the state of all objects, players, teams and scripts. A battle counts as the same up to the first frame in which one bit differs. `node judge/battles.ts` plays any of them again by its number.

Maps are numbered in the order of their names, sides in the order of the game's rules: 0 USA, 1 China, 2 GLA.
"The cause as one frame shows it" is the first random number or field that differs in the first frame that differs. What led to it can lie elsewhere.

## First differences

None.

## All battles

| Battle | Map | Sides | Strength | Frames | The same | First difference |
| ---: | ---: | --- | --- | ---: | ---: | --- |
| 0 | 0 | 0 0 | easy easy | 9000 | all |  |
| 1 | 3 | 0 1 | medium easy | 9000 | all |  |
| 2 | 5 | 0 2 | hard easy | 9000 | all |  |
| 3 | 8 | 1 1 | easy medium | 9000 | all |  |
| 4 | 12 | 1 2 | medium medium | 9000 | all |  |
| 5 | 13 | 2 2 | hard medium | 9000 | all |  |
| 6 | 0 | 0 2 | easy medium | 9000 | all |  |
| 7 | 1 | 1 0 2 1 0 2 | medium hard easy medium hard easy | 9000 | all |  |
| 8 | 2 | 2 1 0 2 | hard easy medium hard | 9000 | all |  |
| 9 | 3 | 0 2 | easy medium | 9000 | all |  |
| 10 | 4 | 1 0 2 1 | medium hard easy medium | 9000 | all |  |
| 11 | 5 | 2 1 | hard easy | 9000 | all |  |
| 12 | 6 | 0 2 1 0 2 1 0 2 | easy medium hard easy medium hard easy medium | 9000 | all |  |
| 13 | 7 | 1 0 2 1 | medium hard easy medium | 9000 | all |  |
| 14 | 8 | 2 1 | hard easy | 9000 | all |  |
| 15 | 9 | 0 2 1 0 | easy medium hard easy | 9000 | all |  |
| 16 | 10 | 1 0 2 1 | medium hard easy medium | 9000 | all |  |
| 17 | 11 | 2 1 0 2 | hard easy medium hard | 9000 | all |  |
| 18 | 12 | 0 2 | easy medium | 9000 | all |  |
| 19 | 13 | 1 0 | medium hard | 9000 | all |  |
| 20 | 14 | 2 1 | hard easy | 9000 | all |  |
| 21 | 15 | 0 2 | easy medium | 9000 | all |  |
| 22 | 16 | 1 0 2 1 | medium hard easy medium | 9000 | all |  |
| 23 | 17 | 2 1 0 2 | hard easy medium hard | 9000 | all |  |
| 24 | 18 | 0 2 1 0 | easy medium hard easy | 9000 | all |  |
| 25 | 19 | 1 0 2 1 0 2 1 0 | medium hard easy medium hard easy medium hard | 9000 | all |  |
| 26 | 20 | 2 1 | hard easy | 9000 | all |  |
| 27 | 21 | 0 2 1 0 2 1 0 2 | easy medium hard easy medium hard easy medium | 9000 | all |  |
| 28 | 22 | 1 0 | medium hard | 9000 | all |  |
| 29 | 5 | 0 0 | hard hard | 40000 | all |  |
| 30 | 15 | 1 2 | hard easy | 40000 | all |  |
| 31 | 5 | 2 1 | hard hard | 40000 | all |  |
| 32 | 15 | 0 0 | hard easy | 40000 | all |  |
| 33 | 5 | 1 2 | hard hard | 40000 | all |  |
| 34 | 15 | 2 1 | hard easy | 40000 | all |  |
| 35 | 5 | 0 0 | hard hard | 40000 | all |  |
| 36 | 15 | 1 2 | hard easy | 40000 | all |  |
| 37 | 5 | 2 1 | hard hard | 40000 | all |  |
| 38 | 15 | 0 0 | hard easy | 40000 | all |  |
| 39 | 5 | 1 2 | hard hard | 40000 | all |  |
| 40 | 15 | 2 1 | hard easy | 40000 | all |  |
| 41 | 3 | 2 1 | easy medium | 9000 | all |  |
| 42 | 3 | 1 0 | easy medium | 9000 | all |  |
| 43 | 0 | 0 0 | hard medium | 9000 | all |  |
| 44 | 17 | 0 2 0 1 | easy easy easy easy | 9000 | all |  |
| 45 | 18 | 0 0 0 | hard easy medium | 9000 | all |  |
| 46 | 2 | 2 1 0 | medium medium medium | 9000 | all |  |
| 47 | 7 | 0 2 2 1 | hard easy medium hard | 9000 | all |  |
| 48 | 8 | 2 0 | hard hard | 9000 | all |  |
| 49 | 22 | 0 1 | hard medium | 9000 | all |  |
| 50 | 7 | 1 0 0 | medium medium medium | 9000 | all |  |
| 51 | 1 | 1 2 0 1 | hard easy medium hard | 9000 | all |  |
| 52 | 21 | 0 2 1 0 1 2 | medium easy hard medium easy hard | 9000 | all |  |
| 53 | 3 | 1 1 | easy hard | 9000 | all |  |
| 54 | 10 | 1 0 0 2 | easy hard medium easy | 9000 | all |  |
| 55 | 13 | 1 1 | easy medium | 9000 | all |  |
| 56 | 13 | 1 1 | medium hard | 9000 | all |  |
| 57 | 7 | 1 0 | hard medium | 9000 | all |  |
| 58 | 17 | 0 1 0 2 | medium medium medium medium | 9000 | all |  |
| 59 | 14 | 2 2 | easy medium | 9000 | all |  |
| 60 | 21 | 2 2 2 1 1 | medium hard easy medium hard | 9000 | all |  |
| 61 | 22 | 1 1 | medium hard | 9000 | all |  |
| 62 | 1 | 0 2 0 | hard medium easy | 9000 | all |  |
| 63 | 22 | 1 2 | easy medium | 9000 | all |  |
| 64 | 7 | 1 1 2 2 | medium medium medium medium | 9000 | all |  |
| 65 | 11 | 2 2 | easy hard | 9000 | all |  |
| 66 | 14 | 1 2 | easy medium | 9000 | all |  |
| 67 | 20 | 0 2 | medium hard | 9000 | all |  |
| 68 | 18 | 0 1 | hard hard | 9000 | all |  |
| 69 | 18 | 1 2 0 | easy easy easy | 9000 | all |  |
| 70 | 18 | 0 2 0 | easy easy easy | 9000 | all |  |
| 71 | 9 | 1 1 2 2 | medium easy hard medium | 9000 | all |  |
| 72 | 13 | 1 1 | medium easy | 9000 | all |  |
| 73 | 22 | 0 0 | hard medium | 9000 | all |  |
| 74 | 4 | 2 2 | medium easy | 9000 | all |  |
| 75 | 6 | 0 2 1 0 0 1 0 1 | easy medium hard easy medium hard easy medium | 9000 | all |  |
| 76 | 22 | 1 1 | medium medium | 9000 | all |  |
| 77 | 13 | 1 1 | hard hard | 9000 | all |  |
| 78 | 3 | 2 2 | easy hard | 9000 | all |  |
| 79 | 5 | 1 2 | easy hard | 9000 | all |  |
| 80 | 2 | 1 0 | medium hard | 9000 | all |  |
| 81 | 16 | 2 2 | medium hard | 9000 | all |  |
| 82 | 5 | 0 1 | medium medium | 9000 | all |  |
| 83 | 18 | 2 0 0 1 | medium easy hard medium | 9000 | all |  |
| 84 | 1 | 2 1 | hard hard | 9000 | all |  |
| 85 | 1 | 2 0 2 | medium hard easy | 9000 | all |  |
| 86 | 22 | 0 0 | easy medium | 9000 | all |  |
| 87 | 0 | 0 0 | hard medium | 9000 | all |  |
| 88 | 3 | 1 1 | medium medium | 9000 | all |  |
| 89 | 9 | 2 1 | medium medium | 9000 | all |  |
| 90 | 7 | 1 1 2 1 | easy medium hard easy | 9000 | all |  |
| 91 | 2 | 2 0 0 | medium easy hard | 9000 | all |  |
| 92 | 22 | 0 2 | medium medium | 9000 | all |  |
| 93 | 7 | 1 0 0 | medium hard easy | 9000 | all |  |
| 94 | 17 | 0 2 0 2 | medium easy hard medium | 9000 | all |  |
| 95 | 5 | 0 0 | hard easy | 9000 | all |  |
| 96 | 19 | 2 0 2 1 0 1 2 1 | easy easy easy easy easy easy easy easy | 9000 | all |  |
| 97 | 0 | 1 2 | hard hard | 9000 | all |  |
| 98 | 6 | 0 0 0 2 | medium hard easy medium | 9000 | all |  |
| 99 | 6 | 0 0 0 2 1 | hard easy medium hard easy | 9000 | all |  |
| 100 | 17 | 1 2 0 | easy easy easy | 9000 | all |  |
| 101 | 18 | 2 0 2 0 | medium hard easy medium | 9000 | all |  |
| 102 | 3 | 0 2 | medium easy | 9000 | all |  |
| 103 | 16 | 0 0 0 1 | hard easy medium hard | 9000 | all |  |
| 104 | 2 | 1 1 0 | medium easy hard | 9000 | all |  |
| 105 | 12 | 1 0 | hard hard | 9000 | all |  |
| 106 | 14 | 1 0 | easy medium | 9000 | all |  |
| 107 | 15 | 2 2 | medium easy | 9000 | all |  |
| 108 | 21 | 2 2 0 | hard medium easy | 9000 | all |  |
| 109 | 6 | 2 2 2 1 2 2 2 | easy easy easy easy easy easy easy | 9000 | all |  |
| 110 | 7 | 2 1 | easy easy | 9000 | all |  |
| 111 | 22 | 2 1 | medium medium | 9000 | all |  |
| 112 | 0 | 1 1 | easy easy | 9000 | all |  |
| 113 | 2 | 2 2 | hard hard | 9000 | all |  |
| 114 | 6 | 1 2 0 1 0 0 | hard medium easy hard medium easy | 9000 | all |  |
| 115 | 17 | 0 0 1 2 | easy hard medium easy | 9000 | all |  |
| 116 | 2 | 0 0 2 1 | easy easy easy easy | 9000 | all |  |
| 117 | 2 | 0 0 2 | easy easy easy | 9000 | all |  |
| 118 | 9 | 0 1 2 0 | hard easy medium hard | 9000 | all |  |
| 119 | 15 | 2 1 | hard medium | 9000 | all |  |
