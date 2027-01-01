# Buildings of our own

With "Graphics: Upscaled" buildings are to be models that we have made ourselves, by programs, as [vehicles](vehicles.md) are: a list of calls, one page long. They lie in `tools/models/buildings/`, the form of the file is in [own-models.md](own-models.md). Nothing of the game's goes into them.

    python3 tools/models/buildings/make.py barracks_usa OUT.glb [--state damaged|ruin] [--look FOLDER] [--grey]
    node tools/models/check.ts OUT.glb FOLDER --size 720 --only abbarracks --out FOLDER2

The first makes it in half a minute, `--look` with pictures from four sides, by night and of where snow lies. The second holds it against the game's. `samples` in place of a name shows each piece of the toolbox once. Shape first, in grey and from where one plays; then paint; then the other states.

## What a building's program has

`barracks_usa.py` is the pattern. `REPLACES` names for each state the game's models in whose place it stands: day, snow, night and night in snow out of one file. `make(state)` gives a `Building(paint, state, hidden=[..], pages=2)`: nothing solid of the game's model is seen any more; `hidden` names what else goes (the wire of a fence is not solid), `keep` what stays; `pages` are the pictures of 1,024 points, two for a large one. X is ahead, Y to the left, 0 is the ground.
All that follows `b.on('NAME')` belongs to that part of the game's model, with its movement; `b.on('body')` is the building itself. `b.soot`, before anything else, says where it has burnt.

| Call | What for |
|---|---|
| `slab`, `floor`, `steps` | the plate it stands on, which goes into the earth; a field with no edge; steps |
| `walls(path, (from, to), thick, openings, bites)` | a house, a yard wall, a ruin. `window`, `door`, `opening` are real holes, `arch` makes them round above, and what is alike shares its picture. `lean`: walls that come nearer to each other above. `bites`: where they are broken down, and to what height |
| `roof(plan, z)` | flat, with a rim. `holes=[ragged(x, y, r)]` shows what lies below, `bites` takes corners off |
| `sweep`, `vault`, `dome`, `bar` | a curved roof as China's, half a tube, a dome or an onion, any outline swept straight |
| `chimney`, `tank`, `pipe`, `truss`, `mast`, `dish`, `ladder`, `railing`, `rods` | what is round or made of bars |
| `vent`, `fan`, `crate`, `sandbags`, `canopy`, `fence`, `flag` | what stands on and beside it. `fan(part=..)` turns with the game's blades, `flag` waves with the game's bones |
| `breastwork` | sandbags that stand free: full courses, offset joints, a flat top, with its shadow (`sandbags` is a loose row) |
| `heap`, `chunks`, `litter`, `bent` | a mound, broken pieces on it, small flat ones strewn about, steel that sticks out |
| `since = b.now()` .. `b.sink(since, folded(..), low, high)` | what was built between them gives way: roof, strip of colour and wall top bend along the lines of `folded`, and what stands on the roof leans as it does |
| `crumpled` | a fence that a blast has gone over, one mesh; `b.wiring` is the look of all wire of a building |
| `hull`, `stack`, `box`, `round`, `tube`, `tarp`, `add`, `share` | those of the vehicles, with wider edges; `share` puts one piece at many places |
| `casts(plan, (from, to))` | the simple body that throws the shadow, a little inside the walls: one for each large block |

Paint is a colour or one of `concrete`, `plaster`, `clay`, `bricks`, `metal`, `corrugated`, `tiles`, `planks`, `fabric`, `army`, or one's own function of the points, with `joints`, `streaks` (rain below a height), `blotch`, `warning`, `splinters` and, where it has burnt, `scorch` (soot in tongues up a wall, from the ground and out of windows) and `ash` (black cinders on the ground) in it: c.x, c.y, c.z are the place, c.t and c.s lie along the surface. `glass` is dark by day. **What is laid on `c.glow` shines at night**
(`window(lit=True)` and `door(kind='open')` do it), as a small picture of its own. A lit window is at most .2 `deep`, or from where one plays one sees only its thickness; `shining` lets its frame take some of the light. Shade where things touch, light on edges, dust below and where snow lies come by themselves; `b.look` has the numbers.

## What a building must have

- **Its ground plan, height and outline from above as the game's,** and the one thing by which people know it. Nothing larger: units walk round it by the game's measure, and come out at its door.
- **Roofs first.** From above one sees them and little of walls: large calm fields with a light edge, few things on them that throw a shade. The army's colour where the game has it, 1.2 to 1.5 times as much.
- **Nothing thinner than .3 units** where it is to be seen, nor a pattern narrower than one unit: it flickers.
- **The damaged one has another outline from above,** since a dark hole in a dark roof is not seen: a roof that sags, a fence that is bent. Beside that it is hit in two or three places, each with a source: a corner broken off, a hole with what lies below, black beside it and clean paint elsewhere. The ruin is this building's own: what it was known by still stands or lies there.
- **8,000 to 14,000 triangles, 20,000 at most;** 700 KB at most.
- **Where units roll on it** (an airfield), the plate lies as high as the game's, holes of blasts are painted and not dug, and rubble lies beside the way. How much snow and sand lie on it says `strewn` (`airfield_usa_plate.py`): a thin frost between the traces of the wheels, more along its walls; `foot` lays a bank against its side, or that is a black wedge where the ground falls away. While it is built the plate is a part of the scaffold's model in the game: `airfield_usa_site.py` puts ours there.

## America's buildings

**America's war factory** is four models of the game, each with a program of its own: `warfactory_usa` the house, `warfactory_usa_door` the gate of three plates, `warfactory_usa_crane` the crane, and two belts, which stay the game's since their picture runs. They share `warfactory_parts.py`, from which others may take:

| Call in `warfactory_parts.py` | What for |
|---|---|
| `strip`, `skyward` | the army's colour on a wall: its faces take the light as if they looked half way to the sky, or they are mustard in the sun of a match |
| `shell`, `rib`, `quarter` | curved silver sheet with seams, and its arc |
| `sink, creases = bend(xs, {y: numbers}, low, high)`, `broken(b, first, sink, holes, creases=..)` | what has been built since `b.pieces` had `first` entries comes down in flat sheets with creases and is torn open round each of `holes`; small things go with it and stay stiff. So a ruin is the whole house, folded |
| `burnt(b, first, fires, tone, shots=..)` | over all paint: ragged black hearts that one wind has drawn out, holes of shots, and no dust where it has burnt |
| `treads`, `oil`, `swept` | the ground of a yard that is driven on, with dust and snow in drifts only |
| `ventilator`, `strewn` | a fan in a high pale housing on the game's bone; scraps on the ground round a ruin |

**Plates and girders do not bend, they break.** `strategy_parts.py` has `Snapped` for that: build the house whole, then `Snapped(cracks, pieces, low, high).take(b, first)` cuts all pieces from the number `first` on along its `Crack`s, jagged lines from one place to another, and lets each part down as one stiff slab. `pieces` says for each side of the cracks how far, by `plane` of three places; below `low` nothing moves. The gap and the thickness of the slab are seen along the crack. Take the walls away below a slab that hangs (`bites`) and put a heap there. `strategy_usa.py` is the pattern (`SNAPPED`, `BITES`, `BURNT`). The same file has `framed` (plates in a frame of ribs, for roofs), `bank` (a bank of many small sandbags) and `crest`. What the strategy center gets by its three plans, and its gun, are models of their own: `strategy_usa_gun`, `_lift`, `_walls`, `_radar`, `_mast`.

**The supply center** is `supply_usa.py`, with its crane in `supply_usa_crane.py`. `supply_usa_parts.py` has `crushed` (a steel tank that is struck and folded in at its rim) and `kept_out` (cuts away what of a house would stand inside it), `tankskin` and `tanklid` (old cream paint with rust and mould), and wire with a side of its own for each direction (`two_sided`), or one sees it black from behind. `embers` in `supply_usa.py` are coal-black ragged patches on a yard.

**The power plant** is `powerplant_usa.py`; the lid that rises over its glowing core is a model of its own, `powerplant_usa_rods.py`, and the superweapon general's is `powerplant_usa_rods_super.py`. Green light is to be seen only below the raised lid, so the block has a dark lining behind all its walls, also where they are broken. `sheet` and `gleam` are its metal: cool, with dark seams and one hard streak of light, since plain grey looks like concrete in the sun of a match.

## China's buildings

`powerplant_china.py` was the first. What all of them need lies in `china_parts.py`, with a line for each at its head: pale concrete (`heavy`) on a foot of rough stone (`rubble`), brown tiles (`tiled`) on curved roofs with a red beam below them (`pagoda`), the railing of crossed bars with the round sign, black with a yellow toothed ring (`lattice`, `star_disc`), a red board with golden rhombs (`banner`) and torn posters (`posters`) in place of writing, lanterns, windows whose yellow light is seen from above (`lamplit`), lamps that light a tower by night (`uplight`), a tall gate of green sheet steel (`gate`), insulators, cables. A star alone on red is a flag, two upright strokes and one between them are a letter: neither is ours. For what is broken: `shell`, a round wall that stands only up to a height of its own all round, `pierce`, which tears a hole into a curved roof, `debris`, broken pieces for a quarter of the triangles, `snapped`, a pipe that is torn off, `riddled`, a coat of paint eaten full of holes, and `scorch`, a burn on the ground. Bare iron (`torn_iron`) begins in the broken edge: `brink` says where that of a `shell` is, `torn_top` where that of `walls`. Strewn beside a thin wall it hangs in the air.

**What is broken leans as the game's does.** By night the game's own lamps stay, and they have gone along with its rim, its arms and its eaves. So measure where they are in the damaged and the ruined model (`template.ts` of `_dn` and `_en`), and let ours lean until its ends lie there (`moved` in `powerplant_china.py`; `own` is paint that goes along). Fire and smoke come out at the right place then, too. A house that has sunk goes down as a whole, walls and roof by the same matrix (`SUNK`), or its walls stand out through the roof. What the building is known by still stands in the ruin, with a third of its edge gone, and is pale where no fire was.

**The site while it is built** is made by `china_site.py`: fence, materials, scaffold, crane. `powerplant_china_site.py` is the pattern; its `--state` is `site`, `scaffold` or `crane`, and a second form of each for the models in which the parts lie elsewhere before they move. In the game they lie one in another then, deep in the ground. `apart` says where each stands while it is painted and shaded. What the game turns over, such as the crane's arm with its weight, is painted as it lies in the end (`LAID`): the toolbox leaves out the sides that look down, and before the movement those are others.

Three things about the shadow (`casts`): the body ends below the floor of whatever is broken open; what one looks into from above gets a hollow body (`casts_shell`), or its inside is dark by day; the sun stands nearly overhead for the shadow of tall buildings, so a body that is wider above than below darkens all that lies under its rim. For a tower with a waist there is `casts_tower`: the edge of the shade on the tower itself lies where the body is narrower than the tower, so the body is narrower by the same share from foot to rim, and above the waist no wider than there. As wide as the waist everywhere, it left a hard patch with a nose.

**The war factory** is five of the game's models at once, so it is five programs: `warfactory_china.py` (the houses, whole, damaged, in ruins), `_gate` (two wings that slide apart), `_crane` (it rides on its track and lets its hook run while a vehicle is built), `_baskets` (on the rail from the smelter to the hall) and `_site` (its plate, fence, scaffold and crane while it is built). `warfactory_china_parts.py` has for other houses too:

- `Eaves`, a curved roof over any outline, with `covering`, `moulding`, `hips`; given a `sag` it has come down there, and `bowed` in `warfactory_china.py` lets the walls below it go along. `torn_away` tears holes into it along the ends of its boards, and `rafters` lays its beams bare there.
- `broken_wall`, a thick wall broken down in steps, and `burnt_wall`, the paint of walls that are black from the fire; `hole_in`, a window that has burnt out.
- `slabs`, `ticks`, `oil`: a yard as old as the works. `emblem` and `wreath` are its signs: near black on sheet, and with a dark line round each leaf of gold, or one does not see them from where one plays.
- `sticks` and `crossed`, bars and railings for a third of the triangles of `rods` and `lattice`; `grimy` lays smoke over all that follows and keeps sand and snow from where it has burnt.

**The supply center** is `supply_china.py`, whole, damaged and in ruins, and `supply_china_site.py`, the site while it is built, which the internet center has too: its scaffold and its crane are those of the war factory with other blocks and at another place. `supply_china_parts.py` has round tiles in rows (`covered`), the square beams on a curved roof with their golden ends (`spine`), steel silos that can burst and show what they hold (`silo`, `grain`), heaps of goods that can be knocked about (`load`, `drums`, `planks_`), a cooler for a flat roof. `scorched` lays smoke over all that follows and keeps snow off where it has burnt. Burnt ground is `fires`: ways out from the walls and from what has come down, which join into one field of soot with streaks and splinters; single black spots at even distances are splashes of ink. `wrecked` is a low wide heap of what is missing above, `drifts` says where snow lies deep on a yard and where hardly any, and `timbers` is the block under the crane.

**Snow as a veil:** the drawing takes snow from what is quite level in ragged patches of one size, as the wind does, and the red of our picture is only a factor on them. So `leaning` lets the normals of level faces lean by 22 degrees, across the sun, where the drawing lays one even cover, and `veil` says how much of it is seen: soft, drawn out in one direction, and lines and signs stay readable below it.

**A plate from the first day:** the game's scaffold has the yard below it as a part of its own (`SLAB`), since the house itself is still below the ground. `without: solid` takes it away too: put one of ours there.

Where a part lies elsewhere in one of the game's models before it moves (the hook, the scaffold), that model has a file of its own, made by the same program with one word more.

## The GLA's buildings

**The GLA's** have `gla_parts.py` beside it, with `samples_gla` to look at: `worn` clay walls and parapets, `clay_dome`, `pillar`, `tin` (roofs of patched sheet, or with `paint=burnt_tiles` of round tiles), `awning`, `tent`, `lit` windows, `bags` and `coils` (sandbags and barbed wire for a whole yard; bags three units long, since longer ones are bricks from where one plays), `nailed` and `boarded` windows, `board` (signs with a picture), `tyres`, `drums`, `scrap`; for what is broken `clay_walls` (in place of `b.walls`: breaks in steps of bricks), `rubble`, `litter`, `ashes` (paint for a burnt yard), `scraps`, `scorched`, `torn_cast` (the shadow of a roof that has come down); paint `mud` (`flakes`: plaster off in large patches), `packed`, `flags`, `paved`, `stripes`, `sign`, `iron_scrolls`. `armsdealer.py` shows how they go together. Its states `fort`, `fort_damaged` and `fort_ruin` are the same house fortified.

`sunk(b, f, low, high, pieces)` lets what is built already give way by f(x, y): walls, roof, strip of colour and all that stands there bend together. That is how the original's ruins look from above, and it reads better than bites out of a straight edge.

**A broken wall needs as much rubble below it as is missing above,** and a hit yard is seen first from above: ash, splinters and torn sheets there tell more than a hole in a roof. Ash and soot ask for no dust (`c.lies -= ..`), or a desert map makes them as pale as the sand.

**In a match the light is not that of the check.** Waves of sheet and rows of tiles need their furrows painted dark (`tin` does it); the army's colour on upright faces needs normals that look half way to the sky (`worn(sky=.6)`), since no paint is brighter than white; a sign needs a dark ground and a dark line round it; a window that is deep shows nothing of its light from the side.

A gate that opens is a model of its own in the game (`.._a7`), which `template.ts` lists with its movement: `armsdealer_door.py`.

**What stands many times and moves,** such as the SCUD storm's nine ramps, has `scud_parts.py`: `each` makes one piece with one picture at many places, where each place belongs to a part of its own, and it lies in the file once; `buried` paints what waits under the ground as if it lay in the open. Nothing of either is left out because nobody sees it at rest. A model whose parts have other names while it moves (`.._a3`) is a state of its own: `scudstorm.py`, `reload`. What the game lays over a house as models of their own, a cloth, a vane, a flag: `scudstorm_cloth.py`, `scudstorm_flag.py`. `rocket_sign(u, v)` is the sign of the storm, a rocket that flies out of a ring, daubed by hand: on a roof its nose points away from whoever looks as one usually does, or it stands on its head.

What the command center was made with beside them is in `command_gla_parts.py`: `shell` and `hoop` (a dome and its ring that can be broken open), `gateway` and `arched` (a great door in an arch of stones, and doors at the side), `weathered` (old cloth), `bronze` (an old dome of metal), `planked` and `across` (boards over windows and doors, no two alike), `shade`, `coping`, `rug`, `jar`, `lattice`.

`palace_parts.py` has what their proud houses need: openings with a point above (`arch` below 0), domes of `beaten` gold with a `needle` (`melon` with `gilded` and `spire` for ribbed ones), `tilework`, `inlaid` roofs, a `cap` of tiles, a `surround` for a great door, a `basin` of water, `old_awning` with `threadbare` cloth, `boards` over the windows one names, `wire_on` (thin dark barbed wire), `snapped` beams, `sooty` (soot drawn upwards and grime, over a whole house), `lay_snow`, `dome_shard`, `heavy_gun`. `palace.py` has twelve states: whole, damaged and in ruins, each also with men in it (`garrison_`), fortified (`fort_`) and both.
