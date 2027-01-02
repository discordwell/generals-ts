# How the code works

Generals Unlimited has the rules of the game twice. **People play those in `rust/`** ([rust.md](rust.md)): how units move, fight, think and earn is changed there. Those in `src/engine` are a fallback for browsers that cannot take the Rust engine, and finished ([two-engines.md](two-engines.md)). Everything else in `src` everybody plays with, under both: the page, and in `src/engine` too the windows, the control bar, the camera, the sound and the picture of the units.

Both are the C++ of the game, with its names of classes, functions and fields: `Weapon.cpp` is `rust/weapons/src/weapon.rs`, and `ControlBar.cpp` is `src/engine/controlbar.ts`. Whoever knows the original finds everything at once, and a comment in the original's words is the original's.
What the original asked of Windows, DirectX and its libraries is asked here through a few small files, and the browser answers.

## Folders

| Folder | What is in it |
|---|---|
| `src` | The page, and the windows, control bar and sound of the game, in TypeScript, with the older engine |
| `rust` | The engine that everybody plays, made for battles of thousands, and what draws the world: [rust.md](rust.md) |
| `maps` | Maps of our own, as the game reads them, and in `maps/plans` what they are made from: [maps.md](maps.md) |
| `tools` | Programs for whoever works on it: build the page, play it without a screen, host it, make maps, write generated files |
| `judge` | Programs that compare it with the original C++: [compared.md](compared.md) |
| `test` | Tests for what no comparison with the original can see |
| `docs` | These pages |

The parts of `src` and `tools`:

| Folder | What is in it |
|---|---|
| `src/engine` | The client, which everybody plays with: windows, control bar, camera, and what is seen and heard of each thing. And the rules of the fallback: `node tools/fallback.ts --list` names them, and where in `rust/` each is played. It knows no browser and no Node |
| `src/formats` | The formats of its files: archives (`big.ts`), models (`w3d.ts`), textures (`dds.ts`, `tga.ts`), texts (`csf.ts`), films (`bink.ts`), compression, sound, and maps (`map.ts`), which it also writes: whatever is not changed stays the same to the byte |
| `src/net` | Games against each other: the player's line, the relay's rooms and the list of the open ones, without Node and without a browser ([multiplayer.md](multiplayer.md)) |
| `src/seen` | What a host tells a player who is sent only what he can see ([seen-only.md](seen-only.md)), for rooms whose matches a machine plays ([hosted.md](hosted.md)) |
| `src/browser` | What stands in for Windows: Direct3D 8 on WebGL 2, sound, films, fonts, mouse, keyboard, files |
| `src/editor` | What the editor knows of maps and missions, without the page: the map as plain data with undo, ground and strokes, sentences, patterns, what is missing, what differs from a map of the game ([editor.md](editor.md)). Its page is `src/browser/page/edit` |
| `src/packs` | Packs: what their files say, and what becomes of it ([packs-inside.md](packs-inside.md), [campaigns.md](campaigns.md)) |
| `src/browser/page` | The page: choosing the folders, starting the engine, the page's own settings, the file for a fault that a player hands over |
| `src/rust` | Starts what is written in Rust, in the page |
| `tools/host` | The program that a player downloads to host an evening ([hosting.md](hosting.md)) |
| `tools/relay` | The rooms for everybody, all year ([relay.md](relay.md)) |
| `tools/side` | Our side of an evening for many: what makes its four machines ready, looks after them, and breaks them for a trial ([evening.md](evening.md)) |
| `tools/maps` | What the plans of maps are made with |
| `tools/original` | The patches with which the C++ is built for a comparison |

A few files are written by a program and not by hand; their first lines say by which: `enums.ts`, `constants.ts`, `gamemath.ts`, `d3d8types.ts` and `src/formats/w3d_file.ts`.

## Working on it

With [Node](https://nodejs.org) 24 and [pnpm](https://pnpm.io), and `pnpm install` once:

| | |
|---|---|
| `pnpm start` | builds the page and serves it on this machine, anew at each load |
| `pnpm build` | writes `dist/` |
| `pnpm check` | checks the types, and asks for a reason where a rule of the fallback was changed |
| `pnpm test` | runs the tests. Those in `test/browser` need `pnpm exec playwright install chromium firefox webkit` once |
| `node tools/play.ts FOLDER --map NAME` | plays the page in a browser without a window, for tests |
| `node tools/film.ts` | makes a film out of matches that were played ([film.md](film.md)) |
| `node tools/loading.ts FOLDER --map NAME` | says where the time goes from the click on Start to the first picture |
| `node tools/firstpictures.ts FOLDER` | says when each of the first pictures of a game came, and what stood between two of them |
| `node judge/port.ts FOLDER recording.rep` | plays a recording without a screen |
| `node judge/port.ts FOLDER recording.rep --income FILE` | counts meanwhile what each army lives on besides its supplies, how it guards that and who attacks it: `judge/income.ts` |

FOLDER is your own copy of the game. The head of each program says what else it can do.

**What nobody looks at is not drawn.** Without a graphics card a browser draws with the processor, and that takes more of a machine than the game. So the tools draw only the pictures that are kept: with `--shots`, or `shot` among the steps of `tools/play.ts`, and without them none (`tools/idlecard.ts`; the code that draws runs all the same). A program of your own that takes `openGame()` gets the same: `game.shot()` and `page.screenshot()` have the picture of their moment drawn, and the time between is free. Whoever measures pictures, or asks the worker that draws, says `isDrawn: true`, and `--drawn` or `DRAWN=1` before the command does it for a tool as it stands. A picture alone lacks what those before it would have left in it, such as tracks in snow and larger pictures that come by and by.

## Two threads

The page's own thread (`page/main.ts`) shows the picture, plays the sound and hears the mouse and the keyboard. The whole engine runs in one worker
(`page/worker.ts`), logic and client one after the other as in 2003. It draws onto a tape, and another worker (`page/picture.ts`) plays that on the graphics card: [two-threads.md](two-threads.md). With `?draw=old` behind the address the
engine's worker draws by itself.
`src/browser/link.ts` is the way between them. So a file named `...-page.ts` runs in the page, and its partner without `-page` in the worker. The worker draws into a canvas of its own and sends each finished picture over, also while it loads.

## How a frame runs

1. Before each picture of the screen `page/main.ts` sends a tick. `frame()` in `page/worker.ts` asks whether the next frame is due, 30 times a second in the original, and calls `Win32GameEngine.update()`, and with it `GameEngine.update()` (`gameengine.ts`).
2. **Input and client.** `GameClient.update()` (`gameclient.ts`) reads the keyboard and the mouse, whose events become messages on `TheMessageStream`, then moves windows, models, particles and the ground on.
3. **Drawing.** Still in there, `TheDisplay.DRAW()` draws the state that the last logic frame has left: `w3ddisplay.ts`, for the world `w3dview.ts` and the scene (`w3dscene.ts`), for the windows `ingameui.ts` and `gamewindowmanager.ts`.
   All of it ends in `dx8wrapper.ts`, which calls Direct3D 8 (`src/engine/d3d8.ts`), and that is `src/browser/d3d8.ts` here.
4. **Orders.** `MessageStream.propagateMessages()` hands each message to a row of translators: windows, key map, hot keys, placing a building, selection, camera, orders. `GameClient.init()` has their list. A right click on the ground becomes `MSG_DO_MOVETO` in `commandxlat.ts`. What is left lies on `TheCommandList`.
5. **Logic.** This step is the fallback's: for the engine in Rust `src/rust/logic.ts` hands over the orders here and takes back what has become of everybody, and the order within its frame is [fast-order.md](fast-order.md). In TypeScript `GameLogic.update()` (`gamelogic.ts`) runs the scripts, carries out the orders (`gamelogicdispatch.ts`), wakes the modules of the objects that are due, then the computer players, path finding and who sees whom, takes dead objects away, and counts one frame on.
6. The messages of the window come last: the engine reads them when `GameEngine.update()` is done, as in the C++.

With more than 30 pictures a second, `FramePacer` (`framepacer.ts`) puts pictures between two frames of the logic. The logic does not notice.
What else a player of today expects beside the original, such as a higher camera on wide screens, texts that stay in their windows, windows that are no wider than 16:9 and a few more keys, is in `comfort.ts`. It is off until the page's settings switch it on, so every comparison sees the original.

The original reads the models of a kind of object when the first one is made, and the picture stands still for that long. Here `readahead.ts` reads them in the menu, in the loading screen and in the time that is left between two frames: [loading.md](loading.md).
Which frames take long all the same, and why, say `node judge/port.ts ... --speed 1000 --slow 16` for the logic and `node tools/drawing.ts ... --whole --slow 16` for a round with its picture.

A game says by which rules it is played. Beside the original's there are those for large battles: [large-battles.md](large-battles.md). With both it can have rules that players agree on: [pro-rules.md](pro-rules.md).

The logic never asks the client, the clock or `Math.random` for anything that changes the game. That is why a recording needs only the orders of the players, and why the port can be compared with the original frame by frame.

## What an object is

The INI files of the game describe everything that can stand on a map, and `ini.ts` reads them. A `ThingTemplate` is such a description, an `Object` (`object.ts`) a thing in the simulation, and its `Drawable` (`drawable.ts`) what is seen of it.
What an object can do is in its modules: `ActiveBody` has its health, `AIUpdateInterface` moves it, `GarrisonContain` lets soldiers in, `W3DTankDraw` draws it. `modulefactory.ts` lists all of them. A module that waits says for how many frames, and costs nothing until then.

## The libraries of 2003

Each has a file in `src/engine` with only its functions, types and constants, under their old names, and one place for whoever does the work. Nobody does it when the engine runs without a screen, as `judge/port.ts` lets it.

| Library | Asked in `src/engine` | Answered in `src/browser` |
|---|---|---|
| Direct3D 8 | `d3d8.ts`, `d3dx8.ts` | `d3d8.ts`; shaders in `d3d8shaders.ts` and `d3d8asm.ts`, textures and buffers in `d3d8resources.ts` |
| Miles Sound System | `mss.ts` | `miles.ts`, `miles-page.ts` with Web Audio; `speakers.ts` shares a sound out among the loudspeakers, `tune.ts` decodes music in pieces |
| Bink films | `bink.ts` | `bink.ts`, `bink-page.ts`; the decoder is `src/formats/bink.ts` |
| Fonts of Windows | `gdi.ts` | `gdi.ts` with a canvas |
| Mouse, keyboard, window | `winmain.ts`, `winuser.ts`, `dinput.ts` | `input.ts`, `input-page.ts` |
| Files | `disk.ts`: the game's folders, only to read; `storedfiles.ts`: what the game writes | `disk.ts`, `stored.ts` |
| Clock | `clock.ts` | `page/worker.ts` |

[holes.md](holes.md) has what the game asks of each of these libraries, what it gets for an answer, and what is different.

What the game writes lies in the browser's private storage, and `src/browser/storage.ts` says how, so that no crash, full disk or second tab spoils a file. A recording grows there while the game runs, as in the original, and beside it what
`page/fault.ts` needs to offer the file of a fault after the whole page has gone.
What the browser does not keep, because it has no storage or no room, `page/ownfiles.ts` holds in memory as long as the page is there.

## Where to begin reading

- The order of a frame: `GameEngine.update()` and `GameClient.update()` for the client, and for the rules `rust/logic/src/lib.rs`.
- A whole path through the game: a right click in `src/engine/commandxlat.ts`, the order in `rust/orders`, then `rust/ai/src/aigroup.rs`, `rust/ai/src/aistatemachine.rs`, the way in `rust/paths` and `rust/large`, and `rust/moving/src/locomotor.rs` for each step.
- A shot: `rust/weapons/src/weapon.rs`, `rust/damage/src/activebody.rs` for the damage, `src/engine/fxlist.ts` for what is seen of it.
- The shortest program that runs the fallback: `judge/port.ts` with `judge/start.ts`.
- All variables that the whole engine shares are fields of `G` in `globals.ts`: `G.TheGameLogic`. `all.ts` is the order in which the files load.

## The other pages for whoever works on it

- [translating.md](translating.md): how C++ became TypeScript, for the client and the fallback. [order.md](order.md): what is settled where the C++ leaves an order open.
- [repairs.md](repairs.md): faults of the original that are repaired. [large-battles.md](large-battles.md), [pro-rules.md](pro-rules.md) and [balance.md](balance.md): what is ours in the rules. [limits.md](limits.md): how many units there can be at full speed. [packs.md](packs.md), [events.md](events.md) and [pack-brand.md](pack-brand.md): games that people make out of this one, what happens in them, and how they look. [packs-inside.md](packs-inside.md): what whoever writes a rule keeps to for their sake.
- [two-threads.md](two-threads.md), [rust.md](rust.md), [fast-order.md](fast-order.md), [rust-draw.md](rust-draw.md): the picture in a worker of its own, and the engine in Rust, with who acts when in it. [two-engines.md](two-engines.md): which engine plays, and what goes from the one to the other. [safari.md](safari.md): what Safari does otherwise, and how to ask it.
- [players.md](players.md): how somebody writes a player, a program that sees what a person would see and plays whole matches without a picture.
- [macro.md](macro.md): whole wars of computers in seconds, to hold plans against each other: what is simpler there, how well it agrees with full matches, and what it does not know.
- [levels.md](levels.md): the levels of computer players, what each is given beside what it earns and what it sees, and how Brutal, which is ours, plays and how strong it is.
- [many-players.md](many-players.md): what Beyond All Reason does for very many players, and what of it we take.
- [sixty-four.md](sixty-four.md): what a step of the game costs with 2 to 64 players.
- [together.md](together.md): several people lead one army through a mission, for players and for whoever works on it. [own-armies.md](own-armies.md): each with an army of his own.
- [loading.md](loading.md): from the click to the first picture, what is done when, and what it costs.
- [better-graphics.md](better-graphics.md) and [enlarged-pictures.md](enlarged-pictures.md): what "Graphics: Enhanced" shows, and how the set of larger pictures for it is made.
