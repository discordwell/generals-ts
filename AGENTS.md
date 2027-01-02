# Before you change anything here

This is Generals Unlimited: Command & Conquer Generals and Zero Hour (2003) in a browser, made from the C++ that Electronic Arts published. It plays with the files of the player's own copy, and none of those files are here. [docs/map.md](docs/map.md) says what lies where.

## There are two engines, and people play the one in Rust

| | Where | What it is |
|---|---|---|
| **The rules** | `rust/` | How units move, fight, think and earn. Everybody plays these. **A change of the game goes here** |
| The client | `src/`, all of it but the next row | TypeScript: the page, rooms, files, and in `src/engine/` the windows, control bar, camera, sound and picture of the units. Everybody plays with it, under both engines. It is worked on like everything else |
| The fallback | the rules in `src/engine/` | The same rules in TypeScript, for browsers that cannot take the Rust engine (for now Safari too) and as a second opinion in tests ([docs/two-engines.md](docs/two-engines.md)). **Finished** |

**Do not make the fallback faster, tidier or richer.** A rule there is changed for one of three reasons: a game does not start with it, it comes to another state than in Rust, or the page needs it. The commit message then says so in a line that begins with `fallback:`, and `pnpm check` asks for that line. `node tools/fallback.ts --list` names these files, and where in `rust/` each of them is played. The folder stays where it is, since the client lives in it.

## Where to work

| | Where | Read first |
|---|---|---|
| Rules, units, computer players | `rust/` | [docs/rust.md](docs/rust.md), "The shape", is binding. [docs/fast-order.md](docs/fast-order.md): who acts when. [docs/packs-inside.md](docs/packs-inside.md): why no rule asks who somebody is |
| How the world is drawn | `rust/draw` | [docs/rust-draw.md](docs/rust-draw.md) |
| The page, files, sound, input | `src/browser` | [docs/map.md](docs/map.md) |
| Playing against others, hosting | `src/net`, `tools/relay`, `tools/host` | [docs/multiplayer.md](docs/multiplayer.md) |
| Maps of our own | `maps`, `tools/maps` | [docs/maps.md](docs/maps.md) |
| Windows, control bar, camera | `src/engine` | [docs/map.md](docs/map.md), [docs/translating.md](docs/translating.md) |
| A fault that only the fallback has | `src/engine` | [src/engine/AGENTS.md](src/engine/AGENTS.md) |

## Try it, check it

- `pnpm install`, `pnpm start`, http://localhost:8000/. The world is drawn in Rust; behind the address `?draw=old` has the engine in TypeScript draw it, and `?engine=ts` plays with the fallback: [docs/two-engines.md](docs/two-engines.md).
- `rust/x check` and `rust/x all` for `rust/`; `pnpm check` and `pnpm test` for the rest.
- `node judge/port.ts FOLDER recording.rep` plays a recording in the fallback, without a screen. [docs/compared.md](docs/compared.md) says how it is held against the original. Whoever changes a rule plays the battles again.

## What always holds

- **Nothing of the game goes into this repository:** no picture, sound, text, map or model, no list or number taken from its files, and nothing made from them, such as enlarged pictures. That is true for tests, comments and commit messages too.
- **All players in a room come to the same state, bit for bit,** in every browser, on one thread or many. So the simulation takes no time from a clock, no order from a hash or a thread, no `Math.sin` and no random numbers but its own. A change that alters what a game does gets a new number, so that old recordings still play.
- Files that stem from Electronic Arts' C++ keep its copyright and licence notice. What comes from others is named in [NOTICES.md](NOTICES.md).
- A commit message says what is different for whoever plays or reads.
