# Command & Conquer Generals in TypeScript

The engine of Command & Conquer Generals and of its expansion Zero Hour (2003), translated into TypeScript from the C++ that Electronic Arts published in 2025.
It runs in a browser and plays both games from the files of your own copy: campaigns, Generals Challenge, skirmishes against the computer, saved games and recordings, with sound and films.

This is the program only. No picture, sound, text or map of the game is in this repository, and none is accepted. Without a copy of the game there is nothing to play.

## Play

You need

- Zero Hour and Generals for Windows, installed. The page only reads their folder.
- [Node](https://nodejs.org) 24 or later and [pnpm](https://pnpm.io).
- Chrome, Edge or Firefox from 2024 or later. Safari should work from macOS 14 and iOS 17 on, before that it has no WebGL 2 in a worker. Only the WebKit of Playwright on a Mac has been tried, not Safari itself.

```
pnpm install
pnpm start
```

Then open http://localhost:8000/, choose the folder of Zero Hour (Generals may lie inside it or beside it) and press Play. Escape skips a film.

Saved games, recordings and options are kept by the browser, for this page. The start page lists them, copies them to your disk and takes them back, as it takes maps of your own. Nothing is sent anywhere.

`pnpm build` writes the page into `dist/`. Any web server can hand it out; it needs no program on the server.

Not here: games over a network or the internet, and the map editor. What a player of today may miss in the original (a wider view, more pictures a second, a few keys) is in the page's settings, and each of them can be switched back.

## How closely it plays

Computer players fight whole battles in the original C++ and in this port. The random numbers of every frame are compared, and in every thirtieth frame the state of the whole game, bit by bit.

<!-- node judge/battles.ts <results> --table writes from here -->
| Battles | Number | The same to the end | Frames | Frames before a first difference |
| --- | ---: | ---: | ---: | ---: |
| Every side against every other, two players | 78 | 78 | 702,000 | 100 % |
| Every map, as many players as it holds | 64 | 64 | 576,000 | 100 % |
| To the end of the battle, two players | 12 | 12 | 480,000 | 100 % |
| Any mixture, two to eight players, also with more or less money | 32 | 32 | 288,000 | 100 % |
| **All** | 186 | 186 | 2,046,000 | 100 % |

[Each battle](docs/battles.md)
<!-- to here -->

The first game, Generals, is played by the same engine with its own files and rules.

<!-- node judge/battles.ts <results> --generals --table writes from here -->
| Battles | Number | The same to the end | Frames | Frames before a first difference |
| --- | ---: | ---: | ---: | ---: |
| Every side against every other, two players | 6 | 6 | 54,000 | 100 % |
| Every map, as many players as it holds | 23 | 23 | 207,000 | 100 % |
| To the end of the battle, two players | 12 | 12 | 480,000 | 100 % |
| Any mixture, two to eight players, also with more or less money | 79 | 79 | 711,000 | 100 % |
| **All** | 120 | 120 | 1,452,000 | 100 % |

[Each battle](docs/battles-generals.md)
<!-- to here -->

## How it is measured

The rules of the game live in floating-point numbers: one number rounded otherwise, and the battle goes another way. So nothing is judged by eye that can be compared by a program.

- **The simulation.** The original C++ is built for Linux with a few patches ([tools/original](tools/original/README.md)). It and the port play the same battle, mission or recording, and both write down the state of all objects. `judge/port.ts` plays, `judge/compare.ts` names the first frame, object and field that differ. `judge/battles.ts` does it for many battles and writes the table above. `judge/orders.ts` invents people who give orders, for all that computer players never do.
- **The picture.** `judge/pictures.ts` has both draw the same frame with the same camera and compares the pictures.
- **The sound.** `judge/sound.ts` and `judge/compare-sound.ts` compare what both ask of the sound library.
- **The rest.** Each other program in `judge/` compares one part with the C++ that it was translated from: numbers, texts, models, pictures, INI files.
- **Rounding.** `tools/rounding.ts` asks the C++ compiler for the type of each operation and names every place where the translation rounds otherwise.

These programs need the C++ and most of them a copy of the game. The heads of the files say how to start them.

## Work on it

| | |
|---|---|
| `pnpm start` | builds the page and serves it on this machine, anew at each load |
| `pnpm build` | writes `dist/` |
| `pnpm check` | checks the types |
| `pnpm test` | runs the tests. Those in `test/browser` need `pnpm exec playwright install chromium firefox webkit` once |
| `node tools/play.ts FOLDER --map NAME` | plays the page in a browser without a window, for tests |
| `node judge/port.ts FOLDER recording.rep` | plays a recording without a screen |

Begin with [docs/map.md](docs/map.md): the folders, how a frame runs, and where to start reading. [docs/translating.md](docs/translating.md) says how C++ becomes TypeScript here, and [docs/order.md](docs/order.md) what is settled where the C++ leaves an order open.

## Licence

This is a changed version of the program that Electronic Arts published at [electronicarts/CnC_Generals_Zero_Hour](https://github.com/electronicarts/CnC_Generals_Zero_Hour). Electronic Arts did not make it and does not support it.
The C++ is under the GPL v3 with additional terms ([LICENSE.md](LICENSE.md)), and so is this. It comes without warranty.

- Repairs of crashes and the comparison build come from [GeneralsX](https://github.com/fbraz3/GeneralsX) and TheSuperHackers, under the same licence.
- The sines, powers and logarithms follow [GameMath](https://github.com/TheSuperHackers/GameMath), after FreeBSD and Sun's FDLIBM (`src/engine/gamemath.ts`).
- The films are decoded after FFmpeg's Bink decoder (LGPL 2.1 or later, `src/formats/bink.ts`).
- Where a browser lacks Arial, Times New Roman or Courier New, the page brings Arimo, Tinos and Cousine, which have the same widths (SIL Open Font License).
