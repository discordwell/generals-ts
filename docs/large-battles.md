# Large battles

What "Rules: Optimized" means in a skirmish and in a room, beside the known faults that are repaired ([repairs.md](repairs.md)): thousands of units. "Original" is the game of 2003 bit for bit, with its limits and its faults. None of this is translated.

**People play it in the crate `rust/large`: change it there.** `src/engine/large*.ts` has the same for the fallback and is finished (`largeground.ts` is `ground.rs`, and so on; `largepath.ts` is `taut.rs`); `Large.on` (`src/engine/large.ts`) says whether the running game has them; with the original's rules none of this code runs, in either engine.

Ways, places of groups and places to shoot from are the same in both, node by node, but where two ways cost the same. In Rust the crowd goes by the same numbers and rules, but all look at the same moment and are then moved together
([fast-order.md](fast-order.md)), so it is the same as a whole and not unit by unit. What differs on purpose: who waits for a way gets it side by side with many others, and where two of them choose the same place to shoot from the one who has waited longer gets it, and the other one chooses again. What an order counts of who goes through which gate is
worked out anew in each frame in which somebody asks.

The scenes of `judge/many.ts` in both, at 045911cf, each of the first three rows in one go on one machine that had other work too: `judge/rustpaths.ts` writes the scene, `judge-paths march=3600` plays it ([rust.md](rust.md)). Rust with one thread; it comes to the same state with eight.

| | frames | there, TypeScript | there, Rust | with 60 steps | ms in the middle, TypeScript | Rust |
|---|--:|--:|--:|--:|--:|--:|
| 1,000 of three kinds through a gap | 6,000 | 838 | 837 | 860 | 12 | 3.1 |
| 2,000 tanks | 1,500 | 37 | 39 | 40 | 36 | 11 |
| 4,000 tanks | 3,600 | 2,172 | 2,211 | | 54 | 12 |
| 1,000 against 1,000, alive | 1,200 | 1,492 | 1,490 | 1,533 | 88 | 14 (on another machine) |

Since whoever is barred goes past those who stand (below), 867 of the first row are there after 6,000 frames.

## How a game says it

`GameInfo.getRules()` is `RULES_ORIGINAL` (0) or `RULES_LARGE_BATTLES` (1). `GameLogic.startNewGame` sets `Large.on` before the map loads, and the end of `GameEngine.reset` takes it back, so what a large battle has built
is taken down under its own rules. A mission is always the original's.

- **Settings of a game**, as they are sent, kept and written at the head of a recording: `R1:` behind the eighth slot (`S=...:X:X:R1:;`). The original reads eight slots and passes over what follows.
- **Saved games**: a block `CHUNK_Rules` before the map. The original passes over a block that it does not know.
- A game by the original's rules says nothing in either place: its files are the same byte for byte.
- **They are the default** in a skirmish and in a room, as "Optimized". Beside the game's window stands the choice of the page (`src/browser/page/rules.ts`), and `Rules` in `Skirmish.ini` or `Network.ini` remembers it.
- In a room the host chooses and all see it. With the lock beside the choice he fixes the rules for all games of the room, whoever is the host then: `fixed` in `src/net/protocol.ts`.

To try it: `node judge/many.ts <folder> --scene block --count 2000 --large` without a screen, or `node tools/play.ts <folder> --map <name> --large "many block 2000" "wait 60" look times` in a page.
`tools/many.ts` has the scenes. `node judge/netplay.ts <folder> <map> --large` plays one such game in several engines and compares their states.

## Paths

Files named here, in "Groups" and in "The crowd" lie in `rust/large/src`.

The original searches the map anew for each unit, 5,000 cells a frame for all together, and its queue holds 511. Here the ground is searched once and for all, and a unit only reads off its way.

- **The ground** (`ground.rs`). For each kind of mover (surfaces of its locomotor, whether it crushes fences, how many cells wide it is) a cell is closed or costs something: a step 10 or 14 as in the
  original, more beside a wall, a little more beside a building, more on a cliff. A building of which nothing stands yet is closed for new ways, but not for who is on his way already. The map is cut into tiles of 16 by 16 cells, a bridge is a sheet of tiles of its own. Where two tiles touch, each open stretch of at most 8 cells is a gate.
  Each tile knows for each of its gates the direction and the cost from every cell: small flow fields toward gates, not toward goals, so one set serves all goals of all units.
  All kinds are made at the start of a game. When cells change (a building, a bridge, a wall) only the tiles whose cells or gates differ are made anew, before that kind of mover gets its next path: a third of a millisecond.
- **The way** (`trace.rs` searches, `taut.rs` makes the corners, `way.rs` is what units ask). For the goals in a square of 8 by 8 cells one search over the gates gives the cost from every gate, a few thousand steps for the whole map. It is kept until the ground changes. A unit
  takes the gate that is cheapest from its cell, follows the fields from gate to gate, and the line is pulled taut: straight wherever the ground allows it at no higher cost. The result is a `Path` like the original's,
  whole, with corners only, and what draws or saves a path stays as it is. It costs less than a tenth of a millisecond, and with a new goal half of one.
  In Rust a search looks toward the tile from which somebody asks (A*, with what the way would cost over open ground), so it meets a strip of the map and not all of it. Of ways that cost the same it takes the one to the gate with the lower number: what comes of it is the same from wherever somebody has
  asked before, and may be another way than in TypeScript, as long. A search is kept until something changes that it has reached. Whoever goes into a building from more than 50 cells away has the way up to its wall read off the ground too, and only from there on the original's search goes over the cells.
- **It looks at the ground and not at units.** How units pass each other is the crowd's matter. Only near its start and near its end the way of somebody who goes alone or is stuck goes around those who stand there.
- **Following it** (`follow.rs`). A unit aims at the next corner, and a few cells before it at a point behind it. Corners that it has passed are taken from the path, so it never turns back. If something was built
  on the way, or the unit was pushed behind a wall, the path is made anew from where it is.
- **Whose ground it is** (in Rust). Whoever plays by what he sees has ways that do not tell him more ([seen-only.md](seen-only.md)). The ground is made of tiles that several grounds share. Where a player takes the map to be otherwise than it is, he has for each kind of his units that has asked for a way a ground of his own: the true one, with other tiles where a building stands of which he does not know, or has fallen without his knowledge. All else is the same memory. It is made anew where the true one is, and where he comes to know of something; then whose way
  leads through it asks for another one. Each sixth step it is asked of every such building who sees it, and a unit that is about to walk into one has found it. Two armies of 5,000 on the largest map, one of a person, take 1 to 2 of 100 longer with it.
- **The queue** grows and forgets nobody. It gives out so many ways in each frame that all who wait have theirs within half a second. The original lets a unit that asks twice within three frames stand for a second or two. Here a new order of the player does not count for that.
  In Rust the first four of a step search together, then eight, and so on, and no more begin once 2,500 cells have been looked at the original's way (at 60 steps a second). Who stands in closed ground looks at up to 30,000, and sixty-four of those at once made single steps of most of a second. Cells are counted and not time, so every machine stops at the same one.
- **What is odd goes the original's way**: into a building that is no obstacle to the unit, and on walls. A way that ends against a building ends a step before it, as in the original. Who comes out of a building takes the side of its goal.
- **No way there:** the unit goes to the open cell nearest to the goal that it can reach, as in the original, also when it is walled in.

## Groups

`group.rs` gives each unit of an order a `LargeOrder`, which is saved with it.

- **Places.** Each unit gets a place of its own in a block around the goal, wider than deep. The places are found by going outward from the goal, so nobody stands behind a wall that is near. Who is in front gets a place in
  front, who is on the left one on the left: ways do not cross. In front is what lies deepest by the way, not in a straight line, so nobody has to pass through those who have arrived. A formation keeps its offsets.
- **As near as each can get.** Whose ways end more than 8 cells apart get their places apart (`byReach`): who climbs over a cliff does not wait below it with a tank. Places beside a wall are left out, but not for one unit alone or for the very place that was clicked.
- **Fewer than 40** stay together: one way for all to the goal, in three columns side by side, and only the last steps differ. Each place has room for the largest of them with its whole length. Who will be there first, since he is near or
  fast, gets the deepest one, and places are changed as long as that makes the ways shorter (`keepOrder`), so a small group arrives in the order in which it stood.
- **From 40 on** each unit takes its own way. Where a way bends, everybody would graze the same corner. So who turns sharply passes close to it, who turns little passes further out, up to 20 cells or as far as the ground
  is open.
- **A bridge** is entered and left over its whole width: who is on the left of his group keeps to the left.
- **Narrow places.** For one unit a gap of three cells is as good as a road, for 500 it is not. From 5 units on a group has a ground of its own, on which places less than 14 cells wide are dear. And each order counts how
  many it has sent through each gate: the more, the longer the next one would have to wait there. So a large crowd divides itself among all the ways that there are, also longer ones.
- **Attackers** follow the way to the victim until they come into range, and take the place in range and in sight that they reach first among those who stand there. When a group attacks one victim, the front goes in so
  far that the rows behind it come into range too, or as near to that as there is room: at the edge of its range it would keep them out. Who finds no place that is nearer waits, and asks again after two seconds. Where he comes into range
  on a bridge he looks for his place on that bridge, and else behind those who stand there.

How long ways are, 400 random pairs of places on each of five maps, against the original's search: 99.5 to 100 of 100 in the middle, 102 at 95 of 100, 108 at most, and never none where the original has one.
Groups of 1, 6 and 24 over four ways: one alone and six arrive as fast as the original's, within 3 of 100. Of the 24 all arrive within 3,300 frames; in the original 17, 24, 23 and 14 do.
Of 500 with one order through the middle of an eight-player map 435 are there after 5,400 frames and all after 7,800, where one alone needs 2,600. When the prices for narrow places and for
waiting came, 496 were there after 5,400 frames in place of 382. Of 2,000 half are there after 6,000 frames and 1,766 after 9,000: the gaps let no more through.

## The crowd

In the original two that touch each other stop, one asks for a new way or is sent aside with one, and with a thousand of them nobody gets anywhere. Here nobody asks for a way because somebody stands in it.

- **Who stands where** (`Crowd` in `crowd.rs`): places, sizes, speeds and sides of all that walks or drives lie in arrays of numbers, sorted into squares, as they were at the end of the last frame. Whoever moves
  reads these and none of the others' objects. Who is on his way and gets on counts as going where he wants to, also while he turns or waits for a moment (`GOING`): the others follow him and do not go around him. So it does not matter whose turn comes first, and a look at the neighbours costs next to nothing.
- **Steering** (`steer`, from `AIUpdateInterface.doLocomotor`). The way gives the point to drive to. The unit looks how long eleven directions around it stay free of the others, as fast as they drive now, and takes the best: straight on if
  that is free for a second and a half or as far as the unit still has to go, else a little to the side, rather to the right, and rather on the side that it has taken already. How fast it goes depends on who is in front. Its locomotor does the rest as in the original, so a tank
  turns before it goes elsewhere and never slides. Of two that touch all the same the one behind falls back.
- **Letting pass** (`askToPass`, `placeAside`). Who stands in the way of somebody of his own side and has nothing to do moves aside as far as needed, out of his row when
  there are neighbours on both sides, and goes back two seconds after the last one has come through.
- **Out of a factory.** Without a rally point all go to the same place before the door. As in the original whoever stands there is sent away, further off and for good. Whoever comes out does not stop before the door (`isComingOut`), and both go through others
  who stand in their way (`goesThroughOthers`).
- **Arriving** (`isPlaceFull`). Who does not come nearer for a second and a half, near his own place or at the edge of his group's block, and has somebody of his own before him who stands, stays where he is.
  Not so who wants to get in somewhere, to dock or to attack. A soldier who ends his way inside of another one, as those do who leave a transport, goes on to the next free place (`settleDown`). Soldiers who get into the same thing go
  through each other at its door.
- **A new way** is asked for only by who has not come nearer for two seconds with somebody at rest in front of him, once in five seconds: it leads around those who stand. Who waits in a queue goes on waiting (`isBarred`).
- **Where ways meet** several can lock each other for ever, each before the other. As in the original who is stuck goes through others then: whoever has not come nearer for three seconds goes for one and a half through those of his side
  who are on their way too and have farther to go than he (`letsThrough`). So of a knot one is always free, and the others after him. Who waits before what he attacks does not do it.
- **Before parked cars** (in Rust). The path finder goes by cells, so between two cars that stand there it sees a way where a soldier has no room. Whoever has not come nearer for five seconds, and has looked for a new way meanwhile, goes for three seconds past those who stand, too (`past`), unless they
  are enemies: with them one shuts a passage. Before that one of some 400 who were sent across a map stood for ever half way. A soldier who goes to attack does so after a second where a vehicle bars him: his own tanks shoot from farther away than he, and stand side by side before him.
- **Out of a transport** (in Rust) all go to the same point before its door, one behind the other. Who finds somebody on it looks for a free place beside him, and does not wait behind him.
- **Running over** stays a rule of the game: who can be run over is no obstacle, and only for such two, for a train and for those who carry a bomb or want to get in the touch itself is worked out as in the original.
- **Soldiers** walk through each other in the original. Here they keep six tenths of their size apart, or a thousand of them would stand in one place and fire. A mob still swarms.
- **On the path finder's map** each cell knows who stands in it and whose place it is, in two arrays (`PathfindCellBlock.m_posUnit`, `m_goalUnit`).
- **Not each frame:** a unit far from its goal looks at its order in each sixth frame, and in any case when it may look for a target again, and steers in each second one, each unit in another. What only watches over itself (a horde, the look of a weapon) sleeps in between. Pictures and riders
  follow a vehicle once a frame and not with each step of the computation. The threat and value of places, which only computer players ask for, are not kept in a game without one; when one takes somebody's place they are counted at once.
- **Looking for units** (`LargeCrowd.nearby`): a search asks the arrays for all units of the wanted players in range, nearest first, and touches the objects one by one until its filters allow one. The cells of the partition manager hold only what is
  no unit on the ground: buildings, aircraft, shots, crates, wrecks.
- **What is destroyed** leaves pieces as in the original, but not more than 200 at once and 3 more in each frame. In Rust none where more than 2,000 units are on the ground.

Two things serve both sets of rules, since they change nothing: a search for enemies passes by the squares of the map in which only friends stand (`PartitionFilter.getPlayers`), and the queue of the updates moves numbers instead of objects.

## Small games

These rules are the default, so they have to feel right with two players and ten tanks too. The same orders and games by both rules, on the evening of 2026-12-31:

| | Original | Large battles |
|---|---:|---:|
| 130 skirmishes of 2 to 8 computers: earned by each up to frame 2,000 | 167 | 176 |
| up to frame 4,000 | 2,558 | 2,637 |
| up to frame 8,000 | 9,845 | 9,772 (±60) |
| Buildings and units built up to frame 8,000 | 9.9, 27.6 | 10.0, 27.3 |
| 24 duels of a hard computer against an easy one: the hard one ahead at the last look, and frames until it is over (looked at every 1,000 to 2,000) | 24; 14,700 | 24; 13,600 |
| One order to 5 tanks on four maps, frames until the last one is there | 945 | 969 |
| 10 tanks | 1,265 | 1,270 |
| 30 tanks; so many of 100 stay elsewhere | 1,756; 33 | 1,579; 1 |
| Tanks, soldiers and light vehicles, 8 of them | 1,269 | 1,088 |
| Three tanks against three, both on an attack move: frames until one side is gone | 752 | 728 |
| Ten against ten | 859 | 775 |
| Five soldiers into a house, eight into a vehicle | 359, 290 | 367, 296 |

By other hands, with rules number 2: eight tanks out of a factory without a rally point stand 57 around their middle in place of 65, none in another one and none in the door. One vehicle sent right beside a wall stops 5 from there in the mean, and 9 by the
original's rules. Two to seven supply trucks bring the same within 2 of 100. In 110 more skirmishes (rules number 1) each had earned 2.6 of 100 more (±0.8) up to frame 4,000 and 1.8 less (±0.8) up to 8,000.

What differs by intention: a group goes all the way to the place that was clicked, where the original's stops around it, so 5 tanks take 120 frames for a short move in place of 90. And who stands idle in the way of a group makes room and
comes back, where the original's group goes around him.

## The same on every machine

Whole numbers in all costs, no clock, no order that depends on a hash or on equal keys. What is remembered (tiles, costs from gates) is a function of the ground alone, so a game that was loaded or caught up
works it out anew and gets the same. How much is done in a frame counts requests and never asks what is remembered already.
The crowd computes with the numbers of JavaScript and only adds, multiplies, divides and takes roots, which every processor and browser does alike; what it hands to the rest of the logic is rounded as a `Real`.

## What it costs

`node judge/many.ts <folder> --scene block|gap|bridge|armies --count N [--large] --last 300`, the largest map. `block` has one kind of tank, the others a tank, a light vehicle and a soldier in turns; `armies` has half of them on each side. Rented
machines with other work on them, one thread; milliseconds for a frame of the logic, in the middle and for 95 of 100. The same scene varies by a third from run to run.

| Scene | Units | Original: on their way within a second | never go | ms | Large battles: on their way within a second | never go | ms |
|---|---:|---:|---:|---:|---:|---:|---:|
| One order for all | 500 | 335 | 0 | 14 / 44 | 500 | 0 | 8 / 13 |
| | 1,000 | 171 | 489 | 37 / 78 | 1,000 | 0 | 18 / 29 |
| | 2,000 | 69 | 1,489 | 44 / 75 | 2,000 | 1 | 38 / 51 |
| | 4,000 | | | | 4,000 | 0 | 107 / 151 |
| Through a narrow gap | 1,000 | 260 | 486 | 36 / 62 | 1,000 | 0 | 30 / 45 |
| | 2,000 | 51 | 1,486 | 36 / 66 | 2,000 | 0 | 60 / 83 |
| Over a bridge | 1,000 | 238 | 489 | 32 / 59 | 1,000 | 0 | 29 / 47 |
| | 2,000 | 137 | 1,489 | 46 / 62 | 2,000 | 0 | 61 / 98 |
| Two armies | 500 | 81 | 43 | 39 / 64 | 500 | 0 | 26 / 47 |
| | 1,000 | 82 | 459 | 43 / 65 | 999 | 4 | 44 / 70 |
| | 2,000 | 88 | 1,576 | 59 / 80 | 1,962 | 73 | 77 / 96 |

By the original's rules most of the 2,000 stand and cost little. The same battle with 1,000 tanks on each side that face each other at once, one run after the other on a calm machine, in the middle and for 95 of 100: 53 / 92 ms before this work,
49 / 88 by the original's rules now, and 25 / 37 as a large battle; in millions of instructions, which do not depend on what else the machine does, 259 / 493, 223 / 431 and 79 / 170.
4,000 that stand take 5 ms. In the page on an Apple M4 Max, drawn by its graphics chip, the logic of 1,000 against 1,000 takes 19 to 25 ms in the middle and 29 to 31 for 95 of 100.

### When it is too much for the machine

**A second of the game takes a second, and the picture gives way.** All frames that are due run before the next picture is made (`GameEngine.updateLogic`), and the twins hear only of the last one of them: whatever was to be seen or heard in the others comes with it, whole. So a picture waits for the logic and never the logic for
a picture. 250 ms behind the last picture there is one all the same (`LONGEST_PICTURE`), and where it takes most of that time itself the logic has as much time again: a machine whose logic alone takes longer than its frames last would show nothing else. Up to a second is made up for, more than that nobody sees in a hurry.
Time in which a map was loaded or nobody saw the page is none of the game (`FramePacer.forgive`).

With the engine in Rust that is for browsers that do not let a page share memory, and for missions and recordings. Else its rules have a thread and a clock of their own, and the picture costs them nothing ([rust.md](rust.md), "In the page"). What gives way then, in this order, and comes back by itself, one thing after the other, when there has been room for it for ten seconds, and for longer each time that it had to go again (`src/browser/comeback.ts`):

1. **Pictures.** The page makes one tape for each time that it hears of the rules, as often as it can, and the worker that draws shows what moves on its way between two tapes, so that 15 tapes a second look like 60 pictures. Where there are fewer processors than threads that work (the rules, the page, who draws, and the browser), and the
   rules begin late, the screen gets 60, 45, 30 and 20 pictures a second, each of them standing equally long: on a screen with 60 that is 30 and 20. Where there are processors enough, 60 are as few as it goes, and that only when it was not enough that the page hears less often of the rules, which nobody sees. The worker that draws does the same by itself when one picture takes its processor longer than a turn of the screen (`Even` in `src/browser/sparing.ts`), since pictures after one turn and after two by turns look worse than all after two.
2. **What is only to be seen** (`src/browser/sparing.ts`): the better light, then our own ground and the rounder shapes, then smoke and debris that do not matter, which the original leaves out by the same rule. What the graphics card has no time for goes by itself, whatever the processors do (`src/browser/stepdown.ts`). The engine's worker then leaves half of its time to the others (`untilNext` in `src/browser/page/worker.ts`).
3. **Steps of the game:** 30 a second in place of 60, for all from the same frame on (`src/rust/steps.ts`). Where there are processors enough for all threads fewer pictures hardly help the rules, and this comes first but for two things: what they tell the page they tell on their own thread, so with a battle too large for them it hears of every second frame, and then there are no more than 60 pictures.

4. **Only then the number of units,** and only if the host has said so before the match: the pro rule `units` ([pro-rules.md](pro-rules.md)). Nobody has it who has not chosen it.

And where the clock still is slowed for want of time:

| Where | When | |
|---|---|---|
| The page, alone | The rules are more than a second late: what is beyond that is dropped (`desk.rs`, `framepacer.ts`) | A single step that takes longer than a second |
| The page, without shared memory, in a mission or a recording | Rules and picture together need more time than there is, with one picture in 250 ms | The picture has given way by then. Three missions that nobody played, minutes 2 and 3, on an emulated laptop of 2018: full speed, and the page at work for a third to a half of its time (`tools/nightspeed.ts --only mission`) |
| The page, alone | Nobody sees it: the browser says that it is hidden, or has asked for no picture in three seconds (`isUnseen` in `src/browser/sparing.ts`) | The game stands still, as it always has |
| The machine that plays for a room | It is more than 250 ms late (`BEHIND` in `rust/host/src/play.rs`), though the game has 30 steps by then: with 64 strong armies, from minute 14 on | [hosted.md](hosted.md) |

The relay slows it for nobody, unless more than half of all machines cannot do more ([multiplayer.md](multiplayer.md#the-relay-sets-the-pace)).

With 57 ms for each picture and 22 for each frame, which was half of full speed when the picture came first, it is full speed now, with 6 tapes a second. Where another worker draws, the screen still shows up to 60 pictures between them.

Fast forward, and whoever is more than three seconds behind the others in a room, run as fast as they go. In a room the relay slows the clock for nobody, unless more than half of all machines cannot do more ([multiplayer.md](multiplayer.md#the-relay-sets-the-pace)).

Before the picture gave way, on an Apple M4 Max, 1440 by 900, with a later and a sooner picture:

| | Speed of the game | Pictures a second | Logic, ms | Picture, ms |
|---|---:|---:|---:|---:|
| 1,000 against 1,000, before | 64 to 99 % | 5 to 11 | 23 to 39 / 31 to 52 | 10 to 20 |
| after | 83 to 94 % | 15 to 20 | 19 to 25 / 29 to 31 | 9 to 12 |
| 500 against 500, after | 100 % | 28 to 30 | 9 to 12 / 13 to 18 | 5 to 10 |

On rented machines with eight processors and other work on them, 4 threads, 30 steps a second, what the page heard of in its worst ten seconds, each once (`node tools/nightspeed.ts FOLDER` counts by the clock of the rules since then, and says what the page heard of beside it):

| | The page calls for each frame, pictures give way | The rules go by themselves |
|---|--:|--:|
| 10,000 who sit and earn, 1,000 against 1,000 beside them | 30 % | 92 % |
| the same, since those who sit sleep | | 99 % |
| 200 superweapons fired in one frame | | 100 % |

To measure it: `node tools/play.ts <folder> --map NAME --large --settings best --pictures 60 --size 1440x900 "many armies 1000" "wait 240" "pace 10" "pace 10" "pace 10" times look`.

## Fixed numbers of the original

What stands in the way of thousands, what happens when it is reached, and what a large battle does. With the original's rules all of it stays, since it decides who moves.

| What | In the original | When it is reached | In a large battle |
|---|---|---|---|
| Units that wait for a path | 511 (`PATHFIND_QUEUE_LEN`) | The unit is forgotten, in silence: `queueForPath` says no, and nobody looks at that. It stands until it gets another order. GeneralsX does the same | Grows |
| Cells that the path finder looks at in a frame | 5,000 | The others wait | Does not count: ways are read off |
| Cells of one search for a place to shoot from, for safety, or around whoever stands in the way | 2,500, 2,000 and 2,000 | There is no such way | Ways are read off; only the search for safety keeps its 2,000 |
| Cells around a goal that is taken, in which a free place is looked for | 400, some 20 by 20 | The unit heads for the taken place, or its order fails when it follows several points | 40,000, and a group has a place for each. Landing and closing in on a target keep the 400 |
| Infos of cells, for all that stands and for the search that runs | 30,000 (`CELL_INFOS_TO_ALLOCATE`); some 2,000 tanks hold them all. GeneralsX has 60,000 where it does not keep to the original's rules | Searches break off without a path, and new units stand on no cell | None: ways are read off, and who stands where lies in arrays |
| Things in one order | 255: a byte counts them (`GameMessage`) | It begins at 0 again. Of 300 units that are chosen at once the logic hears of 44, of 255 of none | As many as are chosen |
| Things of one kind in an order of a recording | 255: a byte | As above | Written as several rows, which the original's reader knows |
| Taking units out of what is chosen | For each one a new group of all others | 2,000 out of 4,000 take most of a second | All at once |
| Memory for sounds that are not packed | As the game's files say | The oldest goes, and the next shot reads it from the disk | 16 times as much |

Beside these numbers one fault: the radius of an area grows with its distance from the southern edge of the map (`PolygonTrigger.updateBounds` adds where it should subtract). Computer players in the north guard and look for supplies as far as
the whole map is wide. In a large battle it is the area's own.

And one number that is no limit for thousands but for large maps: the path finder has layers for 13 bridges (`Pathfinder.addBridge`). All others are drawn, and nobody finds a way over them. In a large battle each bridge has one.

The same search has 30,000 infos for the cells it looks at, and each cell of a building took one of them (`Pathfinder.newMap`). On a map with some thousand houses none were left: nobody found a way into a building, and where a house fell the ground stayed closed. In a large battle buildings take none, as in the repaired path finding of the reference.

A way into a building, to capture it or to get in, is still looked for as in the original, in all directions and over 30,000 cells at most. Where that ends without one, such as for a derrick behind a river, the unit goes up to the building by a way of its own first (`Pathfinder.findPath`). In TypeScript soldiers then stand at the wall of a house and do not go in; in Rust they do. Into one house to which scripts send them none of 60 groups got by Original, none of 13 by Optimized in TypeScript, and 41 of 43 in Rust.

Who captures, hacks or sets a charge is near enough at the range of his ability, but the original then looks for the building 2.5 less far (`SpecialAbilityUpdate.isWithinStartAbilityRange`). Whoever came to a stand in between stood beside an oil derrick for the rest of the game. In a large battle he begins.

These are far enough away, or change only what is seen, and stay in a large battle too:

- What a click, a box, a double click or a key may choose: as many as there are, unless the game's files set a limit (`MaxSelectionSize`). A squad holds any number.
- The numbers of objects have 32 bits. Lists in saved games are counted in 16 bits: 65,535 units. So are the units in a cell of the partition manager and those who look at a cell of the shroud: 32,767.
- Room to build and to load: the queue of a factory, the places in a transport and in a tunnel come from the game's files and are rules.
- The way over several points: 16 for each unit (`MAX_WAYPOINTS`).
- The control bar shows the commands that all chosen units have in common, 18 at most (`MAX_COMMANDS_PER_SET`).
- Seen only: particles (the least important go first, and the player's options set how many), 512 silhouettes behind buildings, 500 scorch marks, 20 lights at once on the ground, 1,000 paved places of buildings, 256 marks where an order goes, and the tracks of vehicles, whose number comes from
  the game's files: who comes too late leaves none.
- Heard only: so many sounds at once as the game's files say, and those of lower priority are not heard.
- The radar has no limit but for its 64 events. Meshes, shadows and lines are drawn in as many batches as they need.
