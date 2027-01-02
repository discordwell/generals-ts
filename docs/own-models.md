# Models of our own

With "Graphics: Upscaled" a model that we have made ourselves can stand in the place of one of the game's. It has the same bones and so the same movements, the colour of its army, its shadow, and it comes and goes where the game's would.
Nothing else knows of it: the logic, what a click finds, sizes and the places from which shots start are those of the game's model. With Original, on a weak card, and wherever something is wrong with our file, the game's own is drawn.

Our files lie in the folder `models/`, one `.glb` for each, and the houses of the maps in the [store](#the-store). They are wholly ours: what moves them, the skeleton and the movements, comes from the player's own files while he plays.

## The form of the file

- **One `.glb` (glTF 2.0), and its name is that of the game's model whose place it takes.** If it stands for several, `replaces` in the extras of the scene or of the asset names them: a list, or a text with commas. In Blender that is a custom property of
  the scene, and the exporter has to have "Custom Properties" on. All of them need the bones that the file uses.
- **All looks of a unit together:** most vehicles and buildings have a second model when they are damaged, a third as a wreck or a ruin, and some change with an upgrade. `template.ts FOLDER UNIT OUT.glb` with the name of a unit says which ones it has. Each wants a file
  of its own, and a damaged one has to look damaged, since players shoot at what is nearly done. Where none of ours names a model, the unit turns back into the game's own at that moment.
- **A building has up to two dozen models:** whole, damaged and badly damaged, each by day, by night (`..._n`, with lit windows) and with snow (`..._s`, `..._ns`), some once more when they are fortified, and while they are built. Three files do for it, one for each degree of damage: `replaces` names the
  four of each (`x`, `x_n`, `x_s`, `x_ns`), since the drawing lays the snow on and lights the windows by itself, with `without: solid` for what stands there in the game. Bones on which our parts hang must lie in the same place in all four: `check.ts` lays the file on each and says it. A cloth alone need not care: a mesh
  on several bones that is called as one of them hangs still in the one model that lacks a bone of it or has it more than .5 elsewhere, and waves in the others. Nobody needs more than the root for walls.
- **While it is built** the house stands there whole from the first moment of work, and around it a scaffold (`x_a6`): some five walls on bones of their own that a crane swings in one after the other and that go away at the end, with a building site (`x_a4`) and sparks (`x_a5`). When it is sold they come back. All of them are models like others and can have
  files of ours, part by part under the names of the game's: each part of ours then turns and moves as that one does, by percent. `template.ts` has the movement. They can come last: the game's own scaffold does well around a house of ours.
- **Where it stands:** one unit of length is one of the game's. In Blender Z is up, the model looks along +X and stands at 0. The exporter's "+Y up" stays on, it is turned back here.
- **Bones:** one armature with the names of the game's bones, where the game's model has them at rest. One on which nothing hangs may be missing. How a bone is turned does not matter, only its name and place. The model is made in the pose
  in which the game's lies in its file, arms and weapon out to the sides.
- **Weights:** up to four bones for each corner. What is stiff hangs on one.
- **The body** is every mesh that has none of the names of the game's parts. It takes the place of the game's skin. There may be several.
- **A part of the game's model keeps the game's own look if the file has none of its name:** the flash at the muzzle, a flag, a turret. An object with the name of a part takes its place, hangs on its bone, and is hidden and shown with it. So a vehicle
  or a building is made part by part, and may be made in steps. A part that the body has already: `without`, beside `replaces`, names it, and nobody sees it any more.
- **`without: solid`** leaves out all parts of the game's model that are solid, whatever they are called, and `keep` names those of them that stay. It is meant for buildings: by day, by night and in the snow the same wall has another name in each model, and what is not left out stands there twice. Flashes, lit windows, panes of
  glass and lamps are not solid and stay. A part of ours that has the name of one of theirs still goes with that bone.
- **The shadow** of a building or vehicle is thrown by an object with the name `shadow`, if there is one: closed, a little inside the walls, 1,000 triangles at most. Nobody sees it. Without it the drawing makes such a body out of our own faces. Soldiers have the game's dark spot.
- **Tracks and tyres:** the picture of a mesh whose name ends in `_left` or `_right` goes on along its width as far as that side of the vehicle does over the ground, so what touches the ground stands still on it, in a turn as well. How long the picture is
  there and how far the sides lie apart is read out of the lowest fifth of the mesh, which lies on the ground. A track may have an inner side. The game's own track is left out by `without`.
- **Aerials:** a mesh whose name ends in `_aerial` bends by itself when its vehicle starts, stops, turns, shoots or climbs. `turret_aerial` goes with the part `turret`. Its foot is its lowest corner and its tip the highest one, so each aerial is a mesh of its own, and it
  needs two or three rings of corners between its ends to be round. What only some have at it (`v:1/1 turret_aerial`, a strip of cloth at its tip) bends with it. It throws no shadow. Nobody needs a bone for that, and the logic knows nothing of it.
- **Where snow, dust and mud stay:** `lies`, beside `replaces`, with the value `red`: the red of the metal and roughness picture says it, 1 all and 0 nothing. Of sand and dust so much stays. Of snow it says where: closed on a house above .5, a frost with a frayed edge at .2 to .4, none at .1; on all that is no house a frost, a third of it at most.
- **Where shots start** is a bone of the game's. The end of the barrel has to lie there.
- **Materials, up to eight:** colour, normals (OpenGL, green is up), metal and roughness, and shade in the red of that picture if the material also names it as occlusion. Each can be a picture or a plain number. Pictures are PNG, JPEG or WebP in the file
  itself, or beside it. What is as rough as cloth, rubber or soot, .9 and more, has no gloss in the sun, so black stays black there; what is smoother than .5 has all of it. `alphaMode` MASK makes holes. BLEND is for an edge that runs out on the ground, such as the earth at the end of a bridge: whoever has it is drawn in his turn like everybody, so behind him one sees only what came before, and that is the ground. Not taken: colours of corners (only [trees](#trees) have them), a second unfolding.
- **Pictures that several models share** lie beside them as files of their own, and each model names them: `images[].uri` is `desert-walls.webp`, a plain name and no way to another folder (Blender: export as glTF Separate, or change the file with a program). Such a
  picture is fetched once and is on the graphics card once, however many houses have it: for the card twelve houses of a town with one set of walls and roofs are one house. In a pack each model has its pictures inside.
- **What shines by night,** windows and lamps: `emissiveTexture` and `emissiveFactor` of the material (Blender: Emission). It is added to the light when it is night on the map, and by day nobody sees it, unless the material says `always` in its extras (Blender: a custom property of it): `always: 0.5` gives half of that light by day too, as the eye
  of a reactor or a tank of poison wants it. It lights no ground then. 256 by 256 points are enough. Where it shines on an upright wall within 24 steps of the ground, as the picture of the wall itself and not on a thing that stands before it, it lights the ground before that place. The game's own lamps and glows stay.
- **The colour of the army:** in a material whose name ends in `_army` the alpha of the colour picture says how much of a point is the army's, from 0 to 1. Such places are painted light grey, with folds and seams: the army's colour is multiplied onto
  them. Without alpha all of the material is the army's. `alphaMode` stays OPAQUE. Safari loses the colours under a small alpha, so there they are read from the file by themselves (`src/browser/truecolours.ts`; `node tools/models/colours.ts` tries
  it in each browser). That goes with PNG and with WebP as it is usually written, and not with a WebP without loss or an interlaced PNG, which keep both in one: in Safari such a picture loses its colours.
- **What a vehicle presses into the ground** says `tread` in the extras, beside `replaces`: `{ "width": 3.2, "apart": 12.6, "link": 1.5, "pattern": "pads" }`. Width of a tread or tyre, how far the middles of both sides are apart (0 for a bike) and the
  length of a link are units of the game; the pattern is `bars`, `pads`, `chevrons` or `tyre`. `treads` is a list of such, for a half-track, with `axles` where each axle of tyres stands, ahead of the middle: what goes last over the ground lies on top. Without it the game's model is measured ([better-graphics.md](better-graphics.md)).
- **No two quite alike:** a letter and a number before the name of a mesh say who of its kind has it, [below](#no-two-quite-alike).
- **Faces:** up to 6,000 triangles for a soldier, 10,000 for a vehicle, 20,000 for a building. What is far away gets fewer by a program when the model is loaded. Few seams and few hard edges help it. `node tools/models/facing.ts NAME` says how many faces each form has, and how much of it is lit otherwise than the full one.
- **Size:** no larger than the game's in any direction, and the same outline from where one plays, since players tell units and judge distances by it.
- **Small things of a map,** such as benches, lamps, stalls and graves, are often no objects but props: with several players always, and alone unless all details are on. A model of ours takes their place as well. As the game's they have no shadow there, and only their first form, since nobody can hit them.
- **No movements, no pattern, no picture of the game's in it.**

Whoever makes one begins with the skeleton of the game's:

    node tools/models/template.ts FOLDER NAME OUT.glb

writes the bones at rest, the game's mesh as a pattern, and all its movements, and says which parts are hidden, which flash and where shots start. **That file is made out of Electronic Arts' work and stays at home.**

In Blender: 30 frames a second before the file comes in, as the game's movements have them. The armature stands on "Rest Position" while one models and hangs things on bones, or they hang where a movement has the bone just then. To see it move, back to
"Pose Position", and choose one of the actions. At the end only the armature and one's own objects are selected, and the exporter has "Selected Objects" on and "Animation" off.

When it is done,

    node tools/models/check.ts FILE.glb FOLDER

says in words what is wrong with it, and writes a sheet with the game's model and ours beside each other: in each thing that its units do, near by and from where one plays, in two armies' colours. With `--quick` it is one small picture, for while one
tries. The game's half of a sheet is drawn once and kept in `~/.cache/generals-ts-kept`, and a file that has not changed is not drawn again. `node tools/play.ts FOLDER --models FOLDER2 ...` plays
with the models in a folder of one's own instead of those of the repository.

    node tools/models/anywhere.ts --browser chromium,webkit,firefox

needs no file of the game: it makes up what the page would say of the game's model, and shows each of our files standing, running, firing, dead, driving and by night in every browser of this machine. It says which one does not come, does not move, or covers other
points than in the first browser. A Mac of GitHub's does it whenever a file in `models/` is new (`.github/workflows/models.yml`), so Safari is asked too. The sheets hold nothing but our own work.

## The store

The maps have some 250 kinds of houses, each whole, damaged and in ruins. Those files are not in the repository, where every version of them would stay in the history for ever, but on a branch that holds nothing else, `models-built`: one commit without a parent, each file under the
SHA-256 of its content. `models/store.json` on `main` is the list: name, sum, size, which of the game's models it stands for, and the pictures beside it. A page fetches a file by its sum from GitHub and looks whether it has that sum.

**Models lie there packed.** GitHub hands out a `.glb` as it is, and two fifths of it are room that gzip saves. So `put` packs each model and the page unpacks it (`DecompressionStream`, in the worker that draws); nobody else knows of it, `get` gives the file itself. `sum` and `size` in the list are those of what lies there and goes over the line,
`packed` is the sum of the file itself, and on the branch its name ends in `.glb.gz`. The sum is looked at before anything is unpacked, and no more comes out than the 16 MB that a model may have. What lies there from before is as it was, and a page reads both. `tools/models/gzip.ts` packs: a twelfth smaller than node's own, and the same file on every machine.
Pictures are packed already and stay as they are.

**Before that its rows of numbers are written as differences** (`tools/models/differences.ts`), which takes another fifth off. Corners that follow each other lie near each other, so the difference of each from the one before it is a small number, and the order of the corners counts on by threes. Each row is written in the form that packs best, as it
is or as differences, and with its bytes together or apart, all low ones first. A head before the file says which rows were changed and how, and `src/formats/differences.ts` adds them up again behind the unpacking: the file itself comes out, to the last byte, in 0.2 ms for a house and 1 ms for the largest, while reading it takes 3 and 20. What has no such head is a
file as it always was. A head that makes no sense is an error, and the game's own model stays.

- **Only what stands on the map,** and not before the first picture of a game has been seen for two seconds; two houses at a time. Until one is there, and where it does not come, the game's own stands there. A page that somebody has built himself, a relay and the download have the same list
  and carry none of these files. Whoever plays without the internet sees the game's own houses.
- **One program writes it,** `tools/models/store.ts`. Several may do so in the same minute: who pushes says from which state of the branch he began, and if that is no longer the one he begins anew. What `main`, `built`, `stable`, the download or a page for relays names stays, and for a day
  what none of them names any more. The rest goes.
- **Nothing is pushed unseen.** Before it `put` looks at each model as `check.ts` does, whether the lines of `models/traits.json5` fit on them, and holds each picture against all pictures of both games. A house and its lines land together: alone, one with `p:1 boards` in it would have its boards up everywhere. In `models/towns/` a house in one of its states has at most 500 KB before it is packed (most need far less: a castle or a stadium is what the number is for), a picture that houses share 1.5 MB and 1,024 points on a side, and the houses that
  stand on one map 24 MB with all their states and pictures. It says in words what is wrong.

      node tools/models/store.ts put GAME models/towns/*        looks, pushes, and writes the list, which is then committed
      node tools/models/store.ts get                            brings all of it into models/, to work on and for --models models/towns
      node tools/models/store.ts armies                         packs the models of main itself that are not there yet
      node tools/models/onmap.ts GAME [MAP]                     what a player fetches for the houses of each map

  GAME holds both games. To take a house away delete its line in the list. What `get` has brought is not committed.
- **The models of the armies lie there packed as well,** though the files themselves are in `models/` here: half as many bytes for everybody who plays with us. GitHub hands out a `.glb` of a commit as it is. What is packed is called by git's own number of the file, its first 16 letters, which every commit has, so there is no list of them. A page asks the line of
  its host first, where only who is in the house gets one, then for the packed form, and where that is missing for the file in its commit. `node tools/models/store.ts armies` packs what `main` has and the branch has not.
- **Other models than ours** on a page of one's own: `models` in `package.json` is the address of the branch, with a `/` at its end.

## Trees

Leaf trees, firs, bushes and high grass are not drawn as units are but all of a kind in one call ([rust-draw.md](rust-draw.md)), since a map has up to 32,000 of them. A file for one of these has `tree` in the extras of its scene, beside `replaces`, and no bones:

- **Two objects, `near` and `far`.** About 120 triangles near by, 40 at most for afar; the reader refuses more than 400 and 120. Each tree changes from one to the other at a size of its own, when a unit of length has about `afar` points of the picture, so no line goes through a wood, and bit by bit: for a while it has both,
  each in the points that the other leaves free. Both have to cover as many points and have the same colour there.
- **What costs is not the triangles but the points that the card works out:** each sheet with leaves costs all of its surface, its holes too, and so does what stands behind it. `trees.py` says how many that are for each point that the tree covers. The boards of the game's own have 3 to 5, and ours should have no more.
- **Never larger than the game's, and never more points covered,** seen from where one plays and from all sides: units stand behind trees.
- **One picture, which lies beside the file,** 512 by 512 points for a whole family of kinds. The colour of the corners is multiplied with it: a pale leaf becomes gold or green by it, and what lies deep in the crown dark. Its alpha is 255 for wood; for leaves it is the number of their bough, from 0 to 9, and each bough sways a little by itself.
- **Wood lies 16 points away from leaves in the picture,** or it runs into them in the smaller forms, and a thin line stands beside each tree that is far away. And no point is quite empty: alpha is nowhere below 28 of 255, for Safari loses the colour of a point that has none, and then leaves have dark edges there. `trees.py` refuses a tree that breaks
  one of these.
- **Normals** look away from the middle of the crown and not from the sheet, so the crown is lit as a round thing.
- **In `tree`:** `cuts`, below how much alpha a point is a hole, for the picture and then for each of its smaller forms, so that as large a share of it stays leaf (else a tree grows thicker or thinner with distance); `fine`, so many points of the picture lie along a unit of length; `hue`, how far red, green and blue of one tree may be from those of the next, as parts of 1; `loose`,
  how much the boughs sway by themselves; `afar`, below how many points of the screen for a unit of length it has its simpler form, 2 if it is not said.
- **What comes for nothing:** each tree is turned by an angle of its own, every second one is its own mirror image, and each is a little slimmer, lower and more aslant than the next (`grown` in `rust/draw/src/trees.rs`). So a kind needs one crown. It sways, falls, makes room, burns and loses its snow as the game's does, and throws the shade of its own leaves.
- **Where a tree is a thing like all others,** as all of them are in the first game and some in Zero Hour (one stands 142 times on Tournament Plains), the page makes that out of `near` by itself: it takes the place of all that one sees of the game's tree and hangs on the bone of its largest part, so it burns, falls and sways as the game has it. `far` and the turning by chance are only for the many.
- **Palms** are ordinary models in Zero Hour, and so are ours: a part with the name of the game's, and no `tree`.

`python3 tools/models/things/trees.py FOLDER` makes them; `trees_kit.py` beside it has the toolbox: it paints a picture out of single leaves, builds crowns, firs and palms, looks at them without the game and measures them. A further kind of a family is a line there: `--choose NAME` looks at forty crowns from all sides and says which
has the fewest gaps.

## No two quite alike

Of men, vehicles and houses alike: the name of a mesh begins with a letter and a number, and behind them stands what it would be called without.

| Names | Who has it |
|---|---|
| `a:1 head`, `a:2 head`, `a:3 head` | each has one of them, evenly in turn |
| `b:1/12 card` | one in twelve, and all others have nothing of the letter b. `b:1/1`: everybody, if the table does not say by which rank |
| `c:1 front`, `c:2 front`, `c:3/4 front` | one in four has number 3, and the rest take turns with the others |
| `body` | everybody |

- **Each letter is by itself:** who has the card is not always the one with the second head. What belongs together has the same letter and number, in as many meshes as one likes, and each of them says how rare it is.
- **In the place of a part of the game's:** `a:2/4 turret` goes with the bone of the part `turret`, and is hidden and shown with it. The game's own is not seen where the file has one of its name, so each has to have one of ours: `a:1 turret` for the rest, or one without a letter.
- **The shadow** may have letters as well, `a:2 shadow`, where the outlines differ.
- **The same shape in other paint** is there once, with its place in the picture moved: eight shirts of two cuts are two shapes. For one of our men who wears any of them the card works out the shape once, and his own choice says where its paint lies. It is glTF's own way, which Blender and every viewer show: each choice is a mesh with its own name
  as above, whose primitive names the very same accessors as the first one's (corners, normals, unfolding, bones, triangles: the same numbers, not copies). Its material is the first one's but for `KHR_texture_transform` with an `offset`, the same on all its pictures. No `scale` and no `rotation`, and the whole stays within the picture. Of a choice with
  several primitives each may be shared, or not, and has a shift of its own. Materials that differ in their offset alone count as one of the eight. At most 24 shapes of a man may have shifts, and 16 different ones each. On anything but one of our men it is read as well, and then each choice has corners of its own.
- **The same one stays the same,** from his first moment on and for everybody: on every computer of a match, damaged, in the page of who watches, after a saved game was loaded and in a recording. So the files for whole and damaged need the same letters, or he becomes another one when he is hit; `check.ts` holds them against each other. The
  wreck is that of the one that it was, if its file has the letters too. An upgrade may bring a file with other ones.
- **Lit windows** on such a mesh shine, and throw no light on the ground before them.
- **With the rank** more may have something (`shares` in `src/formats/traits.ts`, one for each of the four ranks). Who rises keeps all that he has, and what comes to it is settled from his first moment on. It is there when he begins to do something else, or while nobody sees him, and who comes out of the factory as a veteran has it from the door on. It goes by
  the rank that the chevrons show (`rankSeen`), so nobody learns more from it.
- **It must not say more than it is:** nobody takes it for another unit, it does not reach out further, and the army's colour stays where it was. No rule knows who has what.
- All of them count for the size of the file, and the largest of each letter for the faces. Of rare ones there is one in 2 to one in 100, and the rare ones of a letter together are never more than one for each.
- `check.ts` shows each once behind the movements, says how many have it, and refuses a name that makes no sense.

### The table

`models/traits.json5` says all that changes more often than a shape, and whoever makes models turns it there without a line of program: how often, also by rank, what needs or excludes what, and which movements come with a thing. Its own comments explain each word. What it says goes before the names of the meshes, and a file or a letter that it does
not name is as those say.

```json5
kinds: { "red guard": "nicnsc_skn" },
traits: {
  "red guard": {
    hat: { mesh: "d:2", often: "1 in 28", excludes: "goggles", moves: "hat" },
    scarf: { mesh: "e:1", often: { veteran: "1 in 12", elite: "1 in 4", heroic: "all" } },
  },
},
```

- **Who says `excludes` stays,** and the others go; who says `needs` goes when the other is not there. Of two with the same letter nobody has both, so `needs: "helmet"`, when there are three helmets, means any of them.
- **In a file itself** `needs` in the extras of its scene says the same, `{ "c": "i:1" }`: what has the letter c wants `i:1`. A line of the table that says `needs` goes before it.
- **`kind: "Rock"`** is for a model that several things of the game have: the one whose name has this in it always has this thing of its letter, as the man who throws stones a stone, and who is called otherwise draws as ever.
- **`together: true`** is a word for a whole kind of our men, beside its traits: [they go in step](men.md#who-goes-in-step). The first line that says it counts, so a pack says `together: false`.
- **`behind: .5`** is a trait that has no mesh, so no file knows of it: in a kind that goes in step he is so many steps behind the others, for life and for everybody who sees him. It has to say how often, and goes with every other trait.
- **`when: "parked"`, `part: "!BURNERFX01"`, `stood: 60`** and whatever else stands in `src/formats/conditions.ts`: [only while something is so](#only-while-something-is-so).
- **`node tools/models/forty.ts KIND`** draws forty of a kind side by side as the dice give them, standing and under way, near by and from where one plays, in half a minute and without a file of the game. `forty.ts KIND "face 3, ace"` draws forty who all have these.
- **`node tools/models/forty.ts --check`** says by the line what is wrong in the table: a name without a mesh, what nobody can ever have, two that ask for each other, more than one for each. It knows the houses of the store too, by `models/store.json`, which has the letters of their meshes. `check.ts` says it for one file, which traits have no line, and how many faces one has at most who wears what goes together.
- The page gets the lines of each file with its list of models (`models.json`), and lays them over the names when the file comes (`src/formats/traitstable.ts`). In a folder for `--models` a `traits.json5` of its own may lie. A pack has one too ([pack-brand.md](pack-brand.md)).

### Only while something is so

A shade with closed eyes over the canopy of a parked plane is gone with its order. Such a trait has a condition beside how often: who has it is drawn once for life like all others, and it is seen while its condition holds. Several conditions of one line have to hold together. What needs it goes and comes with it, and what it excludes stays away for good, since
nobody exchanges what he has.

| In the table | It is seen while | Who knows it |
|---|---|---|
| `when: "parked"` | it stands in its place on an airfield or a carrier, for five seconds by now, and has no order, no blow and no repair | its own side and who watches see it go with the order, everybody else when the plane goes or its flames light |
| `shot: "1, 3, 6"` | it has shot so many vehicles, aircraft and houses that shoot. Soldiers do not count: some tanks would have all their marks within a minute. Three meshes of one letter are three steps, and the next one takes the place of the last. One number alone, `shot: 3`, holds from there on. Without `often` everybody has them | everybody knows of the steps 1, 3 and 6, and of no number between them |
| `when: "healed"` | it was really damaged once and is well again | everybody |
| `when: "built"` | the dozer or the worker has finished a building | everybody |
| `when: "housed"` | he has been in a house that belongs to nobody, and has left it | everybody |
| `when: "crushed"` | it has driven over a parked car | everybody |
| `when: "hijacked"` | it was taken by a hijacker | everybody |
| `when: "tunnel"` | he has come out of a tunnel in the last two minutes | his own side and who watches: an enemy would learn that there is a tunnel |
| `has: "UPGRADE"` | it has this upgrade, or its player has | his own side. An enemy only where the game itself shows another weapon for it; for a part that the game shows with an upgrade `part` is the better word |
| `part: "!BURNERFX01"` | this part of the game's own model is not shown; without the `!` while it is; of several with commas one is enough | everybody, for it is what the game shows |
| `stood: 60` | it has done nothing for so many seconds: no step, no turn, no shot, no other movement. 1 to 599 | everybody, but the seconds count from when he has it in sight, as with snow on a hull: nobody learns how long it stood there before. Out of sight and back it has stood on |
| `blink: 0.6` | for so many seconds, and then for as many it is not: a lamp. 0.2 to 9.9. With `when: "hijacked"` in the same line it blinks while that is so | everybody in the same moment, for it goes by the clock of the game, and stands still with it |
| `when: "snow"` | it is winter on the map, as in the pictures of ours for snow | everybody |
| `when: "near"` | the camera is as near as the game's own comes, and until it is a little farther away | each viewer for himself: of two who look at the same man one sees him wave |

- **It goes at once and comes back late,** so nothing flickers that goes by a flash, and nobody is told that a unit sleeps which has something to do.
- **Nobody learns from it what he could not see before.** Whatever a condition says beyond that is for the thing's own side alone.
- **What a thing has been through stands beside the rules,** in `src/engine/stories.ts` and `rust/object/src/stories.rs`: a few bits for each, noted where it happens, the same on every machine. No rule reads them and no sum knows them, so a picture throws nobody out of a room. A saved game has them in a block of its own, which the original passes over, and whoever comes late gets them
  with the state. In a match that a machine plays for all ([seen-only.md](seen-only.md)) they stand above the rank in the row of a thing, and only when they change. In a recording they come about again. A wreck does not have them, nor has who disguises himself.
- **One list of them:** `src/formats/conditions.ts` has the names and says who answers: the engine, which looks at the thing (`src/engine/conditions.ts`) and puts a bit for each question of its model into its row, or the crate that draws, which has it anyway. No rule hears of any of it.
- `check.ts` shows such a trait once behind the movements, as it is while its condition holds, and `forty.ts KIND "shade"` does so for forty.

How: a thing has an outfit, a number of 20 bits that comes out of its own (`src/engine/outfit.ts`), and in a match in which a machine sends each player what he sees, out of the letters ([seen-only.md](seen-only.md)). Each of these things is a trait (`src/formats/traits.ts`), and for each letter a hash of outfit and letter says which one it is: first
whether a rare one is drawn, then which of the usual ones. A trait may also need others or exclude them; then the letters are drawn in such an order that those come first for which others ask, and whoever may not have what was drawn for him gets one of the usual ones of the letter that he may have. `rust/draw/src/traits.rs` does the same once for each
thing, when it comes. What belongs to a trait has a number behind those of the game's parts, and the crate hides it as it hides a part that the game does not show: so the picture, the shadow, whoever is seen through or behind a house and every distance have the same, and the shaders know nothing of it. From far away, where a card would be a point or two,
it is not drawn.

## One of our own men

A file whose scene says `carries` in its extras (`tube`, `rifle`, ...: the first half of the names of his movements) is one of our men ([men.md](men.md)). He has our skeleton and not the game's, and moves by himself. Whoever holds something else after an upgrade, or while he wears something, says `brings` too ([men.md](men.md), "Another way to carry"):

- His bones have the names of our skeleton and lie where it has them, all times one number if he is larger or smaller. `muzzle`, `load`, `pack` and `bag` may lie elsewhere. A bone that no movement knows, in a scarf or a hose, goes with the one it hangs on.
- **The game only says what he does:** he moves, aims, has fired, was hit (each blow, and not poison, fire or radiation), dies, hangs below a parachute; how long the logic wants that to last; and how fast he goes. Which movement that is, and how one passes over into the next, is `rust/draw/src/men_play.rs`.
  The logic hears nothing of it, and a shot leaves from where it always did.
- **Only who is a soldier himself is one of our men.** The rider of a combat bike is a part of it, and does what the bike does: he has a file of his own with the bones of the game's rider, which says `uirgrd_skn rider` in `replaces`: then it
  stands there and nowhere else, and the game's movements move it. Without one he stays the game's own.
- The flash at the game's muzzle hangs at the end of his barrel, the bone `muzzle`, whose X points where the barrel does.
- All movements lie in one file, `models/men/movements.glb`, which is fetched with the first of them.

## How large a file is

A player fetches each file whole, as it is, while his match has begun. So

**The letters of a match go before the models** (`src/net/errands.ts`). In a game over a line one file comes after the other, and none begins while letters are 200 ms later than over the free line. When they are late for a second the file is broken off and nothing is fetched for 15 seconds, and after the third time nothing until the match is over. A page that came with less than 4,000 kbit/s fetches nothing beside a match. What was asked for comes when everybody is in the room again, and is there for the next match; until then the game's own model stands there, or what the browser has kept from an earlier visit. The enlarged pictures go by the same rule. Somebody with 512 kbit/s, whose page fetched 6.3 MB in 48 files before, stood still for 54 seconds of his first match and 11 of the second; now for 9, when his computer had slept, and for half a second.

    python3 tools/models/smaller.py FILE.glb ...

writes finished files anew in their place, a fifth smaller, and nobody sees a difference. The `make.py` of each kit does it at its end, and so does `men/write.py`; for a file out of Blender or somebody else's program one calls it. Twice is the same as once. It needs numpy, and Pillow for the pictures: Blender's own Python
has none, so there the pictures wait until it runs once more outside.

- **Places keep every bit.** Normals are bytes and point a third of a degree beside where they did, at most; places in the picture are numbers of two bytes, a hundredth of a point of it, and stay long numbers where the picture goes on past its border, as on a track; weights are bytes that come to what the reader made of the
  long ones. Corners, rows of numbers and pictures that are there twice are there once.
- **Of a colour picture the colour is packed harder** (WebP of quality 80, `QUALITY`), and the army's share in its alpha is not touched. From where one plays a point gets lighter or darker by 2 of 255 in the mean. `quality` in the extras of the picture says that this has been done, since each time takes something away. The pictures that hold facts, as
  roughness and where snow lies, keep every point.
- **The movements of our men** are no animations of glTF any more but five long rows of numbers ([men.md](men.md)): 24,000 tracks took more room for their description than for what they say.

`smaller.Glb` reads a file in Python, in whatever form its numbers are.

## Bridges

Most bridges are no things of their own: a map says from where to where one goes and of which kind it is, and `Roads.ini` of the game names a model for each kind, whole, damaged, badly damaged and broken. The engine makes one mesh of it: the left end, as many
spans as fit, and the right end, all a little longer or shorter until they reach from bank to bank, and leaning where one bank is higher (`W3DBridge.getPieces`). Ours is put together in the same way, and a file for it has

- **three pieces, `bridge_left`, `bridge_span` and `bridge_right`,** and no bones. All three lie in the file as they do in the game's model, where one begins at the X at which the other ends. What lies at the end of a span comes again at the beginning of the next one, so planks, stones and
  spots have to fit there.
- **The way at the height 0,** over all the width between the parapets: units drive there, and neither a pavement nor a kerb may stand out of it by more than .3.
- **Its ends run out on the bank:** the map may have asphalt there, gravel or grass, and a straight edge lies on that like a board. So the last units of both ends are a material with `alphaMode` BLEND, whose alpha goes down to 0.
- **The shadow** of a piece is an object with the name of the piece and ` shadow` behind it, closed and a little inside.
- **Its name** is that of the game's model. Several kinds of bridges have one model and other pictures on it: `cbbridgearc cbbridgearc2`, with a blank between them, is that model with this picture and no other, and it counts more than the model alone.
- Landmark bridges and the dam are things like houses, and have files like houses.

The crate draws it where the engine draws the game's, behind the ground and before tracks, dust and dark spots, and what the tape has of the game's is left out there (`OP.INSTEAD`, `Part::Laid`). A bridge for which there is no file, or whose file is still on its way, stays as it was.

## In a pack

[pack-brand.md](pack-brand.md) says how an author uses this way for what he has modelled: `model: "wizard.glb"` with a thing of `rules/`, new or old.

- **The file goes by the name of the thing** and not by that of the game's model, whatever `replaces` says: `ofPack` in `cratemodels.ts`. So it stands on things of its kind alone, in all their states, and with every setting of the graphics (`isAlways`, `Ours::level`).
- **A new thing** has the bones, movements, places from which shots start and size of the one that it is like, from the first day, and the logic takes nothing out of a file of somebody else.
- **A man of its own** needs nothing but a body on our skeleton and the word how he carries what he has. He has all movements then, and moves of his own can be a second file like `movements.glb`.
- **What has no counterpart in the game,** a dragon, brings skeleton and movements itself. That way is not built. It is the one of our men: a movement for each state, by name, worked out when it is first made. It wants a table of the bones at which shots start
  that is made when the pack is read and is the same on all machines, since the logic asks for those.
- The reader takes what comes from strangers: sizes, numbers of faces, bones and pictures have their ends (`MOST` in `src/formats/ownmodel.ts`), a file that is broken leaves the game's own model where it was, and nothing in it is an address that is called.

## How it gets into the picture

- `tools/page.ts` puts the files of `models/` beside the scripts of the page, and a list of them, `models.json`. The engine's worker reads the list (`page/pagemodels.ts`). When it meets a model of the game for which there is one of ours
  (`cratemodels.ts`), it has all bones sent to the card, and says to the worker that draws which file it is, what the bones are called, where they lie at rest, and what the parts are called.
- That worker (`src/browser/ownmodels.ts`) fetches the file as soon as the better graphics are on and somebody on the map has the model, and one of the store when the first picture has been seen. `src/formats/ownmodel.ts` reads it and lays it on the bones. Until it is there, and if it cannot be read, hangs on a bone that the player's model does
  not have or that lies elsewhere there, or has more than 30,000 triangles, the game's own model is shown.
- **Who is hit** has another model from one picture to the next, and the file for it has to come first: 150 ms on a quick line, two seconds on a slow one. Until then the file of what he was before goes on standing there, laid on the bones of what he is now (`lessHurt` of `cratemodels.ts` says which that is, `standIn` of
  `ownmodels.ts` puts it there). It takes no fetching ahead: hit forms are large, and of most things nobody ever sees them. After four seconds the game's own hit one takes its place, since players shoot at what is nearly done. Nobody stands in for what is dead: a house that has fallen would stand there whole. Its heap or hulk is fetched ahead like debris (`deadModels` of `readahead.ts`).
- **Debris, wrecks and shots** have nothing that stood there before, and are gone again in seconds. Their files are small, so they are fetched ahead as soon as somebody has the thing that leaves them behind (`modelsBehind` of `readahead.ts`, `expect` of `ownmodels.ts`): one at a time, and only while nothing else is on its
  way. Nothing of them goes to the card before the first one is there.
- Its pictures go to the card as they are, and when a worker beside has packed them (`Larger.pack`) the packed ones take their place: a quarter of the room, 1 MB and a third for 1,024 by 1,024 points. Wider ones stay as they are.
- In the crate (`rust/draw/src/enhance_own.rs`) ours are further levels of the same model, as the rounder shapes are: a unit gets ours when step 1 of the shapes is on, with as few faces as do for its size in the picture. `enhance_fewer.rs` makes four
  simpler forms when the file comes, in a worker beside, which are off by .05, .1, .2 and .4 steps of the world at most, and a unit gets the one that is off by less than .8 of a point. It folds edges up, those first that are flattest. Each part folds by itself, and where the picture has a seam the corners on both sides of it move together and keep their
  paint; how far the paint comes to lie beside its place counts as well, a third as much. What lies on something, as a grille on a hull, does not sink into it, or it would be gone although it is off by little. What hangs together and is smaller than twice what a form may be off is left out. A face that would have the light of another
  one then, as a wall that of the roof when the bevel between them is gone, keeps the normal that it has in the file. What of the game's model stays, its flash for example, is drawn as before. `node tools/models/facing.ts NAME` says how many faces each form has, and how much of it is lit otherwise.
- A corner lies four times in the buffer, as each of its bones has it. So the shader needs nothing but the bones as they are now.
- **Our men** (`enhance_men.rs`): a movement is worked out when somebody makes it for the first time, all bones 30 times a second, and stays on the card. For each frame of the logic a man has twelve numbers there: his movement, the one before it, where he
  is in both and how far he has passed over. The vertex shader mixes them. So the processor does not touch a bone, however many men there are.
- **Who does not show something does not pay for it** (`enhance_worn.rs`). Of eight shirts in the file a man wears one, and until the card knows that it has worked out the corners of all eight. So the triangles of each part lie together, and a call draws a
  few parts that lie behind one another, for those alone who show one of them. One call more costs about as much as 1,200 corners worked out for nothing: by that it is settled for each picture what goes together, and a small thing needs no place of its own.
- A soldier has the game's dark spot below him. Of anything else each part that hangs on one bone throws a shadow: not that of all its faces, since each edge is a wall with four corners, and that was three quarters of all that the card worked out. `Words::shades`
  makes four bodies of it, each simpler than the one before, and a unit has the one that is off by two and a half points of the picture at most. Paint and light do not count there, so they get much simpler than what one sees.
- **What it costs** `Scene::account` says for the last picture, by kinds, for the picture and for the shadows: corners, triangles, and how many of these anybody shows. On a real card `tools/draw/light.ts --of models` holds it against the game's own models.
- **So that it does not creep back** `node tools/models/faces.ts [NAME]` counts without a card what a hundred of a kind ask for from where one plays, each with what he wears: corners for the picture and for the shadow, and how much of it nobody wears. `test/faces.test.ts` says no above a number, for each model and for all men and all vehicles in the mean, and
  `check.ts` says the same of one file. A seam of the picture and a hard edge double the corners, a face beside another one does not. It is one half of the cost: on a strong card corners are cheap, and what counts is the light of each point (`light.ts`).
- What takes the place of a track moves as the track does: its picture goes along its width, once round for each time that the game's does.
