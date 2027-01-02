# Two things lie here

**The client, which everybody plays with:** windows, control bar, pointer, camera, sound, the picture of the units, rooms, saved games. Under the engine in Rust its objects are twins (`src/rust`). It is worked on like everything else. `gamelogic.ts`, `object.ts`, `player.ts` and `partitionmanager.ts` have some of both.

**The rules, which are finished.** They are here for browsers that cannot take the engine in Rust and as the second opinion in tests. Do not make them faster, tidier or richer, and do not port new things into them. A change there needs one of three reasons: a game does not start with them any more, it comes to another state than the Rust engine, or the page needs it. Say it in the commit message, in a line that begins with `fallback:`; `pnpm check` asks for it. Everything else belongs into `rust/`.

`node tools/fallback.ts --list` says which files are rules, and where in `rust/` each of them is played. [docs/two-engines.md](../../docs/two-engines.md)
