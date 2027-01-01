# Before you change anything here

This is Generals Unlimited: Command & Conquer Generals and Zero Hour (2003) in a browser, made from the C++ that Electronic Arts published. It plays with the files of the player's own copy, and none of those files are here. [docs/map.md](docs/map.md) says what lies where.

## There are two engines

| | Folder | What it is |
|---|---|---|
| **Rust** | `rust/` | The engine that everybody will play. It is being built. **What is new in the game's logic goes here** |
| TypeScript | `src/engine/` | A translation of the C++, file by file, complete and held against the original in hundreds of battles. People play it until the Rust engine can take over. Then it moves to `fallback/`, for browsers from before 2023 and as a second opinion in tests |

**The TypeScript engine is finished. Do not make it faster, tidier or richer.** It is changed for one of three reasons: something is broken for people who play today, it comes to another state than it should, or the page, the drawing or a room that both engines use needs something of it. If you have an idea for the engine, it belongs into `rust/`.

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

- `pnpm install`, `pnpm start`, http://localhost:8000/. The world is drawn in Rust; behind the address `?draw=old` has the engine in TypeScript draw it, and `?engine=rust` (or `?rust`) plays with the Rust engine: [docs/two-engines.md](docs/two-engines.md).
- `rust/x check` and `rust/x all` for `rust/`; `pnpm check` and `pnpm test` for the rest.
- `node judge/port.ts FOLDER recording.rep` plays a recording without a screen. [docs/compared.md](docs/compared.md) says how it is held against the original. Whoever changes a rule plays the battles again.

## What always holds

- **Nothing of the game goes into this repository:** no picture, sound, text, map or model, no list or number taken from its files, and nothing made from them, such as enlarged pictures. That is true for tests, comments and commit messages too.
- **All players in a room come to the same state, bit for bit,** in every browser, on one thread or many. So the simulation takes no time from a clock, no order from a hash or a thread, no `Math.sin` and no random numbers but its own. A change that alters what a game does gets a new number, so that old recordings still play.
- Files that stem from Electronic Arts' C++ keep its copyright and licence notice. What comes from others is named in [NOTICES.md](NOTICES.md).
- A commit message says what is different for whoever plays or reads.
