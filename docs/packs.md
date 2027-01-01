# Packs: games made of rules and assets

A pack is a folder, or one file with all of it, that makes another game out of this one: other numbers, new units, new events, pictures and models of its own, under the name of whoever made it. It holds no code. The smallest pack is one file with numbers, bans and new things made of old ones, [balance.md](balance.md), and `rules/wizards.json5` is an example that one can play. The folder is read and packed too (below). Its events, pictures, models, sounds and maps do nothing yet. Whoever writes a rule reads the first part.

## For whoever writes a rule

1. **The game itself is the first pack.** What the engine knows of units, weapons, upgrades, powers and sides it has read from files: the player's INI files today, a pack's files later, both into the same templates. So **kinds of things are data and never an enum, a constant or a `match` in Rust.** The number of units, weapons or sides has no limit in the code.
2. **No rule asks who somebody is.** It asks what he has: this module, this `KindOf`, this number in his template. Where the C++ asks for a name (a few places do), the name becomes a mark that the reader of the files sets, and the rule asks for the mark.
3. **A module is a building block.** The C++ is made that way: a thing is a list of modules, each with its numbers. Keep a module whole by itself: what it needs of others it asks through the world, it works on any thing that has it, also on one for which the original never used it, and also twice on the same thing. If it needs another module beside it, it says so when the files are read, by name, and not in the middle of a game.
4. **A block has a readable name and says what it does,** beside its inner name, with a line for each of its numbers and the unit of that number (seconds, money, a share). It stands where the parse table stands, in `fields!`, so that the list for authors is written from the code: `/// earns: gives its owner money every so often`.
5. **Every number has its ends,** also in the reader: no reload, no health, a million units from one spawner. A bad number is refused with a word when the files are read. The frame has a limit for how much can be made in one step.
6. **Pictures, models, sounds and words are names** that the client looks up. No rule reads anything from a model except through the table of bones and sizes that is worked out when the game loads, and that is the same on all machines.
7. **What a pack may change is part of what a room compares,** and lies whole in recordings and saved games.

## What a pack has

| Part | What |
|---|---|
| `pack.json5` | Name, author, version, what it builds on (the game or another pack), and its look: logo, colours, title picture, one sentence |
| `rules/` | Numbers, bans and limits, and new things, each "like" one that is there, with other blocks and other numbers: [balance.md](balance.md) |
| `events/` | When something happens, something is done: conditions and actions out of a list, as in the scripts of the original's maps |
| `assets/` | Models, pictures and sounds in formats that people's programs write: glTF ([own-models.md](own-models.md)), PNG, OGG |
| `maps/`, `text/` | Maps, and words in several languages |

```json5
// pack.json5
{
  name: "Wizard Wars", author: "somebody", version: 1, for: "Zero Hour",
  says: "Your wizards make gold. At night the dead want it back.",
  on: "somebody/wizards",                      // only when it builds on another pack
  map: "My Hill", players: [2, 8], allied: false, computers: true, money: 5000,   // how it wants to be played, each only if it matters
  brand: { logo: "logo.png" },
}
```

- `node tools/pack.ts check FOLDER GAME` says what is wrong, by file and line, and what the pack makes different. GAME is the folder of one's own copy of the game; without it only the files are looked at.
- `node tools/pack.ts pack FOLDER` makes one file of it, a ZIP archive, and says its sum: SHA-256. The same files give the same bytes and the same sum on each machine. Whoever packs the folder with a program of his own has made the same pack.
- **Files:** `rules/` and `events/` have `.json5`, as many as one likes; `assets/` has `.glb`, `.png`, `.jpg`, `.webp`, `.ogg`, `.mp3`, `.wav`; each map a folder, `maps/My Hill/My Hill.map`; `text/de.json5` says what texts of the pack are in German, as `{ "Wizard": "Zauberer" }`. A readme, a licence and credits may lie beside them.
- **Ends:** 64 MB and 500 files in all, 16 MB for a model or a map, 4 MB for a picture, 8 MB for a sound, 64 KB for all rules and events together. Paths have letters from a to z, digits, spaces, `-`, `_` and `.`, and no two differ only in small and capital letters.
- **Inside** (`src/packs/pack.ts`) the files of `rules/` and `events/` become one text in the form of a balance set, each a group under its path, and with that the list of [balance.md](balance.md): so a room, a recording and a saved game have a pack as they have a set.

```json5
"Wizard": { like: "Hacker", name: "Wizard", model: "wizard", earns: { cash: 25, every: 2 } }  // seconds
```

- **No code, for good reasons:** a pack is safe to load, comes to the same on all machines, and runs as fast as the game. What many authors miss becomes a new block for all.
- **Events** have no loops without end and a limit for each step.
- **Mods for the old program** go on working as they are.
- **Read with care,** as everything that comes from others: sizes, depths, numbers of triangles, lengths of sounds have ends, the readers are our own, and nothing in a pack is an address that is called while one plays.
- **Whose things:** a pack holds what its author made or may hand on. It needs the player's own copy of the game, is free and without advertisement, and says that Electronic Arts has not endorsed it.
- **Packs lie where their authors put them,** at an address of their own, and are checked by their sum. Two or three examples lie here.

## When it is good enough

Three examples need no line of Rust of their own: a set of other numbers; a side with wizards who earn money, with a model of our own and waves of ghosts; a tower defence on one of our maps.
