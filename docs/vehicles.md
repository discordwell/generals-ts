# Vehicles of our own

With "Graphics: Upscaled" vehicles are to be models that we have made ourselves. Each is made by a program, out of numbers: a list of calls, one page long. The programs lie in `tools/models/vehicles/`, the form of the file is in [own-models.md](own-models.md).
Nothing of the game's goes into them: one looks at its model and makes one's own.

    python3 tools/models/vehicles/make.py crusader OUT.glb [--damaged] [--look FOLDER] [--grey]
    node tools/models/check.ts OUT.glb FOLDER --out FOLDER2

The first makes it in ten to thirty seconds, the same bytes each time on one machine. It needs numpy, Pillow and a C compiler. `--damaged` makes the damaged form, `--look` takes four pictures, `--grey` leaves the paint away. The second holds it against the game's, and its
sheet is what counts. Shape first, in grey and from where one plays; then paint.

## What a vehicle's program has

`crusader.py` is the pattern. `REPLACES` and `DAMAGED` name the game's models in whose place it stands. `make(hurt)` gives a `Vehicle(coat(base, light, dark), ring=(x, y))`; `ring` is the axis about which the turret turns. X is ahead, Y to the left, Z up, one unit is one of the game's.

**`v.on('TURRET', turns=True)`** says to which part of the game's model all that follows belongs. Each part that the game turns, moves, hides or colours needs its own. `turns`: it goes with the turret, `lean`: all of it stands a little askew.

| Call | What for |
|---|---|
| `hull(outline, wide)` | a body by its outline from the side: tub, glacis, mudguard, skirt (`wide=(from, to)` for what lies at one side) |
| `stack(plan, levels)` | a body by its outline from above: a turret of plates, a lid. A level says how high it is and how far all sides have moved inwards |
| `box`, `grille`, `hatch`, `handle`, `can` | what stands on it |
| `round(profile, at)` | whatever is round: a cast turret, a lamp, a drum. Its axis is the X of `at` |
| `gun(a, b, profile)` | a barrel from its root to where shots start, with sleeve and muzzle |
| `wheel(places, r, wide)`, `cog`, `track(parts, wheels, y)` | wheels (`tyre` and `deep` make those of a truck), the drive wheel, the track round all of them |
| `tube(path, r)`, `roll`, `tarp(net)` | cables and aerials, rolled canvas, canvas over hoops |
| `add(solid(rings))`, `add(lathe(profile))`, `add(soft(net))` | what none of these can |

All take `paint` (a colour, or a function of the points: `army`, `coat(...)`, or one's own with `c.lay(mask, colour)`, `gaps` and `bolts`), `both` (also on the right), `at` (`put(place, turned(('y', 20)))`, or a list of places that share one piece of the picture)
and `fine` (more or fewer points of the picture). Edges are cut off and rounded by themselves. So are the faces that nobody sees taken away, and shade, light edges and dust laid on: `LOOK` has the numbers, `v.look['dusty'] = .5` changes one. `v.soot` says where it has burnt.

`crusader_parts.py` has what was first made for the Crusader and fits others: `Tank` (a `Vehicle` whose right side leans with the hull, and whose `burns` and `holes` leave the army's colour clean), `worn` (edges rubbed pale, brown stains, bleached fields), `rivets` and `panel` (large enough to be seen from
where one plays), `badge` and `chevron` (made up, nobody's real ones), `armour` (a turret's dark walls under a narrow pale edge, so that it stands off from the hull), `sides` (a block whose walls lean unlike each other, such as one that goes on upwards from
the turret's wall), `straps`, `smashed` (what a fire leaves of a `grille`), `against` (the middle of a side of a turret, to lay something on it) and `hinged` (a plate that hangs on one corner).
`gattling_parts.py` has what was first made for China's light tanks: `ladder` (the strip of a track with black gaps as wide as its brass pads; a vehicle with `brass` in its look gets it), `slot` (black slits to look out of, under a lid), `wall` with `beside` (a standing plate along a path, and its rim),
`warned` (bands of yellow and black), `bundle` and `clasp` (barrels that turn), `drum`, `chute`, `block`, `vent` and `red_star`, which stays whole where it has burnt.
`overlord_parts.py` has what was first made for the Overlord: `Giant` (a `Tank` with few large burns, `hits`: black, then brown, then green under smoke, and bare metal only beside the hole), `beat` (a track of narrow bright pads on black; any strip of its own as `look['strip']`), `teeth` (a grille that is somebody's face), `slots`, `sunk`, `joint`, `cross`, `ladder` and `tile` (paint that is seen
from where one plays; `tile` gives each plate of a deck its own green and a dark joint round it), `guns` (long barrels in segments light and dark in turn, ochre before the muzzle, whose brake has rings and slots that reach over the top),
`red_star` with `lift` for walls in the shade, `loudspeakers`, and `running(burst=True)`, which lays the tracks of a wreck on their sides.

## What a vehicle must have

- **Its outline from above, as people have known it for twenty years**, and nothing larger than the game's in any direction. A turret that stands off from the hull, wheels and skirts that one can count, a round barrel.
- **The army's colour where the game has it**, on large plates seen from above, 1.2 to 1.5 times as much of it.
- **Calm and soft:** as bright as the game's, one colour with large soft fields, no black lines, no white rims, no scratches. What is fine is for near by: paint it or leave it.
- **Barrel and turret as parts of their own.** The barrel slides back when it fires: so its root lies deep in the turret, and the mantlet belongs to the turret.
- **What goes over the ground.** `track` makes the meshes `track_left` and `track_right`, whose picture moves and whose shape does not, and takes the game's own away (`without`). The extras of the scene say what the marks on the ground and the speed of the links are
  made from: `tread` with `width`, `apart` (from the middle of one to that of the other), `link` (the length of one), `links` (how many lie on the width of the picture) and `pattern` (`pads`, `bars`, `chevrons`, or `tyre`). Wheels that stand in no track are tyres, and
  `axles` says where, the front one first. Two kinds on one vehicle: `treads`, a list. Nobody writes that by hand.
- **Where snow, dust and mud come to lie** the toolbox finds by itself: on what is flat and sees the sky, more in corners, less on edges, not on barrels and grilles. It stands in the red of the second picture (`lies: "red"` in the extras), and the drawing lays on what the map
  has. So no maker paints more than a hint of dust. In a paint function `c.lies -= mask` keeps a place bare that the rule would cover, such as an exhaust or a large pane. `--look` shows it in grey, white where it lies.
- **A damaged form with another outline:** something bent, something that hangs, and two or three large fires, each with a source that one sees (`Tank.fires`: a hole, an engine). Black at the heart and down the walls, rust beside it, bare bright metal next to that. Many soft spots of one
  size look like camouflage, and so do the brown stains of the whole one beside soot.
- **4,000 to 7,000 triangles**, 400 KB at most. Wheels take most of them.

## Small things of the maps

Crates, drums, fences, sandbags, rocks and wrecks stand on a map by the hundred. They come from `tools/models/things/`, one program for each family, on top of this toolbox:

    python3 tools/models/things/make.py crates FOLDER [pmuncrate03 ...]

makes all of a family, each as `FOLDER/NAME.glb` under the name of the game's model in whose place it stands. `ALL` at the end of a family's file says which those are, and a function makes each one. They wear no army's colour, so their alpha is free.

- **100 to 1,500 triangles and a picture of 256 or 512 points.** What is seen from where one plays is the outline and two or three colours. Boards, seams and ribs are painted.
- **`Thing(size=, holes=, loose=)`** is a `Vehicle` that stands still. With `holes`, `c.team` says where one sees through it (wire on a fence): paint it after `lay`, which takes it back. Wires narrower than a quarter of a unit break up.
- **`loose`** is for what the game takes away piece by piece, as the goods of a supply dock: every face stays that could be seen once its neighbours are gone, and no piece has their shade on it. `v.each(names, v.add, ...)` gives each place in `at` a part of its own. The pieces with
  the highest numbers go first, so what lies on top needs a higher number than what carries it.
- **Shapes:** `block` (a box on the ground), `stone` (a lump from which flat pieces have been knocked off, `blunt` for a boulder and not a peak), `sack` (a filled bag). **Paint:** `timber`, `sheet_metal`, `boards`, `worn`, and `container` and `drum` in `supplies.py`.
- **Snow and sand** the drawing lays on by the map, as on vehicles. `Thing(snow=.3)` lets little of it stay: people look for the blue of a crate with money, also in winter. Only the rocks that the game has in a snowy form of their own have it painted, since those also stand on maps without snow.
