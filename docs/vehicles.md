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
| `with v.aerial(): v.tube(path, r)` | an aerial that whips when the vehicle starts, stops, turns and shoots, and what is tied to it: a mesh `PART_aerial`. Four places in its path, three sides |
| `add(solid(rings))`, `add(lathe(profile))`, `add(soft(net))` | what none of these can |

All take `paint` (a colour, or a function of the points: `army`, `coat(...)`, or one's own with `c.lay(mask, colour)`, `gaps` and `bolts`), `both` (also on the right), `at` (`put(place, turned(('y', 20)))`, or a list of places that share one piece of the picture)
and `fine` (more or fewer points of the picture). Edges are cut off and rounded by themselves. So are the faces that nobody sees taken away, and shade, light edges and dust laid on: `LOOK` has the numbers, `v.look['dusty'] = .5` changes one. `v.soot` says where it has burnt.

`crusader_parts.py` has what was first made for the Crusader and fits others: `Tank` (a `Vehicle` whose right side leans with the hull, and whose `burns` and `holes` leave the army's colour clean), `worn` (edges rubbed pale, brown stains, bleached fields), `rivets` and `panel` (large enough to be seen from
where one plays), `badge` and `chevron` (made up, nobody's real ones; America's sign is everywhere a pale star over a short bar on a steel blue shield, China's a filled rhomb in a thin line in a wheel with teeth: why, says [buildings.md](buildings.md)), `armour` (a turret's dark walls under a narrow pale edge, so that it stands off from the hull), `sides` (a block whose walls lean unlike each other, such as one that goes on upwards from
the turret's wall), `straps`, `smashed` (what a fire leaves of a `grille`), `against` (the middle of a side of a turret, to lay something on it) and `hinged` (a plate that hangs on one corner).
`gattling_parts.py` has what was first made for China's light tanks: `ladder` (the strip of a track with black gaps as wide as its brass pads; a vehicle with `brass` in its look gets it), `slot` (black slits to look out of, under a lid), `wall` with `beside` (a standing plate along a path, and its rim),
`warned` (bands of yellow and black), `bundle` and `clasp` (barrels that turn), `drum`, `chute`, `block`, `vent` and `red_star`, which stays whole where it has burnt.
`overlord_parts.py` has what was first made for the Overlord: `Giant` (a `Tank` with few large burns, `hits`: black, then brown, then green under smoke, and bare metal only beside the hole), `beat` (a track of narrow bright pads on black; any strip of its own as `look['strip']`), `teeth` (a grille that is somebody's face), `slots`, `sunk`, `joint`, `cross`, `ladder` and `tile` (paint that is seen
from where one plays; `tile` gives each plate of a deck its own green and a dark joint round it), `guns` (long barrels in segments light and dark in turn, ochre before the muzzle, whose brake has rings and slots that reach over the top),
`red_star` with `lift` for walls in the shade, `loudspeakers`, and `running(burst=True)`, which lays the tracks of a wreck on their sides.

`finds.py` is how a vehicle gets what others of its kind have not ([own-models.md](own-models.md), "No two quite alike"). `with choice(v, 'a:2'): ...` makes what belongs to a choice, `of` and `repaint` give pieces that are there to one, `Skin(v).on('z', x, y, size)` says where a surface is, and `dealt(v)` at the end shades each choice as if the others of its letter were not there. `plate`, `patch`, `sign`, `cans`, `canvas`, `carpet`, `hen` and `bead` (a seam of weld) go onto any vehicle.
`gla_mended.py` and `china_mended.py` say what each vehicle of the GLA and of China has from elsewhere, `technical_mixed.py` and `welded_parts.py` weld the front of one car onto the bed of another. Each program's `various` runs all who have something for it, first what comes with the rank. How often somebody has a thing stands in `models/traits.json5`.
`brought.py` has what America's crews bring along, so that one sees that people live with these machines: `chair`, `cooler`, `duffel`, `net_roll`, `other_plate`, `wheel` (one of another car), `bear` and `duck`. Each is a thing by itself, whole or `hurt`, and only some of a kind have it: `with choice(v, 'b:1/5'): chair(v, M, hurt)`, with the letters of `finds.py`. What would stand in one place, or make it too many, shares a letter.
A program keeps `make(hurt)`, which is the plain vehicle, and gets `various(hurt)` beside it, which make.py takes. Nothing that is brought along may look like something earned or like an upgrade, cover the army's colour, or reach beyond the vehicle.
Also `dog`, `tomatoes`, `drawing` (a child's, on a taped sheet), `long_johns`, `collar` and `toy`, `popcorn`, `cones`, `hat`, `panel`, `surfboard`. `asleep` (a jet under its sunshade), `snowman`, `cat`, `bumper` and `house_door` come out of the match itself: each is made when `READS` has the word that it waits for, and that is when `models/traits.json5` knows it (`MATCH=1` in the environment makes all, for trying).
`resting(v, 'CHASSIS')` is the `Skin` of some parts alone, also of such as turn.
`ideas_china.py` has the one exception among China's vehicles, which are nearly alike: long johns on the Inferno cannon's barrel, a child's fish on the MiG's wing, feet out of the Troop Crawler's hatch, a bathtub behind a Battlemaster's turret, and for who has crushed a car its bumper on the Overlord's and the Emperor's nose (`when: "crushed"`).
**What is narrower than about six points from where one plays (1.5 units) is painted on a large piece and no piece of its own:** the simpler forms of a far vehicle may be off by two and a half points, and a narrow piece becomes a sliver. A shape of that size that has to be read by its outline is not read at all: footprints on a Battlemaster were tried four times, and somebody who did not know of them saw stones and chipped paint.

`gla_ideas.py` and `ideas_gla2.py` have what makes no two of the GLA's vehicles alike, each thing with a small story: `half_painted` (the new coat stopped halfway, the empty bucket hangs at its side), `laced` (a crack with rope and a bow), `masked` (paper over panes and lamps, for painting), `tabletop` (a kitchen table over a hole, for who was badly hurt and is well again), `bedstead`, `legs` (somebody lies under it), `kite`, `pumpkin`, `mattresses`, `beard` (a fender of old rope). `finds.patchwork` gives each one of eight mixtures of washed-out paints: a tint for each mesh, so that it costs the file nothing, and never on what wears the army's colour. `v.tight` packs the places of all corners into eight bytes and writes wheels that are alike once.

`hits_parts.py` has what shows from where one plays that a vehicle has been badly hit, through the smoke and muzzle fire of a battle: `torn_hole` (black, with bright tongues of plate that stand up), `open_lid` (a hatch thrown open) and `hangs` (a plate of the skirt that holds by one corner). They change the outline and leave the paint as light as it was. Each piece is two units wide or more.

`drones_parts.py` is for what is small or flies: `Drone` (a picture of 512 points, soot of the right size, and parts that the game turns all the way round keep all their faces: `v.on('FAN', about=(place, axis))`), `rotor`, `wing`, `loft` (a smooth body through outlines), `eye` (a ball with a light lens in a dark pane), `window` (a small dark pane on a nose that is to stay bright), `wing_marks` (what is painted black on a wing, with a made up mark on its tip),
`drum` (a housing that is flat on one side and round on the other), `torn` (what a shell has torn into an upright plate: a ragged black hole, a bright lip below, soot only above it, so that one sees the hole; on a round rim `lip` and `bright` put light all round it), `warped` (bends a finished body), `tyres` (covered with pale studs; four of them have one picture, as all that stands in `v.same`) and `wheels` with few faces, `barred` (the links of a narrow track: thin bars in three pieces, no two alike, so that they glint and are no stripes), and `airframe`, which the scout and the spy drone share. `v.patchy` and `v.smoky` say how much of its paint a fire leaves to a burnt one: at 3 one sees a pale machine through the soot. What is bent keeps its paint if the paint asks where each place was before (`straight` in `battledrone.py`). What turns, such as a rotor, is looked at in twelve positions before a face of it is thrown away.

`artillery_parts.py` has what the Inferno cannon and the Nuke cannon needed: `standing` (a thing that the game has twice, packed and set up, or four times, such as a leg: made, lit and painted once in one pose, and put under each of its parts where that lies at rest), `v.on(part, whole=True)` (what rises keeps
its lower side, which the toolbox takes away as unseen), `inlay` and `grate` (plates and slots in a slanting wall without a broken edge), `segments` (a barrel in pieces that one can count), `trefoil` (the sign of radiation), `mouth` (the hole of a gun that stays black: a black disc near the rim is grey in the sun, since even what is black shines a little), `toothed` (a track whose narrow pads one counts from the side; `teeth` in the look), `carried` (wheels that lie inside the belt, with a lower run that one sees under them; `band` in the look), `washed` (streaks that the rain has drawn down a wall), `chipped` (edges worn with a ragged, rather sharp border, in place of a soft light that looks sprayed on), `slit` (a slit painted into a plate, since the narrow side of a plate let in breaks up into dots), and for the damaged form `Battery.blazes` (soot drawn out one way from where it burnt), `torn` and `peeled` (a hole, and beside it the piece that stood there, of the same shape, still hanging by its whole edge).

## Aircraft

`from vehicles.air import *` in place of `vehicles.kit` brings all of the above and `air.py`. `raptor.py` is the pattern. An aircraft banks, so its underside stays and is painted nearly as bright as its back; no snow, dust or mud lies on it. `Craft(coat)` is a `Vehicle` with that, and with the fires and holes of `Tank`;
`size` and `shift` make a smaller or larger sister out of the same list.

| Call | What for |
|---|---|
| `body(stations)`, `loft(rings)` | a fuselage out of few cross-sections (`oval`: 1 a roof, 2 an ellipse, 4 nearly a box); `hard` names the columns along which it has an edge |
| `mouth(ring)`, `hollow` | an open intake or nozzle of any form: its rim and its dark inside |
| `Wing(stations)` | wing, tailplane, fin (`at=fin(place, lean)`) out of its outline from above. In the paint `w.lead(c)`, `w.trail(c)`, `w.tip(c)` are units from each edge, `w.chord(c)` from 0 to 1; `bite` is what has been shot away |
| `canopy`, `pane` | a bubble of glass with bows and who sits below it; paint of any other glass |
| `fan`, `nozzle`, `petals` | the front and the back of a jet engine |
| `rotor`, `propeller`, `blade` | about the Z, or the X, of a place that is the bone which turns |
| `missile`, `bomb`, `store`, `pylon`, `gear` | what hangs below |
| `plates`, `edged`, `flaps` | joints, strips along an edge, flaps and ailerons |
| `cockpit` | a cockpit of flat panes with pale bows, a flat windscreen and a hard rear edge |
| `mark` | America's made-up badge, painted flat on a wing |
| `v.fires`, `v.singed`, `ragged` | hit: soot drawn out backwards by the wind, smoke in streaks over all of it, and the torn edge where a `bite` is gone (`ragged(c, w.torn(c))`) |
| `v.seared` | few deep black burns with a hard ragged edge, drawn out backwards, on paint that stays as pale as ever. `v.singed` alone is another coat of paint |
| `v.charred` | burnt black from nose to tail, with few pale places left |
| `raised(sheets, place)` | turns the light of faces that hang in the shade, such as the outer side of a fin, towards the sky |
| `parted(sheets, x)` | one body in two pieces, so that its nose gets more points of the picture |
| `settled(sheets)` | the same shapes without bends that are next to nothing; `Craft.add` calls it for everything |

`heli_parts.py` has what was first made for the helicopters and fits others: `long_body`, `tower` (bodies through cross-sections), `head` (the cap of a rotor whose blades are the game's blur), `duct` (a rotor in a ring), `decal` and `porthole` (marks and panes that shine on the side away from
the sun too), `petal` (sheet metal bent out of a hole), `arch`, `torn`, `smoke`, and `clean` (soot that leaves the army's colour what it is).
Two thin sides that meet are one plate to the program that leaves out faces far away, and it shrinks from its tip. So the two sides of a `Wing` do not touch, and its tip is one straight edge. Whoever makes a thin plate of another kind does the same.
What is painted black is not black in a match: where it looks at the sun it shines by 15 to 20 of 255, and more when it is smooth. A mark that has to look nearly black is painted `rgb(15, 16, 18)` with a roughness of 1.
An aircraft's shadow falls far below it, and a hole in it runs as a bright slit over the ground. The drawing takes two faces that are bent by less than a quarter of a degree for one, also where the sun lights only one of them, and then leaves out the wall of the shadow between them. So no two faces of an aircraft are bent
that little: `settled` makes them flat or bends them by .3 degrees, and no corner moves by more than some hundredths of a unit.

**What has come down** lies in `wrecks_air.py` (a few lines for each) and is made by `fallen_parts.py` on top of `wreck_parts.py`: `Fallen(program)` takes the living one apart. `snap` breaks a body or a wing across a plane, with a ragged edge and a dark inside, and puts each half where it lies (`GONE`: it is not there); `send` does that with whole
pieces, such as an engine; `blade` is a rotor's blade, bent and broken; `strip` a long one that the ground has bent along a path; `Loose` a piece that whirls away by itself; `around=True` is for a model that the game also shows while it falls. `off(program, pick)` is what flies off and turns over, and moves its middle to 0 by itself (`OFF` in `wrecks_gla.py` and `wrecks_air.py`). `tyre(r, wide, kind)` is a wheel that flies off and `wheel_off` its outline and paint for one that stays: `ribs` for a buggy, `lugs` and `rings` for a tractor behind and in front, `blocks` for lorries. `left` is how much of the army's colour has not burnt; what is left of it is full. How it comes to rest: `sunk` lays a hull down by one place and two slopes, `stand` puts its wheels on the ground by themselves (they do not lean with the hull) or lays one beside it with its hub up, and `in_halves` breaks a frame between two places, each half as it is and only the strip between bent. A wreck rests on points one can name; the sheet of `check.ts` lays its ground
at the lowest point of the game's, in a match it is at 0, so look at the heights in the file too. For its paint: `v.plumes` is soot that comes out of a window and goes up the wall and over the roof, `v.worn` bare metal and rust along the edges, `v.blotched` pale and black patches on light metal, `sheeting` a plate that has been torn off. Some wrecks have another name than one thinks: the Helix's is `nvhelix_d2`, and the Raptor has one that lies (`_d1`) and one that falls (`_d1b`). Look into the rules first.

**The shadow of what flies** is thrown by an unseen body that `shadow_parts.py` makes out of the aircraft's own faces: import it and set `v.cast = {}`, or name there the bones of wings that swing. Without it a dark bar runs over the ground from the aircraft to its shadow now and then, when the sun stands just between two
faces that are nearly in one plane. `bombers_parts.py` has what large aircraft want: `gap` (one deep joint before the flaps), `chevrons` (in place of a number), `burner` (an engine whose fire one sees from above), `polish` (polished metal: a bright band along the back, a second one on each flank, painted; with `lifted`, so that a tube is not black with the sun behind it). For a damaged one: `hits` of `Flown`, holes that are black and deep with a torn lip on ONE side only (a pale line of even width all round looks printed on), and `Ripped`, a wing whose end is gone, with one or two deep narrow rips (an even zigzag looks cut with scissors), painted by `scorched`, with a `spar` or two standing out of it. Put its lamps out too.

`helix_parts.py` has what was first made for the Helix: `trunk` (a hull with flat sides and round corners), `sheeted` (sheets riveted onto it), `louvres`, `window` and `glass` (dull armoured panes), `war_star`, `field` (one large soft-edged field of camouflage), `lifted` (upright walls that take some of the light from above, so that one sees what is
painted on the side away from the sun), and `Loose`: what turns, or what the game hides until an upgrade brings it, stands under `v.on(.., turns=True)` and leaves no shade on the hull. `Heavy` is a `Craft` that has burnt: `blazes`, each one broad trail of soot out of its source (`plume`), `wounds`, the torn black burns by which one tells a hit one from a whole one at a glance (`wound`), and `dents`;
`shot` is a hole in thin metal without a pale ring.

`bike_parts.py` has what was first made for the GLA's combat bike: `Bike` (a vehicle beside the middle line that may lie on its side: `pose` moves all of it or one part, `both` mirrors about the bike, paint has its places as it stands on its wheels), `wheel` (knobs and spokes, for one that rolls by itself), `body` with `sect` (a smooth body by its sections: tank, saddle), `strip` (a bent mudguard), `bag`, `charred` (few large burns, each out of its source and drawn out from there; `v.dead`: a wreck, black, ash and rust), and `claw`, the GLA's sign of our own, on a field of its army's colour.
**Who sits on it** is a model of his own in the game, with a skeleton and a few movements. `rider_parts.py` makes one of our soldiers fit onto it: `make = ride(rebel, 'REPGRD', measure(...), slung=across(...))` is a whole file; `fix=` changes what is other about him here than on foot (a pack that has to sit lower, since his head lies back in his neck). He is our man of `tools/models/men`, made to the measure of the
other one's joints and hung on his bones, so the game's own movements move him; his fists are closed, his weapon hangs on his back, faces that nobody sees while he rides, wherever he turns his head, are gone, and his shade is that of a man on our bike. `make.py` makes him like a vehicle. Where the game shows the same model on foot, `replaces` says `uirgrd_skn rider`.

## What swims

`boats_parts.py` has what ships and boats need, on top of this toolbox and of that of the houses (`tools/models/buildings/kit.py`, from which a `Ship` has its two pictures of 1,024 points, its windows that are lit by night, and a file a quarter smaller). `battleship.py` is the pattern for a large one, `tugboat.py` for a small one.

- **`Ship(coat, mid=, pages=)`**: its own middle line is y = 0 in every call, wherever the game's model has it (`mid`); `both=True` mirrors at it. `keep=True` with a piece that one sees from the side only, such as a hull that leans in: the toolbox throws away what nobody sees from above.
- **The hull**: `curve` makes a smooth way out of few places, `shell` a skin through several ways (waterline, bend, rail), `rail` the top of the bulwark and its inner side, `deck` what lies between; `lower` says how wide the hull is further down, or a deck would stick out of a bow that leans. All ways end at the stem on the middle line (y 0), and `stem` lays a post over the edge where both sides meet: look from ahead at 20 degrees, one must not see through.
- **Paint**: `navy` (pale above, grey-green walls), `scuttles` (rows of round windows, none cut by an edge), `windows`, `door`, `sign` (our own star and shield), `rain`, `line` and `every` for joints.
- **On deck**: `bollards`, `raft`, `launch`, `tub` (a round tub with a small twin gun), `strut` (bars with flat sides: lattice masts, rails, stays).
- **Hit**: `v.burns`, `v.wounds`, `v.hits`, `v.charred`, `v.smoke` and `v.lip`, all said before one builds. `charred` blackens whole deckhouses and the side in large blotches and leaves the paint between them as pale as before; `hits` are groups of small holes; smoke goes up the walls and aft. A hole in steel has one or two
  short broad tongues of its lip bent out (`tongue`, in the dark grey `BENT`); in wood it has none (`v.lip = None`). A thin bright line along it is lace, and on soot it is writing.
- **Broken**: `v.zone` says for each place along the ship which matrix moves it, `v.tilt` leans what is built next. Paint knows of neither, so windows and joints go along with their wall. `battleship.py` has `BREAKS`, where her back is broken, and `torn_open`: skin and decks end in torn plates
  of unlike size (`ragged`, and never in even teeth), a few long and bent, with frames and pipes in the gap. Her mast (`fallen_mast`) lies on what it fell on and is crushed there, and its foot still stands.
- No foam is painted, and the lower side stays plain: the water of the map goes up to where it wants.

## Holes that one sees through

`torn.py` is for whatever wears no army's colour, for there the alpha of the picture is free: `class Plane(Torn, Craft)`, then `v.cuts = [hole(..), off(..), rags(..)]` before one builds: a burn that has gone through a wing, all that lies beyond a ragged line, a hole in a sail from whose upper edge strips still hang.
The edges are as fine as the picture and cost no triangles. Around them it is black; `v.bared` gives short bright bits. What is solid, such as a fuselage, gets no such hole: one would look through both of its sides. `lightplane_parts.py` has that `Plane`, and `cabin`, which closes a `cockpit` with a windscreen.

## Who has lived long, and who has shot much

`rank_finds.py` has what a vehicle earns, in letters like those of `finds.py`: `v` from veteran on, `w` (worn) from elite on, one of `h` for a heroic one, and `m`, the marks for what it has shot. The barrel tells what it has shot, hull and turret how long it has lived. America has cloth in its army's colour and things from home (`parasol`, `horns`, `armchair`, `bags`, `spare_links`, `tied`), China red silk and gold (`medals`, `flower`, `gold_ring`, a sash in the army's colour), the GLA booty, brass and chains (`fins`, `garland`, `chain`, `dish`).
- **The one heroic thing is five units or larger, on the roof or round the turret,** so that it is seen from each side. What stands upright is nearly black in the game on the side away from the sun: `skyward` turns its light to the sky.
- **Marks** are one painted sleeve over the barrel (`sleeve`, `rags`): dark rings on a pale coat, seen on dark steel and on bright. The letter is `m`, with three steps that take each other's place: `shot: "1, 3, 6"` in the table, one line for all who rise. The Avenger's stand on the lasers of its turret (`avenger_laser.py`): that is a thing of its own in the game, and what it shoots counts for it.
- A recruit and a heroic one differ by no more than 3 % in brightness, and no rank shows less of its army's colour than the one before. All of it together costs 45 to 90 KB in a file.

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

## Lorries and buses of the maps

Tankers, tractors with trailers, work lorries, a fire engine, buses, an ambulance, farmers' lorries: all come from one program, which is a list with one line for each.

    python3 tools/models/vehicles/lorries.py FOLDER [NAME ...] [--grey]

makes `FOLDER/NAME.glb` under the name of the game's model, the hit ones (`_d`) too. A line says which functions of `lorry_parts.py` draw it and with which colours, what the game calls it when it is hit, where it burns then, and which holes it has.

- **Cabs:** `longnose`, `snub`, `workcab`, `farmcab`. **Beds and trailers:** `van_trailer`, `tank_trailer`, `flatbed` with `crates`, `tipper` with `warhead`, `planked_bed` with `junk`, `stakes` with `hay` or `cages`. **Of one piece:** `ambulance`, `fire_engine` and `ladder`, `coach`, `double_decker`, `field_lorry`.
- **A lamp stands where the game's beam of light begins** (`HEADLIGHT` stays the game's), on a hit one too: `v.still(place)` keeps it there while all the rest hangs askew, and a lamp without a beam is out. `silver_roll` is the roll of ribbed tin behind the cab of a convoy.
- **Paint goes by the place in the shape's own space** (`c.a`, `c.b`, `c.c`, `c.LN`), so a door stays on a plate that a hit has bent: `lacquer`, `chrome`, `steel`, `window`, `leaf_door`, `slats`, `zebra`.
- **`CAB` and `TRAILER` are parts of their own,** since the game swings them against each other in a bend, and each `TIRE` rolls. So nothing may reach from one to the other, and the corners of a trailer need room to pass behind the cab.
- **What is painted on a wall is straight only if the wall is flat.** A side in one piece with corners at unlike depths (`hull` with a list of widths) is folded inside, and seen aslant all its lines make waves. `tapered(outline, edge)` cuts each wall where it bends, `nose` where it narrows ahead; `carved(points, faces)` makes a body of any flat faces, also with a step or a notch, such as a bus whose upper deck juts out over the bonnet, and stops when a face is not flat.
- **`lift` in a line of the list** says by how many degrees all its walls take their light from above (`lifted`). The game's own walls are soft round each corner and still show their colour on the side away from the sun; ours were black there. Red and white need 44 (from 45 on check.ts calls the edges at the foot of a wall turned inside out), old wood 24, what is dark in the game no more than 10. Paint still goes by where a face really looks, and panes lose their gloss, since they would mirror the white sky.
- **Old things:** `blotched` (paint that has gone in large unlike fields to rust and bare metal), `weathered_planks` (a pale grey board beside a dark and a violet one), `tyre_skin` (narrow black gaps in calm dark rubber, a dull rim: pale lugs are a chessboard near by, a bright ring is a white crescent from afar), `skin_of(net, out, calm)` (cloth; folds are painted or lie flatter than they are lit, or each throws shade on the next).
- **Less than 180 KB and 4,000 triangles,** ten wheels among them. A sheet that is longer than 60 units needs a wider sky for its shade (`finish` sees to it).

## Wrecks

A burnt-out hull lies on the map for some seconds and there are many of them, so each has 800 to 2,000 triangles and one picture of 256 points, 50 to 90 KB in all. `wreck_parts.py` makes it out of the program of the living vehicle, and `wrecks.py` has a few lines for each:

    python3 tools/models/vehicles/make.py wrecks OUT/nvbtmstr_d1.glb

The name of the file says which. `Wreck('battlemaster', ...)` runs `battlemaster.py` with a toolbox that cuts no edges, takes its pieces over, lets each go or moves it, paints it as ever in its old place and then burns that paint. So whoever changes a vehicle changes its wreck with it.

- **All places are those on the living one.** `lean` is how the hull lies now, `moved` says of each piece whether it is gone or where it is, `runs` the same for the tracks. Without `turns` all that turns with the turret is gone, since the game lets that fly off as a piece of its own: those are in `OFF` at the end of `wrecks.py`, with `flies`, which keeps their undersides.
- **`fires`** leave pale ash, **`soot`** is black, and where **`saved`** lies the old paint is still on it. The body stays nearly black: ash and brown look twice as pale under the sun of a map as on the sheet. Keep both to one or two places, and the old paint to the corners. `Wreck.ink` burns the middle of each plate quite black and leaves its edges paler, `Wreck.rust` is how brown it is: measured in a match, the game's wrecks are black and grey, and what is brown sinks into sand and road. `Wreck.chalk` is how evenly edges are pale: 1 draws a line round each plate, as with chalk, and 0 leaves bare metal and old paint only in ragged places. `marks` are what one knows him by, such as a red cross: soot goes over them in thin streaks only.
- **`left`** is how much of the army's colour has not burnt, or the places where it has not. It is full there and gone elsewhere. `field` is how bright: 1 for a wreck whose rules have `OkToChangeModelColor`, else dull, since the others are drawn in a match with the field as it is painted.
- **`bore`** makes a hole that one really looks into, with walls and a floor without light; its plate is bent up by `lip`, and ash and soot are blown out of it. A painted hole is a dark grey spot. Make it .9 to 1.3 deep and no deeper: a wreck sinks by two units a second, and the ground comes up through a deep floor while the rim still stands out of it. So that it looks deep all the same, `depths` paints its floor: a wall that goes on below the rim, lit on one side, the teeth of a ring, a fallen plate. And no two alike: `more` takes the plans of notches and cracks (`notch`, `crack` in wrecks.py), and `collar` stands up what is left of a torn ring. Four wrecks with the same round black disc looked like one stencil.
- **What lies beside it** leans: `leaning` sets a wheel that has come off against the hull. Flat on the ground, sand covers it.
- **`caved` and `bend`** push plates in after painting. `chain` is a track that has run off, `splayed` are wheels whose axles have given way, `wheel_` is one that lies by itself; `tyre` says how many degrees of its rubber are left, `lugs` how many bars it had. These, and all that `add` and `plate` get, stand where they lie now, with the ground at 0; put `v.leaned @` before the place of what lies on the hull.
- **`shift`** is for the three whose wreck the game sets beside the place where the living one stood.

## What flies off

A dying vehicle throws two to seven pieces, which turn over in the air for two seconds and lie for a while. `debris_parts.py` has a line for each, 20 to 400 triangles and 4 to 28 KB:

    python3 tools/models/vehicles/make.py debris_parts OUT/uvmarauder_d4.glb

- **`off(program, pick, torn)`** takes the pieces of the living one that `pick` names, burns them where they were torn off (`torn`) and leaves old paint on the rest. `cut` breaks them across, `at` is where their middle lies from the axis about which the game turns them, `scale` keeps them within the game's size, `floor` is the ring below a turret. **`from_`** takes one over from `wrecks_gla.py` or `wrecks_air.py`.
- **`wheel`, `sheet_`, `pipe`, `drum` and `loose(..)`** build what the living one has only painted on it: a door, a mudguard, half a bonnet.
- **`names`** lets one file stand for several models, such as the sixteen twin wheels of the lorry and the tanker.
- **Which vehicle throws which is in the rules of the game and not in the names:** the Scorpion throws what is called `avpowtruck_d2` to `_d4`, and nobody else does, so in ours its own turret flies. Technicals throw the pieces of the Rocket buggy, trains those of the tanker.
- One sees them against fire and sand and only for a moment: an outline that one knows and as much light as the game's had count, and nothing else. What is half black looks like a hole in the picture.

## Chunks that fly

When something explodes the game throws a handful of small models into the air, which turn, bounce once or twice, lie there for a moment and sink away. No object of a map has them: the rules of the explosions name them. Those that are thrown by all kinds of things, 67 in all, come from one program:

    python3 tools/models/vehicles/debris.py FOLDER [NAME ...]

makes `FOLDER/NAME.glb` under the name of the game's model, and `FOLDER/debris.webp`, **the one picture of 256 points that all of them share** ([own-models.md](own-models.md), "Pictures that several models share"): `models/` may hold such pictures as well as the store. So a chunk is a file of 2 to 6 KB, and the card has one picture for all.

- **`ALL` at its end has a line for each:** the shape, and how large it is along x, y and z. `fit` brings the shape to that size. What belongs to a house is a piece of wall (`chunk`, `corner`, `fan`), a pillar (`pier`) or a steel beam (`beam`); to a tank, an aircraft or a bomb a piece of a barrel (`gun`) or armour (`armoured`); to a car a wheel (`rolled`), a door (`panel`) or a piece one knows a car by, with a lamp, a grille, the arch of a wheel (`corner_of_car`, `bonnet`, `pillar`).
  **Sheet and armour break along sharp folds.** `folded` takes flat pieces, each by its corners, joins them where two have a side in common, and gives the others a thick edge. `armoured` makes the corner of a hull out of them: black plates, of which one is gilt or has an opening in a golden frame (`framed`) that the break has cut off. A net that is softly bent (`plate`, `panel`) looks like cloth, so it is only for what is nearly flat.
  A wall has one or two sides that are whole and wear its plaster; the others are broken, and there one sees what it is made of, paler than its faces. No two sides are quite parallel, or it is a box. Plaster that comes off ends in a ragged line on one side and runs out to the border on the others (`peeled`). Some have irons sticking out. A pillar breaks off in a step with one high corner: four equal faces that meet in a point are the roof of a tower.
- **The picture is made of fields** (`TILES`): plaster, bare wall, what is inside of it, brick, road, car, armour, rust, tin and so on. Each has a function of its name that paints it. A face names its field and lies somewhere on it as large as it is, so no two chunks have the same spot. `spot` chooses the place for one, mirrored if need be, where three of a kind fly out of one house. Soot comes from one side of a field and ends in a ragged edge (`scorch`), so some pieces are black and some nearly clean; a soft shade over a whole side looks like cardboard. `patch` takes the share of the field that it is to cover, and `rooted` leaves of it only what hangs together with the rim: a mark by itself in the middle is a stencil, since many chunks have that place. A face that has all of its field (`whole`) can have a torn border that is bright, as the scraps do.
- **Alpha makes holes** in `tin` and `door`, since neither wears the army's colour: a window one sees through, a shot. At a border only where all that lies outside of the cut goes too (the torn corner of `tin`), or what is left hangs in the air. Only who lies on such a field gets a material with `MASK`.
- **They turn in the air, so every side is closed and painted.** Sheet metal has a front and a back of their own, a hair apart. A face that looks inwards is not drawn, and one sees through the piece. So `check` looks at each before its file is written and refuses it. A picture made without the game's own drawing hides such a fault: one takes the far side of a wheel for the near one.
- **What is thin lies above 0,** or the ground cuts off a bent corner, and it seems to hang beside the piece.
- **12 to 80 triangles, no damaged form, no snow:** they live for some seconds. `debris-bare.webp`, a second picture of a few points, is black in its red, or the drawing would lay snow on them in the moment in which they fly off. They are as dark as the game's, or one would not see them against fire and smoke.

## Small things of the maps

Crates, drums, fences, sandbags, rocks, garden walls, tents and wrecks stand on a map by the hundred, and the oil derrick in nearly each match. They come from `tools/models/things/`, one program for each family, on top of this toolbox:

    python3 tools/models/things/make.py crates FOLDER [pmuncrate03 ...]

makes all of a family, each as `FOLDER/NAME.glb` under the name of the game's model in whose place it stands. `ALL` at the end of a family's file says which those are, and a function makes each one. Few wear the army's colour (`Thing(army=True)`), so the alpha of the others is free.

- **100 to 1,500 triangles and a picture of 256 or 512 points.** What is seen from where one plays is the outline and two or three colours. Boards, seams and ribs are painted.
- **`Thing(size=, holes=, loose=)`** is a `Vehicle` that stands still. With `holes`, `c.team` says where one sees through it (wire on a fence): paint it after `lay`, which takes it back. Wires narrower than a quarter of a unit break up.
- **`loose`** is for what the game takes away piece by piece, as the goods of a supply dock: every face stays that could be seen once its neighbours are gone, and no piece has their shade on it. `v.each(names, v.add, ...)` gives each place in `at` a part of its own. The pieces with
  the highest numbers go first, so what lies on top needs a higher number than what carries it.
- **Hit as well as whole.** What the game shows damaged has a form for it out of the same function: `chain(..., hurt=True)`, `wall(..., hurt=True)`, `dock(state='damaged')`, `derrick('ruin')`. Otherwise it turns back into 2003 when somebody shoots at it. `v.replaces` names the game's models that one file stands for (by day, by
  night, in the snow), `v.without` its parts that go (`solid`: all that are solid) and `v.keep` those that stay. What is none of the game's parts belongs to `v.on('body')`, which hangs on the foot of the model. What belongs to `v.on('lamp')` shines at night.
- **What the game turns,** such as the pump of the derrick, stands in `Thing(moving=...)` by the names of its parts, so that no face is left away because nobody sees it in its first place.
- **Pieces that are set in a row** share what stands at their joint: both posts of a fence stand as far apart as the next piece begins, so that one post covers the other. Two beside each other look like a row of gates.
- **Shapes:** `block` (a box on the ground), `sack` (a filled bag), `boulder` (a rock broken into flat faces, from a block to a spire), `lump` (a worn one), in `rocks.py` `hewn` (a crag, a needle, a block or a slab with clefts and ledges, painted by `split_stone`) and `worn_rock` (a round heavy boulder, painted by `weathered`), which `outcrop` puts together to a group by their `KINDS`, `hull` (the smallest body round some places), `stone` (a small one, for rubble), `v.rods` (struts, rails, cables), `warped` (any of them, dented). **Paint:** `timber`, `sheet_metal`,
  `boards`, `masonry` (stones of all shapes in mortar), `strata` in `rocks.py`, `worn`, and `container` and `drum` in `supplies.py`.
- **Snow and sand** the drawing lays on by the map, as on vehicles, and by the same red of the second picture: 1 on what looks up (lids, the tops of sacks, rocks, a floor), 0 on walls, below something and on what hangs or moves. `lying` in `things.py` does that for all families. A dark red is no mild snow but none: the drawing multiplies by it.
  `Thing(snow=.45)` covers so much of what looks up, in patches, and leaves the rest bare: for containers and wrecks, whose colour tells what they are. What men use, such as the goods and the kerb of the supply dock or the deck of the derrick, is bare: `swept(paint, drift)` leaves .12 there, and where `drift` says so a soft heap along one edge. On crates that one picks up no snow stays in any case. The rocks that the game has in a snowy form of their own have it painted as well, since those also stand on maps without snow.
- **Cars** (`cars.py`): thirty out of one body, `Car`, and one line of numbers for each in `CARS`: both ends, half the width, where windscreen, roof and rear window begin and end, heights, axles, lamps, paint. `over='f'`, `'b'` or `'fb'` is the same car after a tank has driven over its front, its back or all of it
  (the game's `_d1`, `_d2`, `_d`), `hit` one that smokes, `burnt` what a fire leaves. It is painted whole and pressed flat afterwards (`settle`), so its paint is bent with it; `folds` says where the metal buckles, and `creased` keeps those folds hard.
  `seed` comes from the name: each car breaks, folds and is shot through otherwise. `Round` is the small round car, with a body of its own. `polished` (black) and `silver` are paint that shows the sky, `glassy` what lies behind the windows. What is broken in a window looks to the ground, since even black paint shines grey in the sun. No badge, no writing, and the number plates are empty.
  `lamps` and `tails` name one of seven fronts and one of eight tails (`front_...`, `tail_...`): cars that share a body must not share a face. `chin` lifts the lower edge at both ends, `flares` are lips that stand out over the wheels, `swing` lets the lower line of the last side window climb.
  The inside of each arch is closed by a dark strip, or one sees the ground between body and tyre. `left` says what stays of a broken pane: a large piece in one corner, a small one in another, and a low rest along one edge; dull grey, since dark glass on a black hole is not seen from where one plays.

### By the hundred

What stands in streets, gardens, markets and the open country stands there by the hundred: hedges, rocks, walls, planters, stalls, graves, pavilions. The card has to draw them all, so they have few faces, and one picture is enough for a whole family:

    python3 tools/models/things/low.py garden FOLDER [NAME ...]

makes `FOLDER/NAME.glb` for each, files of 2 to 15 KB, and beside them `garden.webp`, its `garden-facts.webp` (red: where snow and sand lie, green: how dull, blue: metal) and, if something in it shines at night, `garden-light.webp`. The word `page` among the names makes the pictures alone.

- **A family** is a file beside `low.py`, `garden.py`, `market.py` and `street.py`: a `Page` with its fields (`FIELDS`: where each lies, in points), a function of the field's name that paints it, and `ALL` with a line or a few for each thing. `packed` finds room for further fields, in the order of their names: add new ones at the end, or all files of the family have to be made anew.
- **Paint does the work of faces.** A `Field` has soft spots that go on at its edges (`noise`), patches, stones, courses, leaves, a shade at its foot. Each broken place on a rock, each board and each fold of a cloth is painted with its own light and shade. Streaks: `stretch` says how long spots are along u and v.
- **A `Body`** is put together out of `face`, `box`, `prism`, `net`, `lathe`, `loft`, `rod` and `hull`. A face lies on its field as large as it is, with its foot at the lower edge when it stands on the ground; `whole` stretches it over all of the field, `part` over a piece of it, `frame` over the place that it has on a wall of several pieces. `placed` moves and turns what is made inside, `named` gives it to a part of the game's model.
- **At most four times the game's triangles, never above 800, and at most 120 for what stands a hundred times on one map.** A hedge has 38. What is set in rows ends flat and alike on both sides, so that the next one goes on where it ends, and hides no more than the game's.
- **Light is measured in a match** and not on a sheet, since the game's own paint is often multiplied by a colour of its model.
- **Creepers, tumbleweeds and cacti** (`shrubs.py`) are seen in the first game alone: Zero Hour has them among its trees, finds no picture for them and draws nothing. So they are ordinary models and no trees of ours.
- **What stays the game's:** water that moves (`without` names only its stone), and flat heaps whose border fades into the ground, which holes cannot do as well.

### Trees

What a file of a tree is, and what it may cost, stands in [own-models.md](own-models.md), "Trees". `trees.py` makes them all:

    python3 tools/models/things/trees.py FOLDER [ptpine02 ...]

All files of a family land with its picture (`trees-fir.webp`, `trees-pine.webp` ..), since a field of it may have moved.

- **Conifers** (`trees_needle.py`, the table `CONIFERS`): fir, spruce, pine and cypress are whorls of boughs, a dome of them or a column, each also under snow. A further kind is a line in the table.
- **Leaf trees** (`trees_leafy.py`) grow in two ways: `leafy` sets boughs in a spiral round a trunk that one sees all the way up, `dense` hangs tufts of leaves like shingles round a closed crown, and `form` says how broad the crown is at each height. Their pictures are pale, and the corners give each kind its colour. A kind is one line in `LEAF_TREES`; what tells it from its neighbours has to be its outline, its density and its trunk, and not only its colour.

### Trains

`tools/models/things/trains.py` makes the steam engine, the guard's van, the box cars, the cars for coal, oil and heavy things, and the transporter of the rocket, by itself and as the whole train that the last mission of the GLA has. None of them has a damaged form in the game, so there is none here. `train_parts.py` has what they share and other long things could use:

- **`Train`** is a `Thing` of 1,024 points whose wheels roll. The game moves no wheel of a train, so `roll(axles, r, y)` lays the picture of a wheel round its axle, in meshes that are called `track_left` and `track_right`: the drawing moves it on as far as the train has gone, as it does with a track, and so the spokes turn and the shape stands still. Wheels of two sizes on one thing have spokes that lie equally far apart at the rim (`v.rims`). `bogie`, `coupling`, `sill`, `ladder` and `rods` are the rest of what every car has.
- **Shapes:** `loft(rings)` for what is long and round, with an edge wherever it bends by more than a given angle, `facets(net)` for a heap. **Paint:** `rusted`, whose rust runs down in streaks (spots are camouflage), `ribbed` for corrugated sheets, `seams`, `rivets`, `planks`, `pane`, `runs` for rust that has run down a wall, `hatched` for rows of dark hatches round a rocket. `ribbed` lays the ribs on last, over every patch, and lets each rib age by itself, so that a patch ends along the ribs: one that covers them is a camouflage.
- **The shadow** is thrown by closed bodies of a few faces that nobody sees (`casts`, `cast_box`, `cast_long`, `cast_side`, `cast_round`; the object `shadow` of [own-models.md](own-models.md)). They lie a tenth of a unit inside of what is seen, and no two of them share a corner in exactly the same place, or a dark pillar stands there down to the ground. Ladders, rails and racks throw none: their shadow on a wall looks like a stain or a crack.
- **No edge is cut off** (`w=0`), and the light on it is painted. Small on the screen the drawing shows a simpler form (`enhance_fewer.rs`), for which it folds up the narrow cut. When these were made a corner of the wall then looked where the underside or the roof does: a bright patch with a hard edge lay on the dark side of the diesel. Since then the wall keeps its own light, so new ones may have their edges cut off.
- **Small files:** `packed` writes where a corner stands in six bytes and two of padding, where it looks in three and its place in the picture in four, which is a quarter less.

### Docks, cranes and crates

What is large and plain, or stands on a map by the hundred, is a few faces, and all that is fine is in one picture that a family shares ([own-models.md](own-models.md), "Pictures that several models share"). `works.py` is the toolbox for it, on top of the chunks above:

    python3 tools/models/things/make.py harbour FOLDER [pmdock02 ...]

makes `FOLDER/NAME.glb` for each, 2 to 18 KB, and beside them the pictures of the family: `harbour.webp`, and `harbour-facts.webp`, a quarter as large, which says how dull a place is and what lies on it. With `SHAPES=1` in the environment the pictures stay as they are. All files of a family land with its pictures, since a field may have moved.

- **`harbour.py`**: quays and pier with their railings, the deep docks for warships, the red crane, the searchlight, the cleat. **`yard.py`**: packing cases, ammunition, fruit, barrels, nets, a tank on a trailer, timber, a pump, a chimney pipe, a switch box, missiles on a rack, broken concrete, a level crossing, a hose, a gallows, a tower of bamboo. **`ferry.py`** and **`rail_tunnel.py`** have a picture of their own.
- **A `Page`** is a list of fields, each with its width and height in units, points for a unit, and a function that paints it: `slab`, `quay`, `girder`, `crate`. It finds a place for each, or says how much room is wanted. On a `Field` x and y are units from its lower left corner: `tone` (one colour with large soft fields in it), `boards`, `masonry`, `runs` (what rain has drawn down a wall), `seam`, `rim`, `spots`. `up` is how much snow and sand stay on it: .34 for what lies in the open, which is white on a snow map and has no more than a film of sand on a desert, and .05 for the floors of harbours, which are bare concrete on both (at .1 single grains of snow still glitter on what is dark).
  `burnt(paint)` and `struck(paint)` make the field of what has been hit out of that of the whole one; it may have fewer points.
- **A `Work`** lays faces on those fields: `box`, `bar`, `tube`, `quad`, `poly`, and `run`, a strip as long as it likes, on which the field comes again and again, each time mirrored, so that one sees no seam. A face that lies beside its field stops the program. `bent` pushes about what is there so far, for what has been hit.
- **A railing** is two faces with holes and a narrow strip on top, which one sees from above. Holes (`holes=True`) cost the card a little for the whole model, so only what has some gets them.
- **No more than four times the game's triangles,** and for most half of that: a quay has 32, a crate with fruit 20, the crane 370. Edges are not cut off; the light on a worn edge is painted.
- **What the game moves keeps its name** (`on('LIGHT')`): the lamp of the searchlight turns, and its beam by night is the game's. The ferry has a third picture with its windows lit (`f.glow`).

## What flies, hangs and waves

Shells, missiles, the flag of a rally point, parachutes and the net below a Chinook are seen for a moment, and in each match. They come from `tools/models/things/` too:

- **`shots.py`**: eight shells, missiles and rockets, 120 to 300 triangles each, with one picture of 128 points for all of them. A `Shot` is a body (a `lathe` profile) and fins; nothing stands beside or below it, so it has no shade but that of its form (`Open`). Its shadow is thrown by a plainer body (`casts`), or a dotted line runs from it down to the ground. The game's fire and smoke hang at its back end. Nothing stays on what flies: each file says `lies: red`, and all of that red is 0. Without the word the drawing lays snow on by itself.
  A fin on the upper half is seen nearly along its edge. Its own light makes a black slot in the back of it, so both its sides take the light of what lies flat (`lit`), and it throws no shadow, in which it would stand itself.
- **`bombs.py`**: nine more out of the same `Shot` (`Family` paints them together): what aircraft drop, the missiles of the A-10 and the stealth fighter, the shells of the gunship and the Strategy Center, the Ranger's grenade, the gunship's gatling guns, the warheads at the end of the GLA's last mission. Paint them as they look in a match: the picture that `check.ts` and the template show of the game's big bombs is another layer, rose, where the match shows khaki. **`scuds.py`**: the SCUD's missile in the air, built by `missiles` of its launcher and moved to where the game has it.
- **`ground.py`**: grey boulders, the flag, the gun in the window of a house and the parachute. **`cargo_net.py`**: the net, hanging and let down. A boulder without an edge is `worn_stone`: flat places round it, and `round_` says how far the stone runs softly from one to the next. A heap is several of them that stand in one another.
- **Cloth hangs on several bones of the game's** and goes with each by its share: `v.after = after(joints, held, casts)` of `hung.py`. `held` says for a place of ours which bones move it. Where the game has stiff pieces, as of the flag, ours is one cloth over the same bones. Such cloth is seen from both sides and has no second face there: two nets close beside each other run
  through each other when the bones fold them. It throws no shadow by itself; `casts` are bodies on single bones that do.
- **`gunner.py`**: who stands at the gun of the Technical is no soldier of his own but a part of it. So he is our rebel on the bones of the game's man, made by `rider_parts.py` as those who ride the combat bike are, and his three guns and their post stand in the same file (`File.put_in`), each under the name of the game's part, which shows one of them by the upgrade. The same man alone is thrown off when it blows up (`uitech_man_skn`, also the rider of the combat bike): with `whole=True` no face of him goes, since he turns over in the air.
