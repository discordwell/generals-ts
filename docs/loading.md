# From the click to the first picture

In 2003 a map took half a minute, and nobody minded. In a browser a game should be there when one has clicked. This page says what happens in between, what is left out of it or done at another time, and what it costs.

## What is done when

| When | What | Where |
|---|---|---|
| The player looks at the menu | The map that stands chosen there for half a second is unpacked, and the models of what stands on it and of what the sides begin with and can build are read. He chooses another one: that is dropped, and the next begins. In a room everybody does so, and behind the film of a mission its map | `chooseMap`, `readBefore` in `readahead.ts` |
| He clicks | The game as in the original, `GameLogic.startNewGame`: map, sides, scripts, who sees what, ground for path finding, objects, first buildings. The loading screen is drawn up to seven times a second, and its bar goes by the time that a step takes and not by its number | `gamelogic.ts` |
| The camera stands | The textures of what is around it | `readInSight` |
| The map is there | The first picture of the game is drawn where nobody sees it, and beside that the engine in Rust begins the same game | `rehearse` in `gamelogic.ts`, `RustLogic.prepare` |
| The card is ready, and the other engine | In a room the others hear now that this player has loaded the map. Then the loading screen goes | `isReady` in `gamelogic.ts` |
| The game runs | In what a frame leaves over: textures of everything else, the nearest first; what the players can build; how all of it looks when it is hit, in ruins, half built; the ground of large battles for each kind of vehicle, and the ways through it | `readAhead` |
| The game is over | What was loaded stays for the next one, until it is 200 MB of textures | `W3DDisplay.doSmartAssetPurgeAndPreload` |

One thing waits on purpose: behind the two portraits of a battle of the Generals Challenge the other general says something, and the map's opening begins with words of his too. So the map is loaded while he speaks, and the battle begins when he has ended (`isSpeaking` in `loadscreen.ts`, asked by `GameLogic.isReady`), unless the player has ended the film with Escape.

Nothing of this can change a game: a model, a texture or a way says the same whenever it is read or worked out. What the logic asks before its turn has come is done at once, and comes to the same.

- **Files come together.** A browser takes as long for one small file as for a megabyte. Who knows which files come next says so to `expectFiles` (`expected.ts`), and the disk gets them with one question (`src/browser/disk.ts`): the program of the download sends many parts of a file with one answer, and of a folder that the player has chosen all parts are read as one Blob.
  Then everybody reads as ever. What a map has read beside that the page keeps in the browser, as places in the player's files and not what stands there, for the last twenty maps, and the next time it comes with the first question. When the files have changed since, it costs a little time and is not used.
- **What is read leaves as little behind as it can,** and what is done with goes back at once: see [below](#the-highest-moment).
- **Textures are read when they are first drawn.** The original reads them with the first model that has them.
- **A model's other states wait.** The original works out the bones of all states of a kind of object when the first one is made, and reads all their models for that. `ModelConditionInfo.settle` does it when somebody asks for the state, with the size of that first one, so the numbers are the same.
- **Cells of the ground are numbers.** A map of 1,800 by 1,800 cells has three million of them. An object for a cell is made when somebody asks for it. Water, cliffs, heights, zones and who sees what go over flat arrays once, where the C++ asks for each cell and each corner anew.

## The first picture that somebody sees

A graphics card takes seconds for the first picture of a game: 24 programs have to be built, and it takes longest for the first thing that it draws with each of them; 300 textures come with it. Until January 1, 2027 that picture was shown as soon as the map was there, or the last one of the loading screen stood for so long. Nothing moved, and no click was heard.
Now it is rehearsed.

- **The engine draws it once behind the loading screen** (`GameLogic.rehearse`, `W3DDisplay.rehearse`): the world as the player will see it, from his camera, with the control bar. It goes to the worker that draws as a tape that says `isRehearsal`.
- **That worker plays it bit by bit** (`Player.rehearse`, `rehearseOn` in `src/browser/d3d8play.ts`). First it only has all programs built, which a browser does beside the thread that asks. Then it draws: one bit ends with the first program that the card has never drawn with, or after 8 ms, and the next one begins when the card is done with it. The
  whole tape is gone through each time, so that all states are right, and only what belongs to the bit is drawn. Between two bits comes a picture of the loading screen, whose bar goes on with the bits.
- **Meanwhile the engine in Rust begins,** which takes half a second and on the largest maps some seconds. Where there are threads it has one of its own, and begins as soon as it is settled who plays where (`GameLogic.onMapChosen`, `Desk::expect`): both engines load the map at once. When the page has it too it hands over the same once more, now with what only it knows, its scripts and how long its sounds are (`Game::hearPage`); if that were another game, Rust would begin anew. The player's rules, which it reads for each game, come from the disk with one question (`rereading` in `rust/page/src/lib.rs`).
- **Then the game begins,** in a room when all others are as far. So no second of the match has gone by before somebody can see it, and nobody waits for a card of somebody else after the start.
- **What comes later is asked for before it is shown.** Our own ground is painted in the first seconds of a game, models of our own are fetched, somebody chooses other graphics in the middle of a fight: each brings programs of its own, and that of
  our ground is the largest of all. The crate has them built (`Scene::prepare`), and what was there before stays to be seen until they are there (`OwnGrounds.look`, `Scene::show_ours`, `Graphics.next`). A model that the engine has only read ahead
  asks for its programs too (`Scene::prepare_new`), and those with which one sees through a thing, such as the building that a player is about to place, come while the game goes on (`Scene::prepare_more`). Whoever draws with a program that is still being built stands still (`test/slowprograms.test.ts`). A browser
  that has no `KHR_parallel_shader_compile`, as Firefox, builds one after the other and the next picture waits for all of them: it gets one with each picture (`programs_to_come` in `src/rust/gl.ts`).
- **When no program is new,** as in the next game on the same page, there is nothing to rehearse, and only the textures go over.
- What is read ahead behind it goes to the same worker, and while that one takes it in there is no picture. So as much is read as 8 ms give for each picture that was shown (`mayRead` in `worker.ts`).

A recording and a mission come this way too. A saved game does not: `GameState.loadGame` reads on behind the map at once, and its first picture takes as long as ever. With Rust on Meridian the last picture of the loading screen stands for 3.5 to 5.3 seconds then (`--saved 1200`). When it was rehearsed too that was one second, but the game came one to two seconds later in all, so that is not done yet.

`node tools/firstpictures.ts FOLDER --rust 4 --again --limit 500` holds a clock to all of it: when each picture came, which gaps there were until ten seconds into the game, what each worker did in them, and when a builder moves who was sent away as soon as the first picture was seen. `--shell` has the battle behind the menu, `--room 2` two pages in a
room, `--machine` a match that a machine plays for them, `--card` this machine's graphics card. Here a processor drew in the place of a card, 1366 by 768, two players on Tournament Desert. The battle behind the menu shows the card most of its programs already; who comes by the link of a room does not see it. Seconds from the click, one run or two, before and **now** in turns on one
worker that had nothing else to do, a slower one for the third and the last two lines:

| | First picture of the game | The builder moves | The last picture of the loading screen stands | Longest gap in the ten seconds behind |
|---|---:|---:|---:|---:|
| Rust, first game of the page | 2.8 and 3.7, **2.8 and 3.0** | 2.8 and 3.9, **2.9 and 3.1** | 1.8 and 2.6, **0.4** | 0.2, **0.2** |
| Rust, once more | 1.9 and 2.1, **1.6 and 1.8** | 2.0 and 2.2, **1.7 and 1.9** | 1.1 and 1.2, **0.2 and 0.3** | 0.3, **0.2** |
| TypeScript, first game of the page | 3.3 and 4.7, **3.8 and 3.9** | 3.4 and 4.8, **3.9 and 4.1** | 2.1 and 3.0, **0.6** | 0.3, **0.2** |
| TypeScript, once more | 1.1, **1.1** | 1.2, **1.2** | 0.2 and 0.3, **0.2** | 0.2, **0.2** |
| Rust, two slow processors, first game | 11.4, **7.7** | 11.7, **8.0** | 7.0, **0.8** | 1.4, **0.4** |
| TypeScript, two slow processors, first game | 8.0, **7.0** | 7.9, **7.2** | 4.1, **0.9** | 1.2, **0.8** |
| Rust, behind the battle of the menu | 3.2 and 3.3, **2.5 and 3.4** | 3.3 and 3.5, **2.7 and 3.5** | 2.0 and 2.1, **0.4** | 0.3, **0.2** |
| TypeScript, behind the battle of the menu | 3.1, **3.0** | 3.3, **3.1** | 1.2, **0.4** | 0.3, **0.2** |

A picture in bits takes the card some tenths of a second longer than in one piece. Where Rust begins meanwhile that is won back more than twice, and with the engine in TypeScript it is about as it was. On Meridian with Rust, on a busy machine, the first picture came after 16.1 seconds before and after 8.2 to 9.4 now.

## The highest moment

A browser that runs out of memory ends the page, so on a machine with 8 GB the highest moment counts and not the mean. It is in the first minute: two worlds follow each other, the menu's and the map's, both engines make their tables, and a browser lets hundreds of megabytes of old buffers come together before it looks for them. So nothing lies there as a whole that can come piece by piece, and nobody waits for the browser's own search:

- **What is done with goes back in the same moment** (`giveBack` in `src/engine/giveback.ts`, where the C++ has `delete[]`): files read whole, blocks around small ones, the bytes of textures that the card has, pictures that were made larger. `buffer.transfer(0)` frees memory at once, whoever still has a view of it finds it empty, and older browsers do as before. To send it to somebody who throws it away does not: in Chromium it lies there until the next search.
- **A tape takes the large pieces of the last ones again** (`Recorder` in `d3d8record.ts`). A film has a picture of 4 MB for the card thirty times a second, and the ground behind the menu 2 MB twelve times. While a map is loaded a tape goes over with every 16 MB, and the worker that draws frees it, since the engine hears nobody then. The ground of the largest map is 60 MB, told in strips of 64 rows.
- **Numbers stay numbers.** A loop that runs once and long is not translated in time, and until it is each sum is an object: the ground of the fine radar made 170 MB of them, and lists of colours and of our men's movements as much again. Whoever adds such a loop gives each row to a function, and takes rows of numbers (`Float64Array`) and not lists.
- **The program of the download hands its files to a worker that reads for the engine** (`waits.ts`). What a worker asks for and waits for stays in Chromium beside the answer, outside of what its search counts: 1.15 bytes for each byte, 200 MB in the first minute. With `fetch` in another worker nothing stays. A folder that the player has chosen never had that.
- **When a map begins to load the browser is asked to look** (`collect` in `garbage.ts`): what stood there before is gone then, and the new one does not lie beside it. That is done beside the game, comes to its end seconds later, and what was collected stays with the worker: 243 MB for 137 that were in use. So in the menu, when its battle stands, and in the worker that draws when a game begins, it is done to the end at once (`collectNow`), and the memory goes back to the system. That takes a quarter of a second of the engine's worker, in which nobody plays. Only Chromium knows that way: it is asked for 16 GB, and looks before it says no. Firefox and Safari would give them, and are asked to look beside the game. Where the browser says 8 GB or less it is done once more while the card gets ready for the first picture of the first game: in six turns the highest moment of loading was 983 to 1,019 MB with it and 1,091 to 1,119 without, that of the seconds behind it 1,051 to 1,125 and 1,156 to 1,188. The first picture comes a quarter of a second later for that (1.9 and 1.6, the middle ones). In later games it took a tenth of a second and changed nothing at the highest moment, so they go without.
- **The crate that draws begins a game in the memory of the last one** (`begin_anew`). A memory of WebAssembly never gets smaller, and a second one lay beside it until somebody looked.
- **Nobody makes a picture larger while a map is loaded** (`Larger.hold`), and one worker has the net for it, not two: 130 MB of the page and as much again on the card, or 300 MB where there is no WebGPU.
- **Pictures of our own models are unpacked for three models at a time** (`ownmodels.ts`). With a battle thirty come, each with 12 MB of points and more.
- **Scripts have one byte for each letter.** One letter that is not among the first 256, and a browser keeps two for each, in every worker that runs the script: `oneByte` in `tools/page.ts`.

Two players on Tournament Desert or a mission for one, 1440 by 900, Graphics Upscaled, no picture kept from an earlier visit, a card that draws nothing. The highest moment of all processes of the browser in megabytes, the evening of January 1, 2027, and **the night after it**, in turns on one rented machine for each line, two or three rounds:

| | From the start to the menu | In the menu | From the click to the first picture | The minute behind it | Seconds to the first picture |
|---|---:|---:|---:|---:|---:|
| Two players, 8 GB, files from a chosen folder | 835 to 1,087, **692 to 750** | 1,221 to 1,321, **795 to 857** | 1,241 to 1,381, **942 to 1,059** | 1,144 to 1,288, **968 to 1,073** | 3.7, 4.4, 6.2, **3.8, 4.2, 6.5** |
| A mission, 8 GB, files from the program of the download | 1,369 and 1,384, **902 and 908** | 1,325 and 1,335, **916 and 923** | 1,289 and 1,362, **1,062 and 1,131** | 1,464 and 1,527, **1,054 and 1,120** | 14.2, 13.4, **18.7, 11.2** |
| Two players, 16 GB, WebGPU, from the program | 1,499 and 1,545, **984 and 993** | 1,486 and 1,541, **1,051 and 1,057** | 1,546 and 1,672, **1,136 and 1,231** | 1,483 and 1,609, **1,097 and 1,119** | 11.3, 12.1, **5.3, 7.0** |
| The same without WebGPU, one round, in the middle of that night | 1,782, **1,264** | 1,942, **1,073** | 2,020, **1,261** | 1,942, **1,278** | 5.8, **6.7** |

What a real graphics card holds comes on top: by count 130 to 170 MB with 8 GB, 300 with more. WebGPU was played by the processor here, so its seconds say nothing of a card. Eight armies on Meridian, our largest map, take 1.8 GB with 8 GB, and 1.9 before: two engines have tables for 3.2 million cells there. Whoever comes by a link to a match of 64 that another machine plays there has 1.36 at most, five seconds behind the first frame, and 1.2 from then on.

**Both engines load at once.** Seconds from the click to the first picture that somebody sees with Rust, two players, four threads, a processor that draws: the middle one of six runs, and the least and the most. Both ways by turns on one worker with eight processors, from which 0.1 to 1.9 % were taken meanwhile:

| | Rust begins behind the loaded map | beside it |
|---|---:|---:|
| Lantern City, first game of the page | 7.3 (6.6 to 8.6) | **5.3 (5.0 to 6.1)** |
| Meridian, second | 6.6 (5.8 to 8.8) | **4.6 (4.2 to 5.0)** |
| Tournament Desert, third | 2.1 (1.9 to 2.4) | **1.5 (1.3 to 1.9)** |

With four processors or fewer Rust begins behind the loaded map as before (`BOTH_AT_ONCE` in `src/rust/logic.ts`). On two slow ones (`--slow`) six pairs by turns took 7.7, 6.9, 12.1, 8.4, 8.0 and 10.0 seconds behind it and 8.4, 8.4, 13.0, 8.1, 8.9 and 8.0 beside it: later in four of six. Nobody has measured four.

Before that Lantern City took 10.4 and 11.1 where it takes 7.0 and 6.1 since each fence no longer asks all cells up to the far corner of the map for a zone (`Cells::mayFindZone`).

**A saved game of a large war** has 34 megabytes with 3,250 things on Meridian. Loading it in a page took 9.1, 7.2, 7.7 and 6.0 seconds, and takes 5.3, 6.1, 6.0 and 5.0, by turns in one page on a calm worker. What the file says of the map and of what each player has last seen goes to Rust as it stands. Rust loads while the page writes the file for a fault, and that goes to the disk by pieces behind the next frames.

## What it costs

Seconds from the click to the first picture of the game in the engine's worker, in the page with a card that draws nothing (`--idle`), four players, rules of large battles. The middle one of three runs; before and now took turns on the same machine, a busy virtual one. *Before* is the evening of December 31, 2026, *now* the morning after.

| Map | Before | First time | Once more |
|---|---:|---:|---:|
| Tournament Desert | 5.9 | 2.3 | 1.3 |
| Twilight Flame | 9.3 | 3.5 | 1.5 |
| Whitehorn | 9.6 | 2.7 | 1.4 |
| Cinder Lake | 11.4 | 4.2 | 2.1 |
| The Long Thirst | 14.7 | 4.6 | 2.0 |
| Reedwater | 22.6 | 3.8 | 2.6 |
| Meridian | 21.7 | 5.4 | 3.4 |
| Lantern City | 24.2 | 6.2 | 4.2 |

Two runs of one version lie up to a third apart, and now and then one takes twice as long. When the map had stood in the menu for five seconds before the click, the middle one was between half a second less and the same: there the files come from the same machine, and that is most of what is read ahead. Who gets them over a line has more of it.

By step, milliseconds of the processor in Node, where files cost next to nothing, again the middle one of three. Before, now, and now once more. The middle of a sum is not the sum of the middles.

| | Tournament Desert | Meridian | Lantern City | A mission |
|---|---:|---:|---:|---:|
| Old game away, loading screen, particles | 96, 119, 85 | 109, 134, 81 | 84, 159, 112 | 96, 93 |
| The map: unpacked, heights, textures of the ground | 281, 196, 50 | 1,846, 832, 515 | 1,332, 922, 710 | 567, 396 |
| Sides, players, scripts, radar | 249, 178, 136 | 375, 227, 128 | 212, 263, 213 | 153, 67 |
| Who sees what | 28, 21, 0 | 914, 389, 203 | 614, 527, 197 | 56, 25 |
| Water, roads, bridges | 23, 19, 12 | 205, 255, 83 | 244, 414, 415 | 96, 87 |
| The ground for path finding | 85, 37, 50 | 3,234, 721, 488 | 2,041, 726, 629 | 266, 141 |
| Objects and first buildings | 466, 210, 82 | 2,548, 1,405, 969 | 4,822, 3,251, 2,566 | 1,759, 752 |
| Models read ahead, camera | 453, 27, 10 | 541, 53, 31 | 893, 75, 42 | 368, 66 |
| First picture, with the first orders of the computers | 393, 305, 168 | 7,462, 494, 326 | 8,257, 955, 701 | 652, 673 |
| **All** | **2,048, 1,114, 602** | **18,583, 4,825, 2,970** | **20,713, 6,973, 5,465** | **4,028, 2,338** |

Meridian and Lantern City have a few more objects now than they had then. What a graphics card takes to translate its shaders comes on top, in the worker that draws; `tools/loading.ts` says when the first picture is on the screen.

**In a room** all wait for the slowest. Two pages on one machine, from the host's click until the last of them had its first frame, two runs each: Tournament Desert 3.8 and 3.7 seconds before, 1.3 and 2.8 now; Meridian 46.9 and 41.1 before, 8.2 and 6.3 now.

**The loading screen** is drawn from inside the steps, so it stands while one of them lasts. In the same runs the longest of them took 1.3 to 2.6 seconds before, by the map, and takes 0.3 to 0.9 now. Behind the last one, with the bar full, the screen fades and the first frame and the first picture of the game are made: that took 0.8 to 8.7 seconds, and takes 0.5 to 1.1 now.

## Measuring

    node tools/loading.ts FOLDER --map "Tournament Desert,Meridian" --large --again          by step, each map twice
    node tools/loading.ts FOLDER --map Meridian --large --chosen 5                            when the map has stood chosen in the menu
    node tools/loading.ts FOLDER --map Meridian --large --card --settings best --again        with this machine's graphics card, as a player has it
    node tools/loading.ts FOLDER --map Meridian --large --idle --profile                      by function

    DEVICE_MEMORY=8 node tools/firstminute.ts FOLDER                                          who has the browser's memory each tenth of a second, from its start to a minute into a game
    DEVICE_MEMORY=8 node tools/firstminute.ts FOLDER --mission 'CAMPAIGN MISSION' --folder    a mission, from a folder that the player has chosen

Whoever changes something here compares the state behind it: the checksum of the logic, the cells and zones of the path finder, each tile of the ground of large battles, who sees what. On all maps of both games it was the same as before, in Zero Hour by both rules.
