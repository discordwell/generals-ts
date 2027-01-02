# Drawing thousands

The crate `rust/draw` draws the world of the engine in Rust: the ground, the units and their shadows, in WebGL 2, in a worker that does nothing else. It looks like the picture of the TypeScript engine, which draws each mesh of each
unit with calls of its own. Here one call draws a kind of texture on all units of a kind.

## From a frame of the logic to a picture

1. **The logic hands over a block of memory** for each of its frames, 30 a second (`format.rs`): a row of 80 bytes for each model that can be seen, 8 bytes for each bone that is not where its animation has it (turrets, barrels, wheels),
   48 for each light of a shot. That is 230 KB for 2,000 tanks and 0.9 MB for 8,000. It can be sent as a message or lie in shared memory. Rows stand in the order of the logic's own list, so that the drawing finds each one of the last frame
   again by walking along both.
2. **The rows go to the card as they are**, into a texture that holds three frames: the last two and the one that comes (`frame.rs`). Bones that something controls are worked out here, once for each frame of the logic, and go into a second
   texture. All other bones have been on the card since the model was loaded: each frame of each animation once, for all units that play it. A bone is a turn and a place,
   16 bytes there (`poses.rs`) and 32 where it is worked out. What the card has of movements and of the walls of shadows is there alone: two armies with all that they may build have two million such bones.
3. **For each picture** (`scene.rs`) the processor only asks who is in sight, and writes 16 bytes for each of them: its row now, its row before, where its bones are. The vertex shader finds everything else and puts the unit on its way
   between the two frames. A camera that moves, 60 or 120 pictures a second, cost the logic nothing.
4. **A call for each texture and state of a kind of model** (`model.rs`). When a model is loaded its meshes are taken apart by texture, blending and side, and put together again; each vertex keeps its bone, and what the materials of the file
   say of light is worked into it. A picture that takes the colour of a player lies on the card in three layers, and the shader puts any colour in (`PAINTED` of `store.rs`): 64 players cost what two cost.

## The order of the picture

As in `RTS3DScene.Flush`: the ground; what nobody sees through; edges that let something through; shadows; the levels that a file asks for; units that can be seen through; at last glass, lamps and flames from the back to the front. For
these `layers()` finds which ones lie beside each other: those may go into one call. With 4,000 units on the picture that makes 64 calls of 3,500.

**The ground** (`ground.rs`) lies on the card whole, in textures: a texel for each corner of a cell, with its height and the light of the sun on it, and one for each cell, which pictures it has. One call draws all pieces of 16 by 16 cells in
sight, without vertices: the shader finds out by numbers alone where each one is. A map of 2,000 by 2,000 cells takes 80 MB, a crater is a few texels, and a camera that goes over the map costs nothing. Clouds, unevenness and the light of shots
come in the shader; the shroud is drawn over it afterwards, since it darkens what lies on the ground too.

**Trees** (`trees.rs`), bushes and high grass are told once: their kinds and where each one stands. Of those in sight one call draws a kind, and the wind is eleven ways to sway, three numbers for each picture. Only what falls, is pushed aside
or makes room for a building is told again. The dark spots below them are laid on the ground cell by cell without vertices. With the better graphics a kind can have a mesh and a picture of our own ([own-models.md](own-models.md#trees)), near by and for afar, drawn with a program
of its own; the worker that draws fetches them while the map loads, and until they are there, and for every other kind, all is as it was.

**Props** (`standing.rs`), the lamps, benches, stalls and planters of a map, are no things for the logic when several play. The engine draws them itself (`w3dpropbuffer.ts`), but for those kinds for which there is a model of our own: the crate is told once where
these stand, and again when one is built over or comes out of the shroud (`src/browser/props.ts`), and they are in each picture as units that do nothing. They throw no shadow, take no light of shots, and the shroud darkens them twice, as in the original.

**Shadows** (`shadow.rs`) are cut out in the stencil buffer, as in the original: each mesh throws a volume, and what lies inside of one gets darker. In the original the processor makes the walls of the volumes anew whenever a unit turns, which no
processor does for thousands. Here each edge of a mesh has a wall that lies folded, and the vertex shader pulls it out where light meets dark. Which triangles meet at an edge is settled as there, with the holes that this leaves in some meshes. How far a volume
reaches down and how high the sun stands for it at least comes with the row of the unit: the engine finds out once for each building what is right on its slope. A soldier has a dark spot on the ground in its place.

A shadow map was tried beside it, one more picture of all units from the place of the sun. It took as long on the card that we measured, and it looked worse: thin parts were lost, and since each kind of unit has its own least height of the sun
in this game, one map cannot be right below a cliff as well as on it. It is in the history (`shadow.rs` at 6f38ab86), should a weak card ever ask for it: it draws half as many triangles.

**What burns, smokes, sparks and shines** (`effects.rs`): a particle is handed over once, with all its numbers, when it is born, and from then on it goes by itself (`particle.rs`), by the original's own steps, one for each frame of the
logic, until it dies. For each picture the crate puts all of them where they are on their way between two frames, sorts them from the back to the front and draws them in one call: their pictures are copied into the layers of one texture, small
ones into the levels where they have their own size, and what shines and what covers are blended in the same way, by colours that come multiplied by their opacity. Only what is all or nothing in a point, what multiplies and the hot air of an
explosion have calls of their own. Lasers, streams and tracers come as a row for each of their points, and so do the few particles that wind moves or another system hangs on. Snow has no rows: where each flake is follows from the time, in the
vertex shader. The particles are not moved there too, since whoever sorts them needs their places: 10,000 cost the worker that draws 0.3 ms for each frame of the logic and as much for each picture.

## In the game of today

Another worker draws than the one in which the engine runs, from a tape of what the engine asks of Direct3D ([two-threads.md](two-threads.md)). This crate is there too, on the same card, and takes over one thing after the other:

- `src/engine/crate.ts` is where the engine asks: `takes(robj, draw)` for each object of the scene that is in sight or a little beside it. `src/browser/rows.ts` answers. What it takes is written as a row, and nothing else of the engine draws it.
  All else stays on the tape, so nothing is ever missing: of 1,980 models of all 2,115 kinds of things these are five (`whyNot` in `cratemodels.ts`).
- `src/browser/cratelook.ts` writes the rows: place, turn, animation, hidden parts, held bones, tracks, colour, and what the player's view says of them. `src/browser/cratemodels.ts` gives each model, picture and animation a number when it is met first.
  While a game loads, and between two frames, `src/engine/readahead.ts` shows it what will be built, so that nothing has to be read when it comes into sight. There are 95 colours at most. With more than eight players some of each one's colour lies on all of a unit (`WASH` of `cratelook.ts`), since of a tank only a few points show it else. Which 64 colours there are, and who gets which, is in `src/engine/manycolours.ts`; `tools/draw/run.ts colours` shows units in them.
- What turns by an animation stands between two of its frames in a picture between two frames of the logic, as soon as anything of the better graphics is on. With the original's graphics it shows whole frames, as there, but for the few
  movements that are packed in their files.
- What the crate has to know goes along on the tape: `CRATE` with a function of `rust/drawpage` and its memory, `SKIN` with a picture that the card has already, and `WORLD` where in the picture the crate has its turn (`Part` of `scene.rs`).
- It draws the effects (`src/browser/effectrows.ts`). The engine makes the particles and knows in which frame each will die, for the limits of the settings, but moves none of them. Whoever needs to know where one is, such as a saved game,
  takes it back: then the engine makes up for all the steps in between.
- **The ground** goes another way, since roads, marks, bridges and shores lie on it at the same depth. `heightmap.ts` sets all states and textures as ever, and only where it would draw it asks `Crate.ground`. That is `GROUND` on the tape, a draw
  like any other, for which the crate brings nothing but triangles and a program (`Device.lendDraw`). `src/browser/ground.ts` tells the crate the map once, and then what has changed. Trees go the same way (`w3dtreebuffer.ts`, `src/browser/trees.ts`). Roads are still drawn by the tape, but all
  of a map lie on the card for good, as the ground does (`w3droadbuffer.ts`). So are bridges, but for those of our own ([own-models.md](own-models.md), "Bridges").
- `src/browser/crateplay.ts` calls it with the camera of the tape. `Device.lendCard` of `d3d8.ts` lets it have the card with bare states, and forgets afterwards what it knew of them.

**Light.** Each unit takes its four strongest lights, as in the original: the three suns of the hour, and those of explosions and shots near it, which can push a weak sun out (`Frames::shine`). They also make all of it a little brighter,
as much as at its middle.

**How a unit is seen** comes with its row: what is added to the light on it (chosen, hit, disabled, poisoned), how far one sees through it, its heat, its player, whether it lies under the shroud, and which of its meshes are hidden. In
each kind (`frame.rs`, `Seen`) those come first that nobody sees through, then those that can be seen through, then enemies who hide and were found, of whom only the heat is seen. `lookOf` in `src/browser/cratelook.ts` asks the engine for all this.

**Who stands behind a building** is seen on it in the colour of his player, as in `RTS3DScene::flushOccludedObjectsIntoStencil`: the buildings are drawn last then, and three bits of the stencil buffer say where they cover somebody
(`draw_solid`). First the processor looks who can stand behind one at all, on a board of 192 by 128 fields over the picture. Most of the time nobody does, and then it costs nothing.

## Is it the same picture?

`node tools/draw/run.ts compare FOLDER --map NAME --ground --shadows volumes` has both engines draw ten kinds of units, chosen from the player's files by what they are, from three sides. The colour that differs most in a point differs by
0.5 of 255 on average. 1 to 3 points of 1,000 differ by more than 2: edges, and units that are half invisible, whose parts lie over each other in an order that the original leaves to chance.
With `--kinds buildings` or `air`, `--hour night`, `--lights 8` and `--shroud` it does the same for others, by night, among explosions and at the edge of the dark.

`node tools/draw/held.ts FOLDER --map NAME --town` plays one game in two pages, with `?draw=old` and with the usual drawing, holds both at the same frames and says how the pictures differ. As long as all is on the tape no point does.

`node tools/draw/run.ts effects FOLDER` does the same with each particle system of the game alone: 0.9 of 255 in the middle of 1,700 pictures, 2 for 95 of 100. What turns does so in steps of 1.4 degrees, as in the original, and smoothly with larger pictures. Bands, such as the trail of a rocket, are folded and merged as there (`band.rs`).

`node tools/draw/refused.ts FOLDER --map NAME` asks behind each call to WebGL of a game that is played whether the card has refused it, in a fight, while the graphics are changed, and behind a lost card. Whoever draws hears nothing of that: with Upscaled
a hidden unit of one's own had no silhouette behind a building, since the draw that marks it wrote nothing into the second picture of the better light, and a card takes no such draw while that one may be written
(`test/secondpicture.test.ts`).

`judge/objects.ts` places every object of the game in each of its states, and `judge/pictures.ts` takes the pictures, once with the usual drawing and once with `--draw new`; the heads of both say how. Of 7,892 things by day 98 of 100 differ by less
than 4 of 255 in the points that they cover, and 95 by less than 0.5. Without trees and bushes it is 99 and 97. What is left moves by chance, or is a few points large.

## What it costs

`node tools/draw/run.ts field FOLDER` measures, and with `--serve` it shows the field: units of ten kinds that march round, with turrets that turn. 1440 by 900, all of them in the picture. What our own code costs, on a rented machine and with
`--idle-card`, a card that does nothing:

| Units | Shadows | Draws | Calls of WebGL | To say a picture, ms | To take in a frame of the logic, ms | Triangles |
|---:|---|---:|---:|---:|---:|---:|
| 4,000 | no | 64 | 281 | 0.2 | 0.3 to 0.5 | 1.4 million |
| 4,000 | yes | 76 | 361 | 0.2 | 0.3 to 0.5 | 4.1 million |
| 8,000 | no | 66 | 287 | 0.4 | 0.5 to 0.9 | 2.7 million |
| 8,000 | yes | 78 | 367 | 0.4 | 0.5 to 0.9 | 7.6 million |

On a Mac with an M4 Max, from the first word of a picture until the card has drawn it, milliseconds in the middle and for 95 of 100, with a third more triangles for the shadows than now:

| Units | Without shadows | With shadows |
|---:|---:|---:|
| 1,000 | 1.0 / 2.0 | 1.4 / 3.2 |
| 4,000 | 2.3 / 5.1 | 3.7 / 6.2 |
| 8,000 | 5.4 / 9.7 | 5.0 / 6.3 |

8,000 units with shadows, all in the picture, ran at 60 pictures a second there in Chromium and at 58 to 59 in WebKit.

## What the card keeps, and what goes there

On 1 January 2027 a page with 64 armies took 51 GB of a Mac's graphics memory. Nothing had been made and forgotten: each house that flattened the ground sent a table of the ground once for every cliff on the map, 97 GB in one picture, and the
browser keeps each of these writes until the card is through with the picture, without a limit. So three numbers count, and not only the first:

- **What is kept**, with all of the better graphics, at 1440 by 900 with 2 players after four minutes: 0.3 GB while 80 larger pictures have come and 0.47 with 240 of them, and 0.1 GB with the original's. Eight armies have 1.0 GB after ten minutes and 64 have 1.1 after eight: a third of it are larger pictures, and as much the corners and the shadows of our own models, which stay until the game is over. The crate learns a thing in all its states when somebody has one, and what that can build, shoot
  or leave behind only as it is new (`readahead.ts`): with all that may be built in a game it was twice as much, and nine parts in ten of it nobody ever saw. An edge of a shadow is one row of 48 bytes (`shadow.rs`), our own grounds and puffs are
  packed as the larger pictures are, and the picture's own depth is there only for who draws without the better light. Rounder shapes take 154 MB at most (`enhance_shapes.rs`), larger pictures 400 (`larger.ts`), but those of our own models are not in that limit. None of them goes before the game is over, but when they have more than 64 MB those of models that nobody in or near the picture has had for a minute have 256 points on a side (`rest` of `ownmodels.ts`), and half a second after somebody has one again it is whole. Ten seconds after a player has
  gone back to the original's picture both are gone, and so is what the better light is drawn into, and our own grounds and puffs.
- **What goes there in one picture**, in parts of textures and buffers. Chromium on Metal makes a new piece of memory for each of them.
- **Parts of a buffer that the card still uses.** There Chromium on Metal makes a whole new buffer for each (`putDataInNewBufferAndStartUsingNewBuffer` in ANGLE's `BufferMtl.mm`). What is added at the end goes through `Growing` of `store.rs`, which
  lets the card copy it out of a small one; what is another one in each picture is filled whole, with `buffer_size` before it.

The net that makes pictures larger runs by WebGPU on the same card, and none of this counts it. A picture of 1024 by 1024 at once took 0.75 GB of a Mac's card, so it gets one in pieces of 384 points and what lies around them, a fifth of that
and up to twice as long (`rust/enlarge/src/pieces.rs`; `tools/cardtrial.ts --net`).

`test/cardmemory.test.ts` holds all three against limits in some seconds and without a file of the game, in a battle of boxes (`tools/cardbattle.ts`) on a card that does nothing, and wants nothing to be left when it is over. With the game:

    node tools/cardmemory.ts FOLDER --armies 64 --idle --fast --enhance 324 --at 0,1,2,10

says for each of these minutes what is kept and what was sent, by who made it. `--card` takes the card of this machine, and then `tools/cardguard.ts` ends the browser before it has more than `--limit` gigabytes. On a Mac it adds up what
`top` says of its own browser's processes, which has in it what the card holds for them. `ps` and the browser leave that out, and `ioreg` says it for all programs together, and has shown 0.03 GB where the page held 4.4.
`tools/longevening.ts` says what each of several games in one page leaves there. A branch pushed as `card` tries the battle of boxes on a Mac of GitHub's (`.github/workflows/card.yml`).

The process that draws has more than the page counts. On GitHub's Mac (Chromium 161, `tools/cardtrial.ts --only kept` and `--battle 64 --programs 80`): 70 MB before anything is drawn; what is kept takes as much as the page says, packed pictures too, but
a thousand small ones with all their levels twice as much; the largest buffer lies once more in ordinary memory, and only that one; a depth with stencil takes twice its count, since Metal has
none of 24 bits; a program takes an eighth of a megabyte; and of the pictures on their way to the screen there are seven or eight, 150 MB at 2880 by 1800 (`--shown`). Besides, ANGLE lets go of old buffers only after 64 MB of new ones
(`mtl_buffer_manager.h`). Where the processor draws it is another sum: SwiftShader keeps a packed picture that has been drawn with as it is and unpacked beside it, five times as much, or nine for DXT1. `tools/cardmemory.ts --inside` says with each minute what
Chromium itself counts there.

## What goes on from here as it is

- `format.rs`, `frame.rs`, `pose.rs`, `scene.rs`, `shader.rs`, `ground.rs`, `shadow.rs`: they do not know how the logic keeps its units. Whoever writes the client in Rust fills rows, and nothing else changes.
- `rust/assets` has the models, their bones and animations and the pictures on them by their names, straight from the player's files. `tools/draw/models.ts` holds all of them against the TypeScript engine: 7,655 models and 4,080 animations are the
  same bit for bit, and so are 5,568 of 5,582 pictures. Of the others six are the sky and the tracks of trains, for which the engine's code sets something itself, and eight are those of soldiers, which have two layers more here for the colours of players.
- `tools/draw/intake.ts` and `ground.ts` take the same out of the TypeScript engine while it runs, for comparing pictures and for the field. The ground has no reader in Rust yet: `Ground::tell` wants a height for each corner and the pictures of each
  cell, as `WorldHeightMap` has them.
- Not here yet, and each can stand beside what is here: roads, bridges, water, small things that stand around, tracks and scorch marks, fog, the windows. What is
  drawn from the back to the front has to share `layers()` with the units: an `Item` is a circle on the picture, a distance and a kind.
- If a card should be too slow for the vertices: the units' turns and bones could be worked out once for each picture and not once for each corner, by drawing them into a texture first.
