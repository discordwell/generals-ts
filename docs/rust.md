# The engine in Rust

`rust/` is a second engine beside the one in `src/engine`: the same rules, written anew to be fast with thousands of units. The one in TypeScript stays. This page grows with it.

## Building

`rust/x` does everything, on Linux and macOS, with nothing but [rustup](https://rustup.rs):

| | |
|---|---|
| `rust/x check` | Compiler, lints and form. In seconds after a change |
| `rust/x fix` | Puts the form right |
| `rust/x test [CRATE...]` | Tests, natively |
| `rust/x run CRATE [WORDS...]` | The program of a crate, natively. With `FAST=1` as players get it |
| `rust/x wasm CRATE` | The same program for the page and Node, into `build/rust` |
| `rust/x all` | What has to go through before a change lands |

What is built lies below `~/.cache/generals-rust` (or `ENGINE_HOME`), a folder for each branch, and beside them a store in which `rust/tools/cache.rs` finds by its contents what any branch or copy of the repository has built before.
Nothing is written into the tree but `build/rust`.

## Crates

- A crate is a folder in `rust/`, and has its name. A new folder is all it takes: nobody has to change the workspace's `Cargo.toml`. It depends on others by `path = "../math"`, and says `[lints] workspace = true`.
- The crates of the simulation depend on nobody else's. Where another crate needs a foreign one, it is pinned (`=1.2.3`) and stands in NOTICES.md. As long as there is none, `Cargo.lock` is not kept.
- `unsafe` stands only where it was measured to be needed, and says in one line why it is right.

## The same bits everywhere

`rust/x check` refuses what gives another result on another machine: sines and powers of the standard library, `min` and `max` of floats, a fused multiply-add, the chance order of `HashMap`. `rust/clippy.toml` has the list and says what
stands there instead. A crate in which that does no harm allows it at its top. A result must not hang on the number of threads either: the crate `threads` cuts the work into the same parts however many there are.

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
`node tools/rustfields.ts <GeneralsMD/Code> <class>...` writes the declaration from the class in `src/engine`, its table and the header of the C++, as a beginning to go on from by hand.

| crate | |
|---|---|
| `text` | `AsciiString`, `UnicodeString`, and names as numbers |
| `enums` | The enums and lists of names of `src/engine/enums.ts`, written by `tools/rustenums.ts` |
| `ini` | Lines, tokens and numbers of an INI file, and the parse functions of `INI.cpp` |
| `xfer` | Saving, loading, the checksum and the judge's dump |
| `fields` | The macro |
| `rules` | The stores of what the INI files say: weapons, armor, locomotors, sciences so far. `Overridables` has what a map changes until its game ends |
