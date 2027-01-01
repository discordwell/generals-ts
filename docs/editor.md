# The editor

Put `?edit` behind the address of the page, and choose the folder of your game as ever. What you open there is a map of your own game, a `.map` file, or one that you have edited before. **Play (F5)** is the mission as it stands, and F5 again brings you back to the same place.

What works so far: things, roads' ends, way points and areas can be put down, moved, turned, copied and deleted. Every step can be taken back, as far as the day on which you opened the map, and your browser keeps all of it as you go. "Save to disk" gives a `.map` file as the original's own.

| | |
|---|---|
| Click, or pull a box | choose. With Shift more |
| Pull something | move it. By the small square before it: turn it |
| Right button, or W A S D | move the map. Q and E turn it, the wheel comes nearer |
| 1, 2, 3, 4 | choose, a way, an area, water. Enter closes an area, Esc ends a way |
| Ctrl C, V, X, D, Z, Y, S | copy, paste where the mouse is, cut, double, undo, redo, save to disk |
| Delete | delete |

**A map of the game stays what it is:** you edit a copy. Do not hand a changed one on, since most of it is Electronic Arts' work. How only the changes are passed on comes with the campaigns.

## How it is made

- `src/formats/map.ts` reads and writes the file. `src/editor/map.ts` is the map that is edited: the same as plain data, with a number for each thing. `src/editor/doc.ts` does a deed, which is a list of changes, and knows the way back. `src/editor/deeds.ts` has what one does to a map.
- **The page has the document** (`src/browser/page/edit/edit.ts`) and keeps it in the browser (`shelf.ts`): the file as it was opened, and each deed since. Panels work on the document and never on the engine.
- **The worker shows it** (`stage.ts`): a game on that map whose clock stands, in the engine in TypeScript, which has the map without its things; each of them is put there by the stage, so that it is known which is which. The tools work there, where the picture is, and the page hears of a deed when the button is let go.
- **Play** hands the whole map over as a file in memory, `_editor`, and begins a game on it with whatever engine the page has. It ends, and the map is loaded again.
- `node tools/editpages.ts FOLDER` does all of this in a browser without a window.
