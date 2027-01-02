# How many there can be

At full speed: so many units whose rules are worked out in the time that they have, **also in the worst ten seconds** of half a minute. Natively, as on a machine that plays a match for others, with nothing else to do there; each row alone on the map, in the Rust engine by the rules Optimized.

`node judge/limits.ts <Zero Hour> --write` makes the table anew. On several machines: each with `--only sits` and a `--file` of its own, then `--write` with all these lines in one.

<!-- the table -->

The engine of 2027-01-02, on 8 processors, AMD EPYC. With a star: worked out from one thread. With a dagger: more than 2 % of the time was taken from the machine in each run, so there may be more.

**60 steps a second:** 16.7 ms for each

| | 4 threads | 8 threads |
|---|--:|--:|
| who sit and earn | 160,000 | 170,000 |
| who stand on guard | 12,000 | 24,000 |
| who drive | 6,700 | 7,500 |
| who fight, half of them against the other half | 6,600 | 7,100 |
| of all kinds, as in the fortieth minute of a war of 64 | 9,000 | 12,000 |

**30 steps a second:** 33.3 ms for each

| | 4 threads | 8 threads |
|---|--:|--:|
| who sit and earn | 260,000 | 380,000 |
| who stand on guard | 25,000 | 39,000 |
| who drive | 13,000 | 14,000 |
| who fight, half of them against the other half | 9,400 | 15,000 |
| of all kinds, as in the fortieth minute of a war of 64 | 11,000 | 20,000 |
<!-- its end -->

**What the rows are** (`rust/start/src/placed.rs`): who sits and earns is paid every few seconds in the open; who stands on guard is of all kinds that the army of one player can build, 25 apart, and no enemy is near; who drives is the same and goes from one place to another and back, by way of the others, with a new
order every 20 seconds; who fights is half of each of two sides who meet, until they are dead: as long as the ten seconds last. The mix is what all units of 64 computers were at in the fortieth minute of a war.

**More than 8 threads** are not in the table, since nobody has measured them with it. On the one machine with 16 processors on which a battle was measured the second eight saved 7 to 32 percent of the time ([hosted.md](hosted.md), "How much fits"); one with 32 nobody has tried. `--threads 16` on a smaller machine works it out
from one thread and marks it with a star: for 8 threads that came out a tenth better than 8 real ones took.

**What it does not say:** what a page needs beside the rules, to tell of who is in sight and to draw him ([rust.md](rust.md), "What a frame costs in the page"), nor what a machine needs that plays for others to tell each of them what he sees. And a browser needs half as much time again as the same program natively. The rows of those who drive and who fight are rough: a battle with a few more takes another course, and its worst ten seconds were up to half as long again as those of its neighbour. Those who sit and who stand on guard differ by a tenth.

**When it is too much** the clock goes on all the same, and in the page pictures give way first ([large-battles.md](large-battles.md), "When it is too much for the machine"). Then 60 steps become 30, and twice as many have room. 15 steps and fewer are for computers alone ([macro.md](macro.md)).
