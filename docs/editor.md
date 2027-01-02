# The editor

**New here?** [A mission in five minutes](five-minutes.md). And "Take 'Two Wolves' apart" opens a whole mission that was made here, with all that happens in it. To play it: `?pack=examples/wolves`.

Put `?edit` behind the address of the page, and choose the folder of your game as ever. What you open there is a map of your own game, a `.map` file, or one that you have edited before. **Play (F5)** is the mission as it stands, and F5 again brings you back to the same place.

**New map** asks for a size, a country, who fights whom, and what shall be there to begin with: a river, a road with its bridges, a village, woods, ambushes along the way. All of it is ordinary ground and ordinary things, and you change it by hand.

What works so far: things, roads' ends, way points and areas can be put down, moved, turned, copied and deleted. Every step can be taken back, as far as the day on which you opened the map, and your browser keeps all of it as you go. "Save to disk" gives a `.map` file as the original's own, and the name of the map is on its card on the right when nothing is chosen.

| | |
|---|---|
| Click, or pull a box | choose. With Shift more |
| Pull something | move it. By the small square before it: turn it. A tree only when it is chosen, so that a box can begin between trees |
| Right button, or W A S D | move the map. Q and E turn it, the wheel comes nearer |
| 1, 2, 3, 4 | choose, a way, an area, water. Enter closes an area, Esc ends a way |
| On the card of an area: "Limit" | how many defences, superweapons or buildings each player may have there, in a match with the pro rule for it: [maps.md](maps.md), "Places with limits" |
| Under "Ground": 1 to 6 | raise, lower, flatten, smooth, ramp, paint. [ and ] make the brush smaller and larger. Red is too steep for everybody on the ground |
| 7, 8, 9, 0 | a river, a road, a wood, a village. A river and a road go through the places that you click on, and Enter ends them; a road has a bridge wherever it meets water |
| Ctrl C, V, X, D, Z, Y, S | copy, paste where the mouse is, cut, double, undo, redo, save to disk |
| Delete | delete |

**What happens** is a tab of its own, in the original's sentences, 446 of them, whose blanks are blue: click on one, and then on the map, or choose or write what belongs there. An ambush, a wave, help, a task, a clock, won and lost are put in with one press and a click or two. Whoever gets a new name has it in every sentence at once. **Who is in it** stands on the right: each side with its name, army and colour, how it stands to you, and which of the others it fights. Pull a box around some on the map, press "Make a group of them", and sentences can speak of them by that name. What a mission still lacks stands there too, such as that nothing says when it is lost, and often a button that mends it.

**Campaign** is the third tab: missions in an order, with words, picture and voice before each, which go out as one file: [campaigns.md](campaigns.md).

**A map of the game stays what it is:** you edit a copy. Do not hand on the `.map` of a changed one, since most of it is Electronic Arts' work. A campaign passes on only what you have changed, and says so when that cannot be done.

## How it is made

- `src/formats/map.ts` reads and writes the file. `src/editor/map.ts` is the map that is edited: the same as plain data, with a number for each thing. `src/editor/doc.ts` does a deed, which is a list of changes, and knows the way back. `src/editor/deeds.ts` has what one does to a map, and `src/editor/ground.ts` what one does to its ground: whoever paints thinks of corners with a texture each, and the cells follow from them as in our [map maker](maps.md). `src/editor/strokes.ts` has the strokes, `newmap.ts` and `start.ts` make a new map with them, and `countries.ts` says which textures, trees and houses each country has.
- **The page has the document** (`src/browser/page/edit/edit.ts`) and keeps it in the browser (`shelf.ts`): the file as it was opened, and each deed since. Panels work on the document and never on the engine: `desk.ts` says what one gets, and `happens.ts` is one.
- **A panel is drawn anew behind each change, and never under somebody's hands** (`renew.ts`). Whoever clicks from one field into the next says with that what he wrote in the first, in the middle of his click. So `soon()` draws when the click has arrived, and `renew()` leaves the field in which he is as it is. What a button does changes what is there then, not what was there when it was drawn. `test/browser/editor.test.ts` goes from each field to everything else, with a true mouse and true keys.
- **Sentences:** `src/editor/sentences.ts` has them as Electronic Arts' source has them, `blanks.ts` what may stand in each blank, `names.ts` who speaks of whom by name, `patterns.ts` what goes in with one press, `missing.ts` what is missing. Texts for people lie in `map.str` beside the map, as in the original.
- **The worker shows it** (`stage.ts`): a game on that map whose clock stands, in the engine in TypeScript, which has the map without its things; each of them is put there by the stage, so that it is known which is which. The tools work there, where the picture is, and the page hears of a deed when the button is let go.
- **Play** hands the whole map over as a file in memory, `_editor`, and begins a game on it with whatever engine the page has. It ends, and the map is loaded again.
- `node tools/editpages.ts FOLDER` does all of this in a browser without a window, and `node tools/missionpages.ts FOLDER` makes a small mission.
