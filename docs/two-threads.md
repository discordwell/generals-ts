# Two threads: the game and its picture

**About the page and its client, which everybody plays with.** "The engine" is the worker in which `src/engine` runs. The rules that people play have a thread of their own beside it: [rust.md](rust.md#in-the-page).

In 2003 the program drew a picture, ran a frame of the logic, drew the next picture. In a battle of thousands a frame takes 20 of the 33 ms that there are, and a picture another 10. In one thread the game then slows down, or few pictures are left,
and a slow graphics card holds up the game as well. So the picture has a thread of its own: the engine writes down what it would draw, and another worker draws it as often as the screen wants.

## Where the cut lies

| | The engine's worker | The worker that draws |
|---|---|---|
| Is | `src/browser/page/worker.ts` | `src/browser/page/picture.ts` |
| Runs | The whole engine: logic, client, windows, sound, films, files, rooms | Nothing of the game. It has no engine and no files |
| Its Direct3D 8 | `src/browser/d3d8record.ts`: has no card and writes each call onto a tape | `src/browser/d3d8play.ts` plays the newest tape on `src/browser/d3d8.ts`, which is WebGL 2 |
| Its clock | 30 frames of the logic a second, by itself | The screen |
| Waits for | Nobody | The next picture of the screen |

With the engine in Rust there is a third one: its rules have a thread and a clock of their own, and what stands here as "the logic" in the engine's worker is the client that reads what they lay down ([rust.md](rust.md), "In the page").

`src/browser/d3d8tape.ts` has all that the two say to each other. Everything goes over as `ArrayBuffer`s that are handed over and come back. Shared memory would need HTTPS and special headers, which a host in the same house has not.

The engine ended at Direct3D 8 before, so all that it draws crosses the cut and does not know it: shadows, water, particles, texts, films, loading screens. Logic and client stay in one thread and ask each other as in the C++, in the same order.
So the picture is the same to the point, and nothing of the simulation is to be proven again.

Two other cuts were built and measured. Behind the scene: models go over as places and animations, and the other side has a scene of its own. Behind the logic: the other side has a whole client over copies of all objects. They take more off the
engine's thread, but everything that is drawn, or shown in a window, has to be told and read a second time, and whoever adds something later has to do so in two places. With a clock of its own and fewer tapes when it is late, this cut comes near to
the first of them in speed.

## A tape

A picture is one tape: a row of commands with their numbers, and pieces of memory with vertices and pixels. `OP` in `d3d8tape.ts` says what stands behind each.

- **It begins with all states of the device.** So it needs nothing of the tape before it, and can be played again from its start for each picture of the screen.
- **What lasts is done once,** when the tape comes: textures, static buffers, shaders. It is done even when nobody sees that picture. What is freed stays until no tape needs it any more.
- **What moves has a number.** `D3D8.Moves(number, place)` in `src/engine/d3d8.ts` says whom the next calls draw and where he stands. Between two tapes the worker that draws puts him on his way, and moves the camera. That is all that the engine says beside
  Direct3D, and whoever draws something new that moves says it too. Without it the thing is right, but it jumps from tape to tape.
- **One tape of a game is for nobody to see** (`isRehearsal`): its first picture, which the other worker plays bit by bit behind the loading screen, so that the card has all programs and textures when the game begins ([loading.md](loading.md)).
- **Nothing is read back.** What a card can do is known before the engine starts. A picture of the screen is asked for by letter and comes later.

A tape has 0.6 MB with a base in the picture and 2 to 6 MB in a battle. Most of it are the vertices of soldiers and of shadows, which the processor works out as in 2003.

## Who has which memory

| | |
|---|---|
| Words and pieces of a tape | The engine's worker makes them and gives them away. They come back when two newer tapes are there, and are used again. A tape of up to 256 KB goes as large as it is, and the memory in which it was written stays: browsers copy what goes from one worker to another, Firefox by way of another process, and a game at rest has 50 KB where 2 MB went each way |
| What the engine may lock again: static buffers, textures | The engine's worker has the bytes, as Direct3D's managed pool has them. Only what has changed goes over |
| Dynamic buffers | Nobody keeps them. What the engine locks lies in the tape already, so it is not copied |
| All that is on the card | The worker that draws |

## How the two keep time

- **The engine's worker has a clock of its own** (`ownRound` in `worker.ts`) and waits for no tick of the screen. One thread has to: its rounds begin with a picture of the screen, and when it is late it stands still for half a tick after each.
- **A frame of the logic runs when it is due, and its picture is made at once.** A click or a key is heard when it comes. The original draws first, then runs the frame, then waits, so each frame is seen one later. The order of all calls is the same,
  picture, frame, picture, frame, and only the wait between them lies elsewhere (`FramePacer.isLogicFirst`), as in a game over a network with one thread. Films, fades, fast forward and what
  scripts do with the camera count pictures, and there each round is one picture and one frame, in the same order as all others: a frame that is drawn twice counts as frozen time, in which the display goes on by itself until
  the camera is there.
- **When the logic is late, several frames go before the next tape,** but no longer than 250 ms (`LONGEST_PICTURE` in `gameengine.ts`), and only the last one is told of. What moves is shown on a longer way then.
- **Each tape says which frame it shows and when that one was due** (`PictureTime`), and `src/browser/pictureclock.ts` says which moment a picture shows. Tapes come unevenly, and what moves has to go evenly all the same. So a tape that comes early waits until
  the way to the one before it has been shown, and the pictures stay as far behind the game as the longest wait for a next tape was in the last seconds: 40 ms in a small game, 75 in a battle in which a frame takes 25.
  In a game over a network they do not wait so long, and what moves goes on beyond the newest tape for a moment, as with one thread.
- **More than 60 pictures a second.** With "Frame rate: Highest" there are as many as the screen has, which is measured (`watchScreen` in `src/browser/page/clock.ts`), and the setting says how many: "Highest (120)". Everything that moves, shines, fades or smokes is on its way in each of them.
  For that whoever sends something that changes from frame to frame says what it was before too: a light of an explosion has a number by which the crate knows it again, and a particle and a beam have the colour of the frame before (`on_their_way` in `rust/draw/src/frame.rs`, `Puff::was` in `effects.rs`).
  What the crate does not know that way jumps 30 times a second. To find such a thing, draw a tape at its end and the next one at its beginning: the two pictures have to be the same.
- **When more than 60 are too much** for the worker that draws, for the card, or for the browser, every second turn of a screen with 120 is left out, and not now one and now none (`Even` in `src/browser/sparing.ts`). That goes before anything of the better graphics: those go by what some 60 pictures need
  ([better-graphics.md](better-graphics.md)). On a screen with 90 half of them would be too few, so there the graphics go by what 90 need.
  They go for what fewer of them help against, and for nothing else: when the middle one of the last 30 takes the worker or the card too long for a second. A stumble, when something is seen for the first time or the browser has something else to do, changes nothing. When one in five comes late and both say that there is time, 60 are tried for two seconds: if as many come late then,
  there are 120 again, and that is no reason any more for five minutes. While larger pictures are being made on the card (`Larger.isMaking`), what it needs says nothing, and there are fewer only when most come late anyway.
  **They come back late rather than soon** (`src/browser/comeback.ts`), since one sees a change more than a steady 60: when nine of ten pictures would have had room for ten seconds, then for 30, for two minutes and for five, each time that they had to go again within two minutes. In a new game it is ten seconds again, and when for half a minute there has been less than 60 % of the most to do.
  The better graphics and what the processors had no time for come back by the same rule. `node tools/evenly.ts FOLDER --card --screen 120` says how even it is, what it costs and what gave way when.
- **A slow card holds up nobody.** When more than two tapes have not been shown the engine draws none until one is, and its logic goes on.

- **The camera goes by letters of its own** (`Look`). The player moves it and sees at once when it is late, so the engine moves it every 16 ms, also between two frames, and tells where it stands (`FramePacer.moveCamera`, `GameClient.moveCamera`). A picture
  shows the newest tape from there. When the camera follows a unit or a script it has to keep step with what it looks at, and goes with the tapes.

Nothing else crosses the cut: the page sends mouse and keys to the engine's worker as before, and picking asks the camera and the models that the engine has.

## A quiet machine

Where little happens little is done, and nobody waits for anything longer. `src/browser/rest.ts` holds each tape against the one before, word by word, as soon as nobody has touched mouse or keys for a second. Of what it finds there are four:

| | When | What is done |
|---|---|---|
| The same | Behind Escape, and in a menu without a battle behind it | The tape is not handed over and nothing is drawn. After a second the engine looks ten times a second whether something has changed, and the page asks fifteen times a second for a picture |
| Calm | For a second only clouds, flags, smoke, trees, water and the radar have moved, and nobody has touched anything for ten | 30 pictures a second, as many as in 2003, and the page asks for no more |
| A show | The battle behind a menu, when nobody has touched anything for a minute | The same 30, whatever happens in it |
| All else | Somebody goes, turns, shoots, is hit or bursts, the camera moves, or somebody touches something | As ever. No tape is looked at while somebody plays, and in a battle one in thirty |

- **The first tape on which something happens is drawn with the next turn of the screen,** and whoever touches something has the next round of the engine at once. From a click to the picture it takes as long as before: 33 ms in the middle on a rented machine, by turns with a page that never rests.
- **The rules go on as ever,** 60 steps a second in a game by Optimized. Only what is seen rests.
- **A card that has little to do takes its time,** so what a picture costs says nothing while it is calm, and the better graphics stay as they are.
- **Nobody fills all of what he locks for his vertices,** and a piece of memory that comes back has its old contents. So while the engine looks, what is locked is empty.
- **Water and waves that are out of sight are not worked out.** They go on in a pause, as in the original, and no picture would be the same on a map with a shore.
- **The browser works for each picture that a page asks for,** also when nothing is drawn. So the worker that draws says in how many turns of the screen it wants the next tick (`wants` in `picture.ts`), and sends a letter when it wants one sooner.

`node tools/quiet.ts FOLDER` says what each thread takes, from the start page to a fight, and what the card is given. `--turns 3` measures each scene with all this and without it, by turns.

## What nobody sees

In a battle of 1,000 against 1,000 some 400 units are in the picture. For the others the engine's worker only notes where they are.

- **A table of all drawables** (`GameClient.m_table`, `src/engine/drawabletable.ts`): where each one is, and how far its models reach from there whatever their animations do (`Drawable.workOutReach`). Who is near the picture, below the mouse or throws
  a shadow into it is read off these arrays, and none of the other objects is touched. What stands in the scene without a drawable of its own model, such as lines, tracks and what a player remembers, is in a short list beside it (`RTS3DScene.m_loose`).
- **In a large battle a model follows its unit when somebody asks** (`Drawable.lag`). `Get_Transform`, `Get_Bounding_Sphere`, `Get_Bone_Transform_int` and all others of `RenderObjClass` let it catch up first, and so do the functions of `Drawable`. Whoever reads
  one of their fields past these functions gets an old place.
- **A particle system sleeps** until its next burst, or until somebody starts it, when it has no particles (`ParticleSystem.getRest`). When it wakes up its counters and its last place are what they would have been.
- **How the shroud lies on a unit** is read off an array with a byte for each cell and player (`PartitionManager.m_cellShrouds`). As long as its cells lie the same the answer is the same.
- **Draw modules** turn wheels and turrets and let guns recoil for whoever is at most some 120 away from what the camera sees, beside his own size. Who comes nearer goes on from where he stopped, as in the original, which has a larger box around the picture for that.

## One thread

The engine draws by itself with `?draw=old` behind the address of the page, when the worker that draws has no WebGL 2 (its first letter says so), and for whoever needs the picture back at once, such as `judge/pictures.ts`. It is the same
engine with `installDirect3D` in place of `installRecorder`, and `FramePacer.m_between` for the pictures between.

An error in the crate does not end the game. The worker that draws says `broken`, the engine takes everything back onto the tape (`removeRows` in `src/browser/rows.ts`) and makes anew what it had left out, as after a lost card, and the last picture stays until then.
Behind each game the crate begins anew (`Crate.renew`), since the engine lets go of its textures then.

## How it is proven

- **The picture, to the point** (`tools/held.ts`). Three pages play the same rounds with a clock that the test holds: twice with one thread and once with two. The first two have to be equal, or the test is worth nothing, and then the third has to be equal to them. A battle
  of 300 against 300 with its explosions, up to frame 459: 0 of 786,432 points differ in each picture.
- **The logic.** The checksum of each frame is the same, as it must be, since the same code runs in the same order. What can differ is only how many frames go before a picture, and `test/slowlogic.test.ts` has that.
- **Between two tapes** there is no original to compare with. Each thing has to stand on the straight way between its two places, and two equal tapes have to give one picture at every moment between them.

## In Firefox

Firefox clears the memory of a worker all at once, and the worker stands meanwhile. It does so five seconds after the worker had nothing to do for a moment, or waited inside of a call of the browser, and then again and again (`IDLE_GC_TIMER_DELAY_SEC` in its `WorkerPrivate.cpp`). For what
the engine holds that took 200 to 500 ms on a worker of ours, so for whoever plays in Firefox the game stood still twelve times a minute. Chromium does the same work bit by bit beside the game.

- **The queue of the engine's worker is never empty while a game can be seen** (`src/browser/page/neveridle.ts`): it sleeps inside of a task, 3 ms at a time, and behind each of these tasks there is always the next.
- **It waits for no call of the browser** (`src/browser/waits.ts`): another worker reads the player's files and writes the recording and the journal, and the engine's waits for it by shared memory. Only while a game is played, for before it there is too much to read.
  A long line of the journal, such as the saved game that somebody loads, goes there by pieces of half a megabyte behind the rounds (`writePiece` in `src/browser/page/faultlog.ts`). If the whole tab ends before that, the journal ends with the line before.

Then Firefox clears when enough has come together. Measured with real pages on a calm worker, both in the same room, four minutes: 45 times before, 14 times now, most of these in the first minute, and then up to 50 seconds apart. A single one takes longer, up to 700 ms there, since there is more to clear: what helps
further is less garbage. Where a page may not share memory, as by plain HTTP, and in Firefox from before 2025, it is as before.
