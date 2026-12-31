# Drawing thousands

The crate `rust/draw` draws the world of the engine in Rust: the ground, the units and their shadows, in WebGL 2, in a worker that does nothing else. It looks like the picture of the TypeScript engine, which draws each mesh of each
unit with calls of its own. Here one call draws a kind of texture on all units of a kind.

## From a frame of the logic to a picture

1. **The logic hands over a block of memory** for each of its frames, 30 a second (`format.rs`): a row of 64 bytes for each model that can be seen, 8 bytes for each bone that is not where its animation has it (turrets, barrels, wheels),
   48 for each light of a shot. That is 200 KB for 2,000 tanks and 0.8 MB for 8,000. It can be sent as a message or lie in shared memory. Rows stand in the order of the logic's own list, so that the drawing finds each one of the last frame
   again by walking along both.
2. **The rows go to the card as they are**, into a texture that holds three frames: the last two and the one that comes (`frame.rs`). Bones that something controls are worked out here, once for each frame of the logic, and go into a second
   texture. All other bones have been on the card since the model was loaded: each frame of each animation once, for all units that play it. A bone is a turn and a place, 32 bytes.
3. **For each picture** (`scene.rs`) the processor only asks who is in sight, and writes 16 bytes for each of them: its row now, its row before, where its bones are. The vertex shader finds everything else and puts the unit on its way
   between the two frames. A camera that moves, 60 or 120 pictures a second, cost the logic nothing.
4. **A call for each texture and state of a kind of model** (`model.rs`). When a model is loaded its meshes are taken apart by texture, blending and side, and put together again; each vertex keeps its bone, and what the materials of the file
   say of light is worked into it. Colours of players are layers of one texture.

## The order of the picture

As in `RTS3DScene.Flush`: the ground; what nobody sees through; edges that let something through; shadows; the levels that a file asks for; units that can be seen through; at last glass, lamps and flames from the back to the front. For
these `layers()` finds which ones lie beside each other: those may go into one call. With 4,000 units on the picture that makes 64 calls of 3,500.

**The ground** (`ground.rs`) lies on the card whole, 24 bytes for each corner of a cell. A call draws a row of pieces of 16 by 16 cells. Clouds, unevenness, shroud and the light of shots are worked out in the shader.

**Shadows** (`shadow.rs`), two ways, both with a call for each kind of model:

| | volumes in the stencil buffer | a shadow map |
|---|---|---|
| Looks | The original's, to the point | The same shapes, with a rim of a point or two at their edges. Farther away the edges get softer |
| Triangles for 4,000 units | 3.9 million walls, most of them folded up, and what is not folded fills much of the screen twice | 1.1 million, without a texture |
| What else it can do | Nothing | Trees and soldiers can throw real shadows |

In the original the walls are made anew by the processor whenever a unit turns. Here each edge of a mesh has a wall that lies folded, and the vertex shader pulls it out where light meets dark. In the original each kind of unit has its own
least height of the sun. The map has one sun, so each kind leans over until that sun throws the same shadow.

## Is it the same picture?

`node tools/draw/run.ts compare FOLDER --map NAME --ground --shadows volumes` has both engines draw ten kinds of units, chosen from the player's files by what they are, from three sides. The colour that differs most in a point differs by
0.5 of 255 on average. 1 to 3 points of 1,000 differ by more than 2: edges, and units that are half invisible, whose parts lie over each other in an order that the original leaves to chance. With the map it is 0.7, and 8 to 16 of 1,000.

## What it costs

`node tools/draw/run.ts field FOLDER` measures, and with `--serve` it shows the field: units of ten kinds that march round, with turrets that turn. 1440 by 900, all of them in the picture. A rented machine, a card that does nothing:

| Units | Shadows | Draws | Calls of WebGL | To say a picture, ms | To take in a frame of the logic, ms | Triangles |
|---:|---|---:|---:|---:|---:|---:|
| 4,000 | none | 64 | 281 | 0.2 | 0.3 to 0.5 | 1.4 million |
| 4,000 | map | 72 | 351 | 0.2 | 0.3 to 0.5 | 2.6 million |
| 4,000 | volumes | 73 | 337 | 0.2 | 0.3 to 0.5 | 5.4 million |
| 8,000 | none | 66 | 287 | 0.3 | 0.5 to 0.9 | 2.7 million |
| 8,000 | map | 74 | 357 | 0.3 | 0.5 to 0.9 | 4.6 million |

A software card on the same machine draws one such picture of 4,000 in 2 seconds, so what the card has to do is worth measuring where there is one: the column "until drawn" of `field` waits for it.

## What goes on from here as it is

- `format.rs`, `frame.rs`, `pose.rs`, `scene.rs`, `shader.rs`, `ground.rs`, `shadow.rs`: they do not know how the logic keeps its units. Whoever writes the client in Rust fills rows, and nothing else changes.
- `model.rs` takes words that `tools/draw/intake.ts` makes of the TypeScript engine's models. The crate `files` reads the same from the player's files, and `Model::read` is to take its structs instead. The same is true for textures, animations and
  the ground, whose cells `tools/draw/ground.ts` asks for one by one.
- Not here yet, and each can stand beside what is here: roads, bridges, water, trees and small things, tracks and scorch marks, the dark spots below soldiers, particles, lines and beams, silhouettes behind buildings, fog, the windows. What is
  drawn from the back to the front has to share `layers()` with the units: an `Item` is a circle on the picture, a distance and a kind.
- If a card should be too slow for the vertices: the units' turns and bones could be worked out once for each picture and not once for each corner, by drawing them into a texture first.
