//! A game begins here: the slots of a room or a skirmish, the map, sides, scripts and teams, and all that stands there in the first frame. Nobody else has to have begun it: with the player's files and a line of settings this
//! engine plays alone.

mod changes;
mod events;
mod gameinfo;
mod lasting;
pub mod memory;
mod newgame;
mod partners;
pub mod placed;
mod sideslist;
pub use changes::changesOf;
pub use gameinfo::*;
pub use lasting::{KEEP_ALIVE, isLasting, keepAlive};
pub use newgame::{playersAgainstEachOther, rulesOnMap, startNewGame};
