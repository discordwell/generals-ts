# Large battles

The second set of rules, beside the original's: thousands of units. None of this is translated. `Large.on` (`src/engine/large.ts`) says whether the running game has them; with the original's rules none of this code runs.

## How a game says it

`GameInfo.getRules()` is `RULES_ORIGINAL` (0) or `RULES_LARGE_BATTLES` (1). `GameLogic.startNewGame` sets `Large.on` before the map loads, and the end of `GameEngine.reset` takes it back, so what a large battle has built
is taken down under its own rules. A mission is always the original's.

- **Settings of a game**, as they are sent, kept and written at the head of a recording: `R1:` behind the eighth slot (`S=...:X:X:R1:;`). The original reads eight slots and passes over what follows.
- **Saved games**: a block `CHUNK_Rules` before the map. The original passes over a block that it does not know.
- A game by the original's rules says nothing in either place: its files are the same byte for byte.
- The player chooses in the menu of a skirmish or in the room, in a box of the page beside the game's window (`src/browser/page/rules.ts`).

To try it: `node judge/many.ts <folder> --scene block --count 2000 --large` without a screen, or `node tools/play.ts <folder> --map <name> --large "many block 2000" "wait 60" look times` in a page.
`tools/many.ts` has the scenes. `node judge/netplay.ts <folder> <map> --large` plays one such game in several engines and compares their states.

## Paths

The original searches the map anew for each unit, 5,000 cells a frame for all together, and its queue holds 511. Here the ground is searched once and for all, and a unit only reads off its way.

- **The ground** (`largeground.ts`). For each kind of mover (surfaces of its locomotor, whether it crushes fences, how many cells wide it is) a cell is closed or costs something: a step 10 or 14 as in the
  original, more beside a wall, more on a cliff. The map is cut into tiles of 16 by 16 cells, a bridge is a sheet of tiles of its own. Where two tiles touch, each open stretch of at most 8 cells is a gate.
  Each tile knows for each of its gates the direction and the cost from every cell: small flow fields toward gates, not toward goals, so one set serves all goals of all units.
  When a cell changes (a building, a bridge, a wall) only its tile and the neighbours are made anew, before the next path is given out.
- **The way** (`largeway.ts`). For a goal's tile one search over the gates gives the cost from every gate, a few thousand steps for the whole map. It is kept until the ground changes. A unit takes the gate that is
  cheapest from its cell, follows the fields from gate to gate, and the line is pulled taut: straight wherever the ground allows it at no higher cost. The result is a `Path` like the original's, whole, with few nodes,
  and everything that follows, draws or saves a path stays as it is. It costs less than a tenth of a millisecond.
- **It looks at the ground and never at units.** How units pass each other is the crowd's matter, below.
- **The queue** grows and forgets nobody. In each frame it gives out a part of what waits, so that an order to thousands is done within a second.
- **What is odd goes the original's way**: into and out of buildings, docks, on walls. Such a search only covers the last or the first steps; the rest is a way as above.
- **No way there:** the unit goes to the open cell nearest to the goal that it can reach, as in the original.

## Groups

- Each unit of an order gets a place of its own in a block around the goal, found by going outward from the goal over open ground, so nobody stands behind a wall. Who is in front gets a place in front, who is on the
  left one on the left: ways do not cross, and nobody has to pass through those who have arrived. A formation keeps its offsets.
- Where a way bends, everybody would graze the same corner. So each unit keeps a lane, by its place in the group from left to right, and passes the bend as far out as its lane says and the ground allows.
- An attacker follows the way to its target and stops at the first free place in range from which it can see it.

## The same on every machine

Whole numbers in all costs, no clock, no order that depends on a hash or on equal keys. What is remembered (tiles, costs from gates) is a function of the ground alone, so a game that was loaded or caught up
works it out anew and gets the same. How much is done in a frame counts requests and never asks what is remembered already.

## Fixed numbers of the original

What stands in the way of thousands, what happens when it is reached, and what a large battle does. With the original's rules all of it stays, since it decides who moves.

| What | In the original | When it is reached | In a large battle |
|---|---|---|---|
| Units that wait for a path | 511 (`PATHFIND_QUEUE_LEN`) | The unit is forgotten, in silence: `queueForPath` says no, and nobody looks at that. It stands until it gets another order. GeneralsX does the same | Grows |
| Cells that the path finder looks at in a frame | 5,000 | The others wait | Does not count: ways are read off |
| Infos of cells, for all that stands and for the search that runs | 30,000 (`CELL_INFOS_TO_ALLOCATE`); some 2,000 tanks hold them all | Searches break off without a path, and new units stand on no cell | None: ways are read off, and who stands where lies in arrays |
| Things in one order | 255: a byte counts them (`GameMessage`) | It begins at 0 again. Of 300 units that are chosen at once the logic hears of 44, of 255 of none | As many as are chosen |
| Things of one kind in an order of a recording | 255: a byte | As above | Written as several rows, which the original's reader knows |
| Taking units out of what is chosen | For each one a new group of all others | 2,000 out of 4,000 take most of a second | All at once |
| Memory for sounds that are not packed | As the game's files say | The oldest goes, and the next shot reads it from the disk | 16 times as much |

These are far enough away, or change only what is seen, and stay in a large battle too:

- What a click, a box, a double click or a key may choose: as many as there are, unless the game's files set a limit (`MaxSelectionSize`). A squad holds any number.
- The numbers of objects have 32 bits. Lists in saved games are counted in 16 bits: 65,535 units. So are the units in a cell of the partition manager and those who look at a cell of the shroud: 32,767.
- Room to build and to load: the queue of a factory, the places in a transport and in a tunnel come from the game's files and are rules.
- The way over several points: 16 for each unit (`MAX_WAYPOINTS`).
- The control bar shows the commands that all chosen units have in common, 18 at most (`MAX_COMMANDS_PER_SET`).
- Seen only: particles (the least important go first, and the player's options set how many), 512 silhouettes behind buildings, 500 scorch marks, 256 marks where an order goes, and the tracks of vehicles, whose number comes from
  the game's files: who comes too late leaves none.
- Heard only: so many sounds at once as the game's files say, and those of lower priority are not heard.
- The radar has no limit but for its 64 events. Meshes, shadows and lines are drawn in as many batches as they need.
