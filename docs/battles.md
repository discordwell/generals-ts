# Battles against the original

Written by `node judge/battles.ts <results> --table`. Computer players fight in the reference (`tools/original`) and in the engine in TypeScript. The random numbers are compared in every frame, and in every
thirtieth the state of all objects, players, teams and scripts. A battle counts as the same up to the first frame in which one bit differs. `node judge/battles.ts` plays any of them again by its number.

Maps are numbered in the order of their names, sides in the order of the game's rules: 0 USA, 1 China, 2 GLA, 3 to 5 the generals of the USA, 6 to 8 those of China, 9 to 11 those of the GLA.
"The cause as one frame shows it" is the first random number or field that differs in the first frame that differs. What led to it can lie elsewhere.

## First differences

None.

## All battles

| Battle | Map | Sides | Strength | Frames | The same | First difference |
| ---: | ---: | --- | --- | ---: | ---: | --- |
| 0 | 0 | 0 0 | easy easy | 9000 | all |  |
| 1 | 2 | 0 1 | medium easy | 9000 | all |  |
| 2 | 4 | 0 2 | hard easy | 9000 | all |  |
| 3 | 5 | 0 3 | easy medium | 9000 | all |  |
| 4 | 11 | 0 4 | medium medium | 9000 | all |  |
| 5 | 14 | 0 5 | hard medium | 9000 | all |  |
| 6 | 18 | 0 6 | easy hard | 9000 | all |  |
| 7 | 20 | 0 7 | medium hard | 9000 | all |  |
| 8 | 22 | 0 8 | hard hard | 9000 | all |  |
| 9 | 27 | 0 9 | easy easy | 9000 | all |  |
| 10 | 31 | 0 10 | medium easy | 9000 | all |  |
| 11 | 32 | 0 11 | hard easy | 9000 | all |  |
| 12 | 38 | 1 1 | easy medium | 9000 | all |  |
| 13 | 43 | 1 2 | medium medium | 9000 | all |  |
| 14 | 44 | 1 3 | hard medium | 9000 | all |  |
| 15 | 45 | 1 4 | easy hard | 9000 | all |  |
| 16 | 46 | 1 5 | medium hard | 9000 | all |  |
| 17 | 47 | 1 6 | hard hard | 9000 | all |  |
| 18 | 50 | 1 7 | easy easy | 9000 | all |  |
| 19 | 53 | 1 8 | medium easy | 9000 | all |  |
| 20 | 60 | 1 9 | hard easy | 9000 | all |  |
| 21 | 62 | 1 10 | easy medium | 9000 | all |  |
| 22 | 63 | 1 11 | medium medium | 9000 | all |  |
| 23 | 0 | 2 2 | hard medium | 9000 | all |  |
| 24 | 2 | 2 3 | easy hard | 9000 | all |  |
| 25 | 4 | 2 4 | medium hard | 9000 | all |  |
| 26 | 5 | 2 5 | hard hard | 9000 | all |  |
| 27 | 11 | 2 6 | easy easy | 9000 | all |  |
| 28 | 14 | 2 7 | medium easy | 9000 | all |  |
| 29 | 18 | 2 8 | hard easy | 9000 | all |  |
| 30 | 20 | 2 9 | easy medium | 9000 | all |  |
| 31 | 22 | 2 10 | medium medium | 9000 | all |  |
| 32 | 27 | 2 11 | hard medium | 9000 | all |  |
| 33 | 31 | 3 3 | easy hard | 9000 | all |  |
| 34 | 32 | 3 4 | medium hard | 9000 | all |  |
| 35 | 38 | 3 5 | hard hard | 9000 | all |  |
| 36 | 43 | 3 6 | easy easy | 9000 | all |  |
| 37 | 44 | 3 7 | medium easy | 9000 | all |  |
| 38 | 45 | 3 8 | hard easy | 9000 | all |  |
| 39 | 46 | 3 9 | easy medium | 9000 | all |  |
| 40 | 47 | 3 10 | medium medium | 9000 | all |  |
| 41 | 50 | 3 11 | hard medium | 9000 | all |  |
| 42 | 53 | 4 4 | easy hard | 9000 | all |  |
| 43 | 60 | 4 5 | medium hard | 9000 | all |  |
| 44 | 62 | 4 6 | hard hard | 9000 | all |  |
| 45 | 63 | 4 7 | easy easy | 9000 | all |  |
| 46 | 0 | 4 8 | medium easy | 9000 | all |  |
| 47 | 2 | 4 9 | hard easy | 9000 | all |  |
| 48 | 4 | 4 10 | easy medium | 9000 | all |  |
| 49 | 5 | 4 11 | medium medium | 9000 | all |  |
| 50 | 11 | 5 5 | hard medium | 9000 | all |  |
| 51 | 14 | 5 6 | easy hard | 9000 | all |  |
| 52 | 18 | 5 7 | medium hard | 9000 | all |  |
| 53 | 20 | 5 8 | hard hard | 9000 | all |  |
| 54 | 22 | 5 9 | easy easy | 9000 | all |  |
| 55 | 27 | 5 10 | medium easy | 9000 | all |  |
| 56 | 31 | 5 11 | hard easy | 9000 | all |  |
| 57 | 32 | 6 6 | easy medium | 9000 | all |  |
| 58 | 38 | 6 7 | medium medium | 9000 | all |  |
| 59 | 43 | 6 8 | hard medium | 9000 | all |  |
| 60 | 44 | 6 9 | easy hard | 9000 | all |  |
| 61 | 45 | 6 10 | medium hard | 9000 | all |  |
| 62 | 46 | 6 11 | hard hard | 9000 | all |  |
| 63 | 47 | 7 7 | easy easy | 9000 | all |  |
| 64 | 50 | 7 8 | medium easy | 9000 | all |  |
| 65 | 53 | 7 9 | hard easy | 9000 | all |  |
| 66 | 60 | 7 10 | easy medium | 9000 | all |  |
| 67 | 62 | 7 11 | medium medium | 9000 | all |  |
| 68 | 63 | 8 8 | hard medium | 9000 | all |  |
| 69 | 0 | 8 9 | easy hard | 9000 | all |  |
| 70 | 2 | 8 10 | medium hard | 9000 | all |  |
| 71 | 4 | 8 11 | hard hard | 9000 | all |  |
| 72 | 5 | 9 9 | easy easy | 9000 | all |  |
| 73 | 11 | 9 10 | medium easy | 9000 | all |  |
| 74 | 14 | 9 11 | hard easy | 9000 | all |  |
| 75 | 18 | 10 10 | easy medium | 9000 | all |  |
| 76 | 20 | 10 11 | medium medium | 9000 | all |  |
| 77 | 22 | 11 11 | hard medium | 9000 | all |  |
| 78 | 0 | 6 11 | easy medium | 9000 | all |  |
| 79 | 1 | 7 0 5 10 3 8 | medium hard easy medium hard easy | 9000 | all |  |
| 80 | 2 | 8 1 | hard easy | 9000 | all |  |
| 81 | 3 | 9 2 7 0 | easy medium hard easy | 9000 | all |  |
| 82 | 4 | 10 3 | medium hard | 9000 | all |  |
| 83 | 5 | 11 4 | hard easy | 9000 | all |  |
| 84 | 6 | 0 5 10 | easy medium hard | 9000 | all |  |
| 85 | 7 | 1 6 11 4 | medium hard easy medium | 9000 | all |  |
| 86 | 8 | 2 7 0 5 | hard easy medium hard | 9000 | all |  |
| 87 | 9 | 3 8 1 6 11 4 9 2 | easy medium hard easy medium hard easy medium | 9000 | all |  |
| 88 | 10 | 4 9 2 7 0 5 | medium hard easy medium hard easy | 9000 | all |  |
| 89 | 11 | 5 10 | hard easy | 9000 | all |  |
| 90 | 12 | 6 11 4 9 2 7 0 5 | easy medium hard easy medium hard easy medium | 9000 | all |  |
| 91 | 13 | 7 0 5 10 | medium hard easy medium | 9000 | all |  |
| 92 | 14 | 8 1 | hard easy | 9000 | all |  |
| 93 | 15 | 9 2 7 0 | easy medium hard easy | 9000 | all |  |
| 94 | 16 | 10 3 8 1 | medium hard easy medium | 9000 | all |  |
| 95 | 17 | 11 4 9 2 | hard easy medium hard | 9000 | all |  |
| 96 | 18 | 0 5 | easy medium | 9000 | all |  |
| 97 | 19 | 1 6 11 | medium hard easy | 9000 | all |  |
| 98 | 20 | 2 7 | hard easy | 9000 | all |  |
| 99 | 21 | 3 8 1 6 | easy medium hard easy | 9000 | all |  |
| 100 | 22 | 4 9 | medium hard | 9000 | all |  |
| 101 | 23 | 5 10 3 8 1 6 11 4 | hard easy medium hard easy medium hard easy | 9000 | all |  |
| 102 | 24 | 6 11 4 9 2 7 | easy medium hard easy medium hard | 9000 | all |  |
| 103 | 25 | 7 0 5 10 | medium hard easy medium | 9000 | all |  |
| 104 | 26 | 8 1 6 11 4 9 | hard easy medium hard easy medium | 9000 | all |  |
| 105 | 27 | 9 2 | easy medium | 9000 | all |  |
| 106 | 28 | 10 3 8 1 | medium hard easy medium | 9000 | all |  |
| 107 | 29 | 11 4 9 2 7 0 | hard easy medium hard easy medium | 9000 | all |  |
| 108 | 30 | 0 5 10 3 8 1 6 11 | easy medium hard easy medium hard easy medium | 9000 | all |  |
| 109 | 31 | 1 6 | medium hard | 9000 | all |  |
| 110 | 32 | 2 7 | hard easy | 9000 | all |  |
| 111 | 33 | 3 8 1 6 | easy medium hard easy | 9000 | all |  |
| 112 | 34 | 4 9 2 7 | medium hard easy medium | 9000 | all |  |
| 113 | 35 | 5 10 3 8 | hard easy medium hard | 9000 | all |  |
| 114 | 36 | 6 11 4 9 2 | easy medium hard easy medium | 9000 | all |  |
| 115 | 37 | 7 0 5 10 | medium hard easy medium | 9000 | all |  |
| 116 | 38 | 8 1 | hard easy | 9000 | all |  |
| 117 | 39 | 9 2 7 0 | easy medium hard easy | 9000 | all |  |
| 118 | 40 | 10 3 8 1 6 11 | medium hard easy medium hard easy | 9000 | all |  |
| 119 | 41 | 11 4 9 2 | hard easy medium hard | 9000 | all |  |
| 120 | 42 | 0 5 10 3 | easy medium hard easy | 9000 | all |  |
| 121 | 43 | 1 6 | medium hard | 9000 | all |  |
| 122 | 44 | 2 7 | hard easy | 9000 | all |  |
| 123 | 45 | 3 8 | easy medium | 9000 | all |  |
| 124 | 46 | 4 9 | medium hard | 9000 | all |  |
| 125 | 47 | 5 10 | hard easy | 9000 | all |  |
| 126 | 48 | 6 11 4 9 2 7 | easy medium hard easy medium hard | 9000 | all |  |
| 127 | 49 | 7 0 5 10 | medium hard easy medium | 9000 | all |  |
| 128 | 50 | 8 1 | hard easy | 9000 | all |  |
| 129 | 51 | 9 2 7 0 | easy medium hard easy | 9000 | all |  |
| 130 | 52 | 10 3 8 1 | medium hard easy medium | 9000 | all |  |
| 131 | 53 | 11 4 | hard easy | 9000 | all |  |
| 132 | 54 | 0 5 10 3 | easy medium hard easy | 9000 | all |  |
| 133 | 55 | 1 6 11 4 | medium hard easy medium | 9000 | all |  |
| 134 | 56 | 2 7 0 5 | hard easy medium hard | 9000 | all |  |
| 135 | 57 | 3 8 1 6 | easy medium hard easy | 9000 | all |  |
| 136 | 58 | 4 9 2 7 0 5 10 3 | medium hard easy medium hard easy medium hard | 9000 | all |  |
| 137 | 59 | 5 10 3 8 | hard easy medium hard | 9000 | all |  |
| 138 | 60 | 6 11 | easy medium | 9000 | all |  |
| 139 | 61 | 7 0 5 10 3 8 1 6 | medium hard easy medium hard easy medium hard | 9000 | all |  |
| 140 | 62 | 8 1 | hard easy | 9000 | all |  |
| 141 | 63 | 9 2 | easy medium | 9000 | all |  |
| 142 | 4 | 0 3 | hard hard | 40000 | all |  |
| 143 | 20 | 1 8 | hard easy | 40000 | all |  |
| 144 | 38 | 2 1 | hard hard | 40000 | all |  |
| 145 | 47 | 3 6 | hard easy | 40000 | all |  |
| 146 | 63 | 4 11 | hard hard | 40000 | all |  |
| 147 | 11 | 5 4 | hard easy | 40000 | all |  |
| 148 | 27 | 6 9 | hard hard | 40000 | all |  |
| 149 | 44 | 7 2 | hard easy | 40000 | all |  |
| 150 | 53 | 8 7 | hard hard | 40000 | all |  |
| 151 | 2 | 9 0 | hard easy | 40000 | all |  |
| 152 | 18 | 10 5 | hard hard | 40000 | all |  |
| 153 | 32 | 11 10 | hard easy | 40000 | all |  |
| 154 | 29 | 8 0 0 0 | easy hard medium easy | 9000 | all |  |
| 155 | 42 | 3 2 | hard hard | 9000 | all |  |
| 156 | 28 | 9 0 | medium easy | 9000 | all |  |
| 157 | 44 | 2 4 | easy easy | 9000 | all |  |
| 158 | 6 | 3 10 | hard hard | 9000 | all |  |
| 159 | 20 | 9 9 | easy hard | 9000 | all |  |
| 160 | 55 | 8 3 3 8 | easy hard medium easy | 9000 | all |  |
| 161 | 61 | 3 0 | hard easy | 9000 | all |  |
| 162 | 2 | 10 3 | easy hard | 9000 | all |  |
| 163 | 7 | 1 5 | easy easy | 9000 | all |  |
| 164 | 58 | 5 2 6 7 11 4 7 9 | hard medium easy hard medium easy hard medium | 9000 | all |  |
| 165 | 23 | 7 7 9 2 5 8 11 | easy hard medium easy hard medium easy | 9000 | all |  |
| 166 | 62 | 9 9 | easy medium | 9000 | all |  |
| 167 | 24 | 3 0 11 7 | easy hard medium easy | 9000 | all |  |
| 168 | 0 | 5 4 | hard easy | 9000 | all |  |
| 169 | 54 | 4 11 | easy hard | 9000 | all |  |
| 170 | 20 | 11 9 | easy medium | 9000 | all |  |
| 171 | 36 | 3 7 10 11 | hard medium easy hard | 9000 | all |  |
| 172 | 31 | 1 4 | hard medium | 9000 | all |  |
| 173 | 55 | 1 4 2 2 | easy medium hard easy | 9000 | all |  |
| 174 | 63 | 9 3 | easy medium | 9000 | all |  |
| 175 | 2 | 6 10 | easy easy | 9000 | all |  |
| 176 | 56 | 7 3 5 4 | easy hard medium easy | 9000 | all |  |
| 177 | 22 | 5 0 | medium easy | 9000 | all |  |
| 178 | 15 | 1 7 | hard hard | 9000 | all |  |
| 179 | 15 | 6 7 3 0 | medium medium medium medium | 9000 | all |  |
| 180 | 4 | 8 8 | easy easy | 9000 | all |  |
| 181 | 60 | 9 8 | hard medium | 9000 | all |  |
| 182 | 12 | 8 0 1 4 5 8 8 | hard easy medium hard easy medium hard | 9000 | all |  |
| 183 | 14 | 2 3 | medium easy | 9000 | all |  |
| 184 | 44 | 6 0 | easy easy | 9000 | all |  |
| 185 | 46 | 2 6 | easy easy | 9000 | all |  |
