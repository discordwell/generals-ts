# A map of the code

The C++ of the game is translated file by file: `GameLogic.cpp` and `GameLogic.h` are `src/engine/gamelogic.ts`, with the same names of classes, functions and fields inside. Whoever knows the original finds everything at once, and a comment in the original's words is the original's.
What the original asked of Windows, DirectX and its libraries is asked here through a few small files, and the browser answers.

## Folders

| Folder | What is in it |
|---|---|
| `src/engine` | The game: its rules, its computer players, its windows and its drawing. It knows no browser and no Node |
| `src/formats` | The formats of its files: archives (`big.ts`), models (`w3d.ts`), textures (`dds.ts`, `tga.ts`), texts (`csf.ts`), films (`bink.ts`), compression, sound |
| `src/net` | Games against each other: the player's line and the relay's rooms, without Node and without a browser ([multiplayer.md](multiplayer.md)) |
| `src/browser` | What stands in for Windows: Direct3D 8 on WebGL 2, sound, films, fonts, mouse, keyboard, files |
| `src/browser/page` | The page: choosing the folders, starting the engine, the page's own settings, the file for a fault that a player hands over |
| `judge` | Programs that compare the port with the original C++ |
| `tools` | Building and playing the page, finding wrong roundings, and the programs that write generated files. `tools/relay` runs the rooms for everybody ([relay.md](relay.md)), and `tools/host` is the program that a player downloads to host an evening ([hosting.md](hosting.md)). `tools/original` has the patches with which the C++ is built for a comparison |
| `test` | Tests for what no comparison with the original can see |
| `maps` | Maps of our own and their plans: [maps.md](maps.md) |

A few files are written by a program and not by hand; their first lines say by which: `enums.ts`, `constants.ts`, `gamemath.ts`, `d3d8types.ts` and `src/formats/w3d_file.ts`.

## Two threads

The page's own thread (`page/main.ts`) shows the picture, plays the sound and hears the mouse and the keyboard. The whole engine runs in one worker (`page/worker.ts`), logic and drawing one after the other as in 2003. With `?draw=new` behind
the address another worker draws (`page/picture.ts`): [two-threads.md](two-threads.md).
`src/browser/link.ts` is the way between them. So a file named `...-page.ts` runs in the page, and its partner without `-page` in the worker. The worker draws into a canvas of its own and sends each finished picture over, also while it loads.

## How a frame runs

1. Before each picture of the screen `page/main.ts` sends a tick. `frame()` in `page/worker.ts` asks whether the next frame is due, 30 times a second in the original, and calls `Win32GameEngine.update()`, and with it `GameEngine.update()` (`gameengine.ts`).
2. **Input and client.** `GameClient.update()` (`gameclient.ts`) reads the keyboard and the mouse, whose events become messages on `TheMessageStream`, then moves windows, models, particles and the ground on.
3. **Drawing.** Still in there, `TheDisplay.DRAW()` draws the state that the last logic frame has left: `w3ddisplay.ts`, for the world `w3dview.ts` and the scene (`w3dscene.ts`), for the windows `ingameui.ts` and `gamewindowmanager.ts`.
   All of it ends in `dx8wrapper.ts`, which calls Direct3D 8 (`src/engine/d3d8.ts`), and that is `src/browser/d3d8.ts` here.
4. **Orders.** `MessageStream.propagateMessages()` hands each message to a row of translators: windows, key map, hot keys, placing a building, selection, camera, orders. `GameClient.init()` has their list. A right click on the ground becomes `MSG_DO_MOVETO` in `commandxlat.ts`. What is left lies on `TheCommandList`.
5. **Logic.** `GameLogic.update()` (`gamelogic.ts`) runs the scripts, carries out the orders (`gamelogicdispatch.ts`), wakes the modules of the objects that are due, then the computer players, path finding and who sees whom, takes dead objects away, and counts one frame on.
6. The messages of the window come last: the engine reads them when `GameEngine.update()` is done, as in the C++.

With more than 30 pictures a second, `FramePacer` (`framepacer.ts`) puts pictures between two frames of the logic. The logic does not notice.
What else a player of today expects beside the original, such as a higher camera on wide screens, texts that stay in their windows, windows that are no wider than 16:9 and a few more keys, is in `comfort.ts`. It is off until the page's settings switch it on, so every comparison sees the original.

The original reads the models of a kind of object when the first one is made, and the picture stands still for that long. Here `readahead.ts` reads them in the loading screen and in the time that is left between two frames.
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
| Miles Sound System | `mss.ts` | `miles.ts`, `miles-page.ts` with Web Audio |
| Bink films | `bink.ts` | `bink.ts`, `bink-page.ts`; the decoder is `src/formats/bink.ts` |
| Fonts of Windows | `gdi.ts` | `gdi.ts` with a canvas |
| Mouse, keyboard, window | `winmain.ts`, `winuser.ts`, `dinput.ts` | `input.ts`, `input-page.ts` |
| Files | `disk.ts`: the game's folders, only to read; `storedfiles.ts`: what the game writes | `disk.ts`, `stored.ts` |
| Clock | `clock.ts` | `page/worker.ts` |

What the game writes lies in the browser's private storage, and `src/browser/storage.ts` says how, so that no crash, full disk or second tab spoils a file. A recording grows there while the game runs, as in the original, and beside it what
`page/fault.ts` needs to offer the file of a fault after the whole page has gone.
What the browser does not keep, because it has no storage or no room, `page/ownfiles.ts` holds in memory as long as the page is there.

## Where to begin reading

- The order of a frame: `GameEngine.update()`, `GameClient.update()`, `GameLogic.update()`.
- A whole path through the game: a right click in `commandxlat.ts`, the order in `gamelogicdispatch.ts`, `aigroup.ts`, `aistatemachine.ts`, `aipathfind.ts`, and `locomotor.ts` for each step.
- A shot: `weapon.ts`, `activebody.ts` for the damage, `fxlist.ts` for what is seen of it.
- The shortest program that runs the engine: `judge/port.ts` with `judge/start.ts`.
- All variables that the whole engine shares are fields of `G` in `globals.ts`: `G.TheGameLogic`. `all.ts` is the order in which the files load.
