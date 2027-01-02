# An old laptop plays too

Somebody always comes with a laptop of 2018: two slow processors that count as four, graphics by Intel that share the 8 GB of the machine, and a browser with twelve tabs. This page says what the page does by itself on such a machine, how to see what it costs, and what nobody knows yet.

## What is different there

Nobody is asked. A card is weak by its name (`isWeak` in `src/browser/page/graphics.ts`), and then:

- **No larger picture is made.** The net that enlarges them works for minutes, and where the browser has no WebGPU it does so on the processor that the game needs. The page takes those of the set and of the browser's storage, 120 MB at most, and everything else stays the game's own ([better-graphics.md](better-graphics.md)). That holds as well for any card where the browser says that the machine has 8 GB or less.
- **The game begins with the game's own ground and without the better light.** Our own ground is the dearest step of all. They come by and by if the card has room for them, the ground first in a form that costs half as much, and what the card could bear is kept for the next visit.
- **When pictures come late** the page takes back, on any machine, first the light, then our own ground, and the rounder shapes at last (`src/browser/stepdown.ts`). Who it is, whose it is, shots and shadows stay.
- **Before a screen with many points** the picture gets fewer of them when nothing else is left and fewer than 30 pictures a second come ([better-graphics.md](better-graphics.md#screens-with-many-points)).

Everybody has the rest: only what somebody on the map has becomes round, the unpacked map goes once the game runs, and whoever plays alone keeps no copies of the state.

## How to measure it

    node tools/laptop.ts FOLDER --slow --limit 2500                                                 three games for two on one page
    taskset -c 0-3 node tools/laptop.ts FOLDER --slow --map Meridian --slots LIST --minutes 10      a late battle, with the camera where the most are fighting. --profile: what the longest halts were
    taskset -c 0-3 node tools/laptop.ts FOLDER --slow --match ws://HOST:PORT/play,TICKET --many     a page that only shows a match that another machine plays ([hosted.md](hosted.md))

With `--limit` it says yes or NO to memory, to 28 frames of the logic and to 30 pictures a second, and ends with 1 when something is a NO. So it says when it gets worse.

- **The card** draws nothing, counts, and has the name of an Intel UHD Graphics 620, so the page chooses for that one. What lies on it is counted, since on such a laptop that is the same memory.
- **The two slow processors** are made by control groups: no thread of the browser gets more than a part of one. How large a part says a small piece of work whose time on a quiet machine is known (`tools/laptop/speed.ts`). A second of the processor is worth less on a machine that has much to do: 0.4 to 0.9 of a quiet one on ours. Each line says how much it was. What a thread had too much is taken from its next half second, since the kernel is not exact in such small parts. `--of 0.18` makes an older laptop.
- **How much memory it has** the page asks the browser. `DEVICE_MEMORY=8` in front of any tool that opens the page answers for it: where there is more, the page makes larger pictures itself, and a guest with 8 GB gets none of that.
- **Who holds the memory:** `--heap worker` reads a snapshot of a worker and adds it up by the way to each thing, `--makers` says it of the card, and `rust/x run start` with `memory=yes` of the engine in Rust, natively.

## What it costs

On 1 January 2027, 1366 by 768, Graphics Upscaled as the page chooses it, with `?rust`, on the emulated laptop beside other work, one run each. Megabytes of all processes of the browser behind a garbage collection, and in brackets what lies on the card. Between two collections it was up to 400 more. Since then it has become less: the browser's debugger kept a copy of all files of the game for our tools, 270 MB that no player has (`tools/noanswers.ts`), and much that lay there twice is gone. A machine with 8 GB has 0.8 to 0.9 GB for two players on Tournament Desert after a minute, 1.1 to 1.2 at the highest moment ([loading.md](loading.md#the-highest-moment)), and 0.15 on the card (`tools/watch/memory.sh`, January 2).

| | MB | Frames a second, 30 at most | Pictures a second |
|---|---:|---:|---:|
| Two players, Tournament Desert, the first 15 seconds | 1,460 (213) | 26.1 | 52 |
| after half a minute | 1,247 (293) | 30.2 | 60 |
| the second game, Twilight Flame | 1,337 (307) | 30.2 | 60 |
| the third, Whitehorn | 1,553 (323) | 30.1 | 60 |
| Eight on Meridian, our largest map, after ten minutes, in the thick of it | 2,125 (426) | 29.4 | 55 |
| A guest of a match of 64 that another machine plays, after a minute | 1,276 (153) | 30.0 | 60 |

These rows are of a laptop that was faster than it should be: until the evening of that day the kernel let each thread have up to twice its part of a processor. With the same tool eight on Meridian after ten minutes took 1,585 MB and 331 on the card in the evening, and no halt of the engine's worker was longer than 0.15 seconds but the one in which the debugger began. In the afternoon there had been 14 in 20 seconds; the same commit had none on a machine with less to do, so they were most likely not the game's.

## In a room

    FAST=1 rust/x wasm web && FAST=1 rust/x wasm drawpage
    node tools/netrobot.ts FOLDER --war --large --rust 1 --map Meridian --seconds 900 --lines 25/0,40/0,60/0,90/0.5,125/0,60/1,35/0,80/0.5 --in node,light,light,light,light,light,light,laptop

plays a match of eight people in real time over a real relay and bad lines. The last one has the laptop: the whole page, two slow processors. Computers lead all armies, so that there is a war (`--war`), but the relay waits for nobody less than in a match of people. `--laptop 0.25x2` is an older one, and `--relay-on 7` lets the relay run on it too, as for somebody who hosts. For each minute it says how the clock of all goes, how far behind he is and how far the others are, and how much of a processor his busiest thread had, which shows whether the laptop was as slow as it should be.

On 1 January 2027, fifteen to eighteen minutes each, one run each, with the limits that hold. The clock went at 100 % for all others in every minute of every run, and they were 0.1 to 0.3 seconds behind in the middle.

| A processor, of a quiet one of ours | Map | How long he keeps up | Pictures a second meanwhile | Then |
|---:|---|---|---:|---|
| 0.36 | Twilight Flame, for eight, some 500 things in the end | to the end | 46 to 60 | 2.8 seconds behind at most |
| 0.25 | Twilight Flame | to the end | 49 to 59 | 2.1 seconds behind at most |
| 0.18 | Twilight Flame | less than five minutes | not kept | 78 seconds behind after five minutes |
| 0.36 | Meridian, some 3,200 things | nine minutes, but for the first, in which he was up to 20 seconds behind | 51 to 59 | 1 to 6 pictures a second in some minutes and 56 in others, up to 10.6 seconds behind. He keeps his army |
| 0.25 | Meridian | four minutes | 37 to 58 | a computer leads his army from the sixth minute on, and he does not come back |
| 0.18 | Meridian | five minutes | 55 to 58 | from the eleventh minute on |

As a guest of a match that a machine plays he works nothing out. With 0.13 of a processor, eight armies on Meridian and 3,400 things after fifteen minutes he had 28.8 frames and 42 pictures a second and 1.1 GB, but the first picture came after 129 seconds.

**What held all others up until that afternoon was no slow machine.** Where a worker of its own draws, a page that was three frames behind ran ten a second and was idle three quarters of the time, and the relay took it for a slow one: the clock of all fell to 20 % again and again, 83 % in the mean with one laptop among eight on Twilight Flame and 72 % on Meridian. `FramePacer.isRoundDue` is the repair, and since then the relay slows its clock for nobody ([multiplayer.md](multiplayer.md#the-relay-sets-the-pace)).

**Once a day** `tools/watch/laptop.sh` plays three games for two on it and says by how much memory has grown and speed has fallen since the day before.

## What nobody knows yet

- **What a real card takes.** All of this is our own code. What the driver and an Intel UHD Graphics 620 need for a picture nobody has measured. Intel's paper on the architecture (*The Compute Architecture of Intel Processor Graphics Gen9*) says 24 units with 384 operations a cycle together, and nothing of points or triangles. By count our own ground reads 12 to 17 textures for each point and the game's 4. Where a processor draws a picture with it took about four times as long, and with what a weak card gets of it less than twice ([better-graphics.md](better-graphics.md)).
- **How slow the laptop really is.** One of its processors is taken for 0.36 of a quiet one of ours, by published numbers of Geekbench 6 of which only the laptops' were looked up ([hosting.md](hosting.md#how-old-may-a-computer-be)). Nobody has run the two beside each other.
- **The browser's own twelve tabs,** and a machine that begins to put memory onto its disk.
