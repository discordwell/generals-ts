# What sixty-four armies cost

How long a step of the Rust engine takes while 2 to 64 computer players, medium and hard, fight on one map, everybody against everybody, by the rules Optimized ([large-battles.md](large-battles.md)).
A second has 60 steps. A step that takes longer than 16.7 ms is late, and a second whose steps take longer than a second together slows the game down.

Measured on 2027-01-01 at `e928d3324` on our map Meridian with the same dice each time (seed 7), on a rented server with 8 processors (AMD EPYC) on which nothing else of ours ran: **eight threads, and the clock on the wall.** The picture, the sound and the line to other players are not in it.

**These are times as they were seen, one run each, and a machine of one's own may need less.** Whoever rents out such a server gives its processors to others now and then. How much of this one's time was taken meanwhile nobody noted; on others of the same kind it was between nothing and a third (the eighth number of the first line of `/proc/stat`).
So they say what this match took there, and not how much better one way is than another.

## In short

- **As a program of its own the engine plays 64 armies at full speed.** In half an hour of the match no second took longer than 0.93 s. With 3,800 units and 1,500 buildings a step takes 9 ms in the middle.
- **In the page it nearly does.** In the minutes with the most units a step takes 12 ms in the middle there, one in six takes longer than 16, and the worst second took 1.3 s.
- **With 32 armies and fewer** a step takes less than 5 ms in the middle, in the page too.
- **On a slow server there is nothing to spare:** the program just holds full speed there, and the page comes to two thirds of it in its worst ten seconds.

## By number of players

Minutes 5 to 10 of the match, milliseconds for a step: in the middle, for 99 of 100, and the longest. Beside the players' units and buildings at minute 10 there are 3,000 to 4,000 things that are nobody's, or no unit and no building.

| Players | Units | Buildings | A program: middle | 99 of 100 | longest | The page: middle | 99 of 100 | longest | Memory of the page's engine |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 2 | 86 | 49 | 0.3 | 0.7 | 15.7 | 0.5 | 1.2 | 12.9 | 608 MB |
| 4 | 177 | 86 | 0.6 | 1.1 | 15.7 | 0.8 | 1.6 | 16.3 | 608 MB |
| 8 | 194 | 131 | 0.6 | 1.4 | 14.6 | 0.8 | 1.9 | 29 | 640 MB |
| 16 | 922 | 366 | 1.7 | 3.3 | 14.5 | 2.6 | 6.1 | 74 | 800 MB |
| 32 | 1,717 | 728 | 3.4 | 6.8 | 29 | 4.6 | 10.0 | 69 | 832 MB |
| 64 | 3,838 | 1,472 | 9.1 | 16.1 | 49 | 11.8 | 24 | 78 | 960 MB |

## Sixty-four, minute by minute

| Minutes | Armies left | Units | Buildings | A program: middle | 99 of 100 | longest | worst second | The page: middle | 99 of 100 | longest | worst second |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 to 5 | 64 | 2,632 | 1,134 | 5.6 | 11.9 | 63 | 0.60 s | 8.6 | 18.8 | 128 | 0.87 s |
| 5 to 10 | 56 | 3,838 | 1,472 | 9.1 | 16.1 | 49 | 0.81 s | 11.8 | 24 | 78 | 1.30 s |
| 10 to 20 | 29 | 2,567 | 981 | 10.4 | 18.6 | 76 | 0.93 s | 9.9 | 19.8 | 121 | 1.15 s |
| 20 to 30 | 17 | 2,107 | 669 | 6.2 | 11.0 | 26 | 0.63 s | 7.3 | 14.3 | 27 | 0.81 s |

A page with 64 armies holds 1.1 GB for the engine after half an hour. What the picture holds comes on top.

### On a slow server, with nothing taken away

The same settings in the evening of that day, at `1b8ee3bcc`, when it had been found out how much of a rented processor can be missing: a server of the slowest kind that we had (8 processors at 2.55 GHz), nothing else of ours on it, 0.1 % taken away during the program's run and 0.6 % during the page's. One run each, and another match than above, since the computers had learned something meanwhile.
What counts for somebody who plays is the last column: a step has 16.7 ms.

| Minutes | Armies left | Units | Buildings | A program: middle | 99 of 100 | worst ten seconds, a step | The page: middle | 99 of 100 | worst ten seconds, a step |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 to 5 | 64 | 2,635 | 1,205 | 4.1 | 10.9 | 8.3 | 8.0 | 17.5 | 12.6 |
| 5 to 10 | 51 | 3,569 | 1,535 | 10.0 | 20.3 | 13.6 | 15.4 | 32 | 25.1 |
| 10 to 20 | 31 | 3,598 | 1,462 | 10.3 | 19.3 | 13.5 | 15.8 | 29 | 21.1 |
| 20 to 30 | 19 | 4,439 | 1,228 | 11.8 | 21.3 | 16.4 | 16.1 | 28 | 23.3 |

## What the menu says before a match

Whoever plays alone chooses 16, 32 or 64 armies, and reads before what his computer bears (`src/rust/match/strength.ts`). It goes by these wars of medium and hard computers, each on a map of its own, in a page on rented servers with 8 processors that had more or less other work (2 January 2027, `node judge/limit.ts FOLDER --ways page --threads 6 -- computers=32 map="The Long Thirst" minutes=10,20`). Milliseconds of a step with sixty a second, minutes 10 to 20:

| Armies, map | Threads | Mean | 99 of 100 | Worst ten seconds, a step |
|---|---:|---:|---:|---:|
| 16, Whitehorn | 2 | 8.1 | 18 | 11.0 |
| 16, Whitehorn | 6 | 9.5 | 23 | 13.0 |
| 32, The Long Thirst | 6 | 14.6 | 31 | 19.8 |
| 64, Meridian | 2 | 24.9 | 46 | 33.5 |
| 64, Meridian | 6 | 13.0 | 36 | 28.3 |

- **More threads help only many armies.** With 16 two are as good as six.
- **Brutal and hard computers cost no more than medium ones** over a whole war: natively on one thread the worst ten seconds of 32 came to 10.8 ms a step with brutal ones, and to 13.0 with medium and hard ones.
- **Memory,** of the whole browser without a graphics card, within 25 minutes: at most 2.2 GB with 16 armies, 2.3 with 32 and 3.3 with 64.
- **The guess is rough,** since nobody knows how quick a computer is at this from a few milliseconds of other work. So each match that is played writes down what it has needed there, and the next time the menu goes by that.

## What it was meant to be, and is not

The aim was 5 ms in the middle and 16 at most, in the page, with no step that stands out by more than 30.

- With 32 armies that is so but for single steps. With 64 it is not: 12 in the middle, 24 for 99 of 100, and 44 of 108,000 steps took longer than 30.
- **Half of a step is done by one thread alone:** the scripts of the computer players, what they decide, and what units do to each other. To get much further these have to be divided too.
  Counted for 64 hard computers in minutes 14 to 19, when 4,200 units and 1,700 buildings stood: 18.0 ms on one thread, 5.2 laid on eight, and 2.4 of these are one thread's. The largest of it is what units do to each other behind their turns (0.87), then the plans of the computers (0.59) and the scripts (0.30).
  Plans and scripts have been gone through since, and the battles are the same as before. Most of it did not have to be done at all: a computer that finds nothing to do in a turn has none, what a player has is put in order once for all who ask, and what is the same for several questions is worked out once. The long questions are asked on all threads. Milliseconds of each second with 60 steps that one thread is at it alone, counted from the same states before and after:

  | 64 computers | Plans before | Plans now | Scripts before | Scripts now |
  |---|---|---|---|---|
  | hard, minute 14 | 36.5 | 20.4 | 19.6 | 13.6 |
  | hard, minute 20 | 32.2 | 17.8 | 17.4 | 11.1 |
  | of all four levels, minute 9 | 82.6 | 37.2 | 11.9 | 10.6 |
  | of all four levels, minute 14 | 113.7 | 46.6 | 11.9 | 10.6 |
  | hard, each with a large army, 20,000 units in all | 77.3 | 29.9 | 45.0 | 17.0 |

- **Single long steps:** in the first two of a match all armies begin to build at once (128 ms in the page). Three others were as long in the program as in the page (29 to 67 ms): in them the engine looked through all that it remembers of the ground, to throw away what is old. Since then it does that a little at a time, and in a match played twice without that change and twice with it such a step is gone.
  The first two tables are from before, and also from before two other changes: computers whose scripts take turns (counted, the scripts cost 37 to 40 % less and a step 2 to 6 %, in two matches; the worst ten seconds did not get shorter in all of them), and searches for ways that stop after so many cells.
- **Steps that stand still:** now and then the page takes 100 to 400 ms for a step that takes the program a few, and not the same one in the next run. On rented servers the program itself stood for seconds too, so some of that is the machine. How much is the browser's nobody has found out.

## By the rules Original

Original ends at eight players, and on our own maps its computers build next to nothing (7 units each at most), so this match says nothing about it. The trial fight without bases compares the two orders in which a step can be done ([fast-order.md](fast-order.md)). One thread each, the processor's time in the middle:

| So many against so many | Optimized | Original |
|---:|---:|---:|
| 250 | 0.14 ms | 0.25 ms |
| 1,000 | 0.81 ms | 1.27 ms |
| 2,000 | 1.57 ms | 2.64 ms |
| 4,000 | 3.62 ms | 5.87 ms |

Only Optimized uses more than one thread. The published C++ itself has not been measured here.

## To run it again

With a folder of Zero Hour that has Generals in `ZH_Generals`, nothing else at work on the machine, and where its processors are not taken away:

```
node judge/limit.ts FOLDER --ways native,page --threads 8 -- computers=64 map=Meridian minutes=5,10,20,30
FAST=1 THREADS=1 rust/x run fight time 4000 900 [exact]
```

The first says at its end whether all ways came to the same: a program and Chromium had the same state after 108,000 steps, to the last bit. `deep=1` says what the longest steps were spent on.

**Before and after a change** nobody needs a quiet machine: `--threads 1 -- ... count=1 laid=8` counts the instructions of the processor, which are the same whatever else runs, and lays what threads can share on eight. Linux allows it where `kernel.perf_event_paranoid` is 2 or less. For the truth about speed these numbers are no good: they take five instructions for a nanosecond,
and where one thread waits for memory it gets done less than half of that. For the minutes above they say 4 ms in the middle and not 9.
