# Packs, for whoever works on the engine

What a pack is and how one is made says [packs.md](packs.md). This page is for whoever writes a rule, a reader or a word for authors.

## For whoever writes a rule

1. **The game itself is the first pack.** What the engine knows of units, weapons, upgrades, powers and sides it has read from files: the player's INI files today, a pack's files later, both into the same templates. So **kinds of things are data and never an enum, a constant or a `match` in Rust.** The number of units, weapons or sides has no limit in the code.
2. **No rule asks who somebody is.** It asks what he has: this module, this `KindOf`, this number in his template. Where the C++ asks for a name (a few places do), the name becomes a mark that the reader of the files sets, and the rule asks for the mark.
3. **A module is a building block.** The C++ is made that way: a thing is a list of modules, each with its numbers. Keep a module whole by itself: what it needs of others it asks through the world, it works on any thing that has it, also on one for which the original never used it, and also twice on the same thing. If it needs another module beside it, it says so when the files are read, by name, and not in the middle of a game.
4. **A block has a readable name and says what it does,** beside its inner name, with a line for each of its numbers and the unit of that number (seconds, money, a share). It stands where the parse table stands, in `fields!`, so that the list for authors is written from the code: `/// earns: gives its owner money every so often`.
5. **Every number has its ends,** also in the reader: no reload, no health, a million units from one spawner. A bad number is refused with a word when the files are read. The frame has a limit for how much can be made in one step.
6. **Pictures, models, sounds and words are names** that the client looks up. No rule reads anything from a model except through the table of bones and sizes that is worked out when the game loads, and that is the same on all machines.
7. **What a pack may change is part of what a room compares,** and lies whole in recordings and saved games.

## How a pack gets into a game

- **Inside** (`src/packs/pack.ts`) the files of `rules/` and `events/` become one text in the form of a balance set, each a group under its path, and with that the list of [balance.md](balance.md): so a room, a recording and a saved game have a pack as they have a set.
- **Words** stand in one table each, and the documents and the page's lists are written from them (`node tools/packs.ts`): numbers and blocks in `src/packs/fields.ts`, new things in `births.ts`, events in `events.ts` and `deeds.ts`, looks in `assets.ts`.
- **A new word wants three places:** `compile.ts` and its kin make lines of it, `check.ts` says whether somebody else may send such a line, `differences.ts` and `told.ts` say it to everybody in the room before the start. The engine in Rust looks at lines once more (`rust/rules/src/ends.rs`, `deeds.rs`).
- **Everything comes from strangers:** sizes, depths, numbers of triangles and lengths of sounds have their ends, the readers are our own, and nothing in a pack is an address that is called while one plays. `test/spoil.test.ts` is a fuzzer for all of it.
- **Mods for the old program** go on working as they are.

## When it is good enough

Three games in `packs/` have no line of code of their own: a side with wizards who earn money, and ghosts who come for it; a tower defence; a hill in the snow, with a hero for each and no buildings. Robots play them to their end: `node judge/packplay.ts GAME packs/towers --seed 1-4` without a screen, in both engines, and `node tools/packgames.ts FOLDER --pack towers --only alone,room,hosted` in the page. Whoever changes something for packs lets them play.
