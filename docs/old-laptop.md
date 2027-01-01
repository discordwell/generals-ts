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
- **The two slow processors** are made by control groups: no thread of the browser gets more than a part of one. How large a part says a small piece of work whose time on a quiet machine is known (`tools/laptop/speed.ts`). A second of the processor is worth less on a machine that has much to do: 0.4 to 0.9 of a quiet one on ours. Each line says how much it was.
- **How much memory it has** the page asks the browser. `DEVICE_MEMORY=8` in front of any tool that opens the page answers for it: where there is more, the page makes larger pictures itself, and a guest with 8 GB gets none of that.
- **Who holds the memory:** `--heap worker` reads a snapshot of a worker and adds it up by the way to each thing, `--makers` says it of the card, and `rust/x run start` with `memory=yes` of the engine in Rust, natively.

## What it costs

On 1 January 2027, 1366 by 768, Graphics Upscaled as the page chooses it, with `?rust`, on the emulated laptop beside other work, one run each. Megabytes of all processes of the browser behind a garbage collection, and in brackets what lies on the card. Between two collections it was up to 400 more. Since then it has become less: the browser's debugger kept a copy of all files of the game for our tools, 270 MB that no player has (`tools/noanswers.ts`), and much that lay there twice is gone. A machine with 8 GB has 0.9 GB for two players on Tournament Desert after a minute, 1.2 at the highest moment, and 0.24 on the card (`tools/watch/memory.sh`).

| | MB | Frames a second, 30 at most | Pictures a second |
|---|---:|---:|---:|
| Two players, Tournament Desert, the first 15 seconds | 1,460 (213) | 26.1 | 52 |
| after half a minute | 1,247 (293) | 30.2 | 60 |
| the second game, Twilight Flame | 1,337 (307) | 30.2 | 60 |
| the third, Whitehorn | 1,553 (323) | 30.1 | 60 |
| Eight on Meridian, our largest map, after ten minutes, in the thick of it | 2,125 (426) | 29.4 | 55 |
| A guest of a match of 64 that another machine plays, after a minute | 1,276 (153) | 30.0 | 60 |

So a game for two stays far below 2.5 GB, and eight on the largest map are 51 MB above it. That one was measured three times in an afternoon: twice it went at full speed, and once with 20 frames a second and a halt of two seconds, and nobody knows why. In the last run there were 14 halts of 0.15 to 0.46 seconds in 20 seconds, while the debugger looked on. How the page of a guest goes late in a match of 64 is not known: the machine that played it for all was the slow one in that run, with 14 to 27 of its 60 steps a second, and the page was idle for 61 of 100.

## What nobody knows yet

- **What a real card takes.** All of this is our own code. What the driver and an Intel UHD Graphics 620 need for a picture nobody has measured. Intel's paper on the architecture (*The Compute Architecture of Intel Processor Graphics Gen9*) says 24 units with 384 operations a cycle together, and nothing of points or triangles. By count our own ground reads 12 to 17 textures for each point and the game's 4. Where a processor draws it took three to six times as long.
- **How slow the laptop really is.** One of its processors is taken for 0.36 of a quiet one of ours, by published numbers of Geekbench 6 of which only the laptop's was looked up. Nobody has run the two beside each other.
- **The browser's own twelve tabs,** and a machine that begins to put memory onto its disk.
