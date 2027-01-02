# A film out of matches

`node tools/film.ts` makes a film of the game out of matches that were played. What it shows of a match is not staged: a match is its settings and its orders, the engine in Rust plays it again bit by bit, and so a picture can take as long as it likes. It takes 60 a second, 1,920 by 1,080, with all that the better graphics have, without windows, names and pointer, also on a machine without a graphics card. The sound is that of the same seconds.

What it makes shows the game's own art, and its files hold the game's data. So all of it lies outside of the repository, in the folder of the film's script.

## From a match to a film

1. **A match.** In the script, a JSON file, stand the map, the seed and who plays. Computers need nothing more. Where somebody has played beside them, `NAME.game` beside the script has what the page kept (`RustLogic.history`).
2. **Where something happens.** `film.ts scout GAME FILM.json NAME` plays it natively (`rust/film`), some 15 minutes of a battle of sixteen in two minutes, lists where the most fight, where the most fall within ten seconds, where two armies meet of which nobody has shot for three seconds, where a few soldiers fight soldiers, where superweapons strike and where the hardest blows fall, and takes two pictures of each of the best: from a player's usual height and from the highest, or of soldiers from near by. `--only soldiers` takes one of these lists, and `--wears "ace, hat"` of that only those in which somebody has one of these things (`models/traits.json5`), and looks at him.
3. **Cuts.** A cut is a step of the match at which it begins, 30 a second, its length, and the points that the camera passes, each with its time: what it looks at, how high it stands in heights of a player's camera, how it is turned. Between them it goes on a smooth line (`tools/film/way.ts`).
4. **`film.ts states`** plays each match natively once and keeps the whole state some seconds before each cut. The page goes on from there, so the ninetieth minute of a battle costs no more than the first. What smokes, burns and lies around comes from those seconds before (`warm`).
5. **`film.ts shoot`** takes the pictures. `--stills 10` takes only ten of a cut, to look at before the rest is made. `--part 2/4` makes a quarter: several machines can share a cut, since smoke and sparks are the same each time. When a full machine takes the browser away in the middle, it begins once more from the state and goes on where it was. What people ordered during the cut the page gets from `NAME.game`. Behind the cut the page's sum of the whole state is held against that of the native match: where they differ the film shows something that never happened, and the tool says so and ends with an error.
6. **`film.ts join`** mixes the sound out of the orders that the engine gave its loudspeakers, without music and speech, puts all behind one another and packs it twice over into as many megabytes as `--megabytes` says; `--size 1280x720 --rate 30` with it for a small file. `"show": [1.5, 5]` in a cut takes only these seconds of it. `"volume": 0.6` makes its sound softer: a few soldiers near by are 6 decibels louder than armies from above. A cut can also be a film that is there already (`clip`), such as the map of a war by `tools/warmap.ts`: then what follows is heard before it is seen.

## Original | Upscaled

`film.ts shoot GAME FILM.json CUT --original` shoots a cut a second time with the original's pictures: the same moments from the same camera, in a fraction of the time. With `"sweep": [[0.4, 1], [1.3, 0.5], [2.1, 0.5], [3, 0]]` in the cut, `join` lays a line over it that has the original on its left and ours on its right: each pair is a second of what is shown and the share of the picture that lies on the left of the line.

## A scene that is set

To show from near by how somebody runs, or an aerial whips when a tank brakes, one cannot wait for a match in which just that happens before the camera. So a cut may have a `stage` in the place of a moment of its match (`tools/film/stage.ts`): a middle, troops that stand around it, and what they are told at which second. All places in it and those of its camera are beside that middle. Who wears what (`models/traits.json5`) comes out of the number of a thing, so `"wears": { "0": "ace" }` gives the first one a number that has it, and `without` keeps something away from all others. They move, fight and look as in every game, but nobody has played it, and a film with such a scene says so.

`above` in a point of the camera is how high above the ground that lies what it looks at, and below 0 degrees `down` it looks up: for something in the air.

`film.ts all GAME FILM.json --card` does 4 to 6 on a machine with a graphics card. It needs Rust, Node and ffmpeg.

A state fits only the engine that has written it, and a match is another one after a change of the rules. So a script belongs to a commit, and says which.

## How the page is held

`tools/film/inside.ts` runs in the page's two workers. The engine's worker has no clock but the film's: each step is a 30th of a second, whatever it takes. Behind each step two pictures are drawn, half way to it and at it, and read where the graphics card has them: nothing goes to the canvas. Nothing is left out because pictures come slowly, and a picture waits until every larger texture is there that it wants.

## How long it takes

`--size 3840x2160`, with `shoot` and with `join`, makes a film in 4K. Tried once, with half a second of a battle of two: 9.5 seconds a picture, and 10.6 at 1,920 by 1,080 on the same machine a little before, which had more to do than it could, so the two say little of each other. The pictures as they are kept take three times the room. How many megabytes a 4K film needs to look right nobody has tried: `--megabytes` says it.

On rented machines without a graphics card, each with more to do than it could, a picture of a battle with 100 to 200 units in sight took 1.3 to 10.6 seconds, 5.5 in the middle of 7,200: a minute of film is 1.3 to 10.6 hours of one such machine, and several can share it. With a graphics card nobody has measured it yet.
