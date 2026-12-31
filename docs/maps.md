# Making maps

`node tools/maps.ts` makes the maps of this repository from their plans in `maps/plans`, and says how fair they are. A plan and a seed always give the same map, to the last bit. The maps are our own work: they name textures and things that
lie in the player's copy of the game, and hold nothing of its files.

    node tools/maps.ts                             all of them, into maps/
    node tools/maps.ts ring-of-rivers --picture .audit   this one, and a large picture of it
    node judge/port.ts <Zero Hour> --maps maps --start "skirmish US=1;M=07maps/ring of rivers;MC=0;MS=0;SD=11;C=100;SR=0;SC=50000;O=N;S=...:;" --last 3000      a game on it without a screen
    node tools/play.ts <folder> --map "Ring of Rivers"                                                                                                         the same in a page

The page has them beside its scripts (`maps.json` and `map-...`), and a map is loaded when somebody opens it. In the menu they stand among the maps of the game.

## A plan

`maps/plans/ring-of-rivers.ts` is a short one. A plan says how large the map is, how it is turned or mirrored, how it looks (`tools/maps/looks.ts`), which starts belong together when 2, 4 or 8 teams play, and builds it from the parts in
`tools/maps/maker.ts`: hills, plateaus, mountains, passes and ramps, rivers, lakes and fords, starts with their supplies, oil, tech buildings, roads with their bridges, towns, crops, woods, rocks, burnt ground. Each part comes once for each
turn. Places are cells from the middle of the map, x to the east and y to the north, heights are the steps of the file.

The order of the calls counts: ground, water, starts, roads and towns, woods. What is flat for a base, a road or a town pulls the ground beside it up or down.

## What the game needs of a map

| What | Where it is made |
|---|---|
| `Player_1_Start` and so on, one for each player. The original reads eight | `ways.ts` |
| `InnerPerimeter1`, `OuterPerimeter1`: areas around the base of start 1. The scripts for computer players look there for supplies, guard and defend | `ways.ts` |
| `Center1`, `Flank1`, `Backdoor1`: three lines of way points into that base, each linked towards it. Attackers follow them, and the base puts its guns and mines there | `ways.ts` |
| `CombatZone`: an area in the middle | `ways.ts` |
| A side for each general, `SkirmishAmerica` and so on, without scripts. Then the game loads `SkirmishScripts.scb` of its own | `mapfile.ts` |
| Whether a cell is a cliff: more than 9.8 units between its corners, 16 steps | `mapfile.ts` |
| Which tile lies on a cell, and what fades in over it | `tiles.ts` |

A computer player turns its base by the third of the map in which it stands, not towards the enemy. So a start needs room all around, 45 cells to each side.

## Limits

- Heights are bytes, 0 to 255 steps of 0.625 units: a cell is 10 wide, so the highest mountain is 16 cells.
- 16,192 soft edges between textures (`NUM_BLEND_TILES`): each texture that is 4 tiles wide takes up to 768.
- 32,000 trees, 4,000 props, 200 bridges. The original has room for 4,000 trees and for 4,000 pieces of road with their corners.
- 4,096 by 4,096 cells with the border. In the original the path finder numbers its zones with 14 bits, and each block of 10 by 10 cells has at least one: beyond some 1,150 by 1,150 cells computer players and tanks lose their way there.
