# Better graphics

The settings of the page have "Graphics: Upscaled / Original". With Original the picture is the original's, to the point. Upscaled has larger pictures and rounder shapes, as much of it as the card can bear, and there is no more to choose. Each player chooses for himself, also in the middle of a game, and it touches nobody else. No unit gets larger by it, and each is told from the others and from the ground as quickly as before.

**A number says what is on** (`src/rust/enhance.ts`), with a hexadecimal digit for each part: pictures, shapes, light. 0x000 is the original, 0x213 has pictures at step 2, shapes at 1 and light at 3. A higher step has all of the lower ones and costs more. The crate that draws has it as `Scene::enhance` (`rust/draw/src/enhance.rs`), what draws the rest as `Player.enhance` (`src/browser/d3d8play.ts`). It may change from one picture to the next, so a step only chooses among what is there already: another program, other triangles, another texture.

**The light is not in it for now** (2027-01-01): a player gets 0x320 at most (`USUAL` in `src/rust/enhance.ts`), and only `?enhance=324` shows all. The first step of the light makes bumps out of what was painted as soft shade, rust and dust, so steel looks like hammered tin and trousers like foil. When units are without that, it comes back. It is not its cost: an M4 Max at 2880 by 1800, with about 250 units in sight, shows 321, 322 and 324 60 times a second, and the card takes 5, 9 and 17 ms for a picture.

**The card decides how much** (`src/browser/stepdown.ts`). It is asked how long each picture took: by its own clock where the browser gives that (`EXT_disjoint_timer_query_webgl2`), else by a fence behind the picture, and by how late pictures come. When the middle one of the last 15 took more than 80 % of the time for 60 pictures a second, the dearest step goes: the light from the top down, then shapes. It comes back when a picture would take less than 60 % with it for ten seconds. When pictures come late for two seconds and the card's clock says that there is time, one step after the other goes too, since the clock knows nothing of the processor and the browser: if they come sooner then, it stays away for five minutes, and if not, all comes back and no step is suspected for as long. How much each step takes is seen when it goes and comes. What had to go again within two minutes waits twice as long the next time, so nothing goes to and fro. Light goes in half a second and comes in one and a half (`Enhance::strength`), so that nobody sees it jump in a fight.

**The ground is drawn by ourselves**, with step 2 of the pictures. `rust/paint` draws sand, earth, gravel, grass, snow, concrete and more, each grain and each blade by a rule, and the same way each time; nothing of it comes from a picture of the game. `rust/x run paint FOLDER` shows them. The page draws those that a map needs once, in workers beside the game (`src/browser/ownpaint.ts`). Which of them stands for a kind of ground says the name that the player's own rules give to that kind (`src/browser/owngrounds.ts`), and the player's own tile says the colour: its middle, how strong its grain and its spots are, and which other colour is in it. So a map looks as its makers meant. In `rust/draw/src/enhance_ground.rs` it lies by its place in the world and not tile by tile, so nothing repeats before the eye; and where two kinds of ground meet, what lies higher comes through first. A kind that has none of ours, a cliff, paving, wood or a car park with its lines, stays the game's.

**Smoke, fire, dust and flying earth are ours too**, with step 1 of the pictures. `rust/paint/src/puff.rs` draws each puff as a body in space, four of each kind, so that no two beside each other are the same. Where something burns, how large it gets, how it moves and its colour say the game's rules, as before; `src/browser/ownpuffs.ts` measures the player's own picture of it, and `rust/draw/src/enhance_effects.rs` lets ours cover as much, be as bright and as wide. Smoke has its light from where the sun stands, and fire hides some of the fire behind it, so a large explosion keeps its folds. Flares, rings, sparks and water stay the game's.

How the larger pictures are made: [enlarged-pictures.md](enlarged-pictures.md). They need memory and hardly any time, so they stay. There are fewer of them on a machine with less than 8 GB, and one step less when the browser takes the card away. What a card could bear is kept for the next visit. A card that nobody has measured yet begins without the light, which comes by and by where there is room (`src/browser/page/graphics.ts`). A machine that draws with its processor gets the original.

**To look at it:**

- `?enhance=213` behind the address of the page: just this, however long it takes. `node tools/play.ts FOLDER --enhance 213` does the same.
- `node tools/play.ts FOLDER --enhance 213 --map NAME "wait 60" "both NAME"` shows the same moment twice, the original on the left.
- `node tools/draw/run.ts field FOLDER --enhance 213` is the field of thousands.

**In numbers:** `node tools/draw/outline.ts FOLDER --map NAME` puts every unit that can be built onto the ground of a map, in rows, takes the same moment with both graphics, and says for both how far each unit's outline stands out from its ground, how much of the outline is lost in it, how far each unit looks from the one most like it, and how many points of the picture it covers. No unit may lose by the better graphics, and none may get larger. With clean edges it says less than there is: see "What it does to outlines" below.

## Which picture is bound, and what a machine makes itself

`src/browser/larger.ts` is the one place that decides it, in the worker that draws. The engine says of each texture that it loads from which file it is, by a checksum of the file (`D3D8.Shows` in `src/engine/d3d8.ts`). The game's own picture stays on the card as it is. When a texture is drawn with for the first time a worker beside is asked for a larger one, so what is in sight comes first and what is never seen is never made. Until it is there, and with Original, the game's own is bound. A larger one goes to the card in pieces of 1 MB between two pictures.

**The worker** (`src/browser/page/larger.ts`) looks into the set of enlarged pictures first, then into the browser's storage, and then makes one. For that it gets the picture back from the card, unpacked. So whatever a mod, a map of one's own or another language brings becomes larger too.

**How one is made** (`rust/enlarge`): a net of 0.43 million numbers that has seen photographs of materials, packed as the games of those years packed them, makes the picture four times as large. It runs on the graphics card by WebGPU, in slices of three milliseconds with pauses three times as long, since the game draws there too. Without WebGPU it runs on up to six processors, a second or less for 256 by 256 points on one of them. Then:

- What a few points have in the mean is made to be as before, so no colour and no brightness shifts, and no point leaves the colours around it by much. Plain areas stay plain.
- Where a picture has holes, the colours at their edges grow into them before the net sees it, or each leaf would have a rim. The holes themselves are enlarged along their edges. In the holes stays what was there, for whoever draws the picture without looking at them.
- Smaller levels are the mean of the larger ones, and all of it is packed as BC7, or as ASTC for the cards of phones.

**The ground** is one texture put together of many pictures, each of which goes on with its other side. Each is made larger for itself and laid into a larger texture with its rim (`askPieces`). Levels for what is far away are the game's own. The ground consists of grain, and the net takes grain for noise, so 60 of 100 of it come back.

**The control bar and all windows** were drawn for a screen 600 points high. On one with more than 1,200 they become four times as large, else two. They are known by being drawn without a look at the depth. Sixty pictures of buttons lie in one file, two points apart. Made larger as they lie there each would get some of its neighbour's colours at its edge, and round corners. So the engine says where each one lies (`ImageCollection.placesIn`), and for the net they are laid apart, each with a rim of its own around it (`src/browser/cuts.ts`). They were sharpened when they were made, and the net draws rims beside their lines: `rust/enlarge/src/soft.rs` takes these away. A button of 180 by 132 points then has from one point to the next 1.17 times the contrast of the game's own drawn as large (the middle one of 20; 1.59 without it), and 0.4 of 100 points are brighter or darker than all around them (6.7 without it). The game's pointers become twice as fine on a screen with small points (`page/largerpointers.ts`).

**Where it shows.** For a unit of the map a building has 2.5 to 4 points of texture, a soldier 3.7, the ground 3.2, a tank 6 to 9. The usual camera shows 4 points of the screen for a unit of the map on a canvas 1,440 wide, and 8 to 10 on a screen with small points, where the canvas is 2,880 wide or more. So the gain is on such screens and near by, and the largest is in the control bar, which is drawn out 3.6 times there.

## Better light

All of it is in `rust/draw/src/enhance_light.rs`. It keeps the brightness and the colours of the original: over four places the mean of the picture is within 2 of 100 of what it was.

| Step | What it adds | Calls of WebGL more | Draws more |
|---:|---|---:|---:|
| 1 | light for each point and not for each corner; a ground that is as uneven as its picture is bright; a soft shine on what is painted bright and grey; textures that stay sharp where they lie flat to the eye | 2 | 0 |
| 2 | four samples for each point; holes of fences and leaves go to the samples; shadows soft at their rims | 117 | 6 |
| 3 | it is darker where things touch; what shines has a glow and lights up what is near; smoke has no edge where it comes out of the ground; every explosion near a unit lights it, and not only the strongest | 109 | 8 |
| 4 | water has ripples and mirrors what stands at it | not counted | 1 |

The calls are those of the field of 1,252 units with shadows, which makes 441 calls and 62 draws without any of it. They cost the processor little; what the steps cost is time of the graphics card, for each point of the picture. An M4 Max showed 60 pictures a second of 2,880 by 1,800 points without the light, 36 with step 1, 24 with step 2 and 13 with step 4, before what stands below was done. `node tools/draw/light.ts FOLDER --card` says on any machine which part takes how long, in four minutes.

**Passes.** The cards of Macs and phones draw in tiles: for each pass they load what is drawn into and store it again, all samples of all pictures, however little is drawn. So the world is drawn in two passes, before the shadows are laid on and behind that, with the same two pictures at once all the time (`Light::shed` says what is written of the second one: the sun's shine and where shadows are, then the glow), and what nobody needs any more is let go (`gl::invalidate`). A picture of step 4 with 1,440 by 900 points was 26 passes with 1,115 MB in and out of memory, and is 18 with 319, to the same picture. `tools/draw/light.ts --count` counts them without such a card, and names whatever in a picture waits for the card or is made anew: nothing may.

Units get nothing uneven out of their pictures. What the painters meant as soft shade, rust or dust became bumps by it, and plates looked like hammered tin.

- **From step 2 on the world is drawn into a picture of its own** with four samples, by the crate and by what the engine still draws itself, and comes onto the screen when it is done. Windows are drawn afterwards, straight onto the screen as before. Whoever copies from the picture while the world is drawn has to go through `Light::read`.
- **Shadows** are the volumes of the original. Where they are is drawn into a picture of its own, which is made soft across less than half a step of the world, and only over what lies equally far away. They are as dark as before in the middle, and one that is no wider than its rims, that of a mast or a barrel, stays dark too. In a shadow nothing shines.
- **The glow** is made out of what is added to the picture: fire, flashes, lasers, lamps. Its light on what is near brightens what is there and lays no veil over it, and many explosions at once add less each, or nobody would be seen in them.
- **Water** is whatever draws between `Crate.rows.water(true)` and `water(false)`: it leaves its depth and a mark in the stencil buffer. The mirror looks for what is there in the picture itself, so it does not show what is outside of the picture or behind something.

**What it does to outlines.** By `tools/draw/outline.ts`, 90 units on the sand of one desert map, 1440 by 900, the middle one: step 1 makes them stand out more, by 4 of 100. Steps 2 and 3 say 8 and 10 of 100 less. That comes from the clean edge: its points are half unit and half ground, and the tool counts them as the unit's. Drawn with one sample, step 2 says 4 more and step 3 says 1 more, and 7 units of the 90 lose more than 5 of 100 by the shade around them, soldiers in dark clothes above all. Nobody has measured what an eye makes of a clean edge. Grass and snow were not measured with the light as it is now.

**Not done:** windows of houses and cars mirror nothing, since no file says what is glass.

## Rounder shapes

**What was meant to be round is round** (`rust/draw/src/enhance_curves.rs`). The files give each corner of a model a direction, by which light falls on it. Where two sides have the same one at their common edge, the makers wanted a curve there and had no faces to spare. The edge is bent to that curve and both sides are cut into 4, once, twice or three times, until nothing is off by more than a fiftieth of a step of the world (curved PN triangles). A program, `rust/shapes`, does it with all models of a player's files, says what changes, and paints each one plain and rounded beside each other.

What it leaves as it is goes by these rules, and never by the name of a unit. In brackets: how many of all edges in the 7,651 models of both games where two sides meet at an angle. The first two leave 30 of 100, and of those that would bend then the others hold back one in three.

- The file has other directions on both sides: a hard edge, and so are faces that somebody wanted to be seen (57 of 100).
- Both sides have the same, but they meet at more than 65 degrees: a box (13 of 100).
- One end of the edge bends and the other one does not: a flat wall that ends at a bevel. An edge bends at both ends or not at all, and at one by 2.2 times as much as at the other at most. The last piece of an open arch bends as its other end does.
- It is more than three times as long as the edge that goes on behind its end.
- The rim of the curve turns there by more than 75 degrees: the corner of a square frame.
- Corners of other sides lie on it: it would open a gap.

A gun barrel, a wheel of six sides, a dome, a helmet and an arm become round by this; a house, a crate and a fence stay as they are. 4,695 of the models have something round about them.

**Nothing gets larger.** The corners go inwards by as much as the middles of the sides come out, so a wheel of six sides becomes the circle of the same area. By number, over all models: half of them do not reach a hair further than before, 90 of 100 by less than half a hundredth of their size, and none by more than a hundredth of it or a quarter of a step of the world, whichever is more, give or take a seventh of a step. The shadow is thrown by the same shape that is drawn.

**How round goes by how large something is in the picture** (`enhance_shapes.rs`). A model has two more shapes beside that of the file, and gets the one with the fewest faces that is off by less than half a point (step 2) or 0.8 of one (step 1, which has only the first). So most of what is far away is as the file has it: 4,000 units with shadows are 5.9 million triangles and not 4.1, 760 of them near by 2.3 and not 0.9. Fewer faces than the file has, far away, were tried and left: a tank has 350, and before one sees that some are missing only 5 to 25 of 100 can go.

**Hills are round** (step 2, `ground.rs`). The ground lies on a smooth surface through 4 by 4 heights, a B-spline, where it was a crest of flat triangles. What the logic knows of it does not change, so where somebody can stand it only goes down, never up, by two steps of the world at most: roads and tracks stay on top of it, and whoever stands there is set down with it (`Ground::settle`). Where it is too steep to stand it follows the surface all the way. Even ground and its borders are drawn as in the original, to the last bit.

**In numbers.** 19 pictures of all kinds, made half as large and then enlarged again, against themselves: 22.1 dB for the plain cubic way, 21.9 along the edges, 21.8 and 20.9 for two nets. So a net is no nearer to what was lost, it is only sharper, and the eye has to choose. Made small again, a larger picture of the net that is used has 30.8 dB to the game's own. BC7 costs little beside that (38 to 42 dB). The first view of a skirmish on one map, 1,440 by 900, needed 49 larger pictures, 39 MB on the card and in the storage. Without WebGPU they took 115 seconds on a rented machine with eight processors that had about twice as much to do as it could and drew by its processor too, and 7 seconds the next time, out of the storage. With WebGPU on a real card nobody has measured it yet.
