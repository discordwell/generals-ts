# The engine in Rust

`rust/` is a second engine beside the one in `src/engine`: the same rules, written anew to be fast with thousands of units. The one in TypeScript stays. This page grows with it.

## Building

`rust/x` does everything, on Linux and macOS, with [rustup](https://rustup.rs) and, for WebAssembly, Node:

| | |
|---|---|
| `rust/x check` | Compiler and lints, in seconds after a change. It puts the form of the text right (rustfmt) |
| `rust/x test [CRATE...]` | Tests, natively. With `WASM=1` as WebAssembly |
| `rust/x run CRATE [WORDS...]` | The program of a crate, natively. With `FAST=1` as players get it |
| `rust/x node CRATE [WORDS...]` | The same program as WebAssembly in Node |
| `rust/x page CRATE [WORDS...]` | The same in a worker of a page, in Chromium or with `BROWSER=firefox` or `webkit` |
| `rust/x wasm CRATE` | Only builds it, into `build/rust`: once for one thread, once for several |
| `rust/x all` | What has to go through before a change lands |

What is built lies below `~/.cache/generals-rust` (or `ENGINE_HOME`), a folder for each branch, and beside them a store in which `rust/tools/cache.rs` finds by its contents what any branch or copy of the repository has built before.
Nothing is written into the tree but `build/rust`.

`THREADS=4` runs a program on so many threads, in all three ways. `rust/x all` runs `threads` in each of them on one and on five, and compares.

To measure, set `FAST=1`, and keep what is measured in a function of its own (`#[inline(never)]`): V8 begins with slow code and takes the fast one at the next call, so a loop in `main` stays slow. On a machine with other work the
best of many rounds says more than the middle one. So measured, `threads 4000 300` on a processor with four cores: a step takes 13 ms on one thread, 6.7 on two, 3.9 on four, in Chromium and Node as natively, and work with nothing in it 0.1 to 2 microseconds.

V8, seen in Node 24, can die of a loop over `n * n` that asks for `% n` and `/ n`: its own compiler divides by 0, some hundred frames after the start, and the process ends with "Floating point exception" and no other word. Write two loops, one within the other.

## WebAssembly

The targets are `wasm32-wasip1` and, for several threads, `wasm32-wasip1-threads`: Rust's standard library comes built for both, so `println!`, `Instant` and `std::thread` work, and one program runs in all ways. What the library asks for
is a small table of functions, `src/rust/system.ts`. `src/rust/program.ts` loads a program. Its threads are workers that wait before it begins (`helper.ts`, `thread.ts`, `waiting.ts`), since a worker that waits for its threads can start none.

A page may share memory between workers only when it is alone in its process: with HTTPS or on the machine itself, and with the headers `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`. Elsewhere the
program for one thread runs, with the same results. SIMD is of the fixed kind, which every browser since 2023 has. In one without it the engine in TypeScript plays.

There is no wasm-bindgen: what page and engine say to each other are a few functions that both sides write down by hand, and nothing has to be generated or fit by its version.

## In the page

`?rust` in the address of the page chooses this engine, and `src/browser/page/engine.ts` is the only place of the page that knows of two. `&threads=4` says on how many threads. Both engines run in a worker, and both workers have the same
letters with the page: `src/browser/page/worker.ts` for the one in TypeScript, `src/rust/page.ts` for this one.

- `rust/engine` is the whole of it, and runs without a page too: `rust/x run engine 100`, or `rust/x node engine 100`, with the folders of the games in `ZEROHOUR` and `GENERALS`. `rust/web` has the functions that the page calls: `start`,
  `hear` for a letter, `picture` for each picture of the screen. `rust/page` has those that a program calls, from any thread: `say` for a letter, and the player's folders. What stands in a letter from the page are lines NAME=VALUE, and in one to it JSON, or bytes where `src/rust/page.ts` says so.
- The picture is drawn on the thread that the page calls. The logic has one of its own beside it (`threads::Beside`), and `threads::Threads` works for the logic. With one thread the same code does one after the other.
- A panic ends the game as an error of the other engine does: its words and the names of the functions stand in what the page shows.

Until the logic has something to show, `?rust` shows models out of the player's files that turn round (`rust/engine/src/show.rs`). They go the way of a game: the thread of the logic reads them and writes the frames, the one of the picture draws
what is there, between two frames too.

The page is built with what lies in `build/rust` (`rust/x wasm web`). Without Rust it is built with the branch `engine-built`, which holds nothing but the two built programs of one commit of main, and which git fetches with the rest:
`FAST=1 rust/x wasm web && node tools/rust.ts publish` puts a new one there. Without that either, the page has the engine in TypeScript alone.

## Crates

- A crate is a folder in `rust/`, and has its name. A new folder is all it takes: nobody has to change the workspace's `Cargo.toml`. It depends on others by `path = "../math"`, and says `[lints] workspace = true`.
- The crates of the simulation depend on nobody else's. Where another crate needs a foreign one, it is pinned (`=1.2.3`) and stands in NOTICES.md. As long as there is none, `Cargo.lock` is not kept.
- `unsafe` stands only where it was measured to be needed, and says in one line why it is right.

## The same bits everywhere

`rust/x check` refuses what gives another result on another machine: sines and powers of the standard library, `min` and `max` of floats, a fused multiply-add, the chance order of `HashMap`. `rust/clippy.toml` has the list and says what
stands there instead. A crate in which that does no harm allows it at its top. A result must not hang on the number of threads either: the crate `threads` cuts the work into the same parts however many there are.

## Arithmetic

The crate `math` has what `src/engine` keeps in `gamemath.ts`, `wwmath.ts`, `matrix3d.ts`, `quat.ts`, `basetype.ts` and so on, a file for each, with the same names and endings (`Rotate_Z_float_float`). What is Rust's way here:

- The structs are plain numbers side by side, `Copy` and `repr(C)`. `a = b` copies. The C++'s operators are Rust's: `a + b`, `a * k`, `m * v`, `m[i][j]` for `Row[i][j]`, `v[i]`.
- What the C++ writes into a parameter comes back as the result: `Vector3::Cross_Product(&a, &b)`. So it never reads what it has just written. The constructors with other parameters are functions `of_...`: `Matrix3D::of_Quaternion_Vector3(&q, &p)`.
- A float becomes an int by `toInt` (`REAL_TO_INT`), or by one of the other rules of `basetype.rs`, never by `as`: `as` gives another number for what does not fit.
- Whoever looks at the bits of a float (a checksum, a file) asks `realBits` and not `to_bits`: which NaN an operation gives depends on the machine.
- `gamemath.rs` is written by `tools/gamemath-rust.ts` from the C, by way of clang's syntax tree, as `gamemath.ts` is by `tools/gamemath.ts`.
- A rule asks for a random number through the trait `RandomStream`. In the exact order `Seed` stands behind it, the original's generator. In the fast order it is `UnitRandom::new(seed, unit, frame, batch)`:
  each unit has numbers of its own, made of the seed of the game, its ObjectID, the frame and a count, and nothing of it is kept or saved. `batch` tells the batches of a frame apart in which a unit draws.
- `four` has what thousands of units need in a frame for four numbers at once: `sinCos`, `atan2`, `acos`, `toAngle`, `normalizeAngle`, square root, distance, products, the matrix of a unit from its angle and the ground,
  and random numbers in `unitrandom`. Each lane has the bits of the function for one number, so it makes no difference which of the two a rule takes, and who is left over at the end of a row goes one by one.

`node judge/rust-math.ts <GeneralsX> <GameMath> <GameEngine> --ways native,node,chromium,firefox,webkit` holds all of it against the compiled C and C++, over the inputs of `judge/numbers.ts`, `judge/wwmath.ts` and `judge/random.ts`.
With `--every 4096` the functions of one float are compared for every float there is. The tests `same:` hold the functions for four numbers against those for one. `rust/x test mathjudge` does the first block of each, without the C.

### The random numbers of the fast order

They belong to the rules, so both engines draw the same: `rust/math/src/unitrandom.rs` and `src/engine/unitrandom.ts`, held against each other by one checksum in the tests of both. All is of 32 bits without a sign and wraps.

- **A number** is made of four: the seed of the game, the ObjectID of the unit, the frame and a count. `x, y, z, w = unit, frame, count, seed`, each times 1664525 plus 1013904223. Then twice `x += y * w; y += z * x; z += x * y; w += y * z`, one after the
  other, and between the two rounds `v ^= v >> 16` for each of the four. The number is `w ^ w >> 16`.
- **The count** begins in each batch of a frame at `batch * 65536` and goes up by one with each number that is drawn. A number becomes an int or a real as in the original (`GetGameLogicRandomValue`), and where that takes none, as between equal reals, none is drawn.
- **The lot** decides where somebody has to be first: ascending by `mix(lots ^ number)`, with `lots = mix(mix(seed ^ 0x9e3779b9) ^ (frame * 8 + batch))`. `mix(h)` is `h ^= h >> 16; h *= 0x85ebca6b; h ^= h >> 13; h *= 0xc2b2ae35; h ^= h >> 16`, and never gives the same
  for two different numbers.

TestU01's Crush, 144 statistics, finds no pattern in the numbers, forwards or with their bits turned around, whether one goes from unit to unit, from frame to frame, from draw to draw, or to every 256th unit once a second. `rust/math/tests/unitrandom.rs` asks what a player would: does any unit or place in the row win more often?

## The rules, saved games and the judge: one declaration

A class is declared once, with the macro `fields!` of the crate `fields`, whose head has all of its forms:

```rust
fields! {
    in Rules;
    pub struct PhysicsBehaviorModuleData : UpdateModuleData {
        m_mass: Real = DEFAULT_MASS, "Mass": INI::parsePositiveNonZeroReal;
        m_fireFXs: [FXListRef; 4], "FireFX": parseAllVetLevelsFXList, "VeterancyFireFX": parsePerVetLevelFXList;
    }
}
fields! {
    pub struct PhysicsBehavior : UpdateModule, version 2 {
        m_yawRate: Real, save;
        m_turning: PhysicsTurningType, save(since 2);
    }
}
```

The first is what a block of an INI file is read into, the second what a saved game, the checksum of a frame and the dump of the judge hold, in the order of the file. Names are the original's.

**The whole state** is more than a saved game. A field of what changes in a game says `save`, `state` (it changes, and the original forgets to save it) or `derived` (worked out again, and its comment says from what), or it does not compile.
All with `save` or `state` go into the state as bytes (`xfer::State`: `put` and `take`), with which somebody who has parted or comes late goes on, and into the sums (`xfer::sum`) that say where two machines differ.

`node tools/rustfields.ts <GeneralsMD/Code> <class>...` writes the declaration from the class in `src/engine`, its table and the header of the C++, as a beginning to go on from by hand.

| crate | |
|---|---|
| `math` | Sines, vectors, matrices, coordinates, float to int, random numbers, checksum |
| `mathjudge` | The same over many inputs, for `judge/rust-math.ts` |
| `text` | `AsciiString`, `UnicodeString`, and names as numbers |
| `enums` | The enums and lists of names of `src/engine/enums.ts`, written by `tools/rustenums.ts` |
| `ini` | Lines, tokens and numbers of an INI file, and the parse functions of `INI.cpp` |
| `xfer` | Saving, loading, the checksum and the judge's dump |
| `fields` | The macro |
| `bitflags` | Sets of kinds, states and conditions, with their names in INI files and saved games |
| `files` | The player's folders, the archives in them and what the game writes; RefPack and zlib. `Disk` is what asks the operating system or the page |
| `formats` | Models, bones, animations and where these have the bones in a frame, pictures, pointers, texts, heads of sounds, the chunks of maps and scripts: from the bytes of a file to plain structs |
| `rules` | The stores of what the INI files say: weapons, armor, locomotors, sciences so far. `Overridables` has what a map changes until its game ends |
| `assets` | Models, animations and the pictures on them by their names, from the player's files, as `draw` takes them |
| `draw`, `drawpage` | The picture of the world in WebGL 2, made for thousands of units ([rust-draw.md](rust-draw.md)), and that alone in a page, to be tried and measured |

`node judge/rustfiles.ts <Zero Hour> [<Generals>]` reads all files of a player with both engines and compares every number; `--show NAME` finds the first one that differs, `--time` says how long each kind takes.
`node judge/rustrules.ts <Zero Hour>` does it with the rules: every field of every template that the crate `rules` has, by its name, and its table of tokens. A new kind of template gets a line there and one in `rust/judge-files/src/templates.rs`. It also saves modules in this engine, and the Rust engine loads them and saves them again.
`node judge/ini.ts ... --rust` holds the reader of the INI files against both C++ readers with files made by chance.

## Asking the engine that is there

What is written anew can be asked of the engine in TypeScript, by its text and in running games:

- `node tools/touches.ts read facts.json` reads it in half a minute; then `node tools/touches.ts who facts.json Object.m_team Weapon.fireWeapon weapon.ts` says who reads and who changes a field, what a function asks others, what it does to them, and where it looks again at what it has just changed.
- `node tools/touches/trace.ts build <folder>` writes the engine once more with a note at each access to a field of a unit, a player or the world. A game played with it says what the units do to each other within a frame, and whose change each of them sees.
- **Frames with holes** compare a part before the others are there. The engine in TypeScript plays a battle and saves it (`node judge/port.ts <Zero Hour> --start "skirmish ..." --save 6000 --to <folder>`). Then both load that file and run the same frames with the same parts missing:

```
node judge/port.ts <Zero Hour> --start "load 6000.sav" --last 6030 --dump a.txt --turns PhysicsBehavior --parts "" --holes damage,destroy,touch,make --deeds a.deeds
```

Here only `PhysicsBehavior` has turns, and what it would do to others is written into `a.deeds` and not done. `judge/holes.ts` has the words, `judge/deeds.ts` the list of what units do to each other. `judge/compare.ts` holds the dumps against each other.
