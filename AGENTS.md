# Before you change anything here

This is Generals Unlimited: Command & Conquer Generals and Zero Hour (2003) in a browser, made from the C++ that Electronic Arts published. It plays with the files of the player's own copy, and none of those files are here. [docs/map.md](docs/map.md) says what lies where.

## There are two engines

| | Folder | What it is |
|---|---|---|
| **Rust** | `rust/` | The engine that everybody plays. **What is new in the game's logic goes here** |
| TypeScript | `src/engine/` | A translation of the C++, file by file, complete and held against the original in hundreds of battles. Its windows, control bar, sound and the picture of the units are what everybody plays with. Its rules are the fallback for browsers that cannot take the Rust engine ([docs/two-engines.md](docs/two-engines.md)), and a second opinion in tests |

**The rules in TypeScript are finished. Do not make them faster, tidier or richer.** They are changed for one of two reasons: a game does not start with them any more, or it comes to another state than it should. What the page, the drawing and a room need of its client is another matter: that is everybody's. If you have an idea for the engine, it belongs into `rust/`.

## Where to work

| | Where | Read first |
|---|---|---|
| Rules, units, computer players | `rust/` | [docs/rust.md](docs/rust.md), "The shape", is binding. [docs/fast-order.md](docs/fast-order.md): who acts when. [docs/packs-inside.md](docs/packs-inside.md): why no rule asks who somebody is |
| How the world is drawn | `rust/draw` | [docs/rust-draw.md](docs/rust-draw.md) |
| The page, files, sound, input | `src/browser` | [docs/map.md](docs/map.md) |
| Playing against others, hosting | `src/net`, `tools/relay`, `tools/host` | [docs/multiplayer.md](docs/multiplayer.md) |
| Maps of our own | `maps`, `tools/maps` | [docs/maps.md](docs/maps.md) |
| A fault in the TypeScript engine | `src/engine` | [docs/translating.md](docs/translating.md), [docs/repairs.md](docs/repairs.md) |

## Try it, check it

- `pnpm install`, `pnpm start`, http://localhost:8000/. The world is drawn in Rust; behind the address `?draw=old` has the engine in TypeScript draw it, and `?engine=ts` plays with the TypeScript engine: [docs/two-engines.md](docs/two-engines.md).
- `rust/x check` and `rust/x all` for `rust/`; `pnpm check` and `pnpm test` for the rest.
- `node judge/port.ts FOLDER recording.rep` plays a recording without a screen. [docs/compared.md](docs/compared.md) says how it is held against the original. Whoever changes a rule plays the battles again.

## What always holds

- **Nothing of the game goes into this repository:** no picture, sound, text, map or model, no list or number taken from its files, and nothing made from them, such as enlarged pictures. That is true for tests, comments and commit messages too.
- **All players in a room come to the same state, bit for bit,** in every browser, on one thread or many. So the simulation takes no time from a clock, no order from a hash or a thread, no `Math.sin` and no random numbers but its own. A change that alters what a game does gets a new number, so that old recordings still play.
- Files that stem from Electronic Arts' C++ keep its copyright and licence notice. What comes from others is named in [NOTICES.md](NOTICES.md).
- A commit message says what is different for whoever plays or reads.
