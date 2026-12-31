# Large battles

The second set of rules, beside the original's: thousands of units. None of this is translated. `Large.on` (`src/engine/large.ts`) says whether the running game has them; with the original's rules none of this code runs.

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
