# The look of a pack, and where it lies

A [pack](packs.md) is a game of its own, under the name of whoever made it. `?pack=author/pack` behind the address of the page opens it: with its logo, its picture, its colours and its sentence. The sentence of Electronic Arts stays at the top of the page, and at the foot stands who has made the pack and on what it builds.

## What it says of itself

In `pack.json5`:

```json5
{
  name: "Wizard Wars", author: "somebody", version: "1.2", for: "Zero Hour",
  says: "Your wizards make gold. At night the dead want it back.",
  brand: {
    logo: "logo.png", title: "title.jpg",                            // files in assets/
    colors: { mark: "#e8c04a", ink: "#eef0ff", back: "#14152c" },    // the button, the words, and what lies behind them
    theme: "theme.ogg", music: ["battle.ogg"],                       // in the menu, and in battle one after the other
  },
}
```

- **The logo** is shown some 60 points high, the title picture 21 to 9, in the middle of what is there. PNG, JPEG or WebP, 1 MB each, since they come before anything else does.
- **Colours** have to be readable: `ink` on `back` with a contrast of 4.5, as the guidelines for the web ask for it.
- **Music:** ten minutes a piece at most, as OGG, MP3 or WAV. Without it the game's own plays.
- **A name of its own:** no pack goes by the name of Electronic Arts.

What is wrong in a brand is left out, and the author hears of it.

## What of a thing can be a file

New things and those of the game alike, in `rules/`:

```json5
"Wizard": {
  like: "Ranger", at: "Barracks", model: "wizard.glb", picture: "wizard.png",
  sounds: { made: "ready.ogg", select: ["yes.ogg", "what.ogg"], move: "go.ogg", attack: "fire.ogg", die: "ah.ogg" },
  primary: { throws: "fireball.glb" },
},
```

<!-- looks -->

| Word | | File |
|---|---|---|
| `model` | What it looks like: a `.glb` | glb, 16 MB |
| `picture` | On its button | png, jpg, jpeg, webp, 4 MB |
| `portrait` | Below, when it is chosen. Without one it is the picture of the button | png, jpg, jpeg, webp, 4 MB |
| `sounds: made` | When it comes out of its factory | ogg, mp3, wav, 8 MB |
| `sounds: select` | When it is chosen | ogg, mp3, wav, 8 MB |
| `sounds: move` | When it is sent somewhere | ogg, mp3, wav, 8 MB |
| `sounds: attack` | When it is sent against somebody | ogg, mp3, wav, 8 MB |
| `sounds: die` | When it dies | ogg, mp3, wav, 8 MB |
<!-- /looks -->

`throws` stands with a weapon and says what its shell looks like, for a weapon whose shell one sees.

- **Models** are made as [own-models.md](own-models.md) says: a man of one's own needs a body on our skeleton and the word how he carries what he has, and anything else has the bones of the thing that it is like. They are seen with every setting of the graphics, also with Original. One file does for all states of a thing, so a building looks the same when it is damaged.
- **No two alike:** meshes called `a:1 head` and `a:2 head` take turns, and `b:1/12 hat` is on one in twelve: [own-models.md](own-models.md#no-two-quite-alike). `traits.json5` beside `pack.json5` says more about it: how often, what goes together, and which movements somebody has with it. It is the same file as our own `models/traits.json5`, whose comments explain it, and `kinds` names your models:

      kinds: { wizard: "wizard.glb" },
      traits: { wizard: { hat: { mesh: "b:1", often: { recruit: "1 in 12", heroic: "all" }, excludes: "hood" }, hood: { mesh: "c:1", often: "1 in 3" } } },

  It is for the picture alone: no rule knows who has a hat, and everybody in a room sees the same. A pack that builds on another one keeps what that one's table says of its models, behind what its own says of them. `node tools/pack.ts check FOLDER` says by the line what does not fit, and `node tools/models/forty.ts FOLDER/assets/wizard.glb` draws
  forty of them side by side.
- **Pictures:** 5 to 4, and 640 by 512 points are enough. One does for the button and the portrait.
- **Sounds:** 20 seconds at most, as OGG, MP3 or WAV. Of several one is heard by chance. Safari from before 2025 plays no OGG: whoever has it hears the game's own.
- **Maps** in `maps/NAME/NAME.map`. What a map has for starts and supplies is read out of it, and a `MapCache.ini` beside it is not. One that is called like a map of the game stays out. A map that was made out of one of the game's cannot go out to others: `tools/pack.ts` with the folder of the game says so, and the page of such a pack has no rooms. [A campaign](campaigns.md) hands on only what you have changed.
- **Words in several languages:** `text/de.json5` has behind each text of the pack what it is in German: `{ "Wizard": "Zauberer", "The dead rise": "Die Toten stehen auf" }`. Everybody reads his own, by the language of his game, also in one room. de, fr, it, es, pl, ko, zh, pt, ru and ja.
- **Whatever is broken, too large or of another kind** leaves the game's own in its place, with a word to the author in the console of the browser. No state of a game goes by a picture or a sound, so somebody without them plays with everybody else.

## Where it is seen

The start page; the menu of a skirmish and the room, which go by the name of the pack; the loading screen, with the title picture behind it; and the list of open rooms, where the pack's name stands first, in the colour `mark`.

In a room everybody has to have the pack before he can be ready. A guest gets it from the host as he gets a map, without doing anything, up to 8 MB, and it stays in his browser. A larger one comes from its author: the page says what it weighs and asks first. Whoever leaves the room leaves its pack behind, with its maps and its music. Recordings and saved games hold all rules of the pack and its sum: with the same version at hand they look as they did, and without it they play the same with the looks of the game.

## Where it lies

Its address is that of a repository at GitHub: `somebody/wizard-wars` is github.com/somebody/wizard-wars, and nobody else can put anything there. Into the root of it goes what this writes:

    node tools/pack.ts put FOLDER REPOSITORY --game GAME

That is the one file of this version, the logo, the picture, and `versions.json`, which says of each version how large it is and its SHA-256. Versions that were there stay, so running games and recordings keep theirs, and one that is out cannot be changed any more: another one gets the next number.

With `--game`, the folder of your own copy, the file also says what the names in your rules and events mean (`names.json5`: "Barracks" is another word in the German game). Without it only those can open the pack who have the game in your language; guests in a room can in any case.

- The page says what a pack weighs before it comes. It comes when somebody presses Play, and has to have the size and the sum that stand there.
- It stays in the browser, up to 512 MB of all packs together. The next time nothing comes.
- GitHub hears neither from which page it is asked nor for whom.
- Nothing of it is asked for over the net while one plays.
- The link of a room has `?pack=` in it, so whoever comes by it finds the same game.

**A pack on another pack** has that one in it: its folder as `on/`, and `on: "somebody/wizards"` in `pack.json5`. Its own rules, events, pictures and maps count over those. So one file holds everything, and a new version of the other one changes nothing here. The page names both.

The examples in `packs/` come with the page: `?pack=examples/wizards`.

## While one makes it

A pack need not lie anywhere to be played. **`?pack=mine`** behind the address of the page is the door for whoever makes one: Open folder, or Open ZIP, and the page is that game. A folder or ZIP with a `pack.json5` in it can also be dropped onto any start page. **`?pack=sent`** is the door for a friend who has got the ZIP from you: it asks for the file, and has it in his browser from then on. It is read anew each time somebody presses Play, so after a change one goes back to the start page and presses it again. What is wrong stands there by file and line, and so does what of its pictures, models and sounds is left out and why. Nothing of it leaves the machine but to those who come into the room: they get it from there.

From a menu of the game the same goes by More, "Rule set", "Write one…" and Open, with a ZIP.

`map`, `players`, `allied`, `computers` and `money` of `pack.json5` stand in the menu as if the host had chosen them: [packs.md](packs.md).

`node tools/packpages.ts FOLDER` goes through all of this in a browser without a window.
