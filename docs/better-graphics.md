# Better graphics

The settings of the page have "Graphics: Upscaled / Original". With Original the picture is the original's, to the point. Upscaled has larger pictures, rounder shapes and better light, as much of it as the card can bear, and there is no more to choose. Each player chooses for himself, also in the middle of a game, and it touches nobody else. No unit gets larger by it, and each is told from the others and from the ground as quickly as before.

**A number says what is on** (`src/rust/enhance.ts`), with a hexadecimal digit for each part: pictures, shapes, light. 0x000 is the original, 0x213 has pictures at step 2, shapes at 1 and light at 3. A higher step has all of the lower ones and costs more. The crate that draws has it as `Scene::enhance` (`rust/draw/src/enhance.rs`), what draws the rest as `Player.enhance` (`src/browser/d3d8play.ts`). It may change from one picture to the next, so a step only chooses among what is there already: another program, other triangles, another texture.

**The card decides how much** (`src/browser/stepdown.ts`). It is asked how long each picture took: by its own clock where the browser gives that (`EXT_disjoint_timer_query_webgl2`), else by a fence behind the picture. When the middle one of the last 15 took more than 80 % of the time for 60 pictures a second, the dearest step goes: light from the top down to its first step, then shapes, then the last of the light. It comes back when a picture would take less than 60 % with it for ten seconds. How much each step takes is seen when it goes and comes. What had to go again within two minutes waits twice as long the next time, so nothing goes to and fro. Light goes in half a second and comes in one and a half (`Enhance::strength`), so that nobody sees it jump in a fight.

How the larger pictures are made: [enlarged-pictures.md](enlarged-pictures.md). They need memory and hardly any time, so they stay. There are fewer of them on a machine with less than 8 GB, and one step less when the browser takes the card away. What a card could bear is kept for the next visit. A card that nobody has measured yet begins with what its name lets one hope for (`src/browser/page/graphics.ts`). A machine that draws with its processor gets the original.

**To look at it:**

- `?draw=new&enhance=213` behind the address of the page: just this, however long it takes. `node tools/play.ts FOLDER --draw new --enhance 213` does the same.
- `node tools/play.ts FOLDER --draw new --enhance 213 --map NAME "wait 60" "both NAME"` shows the same moment twice, the original on the left.
- `node tools/draw/run.ts field FOLDER --enhance 213` is the field of thousands.

**In numbers:** `node tools/draw/outline.ts FOLDER --map NAME` puts every unit that can be built onto the ground of a map, in rows, takes the same moment with both graphics, and says for both how far each unit's outline stands out from its ground, how much of the outline is lost in it, how far each unit looks from the one most like it, and how many points of the picture it covers. No unit may lose by the better graphics, and none may get larger.

## Which picture is bound, and what a machine makes itself

`src/browser/larger.ts` is the one place that decides it, in the worker that draws. The engine says of each texture that it loads from which file it is, by a checksum of the file (`D3D8.Shows` in `src/engine/d3d8.ts`). The game's own picture stays on the card as it is. When a texture is drawn with for the first time a worker beside is asked for a larger one, so what is in sight comes first and what is never seen is never made. Until it is there, and with Original, the game's own is bound. A larger one goes to the card in pieces of 1 MB between two pictures.

**The worker** (`src/browser/page/larger.ts`) looks into the set of enlarged pictures first, then into the browser's storage, and then makes one. For that it gets the picture back from the card, unpacked. So whatever a mod, a map of one's own or another language brings becomes larger too.

**How one is made** (`rust/enlarge`): a net of 0.43 million numbers that has seen photographs of materials, packed as the games of those years packed them, makes the picture four times as large. It runs on the graphics card by WebGPU, in slices of three milliseconds with pauses three times as long, since the game draws there too. Without WebGPU it runs on up to six processors, 2 seconds for 256 by 256 points on one of them. Then:

- What a few points have in the mean is made to be as before, so no colour and no brightness shifts, and no point leaves the colours around it by much. Plain areas stay plain.
- Where a picture has holes, the colours at their edges grow into them before the net sees it, or each leaf would have a rim. The holes themselves are enlarged along their edges. In the holes stays what was there, for whoever draws the picture without looking at them.
- Smaller levels are the mean of the larger ones, and all of it is packed as BC7, or as ASTC for the cards of phones.

**The ground** is one texture put together of many pictures, each of which goes on with its other side. Each is made larger for itself and laid into a larger texture with its rim (`askPieces`). Levels for what is far away are the game's own. The ground consists of grain, and the net takes grain for noise, so 60 of 100 of it come back.

**The control bar and all windows** were drawn for a screen 600 points high. On one with more than 1,200 they become four times as large, else two. They are known by being drawn without a look at the depth. The game's pointers become twice as fine on a screen with small points (`page/largerpointers.ts`).

**Where it shows.** For a unit of the map a building has 2.5 to 4 points of texture, a soldier 3.7, the ground 3.2, a tank 6 to 9. The usual camera shows 4 points of the screen for a unit of the map on a canvas 1,440 wide, and 8 to 10 on a screen with small points, where the canvas is 2,880 wide or more. So the gain is on such screens and near by, and the largest is in the control bar, which is drawn out 3.6 times there.
