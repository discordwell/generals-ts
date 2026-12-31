# generals-ts

This is a changed version of the program that Electronic Arts published, translated to TypeScript, and not made, supported or endorsed by Electronic Arts; Command & Conquer and Generals are trademarks of Electronic Arts, named here only to say which game it is for.

1. Install Zero Hour with Generals, [Node](https://nodejs.org) 24 and [pnpm](https://pnpm.io).
2. In this folder: `pnpm install`, then `pnpm start`.
3. Open http://localhost:8000/ in Chrome, Edge or Firefox.
4. Choose your game folder.
5. Play.

## Playing against others

One of you hosts:

1. Get [this ZIP](https://github.com/discordwell/generals-ts/archive/refs/heads/download.zip) and unpack it.
2. Windows: double-click `host.cmd`. macOS and Linux: `sh host.sh` in that folder.
3. A window shows the link for the others, and your browser opens the room: choose your game folder, Join.
4. Does somebody live elsewhere? Press R or T in the window first, then the link is good for everybody.
5. Q ends it. The recordings of all games lie in the folder `recordings`.

[What the keys do, and tournaments](docs/hosting.md).

## What it is

The engine of Command & Conquer Generals and of its expansion Zero Hour (2003), from the C++ of 2025. It runs in a browser and plays both games from the files of your own copy: campaigns, Generals Challenge, skirmishes against the computer, saved games and recordings, with sound and films.
Not here: the map editor.

This is the program only. No picture, sound, text or map of the game is in this repository, and none is accepted. Without a copy of the game there is nothing to play.

## Playing

- **Folder.** Generals may lie inside the folder of Zero Hour or beside it, or be chosen by itself. The page only reads, and sends none of the files anywhere.
- **Browsers.** From 2024 or later. Safari should work from macOS 14 and iOS 17 on, before that it has no WebGL 2 in a worker. Only the WebKit of Playwright on a Mac has been tried, not Safari itself.
- **Large battles.** Skirmishes and games against others have rules for thousands of units; without the tick at "Large battles" they have the original's, which missions always have. [docs/large-battles.md](docs/large-battles.md)
- **Pro rules.** What players agree on, such as no superweapons, is a choice beside the menu of a skirmish or a room, and nobody can get around it. [docs/pro-rules.md](docs/pro-rules.md)
- **Large maps.** Seven of our own, with room for 16, 32 and 64, stand among the maps of the game. Eight play on them today. [docs/maps.md](docs/maps.md) shows how to make one.
- **Against others.** Orders, names and chat go through the machine of whoever hosts, and a map of the host's own. `pnpm start` has rooms for windows on the same machine: MULTIPLAYER, NETWORK, and open the link. [docs/relay.md](docs/relay.md) says how to run a relay all year.
- **Mods.** Put the `.big` files of the mod into the folder of Zero Hour beside the game's own, and load the page anew. Where two archives hold the same file the one whose name comes first counts, as in the original, so the names of many mods begin with `!`.
- **Saves.** The browser keeps saved games, recordings, medals and options, for this page alone. A private window forgets them when it closes, and Safari after seven days on which you use it but not this page. "Saves" on the start page copies them to your disk and adds them again, and maps of your own too. Maps for one player then stand under Custom Mission.
- **Settings.** What a player of today may miss in the original: a wider view, more pictures a second, a few keys. "Original" switches all of it back. The camera height "High" lets a wide screen show as much from top to bottom as one of 4:3, "Highest" is half as high again. While you play, the settings are in the corner as long as the game's Escape menu is open.

`pnpm build` writes the page into `dist/`. Any web server can hand it out, at any path; it needs no program on the server. The page links to the source that it was built from, as the licence asks:
if you hand out a version that you have changed, publish its source and put that address into `repository` in `package.json` first.

### When something is wrong

Press F10 in the game (on a Mac fn and F10). One file is saved on your disk with which the game can be played again up to that moment, and nothing is sent anywhere.
Then [open an issue](https://github.com/discordwell/generals-ts/issues) and say in words:

- the commit, which stands in the address behind "Source" at the foot of the start page (`git rev-parse HEAD` says it too);
- the map, the sides, and the frame, which stands in the name of the file;
- what you did, what happened, and what the original does;
- the browser with its version, and the system.

**Do not attach the file or pictures of the game.** The file holds a picture and texts of the game, the map if it is one of your own, and what the browser tells of your computer, and an issue is public. Keep it: somebody may ask you what is in it.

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

[Each battle](docs/battles.md). The missions and challenges are held against the original in the same way: [each mission](docs/missions.md).
<!-- to here -->

The first game, Generals, is played by the same engine with its own files and rules. [Its missions](docs/missions-generals.md) are compared in the same way, with and without somebody who gives orders.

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

Begin with [docs/map.md](docs/map.md): the folders, how a frame runs, and where to start reading. [docs/translating.md](docs/translating.md) says how C++ becomes TypeScript here, and [docs/order.md](docs/order.md) what is settled where the C++ leaves an order open. A second engine with the same rules, written in Rust for battles of thousands, is being built in `rust/`: [docs/rust.md](docs/rust.md).

## Licence

This is a changed version of the program that Electronic Arts published at [electronicarts/CnC_Generals_Zero_Hour](https://github.com/electronicarts/CnC_Generals_Zero_Hour): translated and changed since 30 December 2026, and the history of this repository has the date of each change.
The C++ is under the GPL v3 with additional terms ([LICENSE.md](LICENSE.md)), and so is this. It comes without warranty. What stems from others, and their licences, is in [NOTICES.md](NOTICES.md):

- Repairs of crashes and the comparison build come from [GeneralsX](https://github.com/fbraz3/GeneralsX) and TheSuperHackers, under the same licence.
- The sines, powers and logarithms follow [GameMath](https://github.com/TheSuperHackers/GameMath), after FreeBSD and Sun's FDLIBM.
- The films are decoded after FFmpeg's Bink decoder (LGPL 2.1 or later).
- Where a browser lacks Arial, Times New Roman or Courier New, the page brings Arimo, Tinos and Cousine, which have the same widths (SIL Open Font License).
