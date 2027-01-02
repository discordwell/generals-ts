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

A game with fewer players takes the lowest numbers, and mostly no more than eight play. So the starts 1 to 8 have to be worth the same when the others stay empty (`first` in a plan of `tools/maps/scape`).
Which starts belong together when 2, 4, 8 or more teams play is written in the file of the map as `teams2`, `teams4` and so on, among its own values (`WorldInfo`), which the original passes over: those who stand beside each other.

The order of the calls counts: ground, water, starts, roads and towns, woods. What is flat for a base, a road or a town pulls the ground beside it up or down.

**For a pack:** the two small maps of the example packs have their plans in `tools/maps/packs/`, and `--to packs/NAME/maps` writes them there. `hasComputers: false` in a plan leaves out the areas and ways for computer players, where a map has events of its own and nobody of them plays.

## A landscape

The six large maps are made with `tools/maps/scape`, which knows turns by any angle, mirrors, and maps that are not square. Places are units of the world from the middle, 10 for a cell. A plan has `make()`, which builds a `Scene`, and `look()`, which
says how it is painted and lit. `maps/plans/whitehorn.ts` is a good one to begin with.

1. **Where one can go** (`land.ts`): `make.floor(line, { width, level })` for basins, valleys and passes, `make.ridge(line, width)` for what parts them, `land.field(...)` for a whole plain. Then `land.raise(edge, rise)` lets everything else rise, as mountains, table
   lands or wooded heaps (`rises.ts`), and `land.wear(...)` lets rain run over it. So it is always clear where somebody can go.
2. **Water**: `land.flood(line, width, level)` for rivers, `land.sea(shore, level)` for lakes and the sea, `land.ford(...)` for a bar of gravel. `make.waters` gets an outline that lies outside of all shores.
3. **What counts**: `make.start(place, ways)`, `make.base(...)` with its supplies, `make.dock`, `piles`, `derrick`, `tech`. They stand in a loop over the turns of the map, so each start gets the same. `make.base(..., { isBehind: true, dock: 450 })` lays the first supplies behind a base and not on the same side of all by the compass.
4. **Roads**: `make.road(kind, line, { width })` cuts itself into the slopes and gets a bridge where it crosses water. It ends on the bank when its line ends in water, and at supplies and tech buildings. Ends snap to the road that they meet.
5. **What only looks**: `make.houses(street, kinds)`, `build`, `plant`, `row`, and `dress.ts` with cars, fields, yards and sounds. They ask what is free.
6. **Paint** (`paint.ts`): a palette for each kind of country says which textures lie on open ground, at the foot of rocks, on cliffs, at the shore.

Two things take the ruler out of it. The numbers by chance (`make.dice`) make every ridge, river and wood another one, though gates and goods stay where they are. And the whole map is bent, by 160 to 380 units over 6,000: the way
to the nearest neighbour differs by up to a seventh between single starts and by a few of a hundred between teams, and nobody sees that one half is the other one turned. The table of `node tools/maps.ts NAME --check` says what
became of it. Look at the map from above (`--picture`) and in the game before you believe it.
`make.still(places)` takes the bend back around the starts, their first well and their second supplies, which so lie in every copy as the plan says: what a few dozen units decide is the same for all.

Computer players go for the nearest enemy, and one whom somebody else is after already counts as only some forty units farther. So whom they go for decides who wins from where, more than all supplies. **Where the first eight lie in pairs, each pair its own mirror image and far from the others, everybody is hunted by one:** so it is on all
maps but Meridian and Ring of Rivers. What lies between the two is fought over, what lies behind is safe, so neither may have more of it. Where they lie on a ring, each has to be as far from the one on its left as from the one on its right: with 2,780 on one side and 2,980 on the other the same start is hunted by two in every game, and another
one, which nobody is after, wins every second match. Even then four armies (China, its Tank and Infantry Generals, the Laser General) go for the neighbour in the east, since the middle of their base lies 20 to 40 units east of where they start.

## The six

| Map | Players | What it is |
|---|---|---|
| Meridian | 64 | Eight countries from snow to sand around an inland sea. Eight bases fight around the middle of each before the gates lead them to the others. All 64 starts are worth the same |
| Lantern City | 64 | A capital at night on both banks of a river, with towers, quarters and parks, and sixteen boroughs in the fields around it |
| Reedwater | 32 | A lake that leaves for the sea by eight arms: green flat lands, towns on islands, forty bridges |
| The Long Thirst | 32 | Two countries of canyons face each other over a dry river bed full of oil, with a railway and an oil town |
| Cinder Lake | 16 | The inside of a dead volcano in autumn, bases on its terraces, the young cone in the lake |
| Whitehorn | 16 | A valley in winter around a mountain, and four passes up to the town under its peak |

<img src="pictures/meridian.webp" width="400" alt="Meridian from above"> <img src="pictures/lantern-city.webp" width="400" alt="Lantern City from above">

Meridian and Lantern City, as `--picture` draws them: starts are red, supplies yellow, oil and other tech buildings pink. The colours are our own, and nothing in such a picture comes from the game's files.

The first eight starts are four pairs of neighbours on Cinder Lake, Whitehorn, The Long Thirst and, across an arm of the lake, on Reedwater, one of every second borough of Lantern City, and one whole country of Meridian. The one to show first is Meridian from above; from a player's place it is Lantern City.

## Is it fair?

`tools/maps.ts` prints for each start how far it is to supplies, oil, tech buildings and neighbours by land, how much room it has and how high it lies, and names what differs by more than an eighth. The first eight are looked at once more without the others.
It also counts what lies nearer to one start than to all others, wells and places for a supply center, since computers among many take nothing else and people take it first: a start that has one well more earns about a tenth more.
`rust/x run travel ours=maps maps=Meridian places=yes > places.jsonl` asks the engine itself from every start: how long its own ways are, how wide a group gets through to each neighbour, and how much of the ground takes a building. `node tools/maps/places.ts places.jsonl` says which starts stand out.
`node tools/maps/games.ts <Zero Hour> --map "Ring of Rivers"` lets computer players of one side play a hundred games on eight of the starts, dealt out anew each time, and counts who wins from where. `node judge/melee.ts <Zero Hour> --starts --map Whitehorn --seeds 1-24 --minutes 12 --to FOLDER` does the same natively in a tenth of the time, for all twelve armies in turn.

The answer for these files: not quite. 200 matches on each map, eight hard computers of one army, the twelve armies in turn, places dealt out evenly. They end after twelve minutes, so "ahead" is who has the most then, and none was played to its end. By chance each start would be ahead in 25.

| Map | Ahead most often | Least often | Earned after ten minutes, against the mean of all eight | Chance alone gives wins as uneven |
|---|---|---|---|---|
| Lantern City | start 7, 35 | start 1, 17 | -2.0 to +1.5 % | 13 of 100 times |
| Cinder Lake | start 3, 38 | start 5, 16 | -2.7 to +1.4 % | 5 of 100 times |
| Reedwater | start 5, 40 | start 2, 9 | -4.6 to +3.6 % | less than 1 of 1,000 |
| Ring of Rivers | start 4, 44 | start 1, 16 | -3.3 to +3.4 % | less than 1 of 1,000 |
| The Long Thirst | start 4, 46 | start 3, 8 | -7.0 to +4.0 % | less than 1 of 1,000 |
| Whitehorn | start 2, 48 | start 1, 7 | -3.9 to +4.0 % | less than 1 of 1,000 |
| Meridian | start 7, 34 | start 1, 13 | -3.7 to +6.6 % | 2 of 100 times |

On Lantern City and Cinder Lake that holds for the wins alone: by their mean place at the end and by what they earn, starts differ there too, only by little. Why Reedwater, Ring of Rivers, The Long Thirst and Whitehorn are so is not known. Meridian was the worst of all until 2 January 2027, with -9.7 to +10.6 % and 46 against 8; what had made it so is said below. Of the original's own six maps for eight, 24 matches each in the same way, the most even one lies between -6 and +4 %, and on the most uneven one a start earns 33 % more and was ahead in all 24. Few matches say little: after 20 to 36 on each map ours looked even. The engine changed a little while the 200 were played, the files of the maps did not. Computers of one army say nothing about people, or about
games with more than eight.

### All sixty-four on Meridian

Sixty-four play one match and have no second one, so there every start has to be worth the same when all are taken. Until 2 January 2027 it was not so. Measured with 64 hard computers of one army, the twelve armies in turn, places dealt out, twelve minutes of the whole game at 30 steps without a page:

| | As it was, 29 wars | As it is, 64 wars |
|---|---|---|
| Earned after ten minutes at the gates to the sea, to the edge, between two countries, against the mean | +5.3, +2.7, -4.2 % | +0.3, +0.3, -0.3 % |
| How far starts lie apart in that when chance is taken out (one standard deviation) | 6.5 % | 2.1 % |
| The poorest and the richest start, estimated in the same way, against the middle one | -14.6, +12.4 % | -3.9, +4.6 % |
| Of those who fell first, up to ten in a war, how many stood at the gates between countries, where half of all starts are | 72 of 99 | 73 of 142 |
| Hit by more than three others within one of the first ten minutes | 13 of 100, one start 34 | 12 of 100, one start 25 |

What had made them unequal, and what the plan does now:

- **Goods before the gates.** Two wells, a dock and four heaps lay before each gate to the sea, heaps before the one to the edge, and nothing before those between countries. Now nothing lies before any gate, and each start has the same nearest to itself: two docks, two groups of heaps, two wells.
- **A third enemy.** 16 starts had one right across the border, 1,454 away, where all others had none nearer than 2,447. They earned 6 % less after twelve minutes, when nothing else was unequal any more 13 %, and with 2,142 in between still 4 %. So the countries lie farther out now, and everybody has two enemies at 1,324 and the next two at 2,447.
- **The bend.** It had moved goods by up to a fifth of their way. What counts is no longer bent, only the land between.
- **The compass.** Supplies that lie in the way of their buildings made computers 8 % richer in the north-east of a country and 5 % poorer in the south-west: see below.

What stays unequal: single starts still differ a little more than chance alone would give, both in what they earn and in who falls first (as uneven as that in 2 of 100 times) or is hit by more than three at once (7 of 1,000). It goes with nothing that can be measured on the map: no way, no room, no kind of tech building. By the compass computers in the west of their country fall seldom, 6 of 142 where 18 would be even, since several armies go for their neighbour in the east. Ways by land differ by up to a tenth, since ridges differ. Each country has its own weather and ground, which change nothing but the look. People have not been counted yet. With fewer than 64 nobody gets a better start by being a person: there are none to give.

    node judge/melee.ts <Zero Hour> --starts --map Meridian --count 64 --seeds 1-64 --minutes 12 --to FOLDER -- steps=30

Three things make computer players rich or poor that nobody sees from above:

- They place their buildings at the same angle to the camera everywhere, and look for a free place from the south-west on. So the first supplies and the small heaps lie on the same side of every base of a map, by the compass (`supplySide`). On Meridian they lie behind each base, which is fairer among people, and that costs computers nothing under two conditions. Docks stand at a slant like all their buildings (`slantsDocks`): from a dock straight north of the base a supply center keeps 175 away, from one that fits to it 125, and the GLA earns 5 % more by that. And docks and heaps lie 450 from the start: within 400 computers build, and heaps 390 in front of each base were in their way at one start and not at another.
- Their first soldiers take the tech building that is nearest as the crow flies, from where they stand beside the barracks and not from the middle of the base. So each base has one oil well some 600 units away, and everything else that
  one can capture is at least 400 further. Of two that are about as near they take both at once, and that start earns a quarter more. What stands on a rock with a long way up is a trap: put supplies there, and nothing to capture.
- Who shall take tech buildings goes to the nearest one in the area `CombatZone`. Where that holds none the original sends him to the corner of the map, and he never takes any: after seven minutes such a computer has earned two thirds of what the others have. So the one of each base holds the well that lies nearest to it.

## Places with limits

Players of tournaments agree on things like "no more than two defences at the derrick in the middle". A map can carry that: an area with the name `Limit 2 defences: Hilltop`, and 0 for none. In a match with the pro rule `placedDefences` ("Limits of this map" in the page, and part of "Tournament" in a room) each player can build only so many there, and the game refuses one more on every machine ([pro-rules.md](pro-rules.md) says exactly what counts). Without the rule such an area does nothing.

In a plan it is one line, `map.area('Limit 2 defences: Hilltop', outline)`, and in the [editor](editor.md) a choice beside the name of an area. Ring of Rivers has five: two defences for each player around the refinery on its hill, and none on the four ways up.

## When a map gets another file

`node tools/maps.ts NAME --keep` puts the file that was there before into `old-maps`, under the name of the map, the hour and its sum. Recordings say by that sum on which file they were made, and are played on it (`fileOfGame` in `src/engine/maputil.ts`): the page fetches it only then, and no menu shows it. Recordings of matches that a machine had played before 2 January 2027 have no sum and no time, and are taken for such of the first file. A saved game has its map in itself, and goes on the same beside another file. What a native program keeps with `keep=FILE` or `state=FILE` has not: beside another file of the map it goes on without a word and becomes another game. For such a state put the earlier file into a folder of its own as `Meridian/Meridian.map`, with its `MapCache.ini`, and give that folder as `maps=`.

## What the game needs of a map

| What | Where it is made |
|---|---|
| `Player_1_Start` and so on, one for each player. The original reads eight | `ways.ts` |
| `InnerPerimeter1`, `OuterPerimeter1`: areas around the base of start 1. The scripts for computer players look there for supplies, guard and defend | `ways.ts` |
| `Center1`, `Flank1`, `Backdoor1`: three lines of way points into that base, each linked towards it. Attackers follow them, and the base puts its guns and mines there. A point in water, on a slope, in a house or off the map is moved to the next open ground or left out | `ways.ts` |
| `CombatZone1`: an area between the base of start 1 and its neighbours, on the side of its nearest well. Teams that hold the ground before a base stand in its middle, and the GLA digs tunnels and lays traps there. Nearly all maps of the original have a single one in the middle, `CombatZone`, for everybody; where there is one with the number of his start, a computer player by the rules Optimized takes that | `ways.ts` |
| A side for each general, `SkirmishAmerica` and so on, without scripts. Then the game loads `SkirmishScripts.scb` of its own | `mapfile.ts` |
| Whether a cell is closed: a cliff, with more than 9.8 units between its corners, 16 steps, or a hollow among mountains that nobody gets to on the ground | `mapfile.ts` |
| Which tile lies on a cell, and what fades in over it | `tiles.ts` |

`node tools/maps.ts NAME --check` names what of this a start lacks (`THE SCRIPTS LACK`, in `asked.ts`): an area, a way that leads into the base, a place where guards can stand, a tech building within 500 units of the inner perimeter, without which nobody ever sets out to take one, and second supplies nearer to it than to anybody else.
Nowhere may more than five areas lie over each other, since the game forgets the sixth.

What the scripts know besides, and our maps do not have: houses with the names `Player1 Garrison1` to `Garrison3`, which soldiers of the starts 1 to 8 go into. Half of the original's maps have them.

A computer player builds its base the same way by the compass on every start, not towards the enemy: the engine knows a turn for each third of the map, which the files of the first game ask for and those of Zero Hour switch off. The middle of that base lies at most 40 units from the start. So a start needs room all around, 45 cells to each side.

## Limits

- Heights are bytes, 0 to 255 steps of 0.625 units: a cell is 10 wide, so the highest mountain is 16 cells.
- 32,767 soft edges between textures, 15 bits of the file: each texture that is 4 tiles wide and lies over others takes up to 768 (`tiles.ts`). The original has room for 16,192.
- 32,000 trees, 4,000 props, 200 bridges. The original has room for 4,000 trees and for 4,000 pieces of road with their corners.
- By the original's rules units drive over 13 bridges of a map and no more. So nobody gets to the islands of Reedwater there, and some ways in Lantern City are longer.
- 10,000 teams, areas, and buildings of a side, and 524,288 things: `docs/translating.md`, "Files from others".
- 65,000 cells of cliff whose texture hangs on the wall. The original has room for 32,384 and ends when a map has more, so maps that are not too large for it keep to that.
- 4,096 by 4,096 cells with the border. In the original the path finder numbers its zones with 14 bits, and each block of 10 by 10 cells has at least one: beyond some 1,150 by 1,150 cells computer players and tanks lose their way there, and with many mountains sooner, since it gives out some numbers that it drops again. Ring of Rivers can be played in the original. Cinder Lake and Whitehorn load there, but 17,000 and 18,400 numbers are more than it has, so a few units go astray. In one game of eight by the rules Original, Ring of Rivers and Whitehorn went the same way in the original program and in the TypeScript engine for all of the 1,501 frames that were looked at; Cinder Lake parted after 1,197, with a truck. Why is not known: Whitehorn lacks more numbers and did not part.
