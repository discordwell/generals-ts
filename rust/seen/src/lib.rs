//! What a host tells each player, and nothing that he may not know: docs/seen-only.md. The same form as src/seen, to the last bit, so that a page in TypeScript reads what this writes.
//!
//! `World` is what there is in a frame, `Viewer` the host's side of one player, `Guest` the player's. Between the two go bytes. Nothing here knows an engine: the crate `door` fills the World out of one.
//!
//! **Time** is in 30ths of a second, however many steps the rules take: a letter a 30th at most, speeds in 30ths. **Players** are their numbers in the game's list, up to 128 with those that the map has for itself.

mod bits;
mod glance;
mod guest;
mod host;
pub mod kinds;
mod letter;
mod row;
mod words;
mod world;
pub use glance::Glance;
pub use guest::*;
pub use host::*;
pub use kinds::*;
pub use letter::{Heard, Key, LATEST_BY, Letter, Listed, Spoilt, WINDOW};
pub use row::{DRIFT, F, FIELDS, OUTFIT_BITS, PLACE, Row, TURN, ahead, rowOf};
pub use world::*;
