# Command & Conquer Generals in TypeScript

The engine of Command & Conquer Generals and Zero Hour (2003), translated into TypeScript from the C++ that Electronic Arts published, to run in a browser.

## How closely it plays

Computer players fight whole battles in the original C++ and in this port, and the state of the whole game is compared bit by bit as they go. [All battles](docs/battles.md).

<!-- node judge/battles.ts <results> --table writes from here -->
| Battles | Number | The same to the end | Frames | Frames before a first difference |
| --- | ---: | ---: | ---: | ---: |
| Every side against every other, two players | 78 | 78 | 702,000 | 100 % |
| Every map, as many players as it holds | 64 | 64 | 576,000 | 100 % |
| To the end of the battle, two players | 10 | 10 | 400,000 | 100 % |
| **All** | 152 | 152 | 1,678,000 | 100 % |
<!-- to here -->

The first game, Generals, is played by the same engine with its own files and rules. [All its battles](docs/battles-generals.md).

<!-- node judge/battles.ts <results> --generals --table writes from here -->
<!-- to here -->

## About

It is not made or supported by Electronic Arts. The C++ is under the GPL v3 with additional terms (`LICENSE.md`), and so is this. The game's data is not in this repository. You need a copy of your own.
For browsers without Arial, Times New Roman and Courier New the page brings Arimo, Tinos and Cousine, which have the same widths (SIL Open Font License).
The films are decoded after FFmpeg's Bink decoder (LGPL 2.1 or later, named in `src/formats/bink.ts`).
