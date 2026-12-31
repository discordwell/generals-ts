//! A small fight with units of our own making, by rules like the game's: the example of how rules are written for both orders (docs/rust.md), the test of the core, and what is measured.
//!
//! `src/fight.ts` in judge/ has the same rules in TypeScript, written apart. Both give the same checksums in each frame, in both orders.

mod few;
pub mod field;
pub mod partition;
pub mod rules;
pub mod things;
