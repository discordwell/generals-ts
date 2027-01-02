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
- **Everything comes from strangers,** see below. Nothing in a pack is an address that is called while one plays.
- **Mods for the old program** go on working as they are, and `tools/modpack.ts` makes packs of them: one engine reads the game and another one the game with the mod, and what differs becomes words (`tools/modpack/rules.ts`). A new word for authors is found there by itself when it stands in `fields.ts`. `node judge/modpack.ts GAME` tries it with a small mod that is made out of the player's own copy and has to come through whole.

## What comes from strangers, and where it ends

Every file, list and name may have been made by somebody who means ill. What is wrong is refused or left out with one sentence, before anything large is made of it, and a number that a file says of itself is not believed.

| What | What could go wrong | Where it ends |
|---|---|---|
| The ZIP, its paths | Thousands of files that all name one packed block, `../`, two names that are one on some machines | `readZip`, `openPack` |
| A pack on a pack (`on/`) | Goes round in a circle | It lies inside, four deep at most |
| Texts | A million brackets, a pattern that is tried in all ways, ten thousand mistakes | `json5.ts`, `compile.ts` tells a hundred |
| Names and sentences | Letters that turn the line around, twenty marks on one letter, the name of Electronic Arts | `words.ts` (`tidy`, `isLikeTheirs`), and the address stands behind the author |
| Pictures | Four kilobytes with a billion points, or four hundred that are fine one by one | `pictureSize`, `ROOM` in `packwork.ts` |
| Sounds | One second by its own word, and an hour inside | `mostSamples` counts the packets |
| Models | Parts that name each other a hundred thousand times, corners beyond the world, pictures for the whole card | `countAll` in `ownmodel.ts`, `ROOM` |
| The list of a host who has changed his page | A button is gone from your bar and nobody tells you; copies of copies until the memory is full | `check.ts`: of things of the game only what `differences.ts` tells, all else only of what the list itself has made. `isModest` in both engines, also for recordings and saved games |
| Lines of events | A script that calls itself, units without an end, a line for each of 64 times 64 times 64 | `noEvents` in `deeds.ts` and `rust/rules/src/events.rs`, which have to give the same answer: `rust/rules/tests/eventlists.txt` |

- `test/spoil.test.ts` makes sets, lists, events, folders and archives by chance, from fixed seeds: `SEEDS=100000 node --test test/spoil.test.ts` tries more. `WRITE=150` before it makes the lists for both engines anew, when a deed is new.
- `node judge/balance.ts GAME --chance 1-20`, `--events 1-40` and `--broken 1-200 FILE` play them with the files of the game.
- `node tools/packspoil.ts FOLDER` opens broken and heavy packs in the page, sends lists past a host's own page, and looks at what stays behind a stranger's room.
- **Not guarded:** a game that is no fun. Whoever makes all tanks immortal has a match without an end, and everybody reads it before he says that he is ready.

## When it is good enough

Three games in `packs/` have no line of code of their own: a side with wizards who earn money, and ghosts who come for it; a tower defence; a hill in the snow, with a hero for each and no buildings. Robots play them to their end: `node judge/packplay.ts GAME packs/towers --seed 1-4` without a screen, in both engines, and `node tools/packgames.ts FOLDER --pack towers --only alone,room,hosted` in the page. Whoever changes something for packs lets them play.
