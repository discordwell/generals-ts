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
