# Buildings of our own

With "Graphics: Upscaled" buildings are to be models that we have made ourselves, by programs, as [vehicles](vehicles.md) are: a list of calls, one page long. They lie in `tools/models/buildings/`, the form of the file is in [own-models.md](own-models.md). Nothing of the game's goes into them.

    python3 tools/models/buildings/make.py barracks_usa OUT.glb [--state damaged|ruin] [--look FOLDER] [--grey]
    node tools/models/check.ts OUT.glb FOLDER --size 720 --only abbarracks --out FOLDER2

The first makes it in half a minute, `--look` with pictures from four sides, by night and of where snow lies. The second holds it against the game's. `samples` in place of a name shows each piece of the toolbox once. Shape first, in grey and from where one plays; then paint; then the other states.

## What a building's program has

`barracks_usa.py` is the pattern. `REPLACES` names for each state the game's models in whose place it stands: day, snow, night and night in snow out of one file. `make(state)` gives a `Building(paint, state, hidden=[..], pages=2)`: `hidden` are the game's parts that ours takes the place of, `pages` the pictures of 1,024 points, two for a large one. X is ahead, Y to the left, 0 is the ground.
All that follows `b.on('NAME')` belongs to that part of the game's model, with its movement; `b.on('body')` is the building itself. `b.soot`, before anything else, says where it has burnt.

| Call | What for |
|---|---|
| `slab`, `floor`, `steps` | the plate it stands on, which goes into the earth; a field with no edge; steps |
| `walls(path, (from, to), thick, openings, bites)` | a house, a yard wall, a ruin. `window`, `door`, `opening` are real holes, `arch` makes them round above, and what is alike shares its picture. `lean`: walls that come nearer to each other above. `bites`: where they are broken down, and to what height |
| `roof(plan, z)` | flat, with a rim. `holes=[ragged(x, y, r)]` shows what lies below, `bites` takes corners off |
| `sweep`, `vault`, `dome`, `bar` | a curved roof as China's, half a tube, a dome or an onion, any outline swept straight |
| `chimney`, `tank`, `pipe`, `truss`, `mast`, `dish`, `ladder`, `railing`, `rods` | what is round or made of bars |
| `vent`, `fan`, `crate`, `sandbags`, `canopy`, `fence`, `flag` | what stands on and beside it. `fan(part=..)` turns with the game's blades, `flag` waves with the game's bones |
| `heap`, `chunks`, `bent` | a mound, broken pieces on it, steel that sticks out |
| `hull`, `stack`, `box`, `round`, `tube`, `tarp`, `add`, `share` | those of the vehicles, with wider edges; `share` puts one piece at many places |
| `casts(plan, (from, to))` | the simple body that throws the shadow, for each large block one |

Paint is a colour or one of `concrete`, `plaster`, `clay`, `bricks`, `metal`, `corrugated`, `tiles`, `planks`, `fabric`, `army`, or one's own function of the points, with `joints`, `streaks` (rain below a height), `blotch` and `warning` in it: c.x, c.y, c.z are the place, c.t and c.s lie along the surface. `glass` is dark by day. **What is laid on `c.glow` shines at night**
(`window(lit=True)` and `door(kind='open')` do it), as a small picture of its own. Shade where things touch, light on edges, dust below and where snow lies come by themselves; `b.look` has the numbers.

## What a building must have

- **Its ground plan, height and outline from above as the game's,** and the one thing by which people know it. Nothing larger: units walk round it by the game's measure, and come out at its door.
- **Roofs first.** From above one sees them and little of walls: large calm fields with a light edge, few things on them that throw a shade. The army's colour where the game has it, 1.2 to 1.5 times as much.
- **Nothing thinner than .3 units** where it is to be seen, nor a pattern narrower than one unit: it flickers.
- **The damaged one is hit in two or three places,** each with a source: a corner broken off, a hole with what lies below, black beside it and clean paint elsewhere. The ruin is this building's own: what it was known by still stands or lies there.
- **8,000 to 14,000 triangles, 20,000 at most;** 700 KB at most.

## China's buildings

`powerplant_china.py` was the first. What all of them need lies in `china_parts.py`, with a line for each at its head: pale concrete (`heavy`) on a foot of rough stone (`rubble`), brown tiles (`tiled`) on curved roofs with a red beam below them (`pagoda`), the railing of crossed bars with the round sign, black with a yellow toothed ring (`lattice`, `star_disc`), a red board with golden rhombs (`banner`) and torn posters (`posters`) in place of writing, lanterns, windows whose yellow light is seen from above (`lamplit`), lamps that light a tower by night (`uplight`), a tall gate of green sheet steel (`gate`), insulators, cables. A star alone on red is a flag, two upright strokes and one between them are a letter: neither is ours. For what is broken: `shell`, a round wall that stands only up to a height of its own all round, `pierce`, which tears a hole into a curved roof, `debris`, broken pieces for a quarter of the triangles, `snapped`, a pipe that is torn off, `riddled`, a coat of paint eaten full of holes, and `scorch`, a burn on the ground. Bare iron (`torn_iron`) begins in the broken edge: `brink` says where that of a `shell` is, `torn_top` where that of `walls`. Strewn beside a thin wall it hangs in the air.

**What is broken leans as the game's does.** By night the game's own lamps stay, and they have gone along with its rim, its arms and its eaves. So measure where they are in the damaged and the ruined model (`template.ts` of `_dn` and `_en`), and let ours lean until its ends lie there (`moved` in `powerplant_china.py`; `own` is paint that goes along). Fire and smoke come out at the right place then, too. A house that has sunk goes down as a whole, walls and roof by the same matrix (`SUNK`), or its walls stand out through the roof. What the building is known by still stands in the ruin, with a third of its edge gone, and is pale where no fire was.

**The site while it is built** is made by `china_site.py`: fence, materials, scaffold, crane. `powerplant_china_site.py` is the pattern; its `--state` is `site`, `scaffold` or `crane`, and a second form of each for the models in which the parts lie elsewhere before they move. In the game they lie one in another then, deep in the ground. `apart` says where each stands while it is painted and shaded. What the game turns over, such as the crane's arm with its weight, is painted as it lies in the end (`LAID`): the toolbox leaves out the sides that look down, and before the movement those are others.

Three things about the shadow (`casts`): the body ends below the floor of whatever is broken open; what one looks into from above gets a hollow body (`casts_shell`), or its inside is dark by day; the sun stands nearly overhead for the shadow of tall buildings, so a body that is wider above than below darkens all that lies under its rim. For a tower with a waist there is `casts_tower`: the edge of the shade on the tower itself lies where the body is narrower than the tower, so the body is narrower by the same share from foot to rim, and above the waist no wider than there. As wide as the waist everywhere, it left a hard patch with a nose.

## The GLA's buildings

**The GLA's** have `gla_parts.py` beside it, with `samples_gla` to look at: `worn` clay walls and parapets, `clay_dome`, `pillar`, `tin` (roofs of patched sheet, or with `paint=burnt_tiles` of round tiles), `awning`, `tent`, `lit` windows, `bags` and `coils` (sandbags and barbed wire for a whole yard; bags three units long, since longer ones are bricks from where one plays), `nailed` and `boarded` windows, `board` (signs with a picture), `tyres`, `drums`, `scrap`; for what is broken `clay_walls` (in place of `b.walls`: breaks in steps of bricks), `rubble`, `litter`, `ashes` (paint for a burnt yard), `scraps`, `scorched`, `torn_cast` (the shadow of a roof that has come down); paint `mud` (`flakes`: plaster off in large patches), `packed`, `flags`, `paved`, `stripes`, `sign`, `iron_scrolls`. `armsdealer.py` shows how they go together. Its states `fort`, `fort_damaged` and `fort_ruin` are the same house fortified.

`sunk(b, f, low, high, pieces)` lets what is built already give way by f(x, y): walls, roof, strip of colour and all that stands there bend together. That is how the original's ruins look from above, and it reads better than bites out of a straight edge.

**A broken wall needs as much rubble below it as is missing above,** and a hit yard is seen first from above: ash, splinters and torn sheets there tell more than a hole in a roof. Ash and soot ask for no dust (`c.lies -= ..`), or a desert map makes them as pale as the sand.

**In a match the light is not that of the check.** Waves of sheet and rows of tiles need their furrows painted dark (`tin` does it); the army's colour on upright faces needs normals that look half way to the sky (`worn(sky=.6)`), since no paint is brighter than white; a sign needs a dark ground and a dark line round it; a window that is deep shows nothing of its light from the side.

A gate that opens is a model of its own in the game (`.._a7`), which `template.ts` lists with its movement: `armsdealer_door.py`.
